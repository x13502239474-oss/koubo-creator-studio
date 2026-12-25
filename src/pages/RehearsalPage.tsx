import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Save,
  Volume2,
  Square,
  Trash2,
  Mic,
  Gauge,
  AlertCircle,
} from 'lucide-react';
import type { RehearsalRecord, ScriptRecord } from '../types';
import {
  analyzeScriptDuration,
  createId,
  formatDuration,
  formatRelativeTime,
  formatTimer,
  getScriptPureText,
} from '../utils/scriptUtils';
import { FormattedScriptText } from '../components/FormattedScriptText';

interface RehearsalPageProps {
  scripts: ScriptRecord[];
  activeScript?: ScriptRecord;
  rehearsals: RehearsalRecord[];
  wordsPerMin: number;
  onSelectScript: (scriptId: string) => void;
  onAddRehearsal: (record: RehearsalRecord) => Promise<void>;
  onDeleteRehearsal: (id: string) => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export function RehearsalPage({
  scripts,
  activeScript,
  rehearsals,
  wordsPerMin,
  onSelectScript,
  onAddRehearsal,
  onDeleteRehearsal,
  onToast,
}: RehearsalPageProps) {
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const lastTickRef = useRef<number | null>(null);

  // Web Speech Synthesis state
  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState('');
  const [ttsRate, setTtsRate] = useState(1.0);
  const [ttsVolume, setTtsVolume] = useState(0.9);
  const [ttsState, setTtsState] = useState<'idle' | 'speaking' | 'paused'>('idle');

  // Stopwatch loop
  useEffect(() => {
    if (!running) {
      lastTickRef.current = null;
      return;
    }
    lastTickRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      if (lastTickRef.current !== null) {
        setElapsedMs((prev) => prev + (now - lastTickRef.current!));
      }
      lastTickRef.current = now;
    }, 100);
    return () => window.clearInterval(id);
  }, [running]);

  // Load device TTS voices
  useEffect(() => {
    if (!speechSupported) return;
    const load = () => {
      const list = window.speechSynthesis.getVoices();
      const sorted = [...list].sort((a, b) => {
        const aZh = a.lang.toLowerCase().startsWith('zh') ? 0 : a.lang.toLowerCase().startsWith('en') ? 1 : 2;
        const bZh = b.lang.toLowerCase().startsWith('zh') ? 0 : b.lang.toLowerCase().startsWith('en') ? 1 : 2;
        return aZh - bZh;
      });
      setVoices(sorted);
      if (!selectedVoiceUri && sorted.length > 0) {
        setSelectedVoiceUri(sorted[0].voiceURI);
      }
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [selectedVoiceUri, speechSupported]);

  const analysis = useMemo(() => {
    if (!activeScript) return null;
    return analyzeScriptDuration(activeScript.sections, wordsPerMin);
  }, [activeScript, wordsPerMin]);

  const scriptRehearsals = useMemo(
    () => rehearsals.filter((r) => r.scriptId === activeScript?.id),
    [rehearsals, activeScript?.id]
  );

  const actualSec = Math.round(elapsedMs / 1000);
  const liveWpm =
    actualSec >= 2 && analysis
      ? Math.round(((analysis.chineseChars + analysis.englishWords * 1.65) / actualSec) * 60)
      : 0;

  const handleSaveSession = async () => {
    if (!activeScript || !analysis) return;
    if (actualSec < 2) {
      onToast('请至少计时朗读 2 秒以上再保存排练记录', 'info');
      return;
    }
    setRunning(false);
    const record: RehearsalRecord = {
      id: createId('reh'),
      scriptId: activeScript.id,
      scriptTitle: activeScript.title,
      actualDurationSec: actualSec,
      targetDurationSec: activeScript.estimatedDurationSec,
      charCount: analysis.totalChars,
      wordsPerMin: liveWpm,
      createdAt: Date.now(),
    };
    await onAddRehearsal(record);
    onToast(`已记录第 ${scriptRehearsals.length + 1} 次排练（用时 ${formatDuration(actualSec)}）`, 'success');
  };

  const handleTtsPlay = () => {
    if (!speechSupported || !activeScript) return;
    if (ttsState === 'paused') {
      window.speechSynthesis.resume();
      setTtsState('speaking');
      return;
    }
    const pureText = getScriptPureText(activeScript);
    if (!pureText) {
      onToast('当前脚本暂无可朗读的口播正文', 'info');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(pureText);
    const found = voices.find((v) => v.voiceURI === selectedVoiceUri);
    if (found) {
      utter.voice = found;
      utter.lang = found.lang;
    } else {
      utter.lang = 'zh-CN';
    }
    utter.rate = ttsRate;
    utter.volume = ttsVolume;
    utter.onend = () => setTtsState('idle');
    utter.onerror = () => setTtsState('idle');
    window.speechSynthesis.speak(utter);
    setTtsState('speaking');
  };

  const handleTtsPause = () => {
    if (!speechSupported) return;
    window.speechSynthesis.pause();
    setTtsState('paused');
  };

  const handleTtsStop = () => {
    if (!speechSupported) return;
    window.speechSynthesis.cancel();
    setTtsState('idle');
  };

  if (!activeScript || !analysis) {
    return (
      <div className="rounded-xl studio-surface p-10 text-center">
        <p className="text-sm font-semibold">请先选择或新建一条口播脚本进行排练</p>
      </div>
    );
  }

  const diffSec = actualSec - activeScript.estimatedDurationSec;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h1 className="text-xl font-bold">口播排练室</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            实测口播时长与平均语速、对比目标时长，并支持设备本地语音试听
          </p>
        </div>
        <select
          value={activeScript.id}
          onChange={(e) => {
            setRunning(false);
            setElapsedMs(0);
            handleTtsStop();
            onSelectScript(e.target.value);
          }}
          className="px-3 py-2 rounded-lg studio-input text-sm font-semibold min-h-[40px] max-w-md"
          aria-label="选择排练脚本"
        >
          {scripts.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Read-Along Script + Stopwatch */}
        <div className="xl:col-span-7 space-y-4">
          {/* Stopwatch Panel */}
          <section className="rounded-xl studio-surface p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-orange-400" />
                  本次口播计时（本脚本已练 {scriptRehearsals.length} 次）
                </div>
                <div className="text-5xl font-black font-mono tabular-nums tracking-tight mt-1">
                  {formatTimer(actualSec)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg btn-accent text-sm font-semibold min-h-[44px]"
                >
                  {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {running ? '暂停计时' : actualSec > 0 ? '继续朗读' : '开始计时'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setElapsedMs(0);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-lg btn-secondary text-xs font-medium min-h-[44px]"
                >
                  <RotateCcw className="w-4 h-4" />
                  重来一次
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveSession()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg btn-primary text-xs font-semibold min-h-[44px]"
                >
                  <Save className="w-4 h-4" />
                  记录本次成绩
                </button>
              </div>
            </div>

            {/* Live comparison KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-[var(--border-subtle)] text-xs">
              <div className="rounded-lg studio-surface-2 p-2.5">
                <div className="text-[var(--text-muted)]">目标视频时长</div>
                <div className="font-bold text-sm mt-0.5">
                  {formatDuration(activeScript.estimatedDurationSec)}
                </div>
              </div>
              <div className="rounded-lg studio-surface-2 p-2.5">
                <div className="text-[var(--text-muted)]">估算口播时长（估算值）</div>
                <div className="font-bold text-sm mt-0.5">
                  {formatDuration(analysis.totalEstimatedSec)}
                </div>
              </div>
              <div className="rounded-lg studio-surface-2 p-2.5">
                <div className="text-[var(--text-muted)]">本次平均语速</div>
                <div className="font-bold text-sm mt-0.5">
                  {liveWpm > 0 ? `${liveWpm} 字/分` : '--'}
                </div>
              </div>
              <div className="rounded-lg studio-surface-2 p-2.5">
                <div className="text-[var(--text-muted)]">与目标差值</div>
                <div
                  className={`font-bold text-sm mt-0.5 ${
                    actualSec === 0
                      ? ''
                      : Math.abs(diffSec) <= 5
                        ? 'text-emerald-400'
                        : diffSec > 0
                          ? 'text-orange-400'
                          : 'text-blue-400'
                  }`}
                >
                  {actualSec === 0
                    ? '--'
                    : Math.abs(diffSec) <= 5
                      ? '节奏刚好'
                      : diffSec > 0
                        ? `超时 +${diffSec}s`
                        : `提前 ${Math.abs(diffSec)}s`}
                </div>
              </div>
            </div>
          </section>

          {/* Script Read-Along Card */}
          <section className="rounded-xl studio-surface p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
              <h2 className="font-semibold text-sm">朗读脚本对照</h2>
              <span className="text-xs text-[var(--text-muted)]">
                中文 {analysis.chineseChars} 字 · 英文 {analysis.englishWords} 词 · 停顿{' '}
                {analysis.totalPauseSec}s
              </span>
            </div>
            <div className="space-y-4 text-base leading-8">
              {activeScript.sections.map((sec) => (
                <div key={sec.id}>
                  <div className="text-xs font-semibold text-orange-400 mb-1">【{sec.title}】</div>
                  <div className="whitespace-pre-wrap">
                    <FormattedScriptText text={sec.content} showCues darkBackground />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Speech Synthesis + Pace Reference + Practice History */}
        <aside className="xl:col-span-5 space-y-4">
          {/* Pace Reference */}
          <section className="rounded-xl studio-surface p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 font-semibold text-sm">
              <Gauge className="w-4 h-4 text-[var(--brand-blue)]" />
              语速参考基准（估算值）
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {[
                { name: '慢速讲解', wpm: 170, desc: '知识科普/高端商务' },
                { name: '正常口播', wpm: 220, desc: '日常分享/产品介绍' },
                { name: '快速口播', wpm: 270, desc: '干货清单/高密带货' },
              ].map((ref) => {
                const est = analyzeScriptDuration(activeScript.sections, ref.wpm).totalEstimatedSec;
                return (
                  <div key={ref.name} className="rounded-lg studio-surface-2 p-2.5">
                    <div className="font-semibold">{ref.name}</div>
                    <div className="text-[11px] text-[var(--brand-blue)] font-mono mt-0.5">
                      {ref.wpm} 字/分
                    </div>
                    <div className="text-[11px] text-[var(--text-primary)] mt-1">
                      约 {formatDuration(est)}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{ref.desc}</div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Browser Speech Synthesis */}
          <section className="rounded-xl studio-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-emerald-400" />
                浏览器语音试听（Speech Synthesis）
              </h2>
            </div>

            {!speechSupported ? (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>当前浏览器不支持 Web Speech Synthesis 语音朗读接口。</span>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">
                    设备可用语音列表（以当前系统实际提供为准，支持中/英文）
                  </label>
                  <select
                    value={selectedVoiceUri}
                    onChange={(e) => setSelectedVoiceUri(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg studio-input text-xs min-h-[38px]"
                  >
                    {voices.length === 0 ? (
                      <option value="">系统默认语音（zh-CN）</option>
                    ) : (
                      voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <div className="flex justify-between">
                      <span>朗读语速</span>
                      <span className="font-mono">{ttsRate.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.8}
                      step={0.1}
                      value={ttsRate}
                      onChange={(e) => setTtsRate(Number(e.target.value))}
                      className="w-full accent-[var(--brand-blue)]"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between">
                      <span>音量</span>
                      <span className="font-mono">{Math.round(ttsVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={ttsVolume}
                      onChange={(e) => setTtsVolume(Number(e.target.value))}
                      className="w-full accent-[var(--brand-blue)]"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTtsPlay}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg btn-primary font-medium min-h-[38px]"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {ttsState === 'paused' ? '继续朗读' : '朗读全文'}
                  </button>
                  <button
                    type="button"
                    onClick={handleTtsPause}
                    disabled={ttsState !== 'speaking'}
                    className="px-3 py-2 rounded-lg btn-secondary disabled:opacity-40 min-h-[38px]"
                  >
                    <Pause className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleTtsStop}
                    disabled={ttsState === 'idle'}
                    className="px-3 py-2 rounded-lg btn-secondary disabled:opacity-40 min-h-[38px]"
                  >
                    <Square className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Practice History */}
          <section className="rounded-xl studio-surface p-4 space-y-2.5">
            <h2 className="font-semibold text-sm">排练记录 ({rehearsals.length})</h2>
            {rehearsals.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                暂无排练记录，点击左侧「开始计时」朗读完后点击「记录本次成绩」。
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {rehearsals.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg studio-surface-2 p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{r.scriptTitle}</div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        实测 {formatDuration(r.actualDurationSec)} / 目标{' '}
                        {formatDuration(r.targetDurationSec)} · {r.wordsPerMin} 字/分 ·{' '}
                        {formatRelativeTime(r.createdAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteRehearsal(r.id)}
                      className="p-1.5 text-[var(--text-muted)] hover:text-rose-500"
                      aria-label="删除排练记录"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

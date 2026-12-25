import { useMemo, useState } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Clapperboard,
  Clock,
  MapPin,
  Filter,
  GripVertical,
  Copy,
  MonitorPlay,
} from 'lucide-react';
import {
  CAMERA_ANGLES,
  CAMERA_MOVEMENTS,
  SHOT_SIZES,
  SHOT_STATUSES,
  type CameraAngle,
  type CameraMovement,
  type NavTab,
  type ScriptRecord,
  type ShotSize,
  type ShotStatus,
  type StoryboardShot,
} from '../types';
import {
  CAMERA_ANGLE_GUIDE,
  CAMERA_MOVEMENT_GUIDE,
  SHOT_SIZE_GUIDE,
} from '../data/shootingKnowledge';
import { autoSplitScriptToStoryboard } from '../services/storyboardSplitter';
import { ShotSizeSvg } from '../components/ShotSizeSvg';
import { createId, formatDuration } from '../utils/scriptUtils';

interface StoryboardPageProps {
  scripts: ScriptRecord[];
  activeScript?: ScriptRecord;
  wordsPerMin: number;
  onSelectScript: (scriptId: string) => void;
  onSaveScript: (script: ScriptRecord) => Promise<void>;
  onNavigate: (tab: NavTab, scriptId?: string) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const SHOT_STATUS_BADGE: Record<ShotStatus, string> = {
  待拍摄: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  拍摄中: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  已完成: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  需要重拍: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export function StoryboardPage({
  scripts,
  activeScript,
  wordsPerMin,
  onSelectScript,
  onSaveScript,
  onNavigate,
  onToast,
}: StoryboardPageProps) {
  const [activeShotId, setActiveShotId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'全部' | ShotStatus>('全部');
  const [shotSizeFilter, setShotSizeFilter] = useState<'全部' | ShotSize>('全部');
  const [locationFilter, setLocationFilter] = useState('全部');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [showShotGuide, setShowShotGuide] = useState(false);

  const shots = activeScript?.shots ?? [];

  const locations = useMemo(() => {
    const set = new Set(shots.map((s) => s.location.trim()).filter(Boolean));
    return Array.from(set);
  }, [shots]);

  const filteredShots = useMemo(() => {
    return shots.filter((s) => {
      if (statusFilter !== '全部' && s.status !== statusFilter) return false;
      if (shotSizeFilter !== '全部' && s.shotSize !== shotSizeFilter) return false;
      if (locationFilter !== '全部' && s.location.trim() !== locationFilter) return false;
      return true;
    });
  }, [shots, statusFilter, shotSizeFilter, locationFilter]);

  const totalDurationSec = useMemo(
    () => shots.reduce((sum, s) => sum + (Number(s.durationSec) || 0), 0),
    [shots]
  );

  const completedCount = useMemo(
    () => shots.filter((s) => s.status === '已完成').length,
    [shots]
  );

  const persistShots = async (nextShots: StoryboardShot[]) => {
    if (!activeScript) return;
    const normalized = nextShots.map((s, idx) => ({ ...s, order: idx + 1 }));
    await onSaveScript({ ...activeScript, shots: normalized });
  };

  const handleAutoSplit = async () => {
    if (!activeScript) return;
    const generated = autoSplitScriptToStoryboard(activeScript, wordsPerMin);
    await persistShots(generated);
    setActiveShotId(generated[0]?.id ?? null);
    onToast(`已按脚本自动拆分为 ${generated.length} 个可执行分镜`, 'success');
  };

  const handleAddShot = async () => {
    if (!activeScript) return;
    const newShot: StoryboardShot = {
      id: createId('shot'),
      order: shots.length + 1,
      sectionTitle: activeScript.sections[0]?.title ?? '新增镜头',
      durationSec: 5,
      visualContent: '人物正面自然讲解，配合核心手势或产品展示',
      shotSize: '近景',
      cameraAngle: '正面拍摄',
      cameraMovement: '固定镜头',
      actorAction: '自然看向镜头，配合手势强调重点',
      expressionTip: '轻松真诚，语速平稳',
      spokenText: '',
      screenSubtitle: '',
      props: '核心产品/样品',
      location: '主拍摄区',
      bRollNotes: '',
      status: '待拍摄',
    };
    await persistShots([...shots, newShot]);
    setActiveShotId(newShot.id);
    onToast('已添加新分镜', 'success');
  };

  const updateShot = (shotId: string, patch: Partial<StoryboardShot>) => {
    const next = shots.map((s) => (s.id === shotId ? { ...s, ...patch } : s));
    void persistShots(next);
  };

  const moveShot = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= shots.length) return;
    const arr = [...shots];
    const [item] = arr.splice(index, 1);
    arr.splice(target, 0, item);
    void persistShots(arr);
  };

  const duplicateShot = (shot: StoryboardShot, index: number) => {
    const arr = [...shots];
    arr.splice(index + 1, 0, {
      ...shot,
      id: createId('shot'),
      status: '待拍摄',
    });
    void persistShots(arr);
    onToast('已复制该分镜', 'info');
  };

  const removeShot = (shotId: string) => {
    const next = shots.filter((s) => s.id !== shotId);
    void persistShots(next);
    if (activeShotId === shotId) setActiveShotId(next[0]?.id ?? null);
    onToast('已删除分镜', 'info');
  };

  const handleDropOn = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      return;
    }
    const arr = [...shots];
    const [moved] = arr.splice(dragIndex, 1);
    arr.splice(targetIndex, 0, moved);
    setDragIndex(null);
    void persistShots(arr);
  };

  // Cumulative start/end times per shot
  const timelineRanges = useMemo(() => {
    let cursor = 0;
    return shots.map((s) => {
      const start = cursor;
      const end = cursor + (Number(s.durationSec) || 0);
      cursor = end;
      return { id: s.id, start, end };
    });
  }, [shots]);

  if (!activeScript) {
    return (
      <div className="rounded-xl studio-surface p-10 text-center">
        <p className="text-sm font-semibold">请先创建或选择一条脚本</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <section className="rounded-xl studio-surface p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <select
              value={activeScript.id}
              onChange={(e) => {
                onSelectScript(e.target.value);
                setActiveShotId(null);
              }}
              className="flex-1 max-w-md px-3 py-2 rounded-lg studio-input text-sm font-semibold min-h-[40px]"
              aria-label="选择分镜对应脚本"
            >
              {scripts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}（{s.shots.length} 镜）
                </option>
              ))}
            </select>

            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[var(--bg-surface-2)] text-xs shrink-0">
              <Clock className="w-3.5 h-3.5 text-[var(--brand-blue)]" />
              总计 {formatDuration(totalDurationSec)} · 完成 {completedCount}/{shots.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowShotGuide((v) => !v)}
              className={`px-3 py-2 rounded-lg text-xs font-medium min-h-[38px] ${
                showShotGuide ? 'bg-[var(--brand-blue)] text-white' : 'btn-secondary'
              }`}
            >
              景别与运镜图鉴
            </button>
            <button
              type="button"
              onClick={() => void handleAutoSplit()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg btn-primary text-xs font-semibold min-h-[38px]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              自动拆分分镜
            </button>
            <button
              type="button"
              onClick={() => void handleAddShot()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg btn-secondary text-xs font-medium min-h-[38px]"
            >
              <Plus className="w-3.5 h-3.5" />
              添加镜头
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shooting', activeScript.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg btn-accent text-xs font-semibold min-h-[38px]"
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              去拍摄工作台
            </button>
          </div>
        </div>

        {/* Visual Storyboard Timeline */}
        {shots.length > 0 && (
          <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>分镜时间轴（点击定位镜头，桌面端支持下方卡片拖拽排序）</span>
              <span>
                共 {shots.length} 个镜头 · 总时长 {formatDuration(totalDurationSec)}
              </span>
            </div>
            <div className="flex items-stretch gap-1 overflow-x-auto pb-1">
              {shots.map((shot) => {
                const range = timelineRanges.find((r) => r.id === shot.id);
                const selected = activeShotId === shot.id;
                const done = shot.status === '已完成';
                const pctWidth =
                  totalDurationSec > 0
                    ? Math.max(84, Math.round((shot.durationSec / totalDurationSec) * 620))
                    : 100;
                return (
                  <button
                    key={shot.id}
                    type="button"
                    onClick={() => setActiveShotId(shot.id)}
                    style={{ minWidth: `${pctWidth}px` }}
                    className={`p-2 rounded-lg border text-left transition-colors shrink-0 ${
                      selected
                        ? 'border-[var(--brand-accent)] bg-orange-500/15'
                        : done
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)] hover:border-[var(--brand-blue)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                      <span>镜 {shot.order}</span>
                      <span className="font-mono text-[var(--text-muted)]">
                        {range?.start}–{range?.end}s
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--brand-blue)] truncate mt-0.5">
                      {shot.shotSize} · {shot.cameraMovement}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                      {shot.screenSubtitle || shot.visualContent}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Beginner Shot Size & Movement Visual Reference */}
      {showShotGuide && (
        <section className="rounded-xl studio-surface p-4 space-y-4">
          <div>
            <h2 className="font-semibold text-sm">7 种基础景别构图图鉴（新手秒懂）</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mt-2.5">
              {SHOT_SIZES.map((sz) => {
                const info = SHOT_SIZE_GUIDE[sz];
                return (
                  <div key={sz} className="rounded-lg studio-surface-2 p-3 flex items-start gap-2.5">
                    <ShotSizeSvg shotSize={sz} className="w-16 h-12" />
                    <div className="min-w-0 text-xs">
                      <div className="font-semibold">{info.name}</div>
                      <div className="text-[var(--text-secondary)] mt-0.5">{info.framing}</div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-1">
                        {info.beginnerTip}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="font-semibold text-sm">8 种常用运镜新手说明</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mt-2 text-xs">
              {CAMERA_MOVEMENTS.map((mv) => {
                const info = CAMERA_MOVEMENT_GUIDE[mv];
                return (
                  <div key={mv} className="rounded-lg studio-surface-2 p-2.5">
                    <div className="font-semibold text-[var(--brand-blue)]">{info.name}</div>
                    <p className="text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                      {info.beginnerExplanation}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1">
                      适用：{info.bestFor}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Checklist Filters */}
      <section className="rounded-xl studio-surface p-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 text-[var(--text-muted)] font-medium mr-1">
          <Filter className="w-3.5 h-3.5" />
          拍摄清单筛选：
        </span>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '全部' | ShotStatus)}
          className="px-2.5 py-1.5 rounded-lg studio-input min-h-[34px]"
          aria-label="按拍摄状态筛选"
        >
          <option value="全部">全部状态</option>
          {SHOT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={shotSizeFilter}
          onChange={(e) => setShotSizeFilter(e.target.value as '全部' | ShotSize)}
          className="px-2.5 py-1.5 rounded-lg studio-input min-h-[34px]"
          aria-label="按景别筛选"
        >
          <option value="全部">全部景别</option>
          {SHOT_SIZES.map((sz) => (
            <option key={sz} value={sz}>
              {sz}
            </option>
          ))}
        </select>

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg studio-input min-h-[34px]"
          aria-label="按拍摄地点筛选"
        >
          <option value="全部">全部拍摄地点</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <span className="ml-auto text-[var(--text-muted)]">
          显示 {filteredShots.length} / {shots.length} 镜
        </span>
      </section>

      {/* Shots List */}
      {shots.length === 0 ? (
        <div className="rounded-xl studio-surface py-12 px-4 text-center space-y-3">
          <Clapperboard className="w-9 h-9 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm font-semibold">当前脚本还没有分镜</p>
          <p className="text-xs text-[var(--text-muted)]">
            点击上方「自动拆分分镜」，系统会根据你的脚本段落自动规划景别、角度、运镜和口播对应关系
          </p>
          <button
            type="button"
            onClick={() => void handleAutoSplit()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg btn-primary text-xs font-semibold"
          >
            <Sparkles className="w-4 h-4" />
            一键自动拆分分镜
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredShots.map((shot) => {
            const realIndex = shots.findIndex((s) => s.id === shot.id);
            const range = timelineRanges.find((r) => r.id === shot.id);
            const isSelected = activeShotId === shot.id;
            const moveInfo = CAMERA_MOVEMENT_GUIDE[shot.cameraMovement];
            const angleInfo = CAMERA_ANGLE_GUIDE[shot.cameraAngle];

            return (
              <article
                key={shot.id}
                draggable
                onDragStart={() => setDragIndex(realIndex)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOn(realIndex)}
                className={`rounded-xl studio-surface overflow-hidden transition-colors ${
                  isSelected ? 'border-[var(--brand-accent)]' : ''
                }`}
              >
                {/* Shot Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[var(--bg-surface-2)]/70 border-b border-[var(--border-subtle)]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <GripVertical className="w-4 h-4 text-[var(--text-muted)] cursor-grab hidden sm:block" />
                    <button
                      type="button"
                      onClick={() =>
                        updateShot(shot.id, {
                          status: shot.status === '已完成' ? '待拍摄' : '已完成',
                        })
                      }
                      className={`p-1 rounded ${
                        shot.status === '已完成'
                          ? 'text-emerald-500'
                          : 'text-[var(--text-muted)] hover:text-emerald-400'
                      }`}
                      title="快速勾选拍摄完成"
                      aria-label="标记镜头完成"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <span className="font-bold text-sm">镜头 #{shot.order}</span>
                    <span className="text-xs font-mono text-[var(--text-muted)]">
                      {range?.start ?? 0}s – {range?.end ?? shot.durationSec}s
                    </span>
                    {shot.sectionTitle && (
                      <span className="px-2 py-0.5 rounded text-[11px] bg-blue-500/15 text-blue-400">
                        {shot.sectionTitle}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <select
                      value={shot.status}
                      onChange={(e) => updateShot(shot.id, { status: e.target.value as ShotStatus })}
                      className={`px-2 py-1 rounded-md border text-xs font-medium ${SHOT_STATUS_BADGE[shot.status]}`}
                      aria-label="镜头拍摄状态"
                    >
                      {SHOT_STATUSES.map((st) => (
                        <option key={st} value={st} className="bg-[#0f172a] text-white">
                          {st}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => moveShot(realIndex, -1)}
                      disabled={realIndex === 0}
                      className="p-1.5 rounded hover:bg-[var(--bg-surface)] disabled:opacity-30"
                      title="上移镜头"
                      aria-label="上移镜头"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveShot(realIndex, 1)}
                      disabled={realIndex === shots.length - 1}
                      className="p-1.5 rounded hover:bg-[var(--bg-surface)] disabled:opacity-30"
                      title="下移镜头"
                      aria-label="下移镜头"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateShot(shot, realIndex)}
                      className="p-1.5 rounded hover:bg-[var(--bg-surface)]"
                      title="复制镜头"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeShot(shot.id)}
                      className="p-1.5 rounded hover:bg-[var(--bg-surface)] hover:text-rose-500"
                      title="删除镜头"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Shot Body */}
                <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Left: Visual Diagram & Camera Specs */}
                  <div className="lg:col-span-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <ShotSizeSvg shotSize={shot.shotSize} className="w-24 h-16" />
                      <div className="flex-1 min-w-0 space-y-1.5 text-xs">
                        <div>
                          <label className="block text-[11px] text-[var(--text-muted)]">景别</label>
                          <select
                            value={shot.shotSize}
                            onChange={(e) =>
                              updateShot(shot.id, { shotSize: e.target.value as ShotSize })
                            }
                            className="w-full mt-0.5 px-2 py-1.5 rounded-md studio-input text-xs"
                          >
                            {SHOT_SIZES.map((sz) => (
                              <option key={sz} value={sz}>
                                {sz}（{SHOT_SIZE_GUIDE[sz].shortLabel}）
                              </option>
                            ))}
                          </select>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                          {SHOT_SIZE_GUIDE[shot.shotSize].framing}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                          拍摄角度
                        </label>
                        <select
                          value={shot.cameraAngle}
                          onChange={(e) =>
                            updateShot(shot.id, { cameraAngle: e.target.value as CameraAngle })
                          }
                          className="w-full px-2 py-1.5 rounded-md studio-input text-xs"
                        >
                          {CAMERA_ANGLES.map((a) => (
                            <option key={a} value={a}>
                              {a}
                            </option>
                          ))}
                        </select>
                        <p className="text-[10px] text-[var(--text-muted)] mt-1 leading-snug">
                          {angleInfo.mood}
                        </p>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                          镜头运动
                        </label>
                        <select
                          value={shot.cameraMovement}
                          onChange={(e) =>
                            updateShot(shot.id, {
                              cameraMovement: e.target.value as CameraMovement,
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-md studio-input text-xs"
                        >
                          {CAMERA_MOVEMENTS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                        <p className="text-[10px] text-[var(--text-muted)] mt-1 leading-snug">
                          {moveInfo.beginnerExplanation}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                          预计时长（秒）
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={180}
                          value={shot.durationSec}
                          onChange={(e) =>
                            updateShot(shot.id, {
                              durationSec: Math.max(1, Number(e.target.value) || 3),
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-md studio-input text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[var(--text-muted)] mb-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          拍摄地点
                        </label>
                        <input
                          type="text"
                          value={shot.location}
                          onChange={(e) => updateShot(shot.id, { location: e.target.value })}
                          placeholder="如：展厅/工厂"
                          className="w-full px-2.5 py-1.5 rounded-md studio-input text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right: Visual, Spoken, Action, Subtitle, Props */}
                  <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                        画面内容（怎么拍）
                      </label>
                      <input
                        type="text"
                        value={shot.visualContent}
                        onChange={(e) => updateShot(shot.id, { visualContent: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-md studio-input text-xs"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                        对应口播内容
                      </label>
                      <textarea
                        rows={2}
                        value={shot.spokenText}
                        onChange={(e) => updateShot(shot.id, { spokenText: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-md studio-input text-xs resize-y"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                        人物动作
                      </label>
                      <input
                        type="text"
                        value={shot.actorAction}
                        onChange={(e) => updateShot(shot.id, { actorAction: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-md studio-input text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                        表情建议
                      </label>
                      <input
                        type="text"
                        value={shot.expressionTip}
                        onChange={(e) => updateShot(shot.id, { expressionTip: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-md studio-input text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                        屏幕花字 / 字幕要点
                      </label>
                      <input
                        type="text"
                        value={shot.screenSubtitle}
                        onChange={(e) => updateShot(shot.id, { screenSubtitle: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-md studio-input text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                        所需道具
                      </label>
                      <input
                        type="text"
                        value={shot.props}
                        onChange={(e) => updateShot(shot.id, { props: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-md studio-input text-xs"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                        补充素材 / 空镜建议（B-Roll）
                      </label>
                      <input
                        type="text"
                        value={shot.bRollNotes}
                        onChange={(e) => updateShot(shot.id, { bRollNotes: e.target.value })}
                        placeholder="如：插入 2 秒工厂车间设备运行空镜"
                        className="w-full px-2.5 py-1.5 rounded-md studio-input text-xs"
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

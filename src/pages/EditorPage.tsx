import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Save,
  Undo2,
  Redo2,
  Copy,
  Eraser,
  Search,
  Download,
  MonitorPlay,
  Clapperboard,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  Clock,
  Type,
  Eye,
  EyeOff,
  Check,
  Sparkles,
  Tag,
  FilePlus2,
} from 'lucide-react';
import {
  PLATFORMS,
  SCRIPT_STATUSES,
  SCRIPT_STYLES,
  type NavTab,
  type Platform,
  type ScriptRecord,
  type ScriptSection,
  type ScriptStatus,
  type ScriptStyle,
  type SectionColor,
} from '../types';
import { INDUSTRY_NAMES } from '../data/industries';
import {
  analyzeScriptDuration,
  createId,
  exportScriptAsMarkdown,
  exportScriptAsTxt,
  formatDuration,
  generateTitleAndCoverCopy,
  getScriptPureText,
  stripNonSpokenCues,
  triggerFileDownload,
} from '../utils/scriptUtils';
import { autoSplitScriptToStoryboard } from '../services/storyboardSplitter';
import { FormattedScriptText } from '../components/FormattedScriptText';

interface EditorPageProps {
  scripts: ScriptRecord[];
  activeScript?: ScriptRecord;
  wordsPerMin: number;
  onChangeWordsPerMin: (wpm: number) => void;
  onSelectScript: (scriptId: string) => void;
  onSaveScript: (script: ScriptRecord) => Promise<void>;
  onCreateNew: () => void;
  onRequestDeleteScript: (script: ScriptRecord) => void;
  onNavigate: (tab: NavTab, scriptId?: string) => void;
  onCopyText: (text: string, label: string) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const SECTION_COLORS: Array<{ id: SectionColor; label: string; border: string; dot: string }> = [
  { id: 'orange', label: '醒目橙', border: 'border-l-orange-500', dot: 'bg-orange-500' },
  { id: 'blue', label: '科技蓝', border: 'border-l-blue-500', dot: 'bg-blue-500' },
  { id: 'rose', label: '痛点红', border: 'border-l-rose-500', dot: 'bg-rose-500' },
  { id: 'emerald', label: '方案绿', border: 'border-l-emerald-500', dot: 'bg-emerald-500' },
  { id: 'indigo', label: '专业靛', border: 'border-l-indigo-500', dot: 'bg-indigo-500' },
  { id: 'slate', label: '沉稳灰', border: 'border-l-slate-400', dot: 'bg-slate-400' },
];

export function EditorPage({
  scripts,
  activeScript,
  wordsPerMin,
  onChangeWordsPerMin,
  onSelectScript,
  onSaveScript,
  onCreateNew,
  onRequestDeleteScript,
  onNavigate,
  onCopyText,
  onToast,
}: EditorPageProps) {
  const [draft, setDraft] = useState<ScriptRecord | undefined>(activeScript);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [history, setHistory] = useState<ScriptRecord[]>([]);
  const [future, setFuture] = useState<ScriptRecord[]>([]);
  const [metaOpen, setMetaOpen] = useState(true);
  const [findOpen, setFindOpen] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [toolPanel, setToolPanel] = useState<'none' | 'duration' | 'titleCover'>('duration');
  const [customHighlightColor, setCustomHighlightColor] = useState('#38bdf8');
  const [tagInput, setTagInput] = useState('');
  const [focusedSectionId, setFocusedSectionId] = useState<string | null>(null);

  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const autoSaveTimerRef = useRef<number | null>(null);

  // Sync when switching scripts externally
  useEffect(() => {
    if (activeScript && activeScript.id !== draft?.id) {
      setDraft(activeScript);
      setHistory([]);
      setFuture([]);
      setSaveState('saved');
    } else if (!activeScript) {
      setDraft(undefined);
    }
  }, [activeScript, draft?.id]);

  // Also refresh if external insertion updated sections of same script
  useEffect(() => {
    if (
      activeScript &&
      draft &&
      activeScript.id === draft.id &&
      activeScript.updatedAt > draft.updatedAt + 1500
    ) {
      setDraft(activeScript);
    }
  }, [activeScript, draft]);

  const scheduleAutoSave = (next: ScriptRecord) => {
    setSaveState('unsaved');
    if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = window.setTimeout(() => {
      setSaveState('saving');
      void onSaveScript(next).then(() => {
        setSaveState('saved');
      });
    }, 600);
  };

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    };
  }, []);

  const updateDraft = (updater: (prev: ScriptRecord) => ScriptRecord, recordUndo = true) => {
    if (!draft) return;
    if (recordUndo) {
      setHistory((h) => [...h.slice(-29), draft]);
      setFuture([]);
    }
    const next = { ...updater(draft), updatedAt: Date.now() };
    setDraft(next);
    scheduleAutoSave(next);
  };

  const handleManualSave = async () => {
    if (!draft) return;
    if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    setSaveState('saving');
    await onSaveScript(draft);
    setSaveState('saved');
    onToast('脚本已手动保存到本地数据库', 'success');
  };

  const handleUndo = () => {
    if (!draft || history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [draft, ...f.slice(0, 29)]);
    setDraft(prev);
    scheduleAutoSave(prev);
  };

  const handleRedo = () => {
    if (!draft || future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h.slice(-29), draft]);
    setDraft(next);
    scheduleAutoSave(next);
  };

  const durationAnalysis = useMemo(() => {
    if (!draft) return null;
    return analyzeScriptDuration(draft.sections, wordsPerMin, draft.estimatedDurationSec);
  }, [draft, wordsPerMin]);

  const titleCoverSuggestions = useMemo(() => {
    if (!draft) return null;
    return generateTitleAndCoverCopy({
      topic: draft.topic || draft.title,
      industry: draft.industry,
      product: draft.productOrService,
      audience: draft.targetAudience,
    });
  }, [draft]);

  const applyInlineMarkup = (
    sectionId: string,
    mode: 'wrap' | 'insert',
    prefix: string,
    suffix = ']'
  ) => {
    if (!draft) return;
    const el = textareaRefs.current[sectionId];
    const section = draft.sections.find((s) => s.id === sectionId);
    if (!section) return;

    const start = el ? el.selectionStart : section.content.length;
    const end = el ? el.selectionEnd : section.content.length;
    const selected = section.content.slice(start, end);

    let replacement = '';
    if (mode === 'insert') {
      replacement = prefix;
    } else {
      const targetWord = selected || '重点词';
      replacement = `${prefix}${targetWord}${suffix}`;
    }

    const updatedContent =
      section.content.slice(0, start) + replacement + section.content.slice(end);

    updateDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId ? { ...s, content: updatedContent } : s
      ),
    }));

    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        const cursor = start + replacement.length;
        el.setSelectionRange(cursor, cursor);
      }
    });
  };

  const handleFindReplaceAll = () => {
    if (!draft || !findText) {
      onToast('请先输入要查找的内容', 'info');
      return;
    }
    let count = 0;
    const nextSections = draft.sections.map((sec) => {
      if (!sec.content.includes(findText)) return sec;
      const parts = sec.content.split(findText);
      count += parts.length - 1;
      return { ...sec, content: parts.join(replaceText) };
    });

    if (count === 0) {
      onToast(`未找到「${findText}」`, 'info');
      return;
    }

    updateDraft((prev) => ({ ...prev, sections: nextSections }));
    onToast(`已替换 ${count} 处「${findText}」`, 'success');
  };

  const handleClearFormatting = () => {
    if (!draft) return;
    updateDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => ({
        ...s,
        content: stripNonSpokenCues(s.content),
      })),
    }));
    onToast('已清除所有高亮与拍摄动作标记，保留纯口播文案', 'success');
  };

  const handleGenerateStoryboardDraft = async () => {
    if (!draft) return;
    const generatedShots = autoSplitScriptToStoryboard(draft, wordsPerMin);
    const updated: ScriptRecord = { ...draft, shots: generatedShots, updatedAt: Date.now() };
    setDraft(updated);
    await onSaveScript(updated);
    onToast(`已自动拆分生成 ${generatedShots.length} 个分镜草稿`, 'success');
    onNavigate('storyboard', updated.id);
  };

  const addSection = () => {
    const newSec: ScriptSection = {
      id: createId('sec'),
      title: `补充段落 ${(draft?.sections.length ?? 0) + 1}`,
      content: '',
      color: 'blue',
      collapsed: false,
    };
    updateDraft((prev) => ({ ...prev, sections: [...prev.sections, newSec] }));
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    if (!draft) return;
    const target = index + delta;
    if (target < 0 || target >= draft.sections.length) return;
    updateDraft((prev) => {
      const arr = [...prev.sections];
      const [item] = arr.splice(index, 1);
      arr.splice(target, 0, item);
      return { ...prev, sections: arr };
    });
  };

  const duplicateSection = (sec: ScriptSection, index: number) => {
    updateDraft((prev) => {
      const arr = [...prev.sections];
      arr.splice(index + 1, 0, {
        ...sec,
        id: createId('sec'),
        title: `${sec.title}（副本）`,
      });
      return { ...prev, sections: arr };
    });
  };

  const deleteSection = (id: string) => {
    if (!draft || draft.sections.length <= 1) {
      onToast('至少保留一个脚本段落', 'info');
      return;
    }
    updateDraft((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== id),
    }));
  };

  if (!draft) {
    return (
      <div className="rounded-xl studio-surface p-10 text-center space-y-3">
        <p className="text-base font-semibold">当前没有正在编辑的脚本</p>
        <p className="text-xs text-[var(--text-muted)]">
          新建一条口播脚本，或从「我的脚本」中选择已有脚本开始编辑
        </p>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg btn-primary text-sm font-medium"
        >
          <FilePlus2 className="w-4 h-4" />
          立即新建口播脚本
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Action & Script Switcher Bar */}
      <section className="rounded-xl studio-surface p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <select
              value={draft.id}
              onChange={(e) => onSelectScript(e.target.value)}
              className="flex-1 min-w-0 max-w-md px-3 py-2 rounded-lg studio-input text-sm font-semibold min-h-[40px]"
              aria-label="切换当前编辑脚本"
            >
              {scripts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}（{s.status}）
                </option>
              ))}
            </select>

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs shrink-0 ${
                saveState === 'saved'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : saveState === 'saving'
                    ? 'bg-blue-500/15 text-blue-400'
                    : 'bg-amber-500/15 text-amber-400'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {saveState === 'saved' ? '已自动保存' : saveState === 'saving' ? '保存中…' : '待保存'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleManualSave()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg btn-secondary text-xs font-medium min-h-[38px]"
            >
              <Save className="w-3.5 h-3.5" />
              保存
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="p-2 rounded-lg btn-secondary disabled:opacity-40 min-h-[38px]"
              title="撤销"
              aria-label="撤销"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              className="p-2 rounded-lg btn-secondary disabled:opacity-40 min-h-[38px]"
              title="重做"
              aria-label="重做"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setFindOpen((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs min-h-[38px] ${
                findOpen ? 'bg-[var(--brand-blue)] text-white' : 'btn-secondary'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              查找替换
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateStoryboardDraft()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg btn-primary text-xs font-medium min-h-[38px]"
            >
              <Clapperboard className="w-3.5 h-3.5" />
              生成分镜草稿
            </button>
            <button
              type="button"
              onClick={async () => {
                await handleManualSave();
                onNavigate('teleprompter', draft.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg btn-accent text-xs font-semibold min-h-[38px]"
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              进入提词模式
            </button>
          </div>
        </div>

        {/* Utility Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-subtle)] text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onCopyText(
                  draft.sections.map((s) => `【${s.title}】\n${s.content}`).join('\n\n'),
                  '完整脚本'
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary"
            >
              <Copy className="w-3.5 h-3.5" />
              复制全文
            </button>
            <button
              type="button"
              onClick={() => onCopyText(getScriptPureText(draft), '纯口播文本')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary"
            >
              <Type className="w-3.5 h-3.5" />
              复制纯口播
            </button>
            <button
              type="button"
              onClick={() => {
                triggerFileDownload(`${draft.title}.txt`, exportScriptAsTxt(draft, false));
                onToast('已导出 TXT 文件', 'success');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary"
            >
              <Download className="w-3.5 h-3.5" />
              导出 TXT
            </button>
            <button
              type="button"
              onClick={() => {
                triggerFileDownload(
                  `${draft.title}.md`,
                  exportScriptAsMarkdown(draft),
                  'text/markdown;charset=utf-8'
                );
                onToast('已导出 Markdown 文件', 'success');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary"
            >
              导出 MD
            </button>
            <button
              type="button"
              onClick={handleClearFormatting}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary"
            >
              <Eraser className="w-3.5 h-3.5" />
              清空格式标记
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md ${
                previewMode ? 'bg-[var(--brand-blue)] text-white' : 'btn-secondary'
              }`}
            >
              {previewMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {previewMode ? '返回编辑' : '高亮预览'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {durationAnalysis && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-surface-2)] font-medium">
                <Clock className="w-3.5 h-3.5 text-[var(--brand-blue)]" />
                {durationAnalysis.totalChars} 字/词 · 约{' '}
                {formatDuration(durationAnalysis.totalEstimatedSec)}
              </span>
            )}
            <button
              type="button"
              onClick={() => onRequestDeleteScript(draft)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-rose-500 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
              删除脚本
            </button>
          </div>
        </div>

        {/* Find & Replace Drawer */}
        {findOpen && (
          <div className="pt-2.5 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={findText}
              onChange={(e) => setFindText(e.target.value)}
              placeholder="查找关键词…"
              className="sm:col-span-4 px-3 py-2 rounded-lg studio-input text-xs min-h-[38px]"
            />
            <input
              type="text"
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              placeholder="替换为…"
              className="sm:col-span-4 px-3 py-2 rounded-lg studio-input text-xs min-h-[38px]"
            />
            <button
              type="button"
              onClick={handleFindReplaceAll}
              className="sm:col-span-4 px-3 py-2 rounded-lg btn-primary text-xs font-medium min-h-[38px]"
            >
              全部替换
            </button>
          </div>
        )}
      </section>

      {/* Main Editor Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left/Center: Metadata + Structured Sections */}
        <div className="xl:col-span-8 space-y-4">
          {/* Script Metadata Card */}
          <section className="rounded-xl studio-surface overflow-hidden">
            <button
              type="button"
              onClick={() => setMetaOpen((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 text-left border-b border-[var(--border-subtle)] hover:bg-[var(--bg-surface-2)]/50"
            >
              <span className="font-semibold text-sm">脚本基本信息</span>
              <span className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                {metaOpen ? '收起' : '展开'}
                {metaOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {metaOpen && (
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs text-[var(--text-muted)] mb-1">脚本标题</label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => updateDraft((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg studio-input text-sm font-medium min-h-[40px]"
                    placeholder="输入清晰有吸引力的视频标题"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">所属行业</label>
                  <select
                    value={draft.industry}
                    onChange={(e) => updateDraft((p) => ({ ...p, industry: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg studio-input text-xs min-h-[40px]"
                  >
                    {INDUSTRY_NAMES.map((ind) => (
                      <option key={ind} value={ind}>
                        {ind}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">发布平台</label>
                  <select
                    value={draft.platform}
                    onChange={(e) =>
                      updateDraft((p) => ({ ...p, platform: e.target.value as Platform }))
                    }
                    className="w-full px-3 py-2 rounded-lg studio-input text-xs min-h-[40px]"
                  >
                    {PLATFORMS.map((pl) => (
                      <option key={pl} value={pl}>
                        {pl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">创作状态</label>
                  <select
                    value={draft.status}
                    onChange={(e) =>
                      updateDraft((p) => ({ ...p, status: e.target.value as ScriptStatus }))
                    }
                    className="w-full px-3 py-2 rounded-lg studio-input text-xs min-h-[40px]"
                  >
                    {SCRIPT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">视频主题</label>
                  <input
                    type="text"
                    value={draft.topic}
                    onChange={(e) => updateDraft((p) => ({ ...p, topic: e.target.value }))}
                    placeholder="如：断桥铝门窗价格差拆解"
                    className="w-full px-3 py-2 rounded-lg studio-input text-xs min-h-[40px]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">目标客户</label>
                  <input
                    type="text"
                    value={draft.targetAudience}
                    onChange={(e) => updateDraft((p) => ({ ...p, targetAudience: e.target.value }))}
                    placeholder="如：刚拿房准备封阳台的业主"
                    className="w-full px-3 py-2 rounded-lg studio-input text-xs min-h-[40px]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">产品或服务</label>
                  <input
                    type="text"
                    value={draft.productOrService}
                    onChange={(e) =>
                      updateDraft((p) => ({ ...p, productOrService: e.target.value }))
                    }
                    placeholder="核心产品或服务名称"
                    className="w-full px-3 py-2 rounded-lg studio-input text-xs min-h-[40px]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">视频目标</label>
                  <input
                    type="text"
                    value={draft.videoGoal}
                    onChange={(e) => updateDraft((p) => ({ ...p, videoGoal: e.target.value }))}
                    placeholder="如：获取留资咨询 / 涨粉种草"
                    className="w-full px-3 py-2 rounded-lg studio-input text-xs min-h-[40px]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    预计视频时长（秒）
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={600}
                    value={draft.estimatedDurationSec}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        estimatedDurationSec: Math.max(10, Number(e.target.value) || 60),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg studio-input text-xs min-h-[40px]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">脚本风格</label>
                  <select
                    value={draft.style}
                    onChange={(e) =>
                      updateDraft((p) => ({ ...p, style: e.target.value as ScriptStyle }))
                    }
                    className="w-full px-3 py-2 rounded-lg studio-input text-xs min-h-[40px]"
                  >
                    {SCRIPT_STYLES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs text-[var(--text-muted)] mb-1">标签与备注</label>
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    {draft.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-surface-2)] text-xs"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              tags: p.tags.filter((t) => t !== tag),
                            }))
                          }
                          className="text-[var(--text-muted)] hover:text-rose-500"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <div className="inline-flex items-center gap-1">
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && tagInput.trim()) {
                            e.preventDefault();
                            const clean = tagInput.trim();
                            if (!draft.tags.includes(clean)) {
                              updateDraft((p) => ({ ...p, tags: [...p.tags, clean] }));
                            }
                            setTagInput('');
                          }
                        }}
                        placeholder="回车添加标签"
                        className="w-28 px-2 py-1 rounded studio-input text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const clean = tagInput.trim();
                          if (clean && !draft.tags.includes(clean)) {
                            updateDraft((p) => ({ ...p, tags: [...p.tags, clean] }));
                          }
                          setTagInput('');
                        }}
                        className="p-1 rounded btn-secondary"
                        aria-label="添加标签"
                      >
                        <Tag className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={draft.notes}
                    onChange={(e) => updateDraft((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="记录场地、道具、服装或客户案例补充说明…"
                    className="w-full px-3 py-2 rounded-lg studio-input text-xs resize-y"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Highlight & Cue Quick Toolbar */}
          <section className="rounded-xl studio-surface p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                重点词高亮 & 拍摄提示标记（选中下方文字后点击，或直接插入光标处）
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--text-muted)]">自定义色:</span>
                <input
                  type="color"
                  value={customHighlightColor}
                  onChange={(e) => setCustomHighlightColor(e.target.value)}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                  aria-label="选择自定义高亮颜色"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { label: '蓝重点', mode: 'wrap' as const, pre: '[蓝:', cls: 'bg-blue-500/15 text-blue-400 border-blue-500/30' },
                { label: '橙重点', mode: 'wrap' as const, pre: '[橙:', cls: 'bg-orange-500/15 text-orange-400 border-orange-500/30' },
                { label: '红强调', mode: 'wrap' as const, pre: '[红:', cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
                { label: '绿提示', mode: 'wrap' as const, pre: '[绿:', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
                { label: '自定义色', mode: 'wrap' as const, pre: `[色${customHighlightColor}:`, cls: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
                { label: '重读', mode: 'wrap' as const, pre: '[重读:', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
                { label: '+ 停顿1s', mode: 'insert' as const, pre: '[停顿:1s]', cls: 'btn-secondary' },
                { label: '+ 微笑', mode: 'insert' as const, pre: '[微笑]', cls: 'btn-secondary' },
                { label: '+ 看镜头', mode: 'insert' as const, pre: '[看镜头]', cls: 'btn-secondary' },
                { label: '+ 手势动作', mode: 'insert' as const, pre: '[手势:比划重点]', cls: 'btn-secondary' },
                { label: '+ 转场提示', mode: 'insert' as const, pre: '[转场:切产品特写]', cls: 'btn-secondary' },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => {
                    const targetId = focusedSectionId ?? draft.sections[0]?.id;
                    if (targetId) applyInlineMarkup(targetId, btn.mode, btn.pre);
                  }}
                  className={`px-2.5 py-1.5 rounded-md border font-medium min-h-[32px] ${btn.cls}`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </section>

          {/* Structured Sections List */}
          <div className="space-y-3">
            {draft.sections.map((section, index) => {
              const colorMeta =
                SECTION_COLORS.find((c) => c.id === section.color) ?? SECTION_COLORS[1];
              const secStats = durationAnalysis?.perSection.find((p) => p.id === section.id);

              return (
                <div
                  key={section.id}
                  className={`rounded-xl studio-surface border-l-4 ${colorMeta.border} overflow-hidden`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[var(--bg-surface-2)]/60 border-b border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                      <span className="text-xs font-mono text-[var(--text-muted)]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <input
                        type="text"
                        value={section.title}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            sections: p.sections.map((s) =>
                              s.id === section.id ? { ...s, title: e.target.value } : s
                            ),
                          }))
                        }
                        className="bg-transparent font-semibold text-sm text-[var(--text-primary)] focus:outline-none border-b border-transparent focus:border-[var(--brand-blue)] flex-1 min-w-0"
                        aria-label="段落名称"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {secStats && (
                        <span className="text-[11px] text-[var(--text-muted)] mr-1">
                          {secStats.chineseChars + secStats.englishWords} 字 · 约{' '}
                          {secStats.estimatedSec}s
                        </span>
                      )}

                      {/* Color picker dots */}
                      <div className="flex items-center gap-1 mr-1">
                        {SECTION_COLORS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                sections: p.sections.map((s) =>
                                  s.id === section.id ? { ...s, color: c.id } : s
                                ),
                              }))
                            }
                            className={`w-3.5 h-3.5 rounded-full ${c.dot} ${
                              section.color === c.id ? 'ring-2 ring-offset-1 ring-white/80' : 'opacity-45'
                            }`}
                            title={c.label}
                            aria-label={`设为${c.label}`}
                          />
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => moveSection(index, -1)}
                        disabled={index === 0}
                        className="p-1.5 rounded hover:bg-[var(--bg-surface)] disabled:opacity-30"
                        title="上移段落"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(index, 1)}
                        disabled={index === draft.sections.length - 1}
                        className="p-1.5 rounded hover:bg-[var(--bg-surface)] disabled:opacity-30"
                        title="下移段落"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateSection(section, index)}
                        className="p-1.5 rounded hover:bg-[var(--bg-surface)]"
                        title="复制段落"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              sections: p.sections.map((s) =>
                                s.id === section.id ? { ...s, collapsed: !s.collapsed } : s
                              ),
                            }),
                            false
                          )
                        }
                        className="p-1.5 rounded hover:bg-[var(--bg-surface)]"
                        title={section.collapsed ? '展开段落' : '折叠段落'}
                      >
                        {section.collapsed ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronUp className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSection(section.id)}
                        className="p-1.5 rounded hover:bg-[var(--bg-surface)] hover:text-rose-500"
                        title="删除段落"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {!section.collapsed && (
                    <div className="p-3.5">
                      {previewMode ? (
                        <div className="text-sm leading-7 whitespace-pre-wrap min-h-[76px]">
                          {section.content.trim() ? (
                            <FormattedScriptText text={section.content} showCues darkBackground />
                          ) : (
                            <span className="text-[var(--text-muted)]">（本段暂无内容）</span>
                          )}
                        </div>
                      ) : (
                        <textarea
                          ref={(el) => {
                            textareaRefs.current[section.id] = el;
                          }}
                          rows={Math.max(3, Math.min(10, Math.ceil(section.content.length / 36) + 1))}
                          value={section.content}
                          onFocus={() => setFocusedSectionId(section.id)}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              sections: p.sections.map((s) =>
                                s.id === section.id ? { ...s, content: e.target.value } : s
                              ),
                            }))
                          }
                          placeholder={`输入「${section.title}」的口播内容… 支持 [重读:关键词]、[停顿:1s]、[看镜头] 等标记`}
                          className="w-full px-3 py-2.5 rounded-lg studio-input text-sm leading-relaxed resize-y"
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={addSection}
              className="w-full py-3 rounded-xl border border-dashed border-[var(--border-strong)] hover:border-[var(--brand-blue)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--brand-blue)] flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              新增脚本段落
            </button>
          </div>
        </div>

        {/* Right Side Tools: Duration Calculator + Title & Cover Copy */}
        <aside className="xl:col-span-4 space-y-4">
          <div className="flex rounded-lg studio-surface p-1 gap-1">
            <button
              type="button"
              onClick={() => setToolPanel('duration')}
              className={`flex-1 py-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 ${
                toolPanel === 'duration'
                  ? 'bg-[var(--brand-blue)] text-white'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              时长测算器
            </button>
            <button
              type="button"
              onClick={() => setToolPanel('titleCover')}
              className={`flex-1 py-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 ${
                toolPanel === 'titleCover'
                  ? 'bg-[var(--brand-blue)] text-white'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              标题与封面文案
            </button>
          </div>

          {/* Duration Calculator */}
          {toolPanel === 'duration' && durationAnalysis && (
            <section className="rounded-xl studio-surface p-4 space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-sm">视频时长测算器</h2>
                  <span className="text-[11px] text-[var(--text-muted)]">本地规则估算值</span>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  <div className="rounded-lg studio-surface-2 p-2.5 text-center">
                    <div className="text-lg font-bold text-[var(--brand-blue)]">
                      {formatDuration(durationAnalysis.totalEstimatedSec)}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">预计总时长</div>
                  </div>
                  <div className="rounded-lg studio-surface-2 p-2.5 text-center">
                    <div className="text-lg font-bold">{durationAnalysis.chineseChars}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">中文字数</div>
                  </div>
                  <div className="rounded-lg studio-surface-2 p-2.5 text-center">
                    <div className="text-lg font-bold">{durationAnalysis.englishWords}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">英文词数</div>
                  </div>
                </div>
              </div>

              {/* Speed slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">每分钟口播语速</span>
                  <span className="font-mono font-semibold">{wordsPerMin} 字/分</span>
                </div>
                <input
                  type="range"
                  min={140}
                  max={320}
                  step={5}
                  value={wordsPerMin}
                  onChange={(e) => onChangeWordsPerMin(Number(e.target.value))}
                  className="w-full accent-[var(--brand-blue)]"
                />
                <div className="flex justify-between gap-1 text-[11px]">
                  {[
                    { label: '慢速 170', v: 170 },
                    { label: '正常 220', v: 220 },
                    { label: '快速 270', v: 270 },
                  ].map((p) => (
                    <button
                      key={p.v}
                      type="button"
                      onClick={() => onChangeWordsPerMin(p.v)}
                      className={`flex-1 py-1 rounded ${
                        wordsPerMin === p.v
                          ? 'bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] font-medium'
                          : 'bg-[var(--bg-surface-2)] text-[var(--text-muted)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Structure breakdown */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-md studio-surface-2 p-2">
                  <div className="text-[var(--text-muted)]">开头预计</div>
                  <div className="font-semibold mt-0.5">{durationAnalysis.openingSec}s</div>
                </div>
                <div className="rounded-md studio-surface-2 p-2">
                  <div className="text-[var(--text-muted)]">正文预计</div>
                  <div className="font-semibold mt-0.5">{durationAnalysis.bodySec}s</div>
                </div>
                <div className="rounded-md studio-surface-2 p-2">
                  <div className="text-[var(--text-muted)]">结尾预计</div>
                  <div className="font-semibold mt-0.5">{durationAnalysis.closingSec}s</div>
                </div>
              </div>

              {/* Per-section bar */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--text-secondary)]">各段落预计时长</div>
                {durationAnalysis.perSection.map((sec) => {
                  const pct =
                    durationAnalysis.totalEstimatedSec > 0
                      ? Math.min(
                          100,
                          Math.round((sec.estimatedSec / durationAnalysis.totalEstimatedSec) * 100)
                        )
                      : 0;
                  return (
                    <div key={sec.id} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="truncate pr-2">{sec.title}</span>
                        <span className="text-[var(--text-muted)] shrink-0">
                          {sec.estimatedSec}s ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--brand-blue)] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Structural rule-based tips */}
              <div className="rounded-lg studio-surface-2 p-3 space-y-1.5">
                <div className="text-xs font-semibold">字数与结构建议（本地规则检测）</div>
                <ul className="space-y-1 text-xs text-[var(--text-secondary)] list-disc pl-4">
                  {durationAnalysis.suggestions.map((tip, i) => (
                    <li key={i} className="leading-relaxed">
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {/* Title & Cover Copy Generator */}
          {toolPanel === 'titleCover' && titleCoverSuggestions && (
            <section className="rounded-xl studio-surface p-4 space-y-4">
              <div>
                <h2 className="font-semibold text-sm">标题与封面文案（本地模板工具）</h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  基于当前脚本的主题、行业与目标客户实时组合，点击即可应用或复制
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  8 种风格视频标题
                </div>
                {titleCoverSuggestions.titles.map((item) => (
                  <div
                    key={item.style}
                    className="rounded-lg studio-surface-2 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/15 text-blue-400">
                        {item.style}
                      </span>
                      <div className="flex items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            updateDraft((p) => ({ ...p, title: item.title }));
                            onToast('已替换为当前脚本标题', 'success');
                          }}
                          className="text-[var(--brand-blue)] hover:underline"
                        >
                          设为标题
                        </button>
                        <button
                          type="button"
                          onClick={() => onCopyText(item.title, `${item.style}标题`)}
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          复制
                        </button>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed">{item.title}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  封面文案与排版预览
                </div>
                {titleCoverSuggestions.covers.map((cov, idx) => (
                  <div key={idx} className="rounded-lg studio-surface-2 p-3 space-y-2.5">
                    {/* Lightweight 9:16 Cover Preview */}
                    <div className="rounded-lg bg-[#0B1324] border border-blue-500/40 p-4 text-center space-y-1.5">
                      <div className="flex justify-center gap-1 flex-wrap">
                        {cov.keywords.map((kw) => (
                          <span
                            key={kw}
                            className="px-1.5 py-0.5 rounded text-[10px] bg-orange-500/20 text-orange-300"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                      <div className="text-base font-extrabold text-white tracking-tight">
                        {cov.mainTitle}
                      </div>
                      <div className="text-xs text-slate-300">{cov.subTitle}</div>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      排版建议：{cov.layoutTip}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onCopyText(
                          `主标题：${cov.mainTitle}\n副标题：${cov.subTitle}\n关键词：${cov.keywords.join(' / ')}`,
                          '封面文案'
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded btn-secondary text-xs"
                    >
                      <Copy className="w-3 h-3" />
                      复制封面文案
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

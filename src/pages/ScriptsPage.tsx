import { useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Star,
  Copy,
  Trash2,
  MonitorPlay,
  Edit3,
  Clapperboard,
  Download,
  Upload,
  BookmarkCheck,
  CheckSquare,
  Square,
  FileText,
} from 'lucide-react';
import {
  PLATFORMS,
  SCRIPT_STATUSES,
  type NavTab,
  type Platform,
  type ScriptRecord,
  type ScriptStatus,
} from '../types';
import { INDUSTRY_NAMES } from '../data/industries';
import {
  analyzeScriptDuration,
  createId,
  exportScriptAsMarkdown,
  exportScriptAsTxt,
  formatDuration,
  formatRelativeTime,
  triggerFileDownload,
} from '../utils/scriptUtils';

interface ScriptsPageProps {
  scripts: ScriptRecord[];
  wordsPerMin: number;
  onNavigate: (tab: NavTab, scriptId?: string) => void;
  onCreateNew: () => void;
  onSaveScript: (script: ScriptRecord) => Promise<void>;
  onDuplicateScript: (script: ScriptRecord) => void;
  onRequestDeleteScript: (script: ScriptRecord) => void;
  onRequestBatchDelete: (ids: string[]) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export function ScriptsPage({
  scripts,
  wordsPerMin,
  onNavigate,
  onCreateNew,
  onSaveScript,
  onDuplicateScript,
  onRequestDeleteScript,
  onRequestBatchDelete,
  onToast,
}: ScriptsPageProps) {
  const [query, setQuery] = useState('');
  const [industryFilter, setIndustryFilter] = useState('全部');
  const [platformFilter, setPlatformFilter] = useState<'全部' | Platform>('全部');
  const [statusFilter, setStatusFilter] = useState<'全部' | ScriptStatus>('全部');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyTemplates, setOnlyTemplates] = useState(false);
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'duration' | 'title'>('updated');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = scripts.filter((s) => {
      if (industryFilter !== '全部' && s.industry !== industryFilter) return false;
      if (platformFilter !== '全部' && s.platform !== platformFilter) return false;
      if (statusFilter !== '全部' && s.status !== statusFilter) return false;
      if (onlyFavorites && !s.isFavorite) return false;
      if (onlyTemplates && !s.isPersonalTemplate) return false;
      if (!q) return true;
      const haystack = [
        s.title,
        s.industry,
        s.topic,
        s.productOrService,
        s.tags.join(' '),
        s.sections.map((sec) => sec.content).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    return list.sort((a, b) => {
      if (sortBy === 'updated') return b.updatedAt - a.updatedAt;
      if (sortBy === 'created') return b.createdAt - a.createdAt;
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'zh-CN');
      const da = analyzeScriptDuration(a.sections, wordsPerMin).totalEstimatedSec;
      const db = analyzeScriptDuration(b.sections, wordsPerMin).totalEstimatedSec;
      return db - da;
    });
  }, [
    scripts,
    query,
    industryFilter,
    platformFilter,
    statusFilter,
    onlyFavorites,
    onlyTemplates,
    sortBy,
    wordsPerMin,
  ]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((s) => s.id));
    }
  };

  const handleBatchStatus = async (status: ScriptStatus) => {
    const targets = scripts.filter((s) => selectedIds.includes(s.id));
    for (const s of targets) {
      await onSaveScript({ ...s, status });
    }
    onToast(`已将 ${targets.length} 条脚本状态更新为「${status}」`, 'success');
    setSelectedIds([]);
  };

  const handleImportSingleJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ScriptRecord>;
      if (!parsed.title || !Array.isArray(parsed.sections)) {
        onToast('导入失败：文件不是有效的口播脚本 JSON 格式。', 'error');
        return;
      }
      const imported: ScriptRecord = {
        ...parsed,
        id: createId('script'),
        title: `${parsed.title}（导入）`,
        industry: parsed.industry || '通用行业',
        platform: parsed.platform || '抖音',
        topic: parsed.topic || '',
        targetAudience: parsed.targetAudience || '',
        productOrService: parsed.productOrService || '',
        videoGoal: parsed.videoGoal || '',
        estimatedDurationSec: parsed.estimatedDurationSec || 60,
        style: parsed.style || '专业讲解',
        notes: parsed.notes || '',
        status: parsed.status || '创作中',
        tags: Array.isArray(parsed.tags) ? parsed.tags : [],
        isFavorite: Boolean(parsed.isFavorite),
        sections: parsed.sections,
        shots: Array.isArray(parsed.shots) ? parsed.shots : [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await onSaveScript(imported);
      onToast(`已成功导入脚本「${imported.title}」`, 'success');
    } catch {
      onToast('导入失败：JSON 文件解析出错，请检查文件内容。', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">我的脚本管理库</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            共 {scripts.length} 条本地脚本 · 支持筛选、收藏、个人模板归档、批量管理与导入导出
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportSingleJson(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg btn-secondary text-xs font-medium min-h-[40px]"
          >
            <Upload className="w-4 h-4" />
            导入单条脚本
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg btn-primary text-xs font-semibold min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            新建脚本
          </button>
        </div>
      </div>

      {/* Filters */}
      <section className="rounded-xl studio-surface p-3.5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索标题、行业、正文内容或标签…"
              className="w-full pl-9 pr-3 py-2 rounded-lg studio-input text-sm min-h-[40px]"
            />
          </div>

          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className="md:col-span-2 px-2.5 py-2 rounded-lg studio-input text-xs min-h-[40px]"
            aria-label="按行业筛选"
          >
            <option value="全部">全部行业</option>
            {INDUSTRY_NAMES.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as '全部' | Platform)}
            className="md:col-span-2 px-2.5 py-2 rounded-lg studio-input text-xs min-h-[40px]"
            aria-label="按平台筛选"
          >
            <option value="全部">全部平台</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '全部' | ScriptStatus)}
            className="md:col-span-2 px-2.5 py-2 rounded-lg studio-input text-xs min-h-[40px]"
            aria-label="按状态筛选"
          >
            <option value="全部">全部状态</option>
            {SCRIPT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="md:col-span-2 px-2.5 py-2 rounded-lg studio-input text-xs min-h-[40px]"
            aria-label="排序方式"
          >
            <option value="updated">按最近编辑</option>
            <option value="created">按创建时间</option>
            <option value="duration">按预计时长</option>
            <option value="title">按标题排序</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md btn-secondary text-xs"
            >
              {selectedIds.length === filtered.length && filtered.length > 0 ? (
                <CheckSquare className="w-3.5 h-3.5 text-[var(--brand-blue)]" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
              全选 ({selectedIds.length}/{filtered.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyFavorites((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border ${
                onlyFavorites
                  ? 'border-amber-500 bg-amber-500/15 text-amber-400'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              仅看收藏
            </button>
            <button
              type="button"
              onClick={() => setOnlyTemplates((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border ${
                onlyTemplates
                  ? 'border-blue-500 bg-blue-500/15 text-blue-400'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              个人模板
            </button>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    void handleBatchStatus(e.target.value as ScriptStatus);
                    e.target.value = '';
                  }
                }}
                className="px-2.5 py-1.5 rounded-md studio-input text-xs"
                aria-label="批量修改状态"
              >
                <option value="">批量修改状态…</option>
                {SCRIPT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    设为「{st}」
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  onRequestBatchDelete(selectedIds);
                  setSelectedIds([]);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-600 text-white text-xs font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" />
                批量删除 ({selectedIds.length})
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Script Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-xl studio-surface py-14 px-4 text-center">
          <FileText className="w-9 h-9 text-[var(--text-muted)] mx-auto mb-2" />
          <p className="text-sm font-medium">没有匹配当前筛选条件的脚本</p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            尝试清空搜索词或放宽筛选条件，或直接新建一条脚本
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((script) => {
            const checked = selectedIds.includes(script.id);
            const metrics = analyzeScriptDuration(script.sections, wordsPerMin);

            return (
              <article
                key={script.id}
                className={`rounded-xl studio-surface p-4 flex flex-col justify-between transition-colors ${
                  checked ? 'border-[var(--brand-blue)]' : ''
                }`}
              >
                <div>
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSelect(script.id)}
                      className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--brand-blue)]"
                      aria-label={`选择 ${script.title}`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-[var(--brand-blue)]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onNavigate('editor', script.id)}
                          className="font-semibold text-sm text-left hover:text-[var(--brand-blue)]"
                        >
                          {script.title}
                        </button>
                        {script.isPersonalTemplate && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-500/15 text-blue-400">
                            个人模板
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)] mt-1.5">
                        <span>{script.industry}</span>
                        <span>·</span>
                        <span>{script.platform}</span>
                        <span>·</span>
                        <span>{script.status}</span>
                        <span>·</span>
                        <span>约 {formatDuration(metrics.totalEstimatedSec)}</span>
                        <span>·</span>
                        <span>{metrics.totalChars} 字</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void onSaveScript({ ...script, isFavorite: !script.isFavorite })
                      }
                      className={`p-1.5 rounded-md ${
                        script.isFavorite
                          ? 'text-amber-400'
                          : 'text-[var(--text-muted)] hover:text-amber-400'
                      }`}
                      title="收藏脚本"
                      aria-label="收藏脚本"
                    >
                      <Star className={`w-4 h-4 ${script.isFavorite ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>

                  {script.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2.5 pl-6">
                      {script.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded text-[11px] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onNavigate('editor', script.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-primary text-xs font-medium min-h-[34px]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      编辑
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('teleprompter', script.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-accent text-xs font-medium min-h-[34px]"
                    >
                      <MonitorPlay className="w-3.5 h-3.5" />
                      提词
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('storyboard', script.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary text-xs min-h-[34px]"
                    >
                      <Clapperboard className="w-3.5 h-3.5" />
                      分镜
                    </button>
                  </div>

                  <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                    <span className="hidden sm:inline mr-1">
                      {formatRelativeTime(script.updatedAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveScript({
                          ...script,
                          isPersonalTemplate: !script.isPersonalTemplate,
                        }).then(() =>
                          onToast(
                            script.isPersonalTemplate ? '已取消个人模板标记' : '已存为个人模板',
                            'info'
                          )
                        )
                      }
                      className="p-1.5 rounded hover:bg-[var(--bg-surface-2)]"
                      title="存为/取消个人模板"
                    >
                      <BookmarkCheck
                        className={`w-3.5 h-3.5 ${script.isPersonalTemplate ? 'text-blue-400' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerFileDownload(
                          `${script.title}.txt`,
                          exportScriptAsTxt(script, false)
                        );
                        onToast('已导出纯文本 TXT', 'success');
                      }}
                      className="p-1.5 rounded hover:bg-[var(--bg-surface-2)]"
                      title="导出 TXT"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerFileDownload(
                          `${script.title}.md`,
                          exportScriptAsMarkdown(script),
                          'text/markdown;charset=utf-8'
                        );
                        onToast('已导出 Markdown', 'success');
                      }}
                      className="px-1.5 py-1 rounded hover:bg-[var(--bg-surface-2)] text-[11px] font-mono"
                      title="导出 Markdown"
                    >
                      MD
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerFileDownload(
                          `${script.title}.json`,
                          JSON.stringify(script, null, 2),
                          'application/json'
                        );
                        onToast('已导出单条脚本 JSON', 'success');
                      }}
                      className="px-1.5 py-1 rounded hover:bg-[var(--bg-surface-2)] text-[11px] font-mono"
                      title="导出 JSON"
                    >
                      JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateScript(script)}
                      className="p-1.5 rounded hover:bg-[var(--bg-surface-2)]"
                      title="复制脚本"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteScript(script)}
                      className="p-1.5 rounded hover:bg-[var(--bg-surface-2)] hover:text-rose-500"
                      title="删除脚本"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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

import { useMemo, useState } from 'react';
import {
  Search,
  Star,
  Copy,
  FilePlus2,
  CornerDownRight,
  Shuffle,
  BookOpen,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import {
  CLOSING_CATEGORIES,
  HOOK_TYPES,
  PAIN_DIMENSIONS,
  TEMPLATE_CATEGORIES,
  type ClosingCategory,
  type FavoriteInspiration,
  type HookType,
  type PainDimension,
  type ScriptRecord,
  type ScriptTemplateItem,
  type TemplateCategory,
} from '../types';
import { INDUSTRY_NAMES } from '../data/industries';
import { HOOKS } from '../data/hooks';
import { PAIN_POINTS } from '../data/painPoints';
import { CLOSINGS } from '../data/closings';
import { SCRIPT_TEMPLATES } from '../data/templates';
import { DEMO_CASES } from '../data/cases';
import { formatDuration } from '../utils/scriptUtils';

type LibraryTab = 'hooks' | 'pains' | 'closings' | 'templates' | 'cases';

interface LibraryPageProps {
  favorites: FavoriteInspiration[];
  activeScript?: ScriptRecord;
  onToggleFavorite: (kind: FavoriteInspiration['kind'], itemId: string) => void;
  onCopyText: (text: string, label: string) => void;
  onInsertIntoActiveScript: (sectionTitle: string, text: string) => void;
  onCreateScriptFromSnippet: (params: {
    title: string;
    industry: string;
    sectionTitle: string;
    content: string;
  }) => void;
  onCreateScriptFromTemplate: (template: ScriptTemplateItem) => void;
  onOpenDemoCase: (demoCase: ScriptRecord) => void;
}

export function LibraryPage({
  favorites,
  activeScript,
  onToggleFavorite,
  onCopyText,
  onInsertIntoActiveScript,
  onCreateScriptFromSnippet,
  onCreateScriptFromTemplate,
  onOpenDemoCase,
}: LibraryPageProps) {
  const [tab, setTab] = useState<LibraryTab>('hooks');
  const [query, setQuery] = useState('');
  const [industry, setIndustry] = useState('全部');
  const [hookType, setHookType] = useState<'全部' | HookType>('全部');
  const [painDim, setPainDim] = useState<'全部' | PainDimension>('全部');
  const [closingCat, setClosingCat] = useState<'全部' | ClosingCategory>('全部');
  const [templateCat, setTemplateCat] = useState<'全部' | TemplateCategory>('全部');
  const [onlyFav, setOnlyFav] = useState(false);
  const [visibleCount, setVisibleCount] = useState(30);
  const [randomHighlightId, setRandomHighlightId] = useState<string | null>(null);

  const favSet = useMemo(() => new Set(favorites.map((f) => `${f.kind}:${f.itemId}`)), [favorites]);

  const filteredHooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HOOKS.filter((h) => {
      if (industry !== '全部' && h.industry !== industry) return false;
      if (hookType !== '全部' && h.type !== hookType) return false;
      if (onlyFav && !favSet.has(`hook:${h.id}`)) return false;
      if (!q) return true;
      return `${h.content} ${h.industry} ${h.type} ${h.tip ?? ''}`.toLowerCase().includes(q);
    });
  }, [query, industry, hookType, onlyFav, favSet]);

  const filteredPains = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PAIN_POINTS.filter((p) => {
      if (industry !== '全部' && p.industry !== industry) return false;
      if (painDim !== '全部' && p.dimension !== painDim) return false;
      if (onlyFav && !favSet.has(`pain:${p.id}`)) return false;
      if (!q) return true;
      return `${p.content} ${p.industry} ${p.dimension} ${p.angle}`.toLowerCase().includes(q);
    });
  }, [query, industry, painDim, onlyFav, favSet]);

  const filteredClosings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CLOSINGS.filter((c) => {
      if (closingCat !== '全部' && c.category !== closingCat) return false;
      if (onlyFav && !favSet.has(`closing:${c.id}`)) return false;
      if (!q) return true;
      return `${c.content} ${c.category} ${c.scenario}`.toLowerCase().includes(q);
    });
  }, [query, closingCat, onlyFav, favSet]);

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SCRIPT_TEMPLATES.filter((t) => {
      if (industry !== '全部' && t.industry !== industry) return false;
      if (templateCat !== '全部' && t.category !== templateCat) return false;
      if (onlyFav && !favSet.has(`template:${t.id}`)) return false;
      if (!q) return true;
      return `${t.title} ${t.industry} ${t.category} ${t.summary}`.toLowerCase().includes(q);
    });
  }, [query, industry, templateCat, onlyFav, favSet]);

  const handleRandomPick = () => {
    let pool: string[] = [];
    if (tab === 'hooks') pool = filteredHooks.map((x) => x.id);
    else if (tab === 'pains') pool = filteredPains.map((x) => x.id);
    else if (tab === 'closings') pool = filteredClosings.map((x) => x.id);
    else if (tab === 'templates') pool = filteredTemplates.map((x) => x.id);
    if (pool.length === 0) return;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setRandomHighlightId(picked);
  };

  const tabMeta: Array<{ id: LibraryTab; label: string; count: number }> = [
    { id: 'hooks', label: '黄金三秒开头', count: HOOKS.length },
    { id: 'pains', label: '行业痛点切入', count: PAIN_POINTS.length },
    { id: 'closings', label: '合规结尾话术', count: CLOSINGS.length },
    { id: 'templates', label: '完整脚本模板', count: SCRIPT_TEMPLATES.length },
    { id: 'cases', label: '行业完整案例', count: DEMO_CASES.length },
  ];

  const randomBannerItem = useMemo(() => {
    if (!randomHighlightId) return null;
    if (tab === 'hooks') return HOOKS.find((x) => x.id === randomHighlightId);
    if (tab === 'pains') return PAIN_POINTS.find((x) => x.id === randomHighlightId);
    if (tab === 'closings') return CLOSINGS.find((x) => x.id === randomHighlightId);
    if (tab === 'templates') return SCRIPT_TEMPLATES.find((x) => x.id === randomHighlightId);
    return null;
  }, [randomHighlightId, tab]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">脚本灵感素材库</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            全本地内置 {HOOKS.length} 条黄金三秒、{PAIN_POINTS.length} 条行业痛点、{CLOSINGS.length}{' '}
            条结尾话术、{SCRIPT_TEMPLATES.length} 套完整模板 · 覆盖 {INDUSTRY_NAMES.length} 个行业
          </p>
        </div>

        {tab !== 'cases' && (
          <button
            type="button"
            onClick={handleRandomPick}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg btn-accent text-xs font-semibold min-h-[40px]"
          >
            <Shuffle className="w-4 h-4" />
            随机推荐一条
          </button>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabMeta.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              setVisibleCount(30);
              setRandomHighlightId(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium shrink-0 transition-colors min-h-[40px] ${
              tab === item.id
                ? 'bg-[var(--brand-blue)] text-white'
                : 'studio-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {item.label}
            <span className="ml-1.5 opacity-80">({item.count})</span>
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      {tab !== 'cases' && (
        <section className="rounded-xl studio-surface p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="输入关键词快速筛选素材…"
              className="w-full pl-9 pr-3 py-2 rounded-lg studio-input text-sm min-h-[40px]"
            />
          </div>

          {(tab === 'hooks' || tab === 'pains' || tab === 'templates') && (
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="lg:col-span-3 px-2.5 py-2 rounded-lg studio-input text-xs min-h-[40px]"
              aria-label="筛选行业"
            >
              <option value="全部">全部 36 个行业</option>
              {INDUSTRY_NAMES.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
          )}

          {tab === 'hooks' && (
            <select
              value={hookType}
              onChange={(e) => setHookType(e.target.value as '全部' | HookType)}
              className="lg:col-span-3 px-2.5 py-2 rounded-lg studio-input text-xs min-h-[40px]"
              aria-label="筛选开头类型"
            >
              <option value="全部">全部 15 种开头类型</option>
              {HOOK_TYPES.map((ht) => (
                <option key={ht} value={ht}>
                  {ht}
                </option>
              ))}
            </select>
          )}

          {tab === 'pains' && (
            <select
              value={painDim}
              onChange={(e) => setPainDim(e.target.value as '全部' | PainDimension)}
              className="lg:col-span-3 px-2.5 py-2 rounded-lg studio-input text-xs min-h-[40px]"
              aria-label="筛选痛点维度"
            >
              <option value="全部">全部 8 种客户顾虑</option>
              {PAIN_DIMENSIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}

          {tab === 'closings' && (
            <select
              value={closingCat}
              onChange={(e) => setClosingCat(e.target.value as '全部' | ClosingCategory)}
              className="lg:col-span-4 px-2.5 py-2 rounded-lg studio-input text-xs min-h-[40px]"
              aria-label="筛选结尾类型"
            >
              <option value="全部">全部 11 种结尾引导</option>
              {CLOSING_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}

          {tab === 'templates' && (
            <select
              value={templateCat}
              onChange={(e) => setTemplateCat(e.target.value as '全部' | TemplateCategory)}
              className="lg:col-span-3 px-2.5 py-2 rounded-lg studio-input text-xs min-h-[40px]"
              aria-label="筛选模板类型"
            >
              <option value="全部">全部 15 类脚本模板</option>
              {TEMPLATE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setOnlyFav((v) => !v)}
            className={`lg:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border min-h-[40px] ${
              onlyFav
                ? 'border-amber-500 bg-amber-500/15 text-amber-400'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${onlyFav ? 'fill-amber-400' : ''}`} />
            仅看收藏
          </button>
        </section>
      )}

      {/* Random Highlight Banner */}
      {randomBannerItem && (
        <div className="rounded-xl border border-orange-500/50 bg-orange-500/10 p-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-400">
              <Sparkles className="w-3.5 h-3.5" />
              随机推荐灵感
            </span>
            <button
              type="button"
              onClick={handleRandomPick}
              className="text-xs text-orange-400 hover:underline"
            >
              再抽一条
            </button>
          </div>
          {'content' in randomBannerItem ? (
            <p className="text-sm font-medium leading-relaxed">{randomBannerItem.content}</p>
          ) : (
            <p className="text-sm font-medium leading-relaxed">
              {randomBannerItem.title} — {randomBannerItem.summary}
            </p>
          )}
        </div>
      )}

      {/* Current active script indicator */}
      {activeScript && tab !== 'cases' && (
        <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          当前「插入脚本」目标：
          <span className="font-medium text-[var(--text-primary)]">{activeScript.title}</span>
        </div>
      )}

      {/* HOOKS */}
      {tab === 'hooks' && (
        <div className="space-y-3">
          <div className="text-xs text-[var(--text-muted)]">
            共筛选出 {filteredHooks.length} 条黄金三秒开头
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredHooks.slice(0, visibleCount).map((item) => {
              const isFav = favSet.has(`hook:${item.id}`);
              return (
                <div
                  key={item.id}
                  className="rounded-xl studio-surface p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-orange-500/15 text-orange-400">
                          {item.type}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[11px] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]">
                          {item.industry}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite('hook', item.id)}
                        className="p-1 text-[var(--text-muted)] hover:text-amber-400"
                        aria-label="收藏开头"
                      >
                        <Star className={`w-4 h-4 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                    </div>
                    <p className="text-sm font-medium leading-relaxed">「{item.content}」</p>
                    {item.tip && (
                      <p className="text-xs text-[var(--text-muted)] mt-2">口播提示：{item.tip}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => onCopyText(item.content, '开头句')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary text-xs min-h-[34px]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      复制
                    </button>
                    <button
                      type="button"
                      onClick={() => onInsertIntoActiveScript('黄金三秒开头', item.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary text-xs min-h-[34px]"
                    >
                      <CornerDownRight className="w-3.5 h-3.5" />
                      插入当前脚本
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onCreateScriptFromSnippet({
                          title: `${item.industry}｜${item.content.slice(0, 14)}`,
                          industry: item.industry,
                          sectionTitle: '黄金三秒开头',
                          content: item.content,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-primary text-xs min-h-[34px]"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      创建新脚本
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {filteredHooks.length > visibleCount && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 40)}
                className="px-5 py-2.5 rounded-lg btn-secondary text-xs font-medium"
              >
                加载更多（剩余 {filteredHooks.length - visibleCount} 条）
              </button>
            </div>
          )}
        </div>
      )}

      {/* PAIN POINTS */}
      {tab === 'pains' && (
        <div className="space-y-3">
          <div className="text-xs text-[var(--text-muted)]">
            共筛选出 {filteredPains.length} 条行业场景痛点
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredPains.slice(0, visibleCount).map((item) => {
              const isFav = favSet.has(`pain:${item.id}`);
              return (
                <div
                  key={item.id}
                  className="rounded-xl studio-surface p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-rose-500/15 text-rose-400">
                          {item.dimension}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[11px] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]">
                          {item.industry}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite('pain', item.id)}
                        className="p-1 text-[var(--text-muted)] hover:text-amber-400"
                        aria-label="收藏痛点"
                      >
                        <Star className={`w-4 h-4 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                    </div>
                    <p className="text-sm font-medium leading-relaxed">{item.content}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-2">
                      信任切入建议：{item.angle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => onCopyText(item.content, '痛点素材')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary text-xs min-h-[34px]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      复制
                    </button>
                    <button
                      type="button"
                      onClick={() => onInsertIntoActiveScript('客户痛点', item.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary text-xs min-h-[34px]"
                    >
                      <CornerDownRight className="w-3.5 h-3.5" />
                      插入当前脚本
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onCreateScriptFromSnippet({
                          title: `${item.industry}｜解决${item.dimension}`,
                          industry: item.industry,
                          sectionTitle: '客户痛点',
                          content: item.content,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-primary text-xs min-h-[34px]"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      创建新脚本
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {filteredPains.length > visibleCount && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 40)}
                className="px-5 py-2.5 rounded-lg btn-secondary text-xs font-medium"
              >
                加载更多（剩余 {filteredPains.length - visibleCount} 条）
              </button>
            </div>
          )}
        </div>
      )}

      {/* CLOSINGS */}
      {tab === 'closings' && (
        <div className="space-y-3">
          <div className="text-xs text-[var(--text-muted)]">
            共筛选出 {filteredClosings.length} 条合规结尾引导话术
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredClosings.slice(0, visibleCount).map((item) => {
              const isFav = favSet.has(`closing:${item.id}`);
              return (
                <div
                  key={item.id}
                  className="rounded-xl studio-surface p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-500/15 text-emerald-400">
                        {item.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite('closing', item.id)}
                        className="p-1 text-[var(--text-muted)] hover:text-amber-400"
                        aria-label="收藏结尾"
                      >
                        <Star className={`w-4 h-4 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                    </div>
                    <p className="text-sm font-medium leading-relaxed">{item.content}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-2">
                      适用场景：{item.scenario}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => onCopyText(item.content, '结尾话术')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary text-xs min-h-[34px]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      复制
                    </button>
                    <button
                      type="button"
                      onClick={() => onInsertIntoActiveScript('结尾行动引导', item.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-primary text-xs min-h-[34px]"
                    >
                      <CornerDownRight className="w-3.5 h-3.5" />
                      插入当前脚本结尾
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {filteredClosings.length > visibleCount && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 40)}
                className="px-5 py-2.5 rounded-lg btn-secondary text-xs font-medium"
              >
                加载更多（剩余 {filteredClosings.length - visibleCount} 条）
              </button>
            </div>
          )}
        </div>
      )}

      {/* TEMPLATES */}
      {tab === 'templates' && (
        <div className="space-y-3">
          <div className="text-xs text-[var(--text-muted)]">
            共筛选出 {filteredTemplates.length} 套完整多段落口播脚本模板
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredTemplates.slice(0, visibleCount).map((tpl) => {
              const isFav = favSet.has(`template:${tpl.id}`);
              return (
                <div
                  key={tpl.id}
                  className="rounded-xl studio-surface p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-blue-500/15 text-blue-400">
                            {tpl.category}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[11px] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]">
                            {tpl.industry}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {tpl.style} · 约 {formatDuration(tpl.durationSec)}
                          </span>
                        </div>
                        <h3 className="font-semibold text-sm">{tpl.title}</h3>
                        <p className="text-xs text-[var(--text-muted)] mt-1">{tpl.summary}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite('template', tpl.id)}
                        className="p-1 text-[var(--text-muted)] hover:text-amber-400 shrink-0"
                        aria-label="收藏模板"
                      >
                        <Star className={`w-4 h-4 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                    </div>

                    <div className="mt-3 space-y-1.5 bg-[var(--bg-surface-2)] rounded-lg p-3 max-h-48 overflow-y-auto text-xs">
                      {tpl.sections.map((sec, idx) => (
                        <div key={idx}>
                          <span className="font-semibold text-[var(--brand-blue)]">
                            【{sec.title}】
                          </span>
                          <span className="text-[var(--text-secondary)]">{sec.content}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2.5 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => onCreateScriptFromTemplate(tpl)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg btn-primary text-xs font-medium min-h-[36px]"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      套用模板创建脚本
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onCopyText(
                          tpl.sections.map((s) => `【${s.title}】\n${s.content}`).join('\n\n'),
                          '模板全文'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg btn-secondary text-xs min-h-[36px]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      复制全文
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {filteredTemplates.length > visibleCount && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 30)}
                className="px-5 py-2.5 rounded-lg btn-secondary text-xs font-medium"
              >
                加载更多（剩余 {filteredTemplates.length - visibleCount} 套）
              </button>
            </div>
          )}
        </div>
      )}

      {/* COMPLETE DEMO CASES */}
      {tab === 'cases' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {DEMO_CASES.map((demo) => (
            <div key={demo.id} className="rounded-xl studio-surface p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-orange-500/15 text-orange-400">
                    完整行业演示项目
                  </span>
                  <span className="px-2 py-0.5 rounded text-[11px] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]">
                    {demo.industry}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {demo.sections.length} 段脚本 · {demo.shots.length} 个分镜 · 约{' '}
                    {formatDuration(demo.estimatedDurationSec)}
                  </span>
                </div>
                <h3 className="font-bold text-base">{demo.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1.5">
                  目标客户：{demo.targetAudience} ｜ 风格：{demo.style}
                </p>
                {demo.shootingTips && (
                  <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
                    拍摄建议：{demo.shootingTips}
                  </p>
                )}
                {demo.subtitleTips && (
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                    字幕建议：{demo.subtitleTips}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => onOpenDemoCase(demo)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg btn-primary text-xs font-medium min-h-[38px]"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  在工作台打开完整脚本与分镜
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

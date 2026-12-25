import { useMemo, useState } from 'react';
import {
  MonitorPlay,
  FilePlus2,
  Clapperboard,
  Lightbulb,
  Copy,
  Trash2,
  Edit3,
  RefreshCw,
  Clock,
  FileText,
  Sparkles,
  CheckCircle2,
  Film,
  Layers,
  ArrowRight,
} from 'lucide-react';
import type { NavTab, ScriptRecord } from '../types';
import { HOOKS } from '../data/hooks';
import { PAIN_POINTS } from '../data/painPoints';
import { CLOSINGS } from '../data/closings';
import { SHOOTING_TIPS_LIBRARY } from '../data/shootingKnowledge';
import {
  analyzeScriptDuration,
  formatDuration,
  formatRelativeTime,
} from '../utils/scriptUtils';

interface DashboardPageProps {
  scripts: ScriptRecord[];
  wordsPerMin: number;
  onNavigate: (tab: NavTab, scriptId?: string) => void;
  onCreateNewScript: (initialHook?: string, industry?: string) => void;
  onDuplicateScript: (script: ScriptRecord) => void;
  onRequestDeleteScript: (script: ScriptRecord) => void;
  onCopyText: (text: string, label: string) => void;
}

const STATUS_BADGE: Record<string, string> = {
  灵感: 'bg-slate-500/15 text-slate-400',
  创作中: 'bg-blue-500/15 text-blue-400',
  待拍摄: 'bg-orange-500/15 text-orange-400',
  拍摄中: 'bg-amber-500/15 text-amber-400',
  已拍摄: 'bg-emerald-500/15 text-emerald-400',
  已发布: 'bg-indigo-500/15 text-indigo-400',
  已归档: 'bg-slate-600/20 text-slate-400',
};

export function DashboardPage({
  scripts,
  wordsPerMin,
  onNavigate,
  onCreateNewScript,
  onDuplicateScript,
  onRequestDeleteScript,
  onCopyText,
}: DashboardPageProps) {
  const [seed, setSeed] = useState(() => Math.floor(Date.now() / 86_400_000));

  const stats = useMemo(() => {
    const total = scripts.length;
    const readyToShoot = scripts.filter((s) => s.status === '待拍摄' || s.status === '拍摄中').length;
    const shotDone = scripts.filter((s) => s.status === '已拍摄' || s.status === '已发布').length;
    const scriptReady = scripts.filter(
      (s) => s.status !== '灵感' && s.status !== '创作中'
    ).length;
    return { total, scriptReady, readyToShoot, shotDone };
  }, [scripts]);

  const recentScripts = useMemo(() => scripts.slice(0, 6), [scripts]);
  const primaryScript = recentScripts[0];

  const dailyInspiration = useMemo(() => {
    const hook = HOOKS[seed % HOOKS.length];
    const pain = PAIN_POINTS[(seed * 3 + 7) % PAIN_POINTS.length];
    const closing = CLOSINGS[(seed * 5 + 11) % CLOSINGS.length];
    const tip = SHOOTING_TIPS_LIBRARY[(seed * 7 + 3) % SHOOTING_TIPS_LIBRARY.length];
    return { hook, pain, closing, tip };
  }, [seed]);

  const workflowSteps = [
    { label: '选题灵感', tab: 'library' as NavTab },
    { label: '脚本创作', tab: 'editor' as NavTab },
    { label: '分镜设计', tab: 'storyboard' as NavTab },
    { label: '口播排练', tab: 'rehearsal' as NavTab },
    { label: '专业提词', tab: 'teleprompter' as NavTab },
    { label: '实拍录制', tab: 'shooting' as NavTab },
  ];

  return (
    <div className="space-y-6">
      {/* Hero header & Quick actions */}
      <section className="rounded-xl studio-surface p-4 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--brand-blue)] mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              全本地离线 · 零外部依赖创作工作台
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              口播大师 · Creator Studio
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              按「选题 → 脚本 → 分镜 → 排练 → 提词 → 拍摄」顺序推进，新手也能稳定出片。
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('teleprompter', primaryScript?.id)}
              className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 px-5 py-3 rounded-lg btn-accent font-semibold text-sm shadow-sm min-h-[46px]"
            >
              <MonitorPlay className="w-4 h-4" />
              快速提词
            </button>
            <button
              type="button"
              onClick={() => onCreateNewScript()}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg btn-primary font-medium text-sm min-h-[44px]"
            >
              <FilePlus2 className="w-4 h-4" />
              新建口播脚本
            </button>
            <button
              type="button"
              onClick={() => onNavigate('storyboard', primaryScript?.id)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg btn-secondary font-medium text-sm min-h-[44px]"
            >
              <Clapperboard className="w-4 h-4" />
              创建分镜
            </button>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg btn-secondary font-medium text-sm min-h-[44px]"
            >
              <Lightbulb className="w-4 h-4 text-amber-500" />
              从灵感库开始
            </button>
          </div>
        </div>

        {/* Guided workflow bar */}
        <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex items-center gap-1.5 overflow-x-auto pb-1">
          {workflowSteps.map((step, idx) => (
            <div key={step.label} className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => onNavigate(step.tab, primaryScript?.id)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[var(--bg-surface-2)] hover:border-[var(--brand-blue)] border border-transparent transition-colors"
              >
                <span className="w-4 h-4 rounded bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] flex items-center justify-center text-[10px] font-bold">
                  {idx + 1}
                </span>
                {step.label}
              </button>
              {idx < workflowSteps.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 mx-1 text-[var(--text-muted)]" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Progress KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl studio-surface p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>脚本总数</span>
            <Layers className="w-4 h-4 text-[var(--brand-blue)]" />
          </div>
          <div className="text-2xl font-bold mt-2">{stats.total}</div>
          <div className="text-xs text-[var(--text-muted)] mt-1">全部保存在本地 IndexedDB</div>
        </div>
        <div className="rounded-xl studio-surface p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>已完成脚本</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold mt-2">{stats.scriptReady}</div>
          <div className="text-xs text-[var(--text-muted)] mt-1">含待拍、已拍与已发布</div>
        </div>
        <div className="rounded-xl studio-surface p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>待拍摄脚本</span>
            <Clapperboard className="w-4 h-4 text-[var(--brand-accent)]" />
          </div>
          <div className="text-2xl font-bold mt-2">{stats.readyToShoot}</div>
          <div className="text-xs text-[var(--text-muted)] mt-1">可直接进入提词或拍摄</div>
        </div>
        <div className="rounded-xl studio-surface p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>已拍摄 / 已发布</span>
            <Film className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold mt-2">{stats.shotDone}</div>
          <div className="text-xs text-[var(--text-muted)] mt-1">可随时复盘归档</div>
        </div>
      </section>

      {/* Main Two-Column Section */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Recent Scripts */}
        <section className="xl:col-span-7 rounded-xl studio-surface p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-base">最近编辑脚本</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                内置 5 套完整行业案例可直接编辑、拆镜和上屏提词
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scripts')}
              className="text-xs font-medium text-[var(--brand-blue)] hover:underline"
            >
              管理全部 ({scripts.length})
            </button>
          </div>

          {recentScripts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center border border-dashed border-[var(--border-subtle)] rounded-lg">
              <FileText className="w-8 h-8 text-[var(--text-muted)] mb-2" />
              <p className="text-sm font-medium">还没有本地脚本</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                新建一条口播脚本，或从本地脚本生成器快速起步
              </p>
              <button
                type="button"
                onClick={() => onCreateNewScript()}
                className="mt-4 px-4 py-2 rounded-lg btn-primary text-xs font-medium"
              >
                立即新建脚本
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentScripts.map((script) => {
                const analysis = analyzeScriptDuration(script.sections, wordsPerMin);
                return (
                  <div
                    key={script.id}
                    className="rounded-lg studio-surface-2 p-3.5 hover:border-[var(--border-strong)] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => onNavigate('editor', script.id)}
                            className="font-semibold text-sm text-left hover:text-[var(--brand-blue)] truncate max-w-full"
                          >
                            {script.title}
                          </button>
                          {script.isDemoCase && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/15 text-blue-400">
                              行业案例
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-[var(--text-muted)]">
                          <span>{script.industry}</span>
                          <span>{script.platform}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />约 {formatDuration(analysis.totalEstimatedSec)}
                          </span>
                          <span>{analysis.totalChars} 字/词</span>
                          <span>{formatRelativeTime(script.updatedAt)}</span>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-medium shrink-0 ${
                          STATUS_BADGE[script.status] ?? 'bg-slate-500/15 text-slate-400'
                        }`}
                      >
                        {script.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-[var(--border-subtle)]">
                      <button
                        type="button"
                        onClick={() => onNavigate('teleprompter', script.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md btn-accent text-xs font-medium min-h-[34px]"
                      >
                        <MonitorPlay className="w-3.5 h-3.5" />
                        直接提词
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('editor', script.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md btn-secondary text-xs font-medium min-h-[34px]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        继续编辑
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('storyboard', script.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md btn-secondary text-xs min-h-[34px]"
                      >
                        <Clapperboard className="w-3.5 h-3.5" />
                        分镜 ({script.shots.length})
                      </button>
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onDuplicateScript(script)}
                          className="p-2 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                          title="复制脚本"
                          aria-label="复制脚本"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteScript(script)}
                          className="p-2 rounded-md text-[var(--text-muted)] hover:text-rose-500 hover:bg-[var(--bg-surface)]"
                          title="删除脚本"
                          aria-label="删除脚本"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Today's Local Inspiration */}
        <section className="xl:col-span-5 rounded-xl studio-surface p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-base">今日创作灵感</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                取自本地内置素材库（离线可用，不伪造实时热点）
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSeed((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg btn-secondary text-xs font-medium min-h-[36px]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              换一组
            </button>
          </div>

          <div className="space-y-3 flex-1">
            {/* Hook */}
            <div className="rounded-lg studio-surface-2 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-[var(--brand-accent)]">
                  黄金三秒开头 · {dailyInspiration.hook.type}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {dailyInspiration.hook.industry}
                </span>
              </div>
              <p className="text-sm leading-relaxed">「{dailyInspiration.hook.content}」</p>
              <div className="flex items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onCreateNewScript(dailyInspiration.hook.content, dailyInspiration.hook.industry)
                  }
                  className="text-xs font-medium text-[var(--brand-blue)] hover:underline"
                >
                  用这句新建脚本
                </button>
                <span className="text-[var(--border-strong)]">·</span>
                <button
                  type="button"
                  onClick={() => onCopyText(dailyInspiration.hook.content, '开头句')}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  复制
                </button>
              </div>
            </div>

            {/* Pain point */}
            <div className="rounded-lg studio-surface-2 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-rose-400">
                  行业痛点切入 · {dailyInspiration.pain.dimension}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {dailyInspiration.pain.industry}
                </span>
              </div>
              <p className="text-sm leading-relaxed">{dailyInspiration.pain.content}</p>
              <p className="text-xs text-[var(--text-muted)] mt-1.5">
                切入角度：{dailyInspiration.pain.angle}
              </p>
            </div>

            {/* Closing CTA */}
            <div className="rounded-lg studio-surface-2 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-emerald-400">
                  合规结尾引导 · {dailyInspiration.closing.category}
                </span>
                <button
                  type="button"
                  onClick={() => onCopyText(dailyInspiration.closing.content, '结尾话术')}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  复制
                </button>
              </div>
              <p className="text-sm leading-relaxed">{dailyInspiration.closing.content}</p>
            </div>

            {/* Shooting tip */}
            <div className="rounded-lg studio-surface-2 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-[var(--brand-blue)]">
                  拍摄技巧 · {dailyInspiration.tip.category}
                </span>
              </div>
              <p className="text-sm font-medium">{dailyInspiration.tip.title}</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                {dailyInspiration.tip.content}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

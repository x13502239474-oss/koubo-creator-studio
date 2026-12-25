import { useState } from 'react';
import {
  Wand2,
  RefreshCw,
  Save,
  Copy,
  Info,
  Sparkles,
  Clapperboard,
  Shuffle,
} from 'lucide-react';
import {
  CLOSING_CATEGORIES,
  PLATFORMS,
  SCRIPT_STYLES,
  type ClosingCategory,
  type Platform,
  type ScriptRecord,
  type ScriptStyle,
} from '../types';
import { INDUSTRY_NAMES, getIndustryInfo } from '../data/industries';
import { HOOKS } from '../data/hooks';
import { CLOSINGS } from '../data/closings';
import {
  generateLocalScriptVariants,
  variantToScriptRecord,
  type GeneratedVariant,
  type GeneratorInput,
} from '../services/scriptGenerator';

interface GeneratorPageProps {
  onSaveGeneratedScript: (script: ScriptRecord) => Promise<void>;
  onCopyText: (text: string, label: string) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const DURATION_PRESETS = [
  { label: '15秒', value: 15 },
  { label: '30秒', value: 30 },
  { label: '60秒', value: 60 },
  { label: '90秒', value: 90 },
  { label: '3分钟', value: 180 },
  { label: '5分钟', value: 300 },
];

export function GeneratorPage({
  onSaveGeneratedScript,
  onCopyText,
  onToast,
}: GeneratorPageProps) {
  const [input, setInput] = useState<GeneratorInput>({
    industry: '门窗定制',
    productName: '断桥铝系统窗',
    productFeatures: '多腔体断桥结构、PA66尼龙隔热条、三道汽车级密封胶条',
    targetAudience: '刚拿房准备装修封阳台的业主',
    painPoint: '花了不少钱装的门窗，入住后依然隔音差、夏天晒冬天漏风',
    sellingPoint: '工厂源头透明配置、现场可看剖面样品与水密气密实测',
    videoGoal: '建立专业信任并获取精准留资咨询',
    durationSec: 60,
    style: '专业讲解',
    closingType: '引导收藏',
    platform: '抖音',
  });

  const [seedOffset, setSeedOffset] = useState(0);
  const [variants, setVariants] = useState<GeneratedVariant[]>(() =>
    generateLocalScriptVariants(
      {
        industry: '门窗定制',
        productName: '断桥铝系统窗',
        productFeatures: '多腔体断桥结构、PA66尼龙隔热条、三道汽车级密封胶条',
        targetAudience: '刚拿房准备装修封阳台的业主',
        painPoint: '花了不少钱装的门窗，入住后依然隔音差、夏天晒冬天漏风',
        sellingPoint: '工厂源头透明配置、现场可看剖面样品与水密气密实测',
        videoGoal: '建立专业信任并获取精准留资咨询',
        durationSec: 60,
        style: '专业讲解',
        closingType: '引导收藏',
        platform: '抖音',
      },
      0
    )
  );
  const [selectedIndex, setSelectedIndex] = useState(0);

  const handleIndustryChange = (industry: string) => {
    const info = getIndustryInfo(industry);
    setInput((prev) => ({
      ...prev,
      industry,
      productName: info.sampleProduct,
      targetAudience: info.defaultAudience,
    }));
  };

  const handleGenerate = () => {
    const nextSeed = seedOffset + 1;
    setSeedOffset(nextSeed);
    const list = generateLocalScriptVariants(input, nextSeed);
    setVariants(list);
    setSelectedIndex(0);
    onToast('已基于本地模板库组合生成 3 个不同版本脚本', 'success');
  };

  const currentVariant = variants[selectedIndex];

  const updateCurrentVariant = (patch: Partial<GeneratedVariant>) => {
    setVariants((prev) =>
      prev.map((v, idx) => (idx === selectedIndex ? { ...v, ...patch } : v))
    );
  };

  const handleRemixHook = () => {
    const industryHooks = HOOKS.filter((h) => h.industry === input.industry);
    const pool = industryHooks.length > 0 ? industryHooks : HOOKS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    updateCurrentVariant({ hook: `${picked.content}[停顿:1s]` });
    onToast('已从本地黄金三秒库替换新开头', 'info');
  };

  const handleRemixClosing = () => {
    const pool = CLOSINGS.filter((c) => c.category === input.closingType);
    const list = pool.length > 0 ? pool : CLOSINGS;
    const picked = list[Math.floor(Math.random() * list.length)];
    updateCurrentVariant({ closing: picked.content });
    onToast('已从本地结尾话术库替换新结尾', 'info');
  };

  const handleRemixBody = () => {
    const alt = generateLocalScriptVariants(input, seedOffset + Math.floor(Math.random() * 3) + 1)[
      Math.floor(Math.random() * 3)
    ];
    updateCurrentVariant({
      pain: alt.pain,
      analysis: alt.analysis,
      solution: alt.solution,
      selling: alt.selling,
      trust: alt.trust,
    });
    onToast('已重新组合正文段落结构', 'info');
  };

  const handleSaveAsFormal = async () => {
    if (!currentVariant) return;
    const record = variantToScriptRecord(currentVariant, input);
    await onSaveGeneratedScript(record);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">本地模板脚本生成器</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            输入产品与客户信息，一次生成 3 套结构化版本并支持自由重排开头、正文与结尾
          </p>
        </div>
      </div>

      {/* Honest Local Engine Notice */}
      <div className="rounded-xl border border-blue-500/35 bg-blue-500/10 px-4 py-3 flex items-start gap-2.5 text-xs">
        <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <p className="text-[var(--text-secondary)] leading-relaxed">
          <strong className="text-[var(--text-primary)]">透明说明：</strong>
          本工具使用<strong>本地结构化模板组合引擎</strong>（不联网、不调用外部付费 AI 大模型 API，断网离线同样可用）。生成后请结合您的真实案例、数据与口语习惯微调，再保存为正式脚本。
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Form */}
        <section className="xl:col-span-5 rounded-xl studio-surface p-4 space-y-3.5">
          <h2 className="font-semibold text-sm">1. 填写创作参数</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[var(--text-muted)] mb-1">所属行业</label>
              <select
                value={input.industry}
                onChange={(e) => handleIndustryChange(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg studio-input min-h-[38px]"
              >
                {INDUSTRY_NAMES.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[var(--text-muted)] mb-1">发布平台</label>
              <select
                value={input.platform}
                onChange={(e) =>
                  setInput((p) => ({ ...p, platform: e.target.value as Platform }))
                }
                className="w-full px-2.5 py-2 rounded-lg studio-input min-h-[38px]"
              >
                {PLATFORMS.map((pl) => (
                  <option key={pl} value={pl}>
                    {pl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[var(--text-muted)] mb-1">产品 / 服务名称</label>
              <input
                type="text"
                value={input.productName}
                onChange={(e) => setInput((p) => ({ ...p, productName: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg studio-input min-h-[38px]"
              />
            </div>

            <div>
              <label className="block text-[var(--text-muted)] mb-1">目标客户</label>
              <input
                type="text"
                value={input.targetAudience}
                onChange={(e) => setInput((p) => ({ ...p, targetAudience: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg studio-input min-h-[38px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[var(--text-muted)] mb-1">产品特点 / 关键参数</label>
              <input
                type="text"
                value={input.productFeatures}
                onChange={(e) => setInput((p) => ({ ...p, productFeatures: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg studio-input min-h-[38px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[var(--text-muted)] mb-1">客户核心痛点</label>
              <input
                type="text"
                value={input.painPoint}
                onChange={(e) => setInput((p) => ({ ...p, painPoint: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg studio-input min-h-[38px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[var(--text-muted)] mb-1">核心卖点 / 差异化优势</label>
              <input
                type="text"
                value={input.sellingPoint}
                onChange={(e) => setInput((p) => ({ ...p, sellingPoint: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg studio-input min-h-[38px]"
              />
            </div>

            <div>
              <label className="block text-[var(--text-muted)] mb-1">视频目标</label>
              <input
                type="text"
                value={input.videoGoal}
                onChange={(e) => setInput((p) => ({ ...p, videoGoal: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg studio-input min-h-[38px]"
              />
            </div>

            <div>
              <label className="block text-[var(--text-muted)] mb-1">口播风格（10 种）</label>
              <select
                value={input.style}
                onChange={(e) =>
                  setInput((p) => ({ ...p, style: e.target.value as ScriptStyle }))
                }
                className="w-full px-2.5 py-2 rounded-lg studio-input min-h-[38px]"
              >
                {SCRIPT_STYLES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[var(--text-muted)] mb-1">结尾引导方式</label>
              <select
                value={input.closingType}
                onChange={(e) =>
                  setInput((p) => ({ ...p, closingType: e.target.value as ClosingCategory }))
                }
                className="w-full px-2.5 py-2 rounded-lg studio-input min-h-[38px]"
              >
                {CLOSING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[var(--text-muted)]">视频目标时长</label>
                <span className="font-mono font-semibold">{input.durationSec} 秒</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {DURATION_PRESETS.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setInput((p) => ({ ...p, durationSec: d.value }))}
                    className={`py-1.5 rounded-md border text-xs ${
                      input.durationSec === d.value
                        ? 'bg-[var(--brand-blue)] border-[var(--brand-blue)] text-white font-semibold'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)]'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] text-[var(--text-muted)]">自定义秒数：</span>
                <input
                  type="number"
                  min={10}
                  max={600}
                  value={input.durationSec}
                  onChange={(e) =>
                    setInput((p) => ({
                      ...p,
                      durationSec: Math.max(10, Math.min(600, Number(e.target.value) || 60)),
                    }))
                  }
                  className="w-24 px-2 py-1 rounded studio-input text-xs"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            className="w-full py-3 rounded-lg btn-accent font-semibold text-sm flex items-center justify-center gap-2 min-h-[44px]"
          >
            <Wand2 className="w-4 h-4" />
            一次生成 3 套不同版本脚本
          </button>
        </section>

        {/* Right Result Workspace */}
        <section className="xl:col-span-7 space-y-3.5">
          {/* Version Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {variants.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  selectedIndex === idx
                    ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)]'
                    : 'studio-surface hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-bold">{v.versionLabel}</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {v.strategyLabel}
                </div>
              </button>
            ))}
          </div>

          {currentVariant && (
            <div className="rounded-xl studio-surface p-4 space-y-4">
              {/* Remix Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleRemixHook}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary text-xs"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-orange-400" />
                    换个开头
                  </button>
                  <button
                    type="button"
                    onClick={handleRemixBody}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary text-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-blue-400" />
                    重组正文
                  </button>
                  <button
                    type="button"
                    onClick={handleRemixClosing}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-secondary text-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    换个结尾
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onCopyText(
                        [
                          `标题：${currentVariant.title}`,
                          `【黄金三秒】\n${currentVariant.hook}`,
                          `【痛点】\n${currentVariant.pain}`,
                          currentVariant.analysis ? `【分析】\n${currentVariant.analysis}` : '',
                          `【解决方案】\n${currentVariant.solution}`,
                          `【产品卖点】\n${currentVariant.selling}`,
                          currentVariant.trust ? `【信任背书】\n${currentVariant.trust}` : '',
                          `【结尾引导】\n${currentVariant.closing}`,
                        ]
                          .filter(Boolean)
                          .join('\n\n'),
                        '生成脚本'
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg btn-secondary text-xs min-h-[36px]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    复制
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveAsFormal()}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg btn-primary text-xs font-semibold min-h-[36px]"
                  >
                    <Save className="w-3.5 h-3.5" />
                    保存为正式脚本
                  </button>
                </div>
              </div>

              {/* Editable Fields */}
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">视频标题（可直接微调）</label>
                  <input
                    type="text"
                    value={currentVariant.title}
                    onChange={(e) => updateCurrentVariant({ title: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg studio-input text-sm font-semibold"
                  />
                </div>

                {(
                  [
                    ['hook', '黄金三秒开头'],
                    ['pain', '客户痛点'],
                    ['analysis', '问题分析'],
                    ['solution', '解决方案'],
                    ['selling', '核心卖点与产品介绍'],
                    ['trust', '信任背书'],
                    ['closing', '结尾行动引导'],
                  ] as const
                ).map(([field, label]) => {
                  if ((field === 'analysis' || field === 'trust') && !currentVariant[field]) {
                    return null;
                  }
                  return (
                    <div key={field}>
                      <label className="block font-semibold text-[var(--brand-blue)] mb-1">
                        【{label}】
                      </label>
                      <textarea
                        rows={2}
                        value={currentVariant[field]}
                        onChange={(e) => updateCurrentVariant({ [field]: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg studio-input text-sm leading-relaxed resize-y"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Shooting & Storyboard Advice */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
                <div className="rounded-lg studio-surface-2 p-3">
                  <div className="font-semibold mb-1">拍摄与口播建议</div>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    {currentVariant.shootingAdvice}
                  </p>
                </div>
                <div className="rounded-lg studio-surface-2 p-3">
                  <div className="font-semibold mb-1 flex items-center gap-1">
                    <Clapperboard className="w-3.5 h-3.5 text-orange-400" />
                    配套分镜建议
                  </div>
                  <ul className="space-y-1 text-[var(--text-secondary)] list-disc pl-4">
                    {currentVariant.storyboardAdvice.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

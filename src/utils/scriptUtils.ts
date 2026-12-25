import type {
  ScriptRecord,
  ScriptSection,
  SectionColor,
  Platform,
  ScriptStyle,
} from '../types';

export interface ParsedSegment {
  type:
    | 'text'
    | 'highlight-blue'
    | 'highlight-orange'
    | 'highlight-red'
    | 'highlight-green'
    | 'highlight-custom'
    | 'emphasis'
    | 'cue';
  text: string;
  color?: string;
  cueKind?: 'pause' | 'smile' | 'eye' | 'gesture' | 'transition';
}

const TOKEN_REGEX =
  /\[(重读|蓝|橙|红|绿):([^\]]+)\]|\[色(#[0-9a-fA-F]{3,6}):([^\]]+)\]|\[(停顿(?:[:：][^\]]+)?|微笑|看镜头|手势(?:[:：][^\]]+)?|转场(?:[:：][^\]]+)?)\]/g;

export function parseScriptText(text: string): ParsedSegment[] {
  const segments: ParsedSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(TOKEN_REGEX)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      segments.push({ type: 'text', text: text.slice(lastIndex, idx) });
    }

    if (match[1] && match[2] !== undefined) {
      const kind = match[1];
      const inner = match[2];
      if (kind === '重读') {
        segments.push({ type: 'emphasis', text: inner });
      } else if (kind === '蓝') {
        segments.push({ type: 'highlight-blue', text: inner });
      } else if (kind === '橙') {
        segments.push({ type: 'highlight-orange', text: inner });
      } else if (kind === '红') {
        segments.push({ type: 'highlight-red', text: inner });
      } else if (kind === '绿') {
        segments.push({ type: 'highlight-green', text: inner });
      }
    } else if (match[3] && match[4] !== undefined) {
      segments.push({ type: 'highlight-custom', text: match[4], color: match[3] });
    } else if (match[5]) {
      const rawCue = match[5];
      let cueKind: ParsedSegment['cueKind'] = 'gesture';
      if (rawCue.startsWith('停顿')) cueKind = 'pause';
      else if (rawCue === '微笑') cueKind = 'smile';
      else if (rawCue === '看镜头') cueKind = 'eye';
      else if (rawCue.startsWith('转场')) cueKind = 'transition';
      segments.push({ type: 'cue', text: rawCue, cueKind });
    }

    lastIndex = idx + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return segments;
}

/**
 * Strips shooter-only cues (pause/smile/eye/gesture/transition) and unwraps highlight tags
 * to return clean spoken text suitable for copying, TTS, or duration calculation.
 */
export function stripNonSpokenCues(text: string): string {
  return parseScriptText(text)
    .filter((seg) => seg.type !== 'cue')
    .map((seg) => seg.text)
    .join('')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function extractPauseSeconds(text: string): number {
  let total = 0;
  const pauseRegex = /\[停顿(?:[:：](\d+(?:\.\d+)?)\s*(?:s|秒)?)?\]/g;
  for (const m of text.matchAll(pauseRegex)) {
    const val = m[1] ? Number.parseFloat(m[1]) : 1;
    total += Number.isFinite(val) ? Math.min(val, 10) : 1;
  }
  return total;
}

export interface TextMetrics {
  chineseChars: number;
  englishWords: number;
  numericTokens: number;
  spokenUnits: number;
  pauseSec: number;
  estimatedSec: number;
}

export function countTextMetrics(text: string, wordsPerMin = 220): TextMetrics {
  const clean = stripNonSpokenCues(text);
  const chineseMatches = clean.match(/[\u4e00-\u9fff]/g);
  const chineseChars = chineseMatches ? chineseMatches.length : 0;

  const withoutChinese = clean.replace(/[\u4e00-\u9fff]/g, ' ');
  const englishMatches = withoutChinese.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g);
  const englishWords = englishMatches ? englishMatches.length : 0;

  const numericMatches = withoutChinese.match(/\d+(?:\.\d+)?/g);
  const numericTokens = numericMatches ? numericMatches.length : 0;

  // Approximate equivalence: 1 English word ~= 1.65 Chinese spoken syllables at normal cadence
  const spokenUnits = chineseChars + Math.round(englishWords * 1.65) + numericTokens * 2;
  const pauseSec = extractPauseSeconds(text);
  const safeWpm = Math.max(80, Math.min(400, wordsPerMin));
  const speechSec = spokenUnits > 0 ? (spokenUnits / safeWpm) * 60 : 0;
  const estimatedSec = Math.round(speechSec + pauseSec);

  return {
    chineseChars,
    englishWords,
    numericTokens,
    spokenUnits,
    pauseSec,
    estimatedSec,
  };
}

export interface SectionDurationItem {
  id: string;
  title: string;
  chineseChars: number;
  englishWords: number;
  spokenUnits: number;
  pauseSec: number;
  estimatedSec: number;
}

export interface DurationAnalysis {
  totalChars: number;
  chineseChars: number;
  englishWords: number;
  totalPauseSec: number;
  totalEstimatedSec: number;
  openingSec: number;
  bodySec: number;
  closingSec: number;
  perSection: SectionDurationItem[];
  suggestions: string[];
}

export function analyzeScriptDuration(
  sections: ScriptSection[],
  wordsPerMin = 220,
  targetDurationSec?: number
): DurationAnalysis {
  const perSection: SectionDurationItem[] = sections.map((sec) => {
    const m = countTextMetrics(sec.content, wordsPerMin);
    return {
      id: sec.id,
      title: sec.title,
      chineseChars: m.chineseChars,
      englishWords: m.englishWords,
      spokenUnits: m.spokenUnits,
      pauseSec: m.pauseSec,
      estimatedSec: m.estimatedSec,
    };
  });

  const chineseChars = perSection.reduce((s, x) => s + x.chineseChars, 0);
  const englishWords = perSection.reduce((s, x) => s + x.englishWords, 0);
  const totalChars = chineseChars + englishWords;
  const totalPauseSec = perSection.reduce((s, x) => s + x.pauseSec, 0);
  const totalEstimatedSec = perSection.reduce((s, x) => s + x.estimatedSec, 0);

  const openingSec = perSection.length > 0 ? perSection[0].estimatedSec : 0;
  const closingSec = perSection.length > 1 ? perSection[perSection.length - 1].estimatedSec : 0;
  const bodySec = Math.max(0, totalEstimatedSec - openingSec - closingSec);

  const suggestions: string[] = [];

  if (openingSec > 6) {
    suggestions.push(
      `「${perSection[0]?.title ?? '开头'}」预计 ${openingSec} 秒，超过黄金 3–5 秒窗口，建议精简前两句直奔核心冲突。`
    );
  }

  const longest = [...perSection].sort((a, b) => b.estimatedSec - a.estimatedSec)[0];
  if (longest && totalEstimatedSec >= 45 && longest.estimatedSec > totalEstimatedSec * 0.45) {
    suggestions.push(
      `段落「${longest.title}」占总时长 ${Math.round((longest.estimatedSec / totalEstimatedSec) * 100)}%（约 ${longest.estimatedSec} 秒），建议拆成两段或加入画面切换，避免单段口播过闷。`
    );
  }

  if (targetDurationSec && totalEstimatedSec > targetDurationSec * 1.2) {
    const overSec = totalEstimatedSec - targetDurationSec;
    const approxCharsToCut = Math.round((overSec / 60) * wordsPerMin);
    suggestions.push(
      `当前估算时长（${totalEstimatedSec} 秒）超出目标时长（${targetDurationSec} 秒）约 ${overSec} 秒，按当前语速需精简约 ${approxCharsToCut} 字。`
    );
  }

  if (totalEstimatedSec > 120) {
    suggestions.push(
      `当前脚本估算超过 2 分钟（${formatDuration(totalEstimatedSec)}），如果是抖音/视频号/Reels 引流口播，可考虑拆分为「上/下两期」系列视频提升完播率。`
    );
  }

  // Rule-based literal repetition detection (short repeated clauses >= 6 chars)
  const fullPlain = sections.map((s) => stripNonSpokenCues(s.content)).join('。');
  const clauses = fullPlain
    .split(/[，。！？；\n,.!?;]+/)
    .map((c) => c.trim())
    .filter((c) => c.length >= 6);
  const freq = new Map<string, number>();
  for (const c of clauses) {
    freq.set(c, (freq.get(c) ?? 0) + 1);
  }
  const repeated = [...freq.entries()].filter(([, count]) => count >= 2);
  if (repeated.length > 0) {
    suggestions.push(
      `检测到重复短句：「${repeated[0][0]}」（出现 ${repeated[0][1]} 次），如非刻意强调建议合并精简。`
    );
  }

  if (suggestions.length === 0 && totalEstimatedSec > 0) {
    suggestions.push('当前字数与段落时长配比均衡（基于本地字数与停顿规则估算，实际时长以排练实测为准）。');
  }

  return {
    totalChars,
    chineseChars,
    englishWords,
    totalPauseSec,
    totalEstimatedSec,
    openingSec,
    bodySec,
    closingSec,
    perSection,
    suggestions,
  };
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins === 0) return `${rem}秒`;
  return `${mins}分${rem < 10 ? '0' : ''}${rem}秒`;
}

export function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultSections(): ScriptSection[] {
  const defs: Array<{ title: string; color: SectionColor; placeholder: string }> = [
    { title: '黄金三秒开头', color: 'orange', placeholder: '' },
    { title: '客户痛点', color: 'rose', placeholder: '' },
    { title: '问题分析', color: 'blue', placeholder: '' },
    { title: '解决方案', color: 'emerald', placeholder: '' },
    { title: '产品或服务介绍', color: 'indigo', placeholder: '' },
    { title: '信任背书', color: 'slate', placeholder: '' },
    { title: '结尾行动引导', color: 'orange', placeholder: '' },
  ];
  return defs.map((d) => ({
    id: createId('sec'),
    title: d.title,
    content: d.placeholder,
    color: d.color,
    collapsed: false,
  }));
}

export function createBlankScript(overrides?: Partial<ScriptRecord>): ScriptRecord {
  const now = Date.now();
  return {
    id: createId('script'),
    title: '未命名口播脚本',
    industry: '门窗定制',
    platform: '抖音' as Platform,
    topic: '',
    targetAudience: '',
    productOrService: '',
    videoGoal: '获取精准咨询',
    estimatedDurationSec: 60,
    style: '专业讲解' as ScriptStyle,
    notes: '',
    status: '创作中',
    tags: [],
    isFavorite: false,
    sections: createDefaultSections(),
    shots: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function getScriptPureText(script: ScriptRecord): string {
  return script.sections
    .filter((s) => s.content.trim().length > 0)
    .map((s) => stripNonSpokenCues(s.content))
    .join('\n\n');
}

export function exportScriptAsTxt(script: ScriptRecord, includeCues = false): string {
  const header = [
    `标题：${script.title}`,
    `行业：${script.industry} | 平台：${script.platform} | 风格：${script.style}`,
    `目标客户：${script.targetAudience || '未填写'} | 状态：${script.status}`,
    `----------------------------------------`,
    '',
  ].join('\n');

  const body = script.sections
    .map((sec) => {
      const content = includeCues ? sec.content.trim() : stripNonSpokenCues(sec.content);
      return `【${sec.title}】\n${content || '（空）'}`;
    })
    .join('\n\n');

  return `${header}${body}\n`;
}

export function exportScriptAsMarkdown(script: ScriptRecord): string {
  const metrics = analyzeScriptDuration(script.sections);
  const lines: string[] = [
    `# ${script.title}`,
    '',
    `- **所属行业**：${script.industry}`,
    `- **发布平台**：${script.platform}`,
    `- **视频主题**：${script.topic || '未填写'}`,
    `- **目标客户**：${script.targetAudience || '未填写'}`,
    `- **产品/服务**：${script.productOrService || '未填写'}`,
    `- **口播风格**：${script.style}`,
    `- **估算时长**：约 ${formatDuration(metrics.totalEstimatedSec)}（${metrics.totalChars} 字/词）`,
    `- **当前状态**：${script.status}`,
    '',
    '## 口播脚本正文',
    '',
  ];

  for (const sec of script.sections) {
    lines.push(`### ${sec.title}`);
    lines.push('');
    lines.push(sec.content.trim() || '_（待补充）_');
    lines.push('');
  }

  if (script.shots.length > 0) {
    lines.push('## 分镜脚手架');
    lines.push('');
    lines.push('| 镜号 | 时长 | 景别/角度/运镜 | 画面内容 | 口播与字幕 | 状态 |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    for (const shot of script.shots) {
      lines.push(
        `| #${shot.order} | ${shot.durationSec}s | ${shot.shotSize} / ${shot.cameraAngle} / ${shot.cameraMovement} | ${shot.visualContent.replace(/\|/g, '/')} | ${shot.screenSubtitle.replace(/\|/g, '/')} | ${shot.status} |`
      );
    }
    lines.push('');
  }

  if (script.notes.trim()) {
    lines.push('## 拍摄备注');
    lines.push('');
    lines.push(script.notes.trim());
    lines.push('');
  }

  return lines.join('\n');
}

export interface TitleSuggestion {
  style:
    | '知识型'
    | '痛点型'
    | '避坑型'
    | '对比型'
    | '数字型'
    | '案例型'
    | '专业型'
    | '悬念型';
  title: string;
}

export interface CoverCopySuggestion {
  mainTitle: string;
  subTitle: string;
  keywords: string[];
  layoutTip: string;
}

export function generateTitleAndCoverCopy(params: {
  topic: string;
  industry: string;
  product: string;
  audience: string;
}): {
  titles: TitleSuggestion[];
  covers: CoverCopySuggestion[];
} {
  const topic = params.topic.trim() || `${params.industry}选购核心要点`;
  const industry = params.industry.trim() || '本行业';
  const product = params.product.trim() || `${industry}方案`;
  const audience = params.audience.trim() || '准备下单的朋友';

  const titles: TitleSuggestion[] = [
    { style: '知识型', title: `一分钟讲透：关于「${topic}」，内行都在看哪几个核心指标？` },
    { style: '痛点型', title: `为什么很多${audience}在「${topic}」上多花了冤枉钱？` },
    { style: '避坑型', title: `做${industry}前必看！关于${product}的 3 个常见误区，别等交付后才后悔` },
    { style: '对比型', title: `同样是${product}，为什么两家报价能差出一倍？实拍拆解给你看` },
    { style: '数字型', title: `只讲干货：挑${product}记住这 4 个标准，${audience}少走 80% 弯路` },
    { style: '案例型', title: `上周刚交付一位${audience}的真实复盘：${topic}到底怎么落地最省心？` },
    { style: '专业型', title: `${industry}从业者实话实说：决定${product}体验的底层细节在这` },
    { style: '悬念型', title: `买${product}时，导购通常不会主动告诉你的那个细节是什么？` },
  ];

  const shortTopic = topic.length > 12 ? topic.slice(0, 12) : topic;

  const covers: CoverCopySuggestion[] = [
    {
      mainTitle: `${shortTopic}别乱选`,
      subTitle: `内行拆解 3 个关键标准 · ${audience}必看`,
      keywords: [industry, '避坑清单', '实拍对比'],
      layoutTip: '左图右字或上大字下人物：主标题占封面 45% 面积，用白色粗体+橙色关键词强调，避开抖音/视频号底部 20% 遮挡区。',
    },
    {
      mainTitle: `同样预算差在哪？`,
      subTitle: `${product}真实拆解，看完再做决定`,
      keywords: ['价格差异', product, '透明报价'],
      layoutTip: '人物手持产品近景居中，主标题放画面上方三分之一处，副标题用深蓝半透明底条衬托，提升小屏可读性。',
    },
    {
      mainTitle: `做${industry}先看这 3 点`,
      subTitle: `少踩坑、不花冤枉钱的实操指南`,
      keywords: ['实操干货', '建议收藏', industry],
      layoutTip: '采用三行阶梯排版：第一行小号标签，第二行超大号主标题，第三行白色副标题，整体文字不超过 18 字。',
    },
  ];

  return { titles, covers };
}

export function triggerFileDownload(filename: string, content: string | Blob, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

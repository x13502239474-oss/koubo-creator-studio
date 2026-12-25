import type {
  ScriptRecord,
  ScriptSection,
  ScriptStyle,
  ClosingCategory,
  Platform,
} from '../types';
import { createId } from '../utils/scriptUtils';
import { autoSplitScriptToStoryboard } from './storyboardSplitter';

export interface GeneratorInput {
  industry: string;
  productName: string;
  productFeatures: string;
  targetAudience: string;
  painPoint: string;
  sellingPoint: string;
  videoGoal: string;
  durationSec: number;
  style: ScriptStyle;
  closingType: ClosingCategory;
  platform: Platform;
}

export interface GeneratedVariant {
  id: string;
  versionLabel: string;
  strategyLabel: string;
  title: string;
  hook: string;
  pain: string;
  analysis: string;
  solution: string;
  selling: string;
  trust: string;
  closing: string;
  shootingAdvice: string;
  storyboardAdvice: string[];
}

interface StyleTone {
  openerPrefix: string;
  bridgePhrase: string;
  trustPhrase: string;
  cadenceTip: string;
}

const STYLE_TONES: Record<ScriptStyle, StyleTone> = {
  专业讲解: {
    openerPrefix: '做这行这么多年，',
    bridgePhrase: '从专业标准来看，真正决定体验的其实是这一点：',
    trustPhrase: '我们把每一项参数和实测过程都公开透明，经得起现场对比。',
    cadenceTip: '语速稳健（约 200-220 字/分），关键参数处稍作 0.5 秒停顿，配合手势强调。',
  },
  老板口吻: {
    openerPrefix: '今天作为一线老板跟大家说句实在话：',
    bridgePhrase: '很多同行不愿把话讲透，但我们做长期口碑的必须提前说清楚：',
    trustPhrase: '厂里和门店天天都在真实交付，你随时可以来看实物、看工艺再决定。',
    cadenceTip: '直视镜头像跟老朋友聊天一样坦诚，避免播音腔，自然停顿更有可信度。',
  },
  朋友聊天: {
    openerPrefix: '如果你最近正好在看这个，先别急着下单，听我唠两句：',
    bridgePhrase: '我自己帮身边朋友把关时，最先看的就是这个地方：',
    trustPhrase: '好不好用不用听谁吹，看真实反馈和长期复购就明白了。',
    cadenceTip: '保持微笑与松弛感，用生活化语气拉近距离，手势自然放松。',
  },
  知识科普: {
    openerPrefix: '花一分钟把底层逻辑搞明白，',
    bridgePhrase: '为什么会出现这种差异？核心原理其实很简单：',
    trustPhrase: '把判断标准掌握在自己手里，不管在哪选都不会被信息差带偏。',
    cadenceTip: '结构清晰，每讲完一个知识点停顿 1 秒，方便后期加字幕要点卡片。',
  },
  故事分享: {
    openerPrefix: '上周有位客户来找我们的时候，差点就踩了一个大坑：',
    bridgePhrase: '后来我们带他一项项拆开对比，他才恍然大悟：',
    trustPhrase: '类似的情况我们每周都在遇到，认真把细节做好，客户自然会帮我们转介绍。',
    cadenceTip: '前半段带点叙事画面感，转折处抬高语调，增强代入感。',
  },
  销售转化: {
    openerPrefix: '预算有限又想一次选对？这条视频直接给你省心方案：',
    bridgePhrase: '与其花时间到处比价踩坑，不如直接看这三个核心指标：',
    trustPhrase: '目前同款方案已经服务了大批老客户，支持按需定制和清晰报价单。',
    cadenceTip: '节奏紧凑利落（约 230-250 字/分），突出核心卖点与清晰行动指引。',
  },
  行业揭秘: {
    openerPrefix: '为什么同样看着差不多的东西，价格能差出好几倍？',
    bridgePhrase: '真正拉开成本差距的，往往藏在肉眼第一眼看不到的细节里：',
    trustPhrase: '我们一直坚持把看不见的底层做扎实，这才是敢质保的底气。',
    cadenceTip: '开头制造悬念感，揭晓原因时配特写镜头展示细节，强化反差。',
  },
  简洁直接: {
    openerPrefix: '不绕弯子，直接说结论：',
    bridgePhrase: '记住三个硬标准，照着挑就行：',
    trustPhrase: '参数透明、交付清晰，适合看重效率和确定性的朋友。',
    cadenceTip: '去冗余词，短句为主，每句话控制在 15 字以内，剪辑几乎无需留气口。',
  },
  幽默轻松: {
    openerPrefix: '是不是每次做功课，越看越觉得头大？别慌，',
    bridgePhrase: '其实没那么玄乎，说白了就是这么一回事：',
    trustPhrase: '专业的事交给我们折腾，你只管省心验收就行。',
    cadenceTip: '表情丰富一点，适当挑眉或笑一下，避免严肃说教感。',
  },
  高端商务: {
    openerPrefix: '对于看重长期品质与稳定交付的决策者而言，',
    bridgePhrase: '真正有价值的方案，从来不只看单次报价，而是看全周期的确定性：',
    trustPhrase: '从前期需求评估到后期落地保障，每一环都有可追溯的标准体系。',
    cadenceTip: '语速克制沉稳（约 180-200 字/分），服装整洁，背景选择极简办公或展厅环境。',
  },
};

const CLOSING_TEMPLATES: Record<ClosingCategory, string[]> = {
  引导关注: [
    '关注我，每天用大白话帮你拆解{industry}实用干货，下次做决定前翻出来看一眼就够了。',
    '点个关注不迷路，后面我还会继续实拍分享更多{industry}选购与避坑细节。',
    '如果你最近正好在关注{industry}，可以关注一下，我会持续更新真实一线经验。',
  ],
  引导点赞: [
    '觉得这条干货对你有帮助的话，顺手点个赞鼓励一下，让我知道这类拆解大家爱看。',
    '如果这一分钟帮你理清了思路，欢迎点个小红心，也方便系统以后多给你推实用内容。',
    '做一线实拍分享不容易，觉得实在的话点个赞支持一下，谢谢大家。',
  ],
  引导收藏: [
    '建议先把这条视频收藏起来，等你真正要对比{product}的时候拿出来逐条核对。',
    '现在用不上没关系，先点个收藏备用，真正要花钱做决定前再翻出来看一遍。',
    '这几个判断标准很实用，推荐收藏保存，对比方案时直接当检查清单用。',
  ],
  引导评论: [
    '你在选{product}时最担心哪个问题？欢迎在评论区打出来，看到我都会逐条回复。',
    '关于{industry}你还有哪些拿不准的地方？评论区留下你的具体情况，我抽空专门拍一期解答。',
    '你之前有没有在类似问题上踩过坑？欢迎评论区聊聊你的真实经历。',
  ],
  引导私信: [
    '如果你想结合自己的实际情况看具体配置，可以私信发一下需求，我整理一份参考建议发你。',
    '不同场景适合的{product}方案不一样，想进一步核对细节的朋友可以直接私信沟通。',
    '需要查看详细参数清单或实物案例的，欢迎私信留言你的核心需求。',
  ],
  引导咨询: [
    '如果你正好在对比方案，欢迎随时联系我们聊聊你的预算和场景，先评估清楚再决定。',
    '想了解{product}的具体配置、周期和透明报价单，随时来咨询，我们按真实需求给你建议。',
    '选对方案比盲目比价更重要，有需要可以找我们做一次免费的需求梳理。',
  ],
  引导领取资料: [
    '我把这份「{industry}选购核对清单」整理成了文档，有需要的朋友留言或私信「清单」即可获取。',
    '为了方便大家对比，我们做了一份{product}核心指标自查表，想要参考的朋友可以留言领取。',
    '评论区或私信回复「资料」，我把整理好的对比维度和注意事项直接发给你参考。',
  ],
  引导预约: [
    '同城或方便到访的朋友，欢迎提前预约来展厅/现场看实物，眼见为实比看图更放心。',
    '目前支持预约一对一需求沟通或实地看样，有计划的朋友可以提前约好时间。',
    '想亲自体验{product}细节的朋友，随时可以预约到店/线上视频看样。',
  ],
  引导了解产品: [
    '如果你正在寻找靠谱的{product}，可以进主页看看我们的实拍案例和工艺介绍。',
    '主页置顶里有这款{product}的完整实测与细节拆解，感兴趣的朋友可以直接点进去了解。',
    '想看更多{product}真实落地效果，欢迎点进主页翻翻往期交付记录。',
  ],
  引导下一期观看: [
    '下一期我会直接拿两款不同价位的{product}做现场拆解对比，记得来看。',
    '今天先讲清楚选型逻辑，下期咱们接着聊具体的报价避坑和验收细节，下条见。',
    '关于{industry}的后续实操步骤，我拆到了下一期视频里，关注后马上能看到。',
  ],
  自然结束型: [
    '把关键细节提前看明白，选{product}其实没那么难。希望这条视频能帮到正在做功课的你。',
    '好产品经得起拆解，也值得被认真了解。祝你顺顺利利选到真正适合自己的方案。',
    '今天就先分享到这里，把钱花在真正提升体验的地方，才是最省心的选择。',
  ],
};

function interpolate(template: string, input: GeneratorInput): string {
  return template
    .replaceAll('{industry}', input.industry || '本行业')
    .replaceAll('{product}', input.productName || '这款方案')
    .replaceAll('{audience}', input.targetAudience || '准备入手的朋友')
    .replaceAll('{pain}', input.painPoint || '踩坑花冤枉钱')
    .replaceAll('{selling}', input.sellingPoint || '稳定品质与清晰服务')
    .replaceAll('{features}', input.productFeatures || '细节扎实、实用耐用');
}

function trimForDuration(text: string, durationSec: number): string {
  if (durationSec <= 20) {
    const first = text.split(/[。！？]/).filter(Boolean)[0];
    return first ? `${first}。` : text;
  }
  return text;
}

export function generateLocalScriptVariants(
  input: GeneratorInput,
  seedOffset = 0
): GeneratedVariant[] {
  const tone = STYLE_TONES[input.style] ?? STYLE_TONES['专业讲解'];
  const closingPool = CLOSING_TEMPLATES[input.closingType] ?? CLOSING_TEMPLATES['引导收藏'];
  const isShort = input.durationSec <= 30;
  const isLong = input.durationSec >= 90;

  const hooks = [
    `${tone.openerPrefix}如果你是{audience}，在选{product}之前，[重读:这三个关键点]一定要先搞清楚。[停顿:1s]`,
    `为什么同样是{product}，有人用得省心顺手，有人却因为「{pain}」直呼后悔？[看镜头][停顿:1s]`,
    `买{product}别只看表面报价！{audience}最容易忽略的[橙:核心细节]，今天一条视频讲透。[停顿:1s]`,
  ];

  const pains = [
    `很多{audience}找到我们时，最头疼的就是「{pain}」。前期功课没做足，等到真正用起来才发现处处不顺心。`,
    `我见过太多{audience}，一开始只比表面价格，结果忽略了「{pain}」，后期返工和沟通成本反而更高。`,
    `其实大家不是不愿意花预算，而是怕花了钱依然遇到「{pain}」，花了时间却买不到踏实感。`,
  ];

  const analyses = [
    `${tone.bridgePhrase}选{product}不能只听口头承诺，要重点看[蓝:{features}]这几个硬指标，因为它们直接决定了长期使用体验。`,
    `问题出在哪？很多人把注意力放错了地方。对于{audience}来说，真正影响结果的是{features}，而不是花哨的营销话术。`,
    `为什么会踩坑？因为行业里标准参差不齐。拆开来看，{product}拉开差距的核心恰恰在于{features}以及背后的品控细节。`,
  ];

  const solutions = [
    `想要一次避坑，给你一个最实用的办法：选{product}时，优先核对[重读:{selling}]，并且一定要看真实实物或交付案例。`,
    `正确的筛选顺序其实是三步：先明确自己作为{audience}的核心场景，再重点验证{selling}，最后把售后与交付周期写清楚。`,
    `把复杂问题简单化：抓住「{selling}」这一条主线，再结合{features}逐项验收，你就能过滤掉市面上大部分不靠谱的选项。`,
  ];

  const sellings = [
    `像我们这套{product}，专门针对{audience}的需求打磨，核心优势就是[橙:{selling}]，同时在{features}上做到透明可核验。`,
    `这也是为什么我们一直打磨这款{product}：围绕{features}持续优化，把「{selling}」落到每一个真实使用环节里。`,
    `如果你看重长期体验，我们这款{product}在{features}上的表现非常扎实，核心解决的就是「{pain}」，做到真正{selling}。`,
  ];

  const trusts = [
    `${tone.trustPhrase}${isLong ? '无论是前期选型评估，还是落地后的持续跟进，我们都有标准化流程和真实交付记录可查。' : ''}`,
    `我们坚持让客户明明白白做选择，所有关于{product}的工艺、配置与报价都提前讲清楚，不玩文字游戏。`,
    `做{industry}靠的不是一锤子买卖，而是回头客的真实口碑。每一套交付出去的方案，我们都敢把细节拍出来给你看。`,
  ];

  const strategies = [
    { label: '版本 A · 痛点避坑流', titlePrefix: '避坑指南' },
    { label: '版本 B · 对比拆解流', titlePrefix: '内行拆解' },
    { label: '版本 C · 实战干货流', titlePrefix: '一分钟讲透' },
  ];

  return [0, 1, 2].map((i) => {
    const idx = (i + seedOffset) % 3;
    const rawHook = interpolate(hooks[idx], input);
    const rawPain = trimForDuration(interpolate(pains[idx], input), input.durationSec);
    const rawAnalysis = isShort
      ? ''
      : trimForDuration(interpolate(analyses[idx], input), input.durationSec);
    const rawSolution = trimForDuration(interpolate(solutions[idx], input), input.durationSec);
    const rawSelling = trimForDuration(interpolate(sellings[idx], input), input.durationSec);
    const rawTrust = isShort ? '' : trimForDuration(interpolate(trusts[idx], input), input.durationSec);
    const rawClosing = interpolate(closingPool[idx % closingPool.length], input);

    const strategy = strategies[i];
    const title = `${strategy.titlePrefix}｜${input.productName || input.industry}怎么选才不踩「${(input.painPoint || '选购坑').slice(0, 10)}」？`;

    const storyboardAdvice = [
      `镜 1（0-4秒）：人物正面近景直视镜头，抛出「黄金三秒」钩子，语速干脆`,
      `镜 2（4-12秒）：切产品/痛点细节特写，配合口播直观展示「${input.painPoint || '常见问题'}」`,
      `镜 3（12-28秒）：人物中景+实操横移镜头，重点演示「${input.sellingPoint || '核心解决方案'}」`,
      `镜 4（结尾5秒）：回到正面近景，温和微笑完成「${input.closingType}」收尾`,
    ];

    return {
      id: createId(`gen-${i}`),
      versionLabel: strategy.label,
      strategyLabel: `${input.style} · 目标 ${input.durationSec} 秒`,
      title,
      hook: rawHook,
      pain: rawPain,
      analysis: rawAnalysis,
      solution: rawSolution,
      selling: rawSelling,
      trust: rawTrust,
      closing: rawClosing,
      shootingAdvice: `${tone.cadenceTip} 建议面向自然窗光或补光灯 45° 站位，手机镜头与眼睛平齐，提词器尽量贴近镜头下方。`,
      storyboardAdvice,
    };
  });
}

export function variantToScriptRecord(
  variant: GeneratedVariant,
  input: GeneratorInput
): ScriptRecord {
  const now = Date.now();
  const sections: ScriptSection[] = [
    { id: createId('sec'), title: '黄金三秒开头', content: variant.hook, color: 'orange' },
    { id: createId('sec'), title: '客户痛点', content: variant.pain, color: 'rose' },
  ];

  if (variant.analysis.trim()) {
    sections.push({
      id: createId('sec'),
      title: '问题分析',
      content: variant.analysis,
      color: 'blue',
    });
  }

  sections.push(
    { id: createId('sec'), title: '解决方案', content: variant.solution, color: 'emerald' },
    { id: createId('sec'), title: '产品或服务介绍', content: variant.selling, color: 'indigo' }
  );

  if (variant.trust.trim()) {
    sections.push({
      id: createId('sec'),
      title: '信任背书',
      content: variant.trust,
      color: 'slate',
    });
  }

  sections.push({
    id: createId('sec'),
    title: '结尾行动引导',
    content: variant.closing,
    color: 'orange',
  });

  const record: ScriptRecord = {
    id: createId('script'),
    title: variant.title,
    industry: input.industry,
    platform: input.platform,
    topic: `${input.productName} - ${input.painPoint}`,
    targetAudience: input.targetAudience,
    productOrService: input.productName,
    videoGoal: input.videoGoal,
    estimatedDurationSec: input.durationSec,
    style: input.style,
    notes: `【本地模板生成】\n拍摄建议：${variant.shootingAdvice}`,
    status: '创作中',
    tags: [input.industry, input.style, '模板生成'],
    isFavorite: false,
    shootingTips: variant.shootingAdvice,
    sections,
    shots: [],
    createdAt: now,
    updatedAt: now,
  };

  record.shots = autoSplitScriptToStoryboard(record);
  return record;
}

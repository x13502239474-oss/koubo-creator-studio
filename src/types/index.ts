export type NavTab =
  | 'dashboard'
  | 'editor'
  | 'teleprompter'
  | 'storyboard'
  | 'library'
  | 'generator'
  | 'shooting'
  | 'rehearsal'
  | 'scripts'
  | 'settings';

export type Platform =
  | '抖音'
  | '快手'
  | '小红书'
  | '微信视频号'
  | 'B站'
  | 'TikTok'
  | 'YouTube Shorts'
  | 'Facebook Reels'
  | 'Instagram Reels'
  | '其他';

export const PLATFORMS: Platform[] = [
  '抖音',
  '快手',
  '小红书',
  '微信视频号',
  'B站',
  'TikTok',
  'YouTube Shorts',
  'Facebook Reels',
  'Instagram Reels',
  '其他',
];

export type ScriptStatus =
  | '灵感'
  | '创作中'
  | '待拍摄'
  | '拍摄中'
  | '已拍摄'
  | '已发布'
  | '已归档';

export const SCRIPT_STATUSES: ScriptStatus[] = [
  '灵感',
  '创作中',
  '待拍摄',
  '拍摄中',
  '已拍摄',
  '已发布',
  '已归档',
];

export type ScriptStyle =
  | '专业讲解'
  | '老板口吻'
  | '朋友聊天'
  | '知识科普'
  | '故事分享'
  | '销售转化'
  | '行业揭秘'
  | '简洁直接'
  | '幽默轻松'
  | '高端商务';

export const SCRIPT_STYLES: ScriptStyle[] = [
  '专业讲解',
  '老板口吻',
  '朋友聊天',
  '知识科普',
  '故事分享',
  '销售转化',
  '行业揭秘',
  '简洁直接',
  '幽默轻松',
  '高端商务',
];

export type SectionColor = 'blue' | 'slate' | 'orange' | 'emerald' | 'indigo' | 'rose';

export interface ScriptSection {
  id: string;
  title: string;
  content: string;
  color: SectionColor;
  collapsed?: boolean;
  notes?: string;
}

export type ShotSize = '大远景' | '远景' | '全景' | '中景' | '近景' | '特写' | '大特写';
export const SHOT_SIZES: ShotSize[] = ['大远景', '远景', '全景', '中景', '近景', '特写', '大特写'];

export type CameraAngle =
  | '平视'
  | '俯拍'
  | '仰拍'
  | '侧拍'
  | '正面拍摄'
  | '第一人称'
  | '过肩镜头'
  | '顶视角';
export const CAMERA_ANGLES: CameraAngle[] = [
  '平视',
  '俯拍',
  '仰拍',
  '侧拍',
  '正面拍摄',
  '第一人称',
  '过肩镜头',
  '顶视角',
];

export type CameraMovement =
  | '固定镜头'
  | '推镜'
  | '拉镜'
  | '横移'
  | '跟拍'
  | '环绕'
  | '摇镜'
  | '手持移动';
export const CAMERA_MOVEMENTS: CameraMovement[] = [
  '固定镜头',
  '推镜',
  '拉镜',
  '横移',
  '跟拍',
  '环绕',
  '摇镜',
  '手持移动',
];

export type ShotStatus = '待拍摄' | '拍摄中' | '已完成' | '需要重拍';
export const SHOT_STATUSES: ShotStatus[] = ['待拍摄', '拍摄中', '已完成', '需要重拍'];

export interface StoryboardShot {
  id: string;
  order: number;
  sectionId?: string;
  sectionTitle?: string;
  durationSec: number;
  visualContent: string;
  shotSize: ShotSize;
  cameraAngle: CameraAngle;
  cameraMovement: CameraMovement;
  actorAction: string;
  expressionTip: string;
  spokenText: string;
  screenSubtitle: string;
  props: string;
  location: string;
  bRollNotes: string;
  status: ShotStatus;
}

export interface ScriptRecord {
  id: string;
  title: string;
  industry: string;
  platform: Platform;
  topic: string;
  targetAudience: string;
  productOrService: string;
  videoGoal: string;
  estimatedDurationSec: number;
  style: ScriptStyle;
  notes: string;
  status: ScriptStatus;
  tags: string[];
  isFavorite: boolean;
  isPersonalTemplate?: boolean;
  isDemoCase?: boolean;
  shootingTips?: string;
  subtitleTips?: string;
  sections: ScriptSection[];
  shots: StoryboardShot[];
  createdAt: number;
  updatedAt: number;
}

export type MirrorMode = 'none' | 'horizontal' | 'vertical' | 'both';

export interface TeleprompterSettings {
  speed: number; // pixels per second (10 - 260)
  fontSize: number; // 20 - 120 px
  fontWeight: 400 | 500 | 600 | 700;
  lineHeight: number; // 1.2 - 2.6
  letterSpacing: number; // 0 - 10 px
  paddingX: number; // 16 - 160 px
  paddingY: number; // 40 - 240 px
  maxWidthPercent: number; // 40 - 100
  textAlign: 'left' | 'center';
  bgColor: string;
  textColor: string;
  mirrorMode: MirrorMode;
  showReadingLine: boolean;
  showCurrentHighlight: boolean;
  showEdgeFade: boolean;
  showStats: boolean;
  showSectionNav: boolean;
  showCues: boolean;
  countdownSec: number;
  orientationHint: 'auto' | 'portrait' | 'landscape' | 'tablet';
}

export interface AppSettings {
  id: 'app-settings';
  theme: 'dark' | 'light';
  defaultWordsPerMin: number;
  teleprompter: TeleprompterSettings;
  shootingChecklist: Record<string, boolean>;
}

export interface RehearsalRecord {
  id: string;
  scriptId: string;
  scriptTitle: string;
  actualDurationSec: number;
  targetDurationSec: number;
  charCount: number;
  wordsPerMin: number;
  createdAt: number;
}

export interface ShootingRecord {
  id: string;
  scriptId?: string;
  scriptTitle: string;
  durationSec: number;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
  notes?: string;
}

export interface FavoriteInspiration {
  id: string;
  kind: 'hook' | 'pain' | 'closing' | 'template';
  itemId: string;
  createdAt: number;
}

export type HookType =
  | '痛点型'
  | '反常识型'
  | '悬念型'
  | '提问型'
  | '避坑型'
  | '对比型'
  | '数字型'
  | '结果展示型'
  | '故事型'
  | '行业内幕型'
  | '客户案例型'
  | '场景代入型'
  | '认知纠偏型'
  | '省钱型'
  | '效率提升型';

export const HOOK_TYPES: HookType[] = [
  '痛点型',
  '反常识型',
  '悬念型',
  '提问型',
  '避坑型',
  '对比型',
  '数字型',
  '结果展示型',
  '故事型',
  '行业内幕型',
  '客户案例型',
  '场景代入型',
  '认知纠偏型',
  '省钱型',
  '效率提升型',
];

export interface HookItem {
  id: string;
  type: HookType;
  industry: string;
  content: string;
  tip?: string;
}

export type PainDimension =
  | '价格顾虑'
  | '售后保障'
  | '质量稳定'
  | '隐形收费'
  | '选型困难'
  | '交付周期'
  | '适配度担忧'
  | '购后后悔';

export const PAIN_DIMENSIONS: PainDimension[] = [
  '价格顾虑',
  '售后保障',
  '质量稳定',
  '隐形收费',
  '选型困难',
  '交付周期',
  '适配度担忧',
  '购后后悔',
];

export interface PainPointItem {
  id: string;
  industry: string;
  dimension: PainDimension;
  content: string;
  angle: string;
}

export type ClosingCategory =
  | '引导关注'
  | '引导点赞'
  | '引导收藏'
  | '引导评论'
  | '引导私信'
  | '引导咨询'
  | '引导领取资料'
  | '引导预约'
  | '引导了解产品'
  | '引导下一期观看'
  | '自然结束型';

export const CLOSING_CATEGORIES: ClosingCategory[] = [
  '引导关注',
  '引导点赞',
  '引导收藏',
  '引导评论',
  '引导私信',
  '引导咨询',
  '引导领取资料',
  '引导预约',
  '引导了解产品',
  '引导下一期观看',
  '自然结束型',
];

export interface ClosingItem {
  id: string;
  category: ClosingCategory;
  content: string;
  scenario: string;
}

export type TemplateCategory =
  | '产品介绍'
  | '产品测评'
  | '工厂展示'
  | '企业宣传'
  | '客户案例'
  | '知识科普'
  | '避坑指南'
  | '行业分析'
  | '创始人 IP'
  | '销售转化'
  | '服务流程'
  | '客户常见问题'
  | '产品对比'
  | '生产工艺'
  | '门店探访';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  '产品介绍',
  '产品测评',
  '工厂展示',
  '企业宣传',
  '客户案例',
  '知识科普',
  '避坑指南',
  '行业分析',
  '创始人 IP',
  '销售转化',
  '服务流程',
  '客户常见问题',
  '产品对比',
  '生产工艺',
  '门店探访',
];

export interface ScriptTemplateItem {
  id: string;
  title: string;
  category: TemplateCategory;
  industry: string;
  style: ScriptStyle;
  durationSec: number;
  summary: string;
  sections: Array<{
    title: string;
    content: string;
    color: SectionColor;
  }>;
}

export interface BackupPayload {
  schemaVersion: number;
  appName: 'koubo-creator-studio';
  exportedAt: string;
  scripts: ScriptRecord[];
  favorites: FavoriteInspiration[];
  rehearsals: RehearsalRecord[];
  shootingRecords: ShootingRecord[];
  settings: AppSettings;
}

import type {
  ScriptRecord,
  StoryboardShot,
  ShotSize,
  CameraAngle,
  CameraMovement,
} from '../types';
import { createId, stripNonSpokenCues, countTextMetrics } from '../utils/scriptUtils';

interface ShotPreset {
  shotSize: ShotSize;
  cameraAngle: CameraAngle;
  cameraMovement: CameraMovement;
  visualHint: string;
  actorAction: string;
  expressionTip: string;
  props: string;
  location: string;
  bRollNotes: string;
}

function pickPresetBySection(title: string, index: number, total: number): ShotPreset {
  const t = title;
  if (index === 0 || t.includes('开头') || t.includes('黄金')) {
    return {
      shotSize: '近景',
      cameraAngle: '正面拍摄',
      cameraMovement: '固定镜头',
      visualHint: '人物直视镜头提出核心问题或反常识观点，开头 2 秒动作干脆利落',
      actorAction: '身体微微前倾，食指轻点或摊手提问',
      expressionTip: '眼神坚定聚焦镜头，语速略快带出节奏感',
      props: '核心产品样品或手机/清单道具',
      location: '门店展厅 / 办公室背景干净处',
      bRollNotes: '可叠加 1 秒问题场景快切空镜',
    };
  }
  if (t.includes('痛点') || t.includes('问题')) {
    return {
      shotSize: '特写',
      cameraAngle: '俯拍',
      cameraMovement: '推镜',
      visualHint: '展示常见踩坑细节或对比劣质/普通样品，画面信息直观',
      actorAction: '手部指向关键瑕疵或差异部位进行讲解',
      expressionTip: '语气真诚共情，眉头微皱突出痛点感',
      props: '普通款与升级款对比件 / 实测工具',
      location: '样品台 / 车间或体验区',
      bRollNotes: '插入 2-3 秒客户常见痛点实拍特写',
    };
  }
  if (t.includes('分析') || t.includes('原理') || t.includes('原因')) {
    return {
      shotSize: '中景',
      cameraAngle: '平视',
      cameraMovement: '固定镜头',
      visualHint: '人物半身稳定口播，配合手势分点拆解底层原因',
      actorAction: '竖起手指依次比划「第一、第二、第三」',
      expressionTip: '沉稳自信，停顿清晰，展现专业度',
      props: '白板 / 剖面样品 / 纸质参数表',
      location: '办公桌前 / 展厅中景',
      bRollNotes: '配关键数字/对比参数花字卡片',
    };
  }
  if (t.includes('解决') || t.includes('产品') || t.includes('方案') || t.includes('工艺')) {
    return {
      shotSize: '近景',
      cameraAngle: '侧拍',
      cameraMovement: '横移',
      visualHint: '边演示边讲解解决方案，镜头随手部动作展示产品细节与结构',
      actorAction: '实际操作产品功能、开合测试或展示工艺细节',
      expressionTip: '自然流畅，重点词加重语气',
      props: '主推产品实物 / 测试仪器',
      location: '产品演示台 / 工厂产线',
      bRollNotes: '补拍 3 秒大特写材质纹理与运作瞬间',
    };
  }
  if (t.includes('背书') || t.includes('案例') || t.includes('信任')) {
    return {
      shotSize: '全景',
      cameraAngle: '平视',
      cameraMovement: '跟拍',
      visualHint: '展示真实工厂车间、门店环境、团队或已交付客户现场，建立强信任感',
      actorAction: '边走边介绍环境，自然抬手示意背后场景',
      expressionTip: '从容大方，语气实在不夸大',
      props: '质检报告 / 完工实景 / 生产设备',
      location: '工厂车间 / 门店实景 / 交付现场',
      bRollNotes: '穿插多组 1.5 秒交付实拍或检测画面',
    };
  }
  if (index === total - 1 || t.includes('结尾') || t.includes('引导')) {
    return {
      shotSize: '近景',
      cameraAngle: '正面拍摄',
      cameraMovement: '固定镜头',
      visualHint: '人物回到正面近景，温和自然收尾并给出清晰下一步指引',
      actorAction: '自然微笑，手势轻轻示意下方评论区或主页方向',
      expressionTip: '亲切真诚微笑，语速放缓留出收尾余韵',
      props: '无（保持画面干净聚焦人物）',
      location: '主拍摄点',
      bRollNotes: '最后 1.5 秒可淡出叠加品牌/主讲人名片字幕',
    };
  }

  return {
    shotSize: '中景',
    cameraAngle: '平视',
    cameraMovement: '固定镜头',
    visualHint: '人物中景自然讲解，画面留出下方字幕安全区',
    actorAction: '自然手势辅助表达重点',
    expressionTip: '眼神与镜头保持交流，节奏清晰',
    props: '相关辅助道具',
    location: '主拍摄场景',
    bRollNotes: '按口播关键词插入 1-2 个补充特写',
  };
}

function buildSubtitleSnippet(cleanText: string): string {
  const firstSentence = cleanText.split(/[。！？\n!?]/)[0]?.trim() ?? cleanText;
  if (firstSentence.length <= 24) return firstSentence;
  return `${firstSentence.slice(0, 22)}…`;
}

export function autoSplitScriptToStoryboard(
  script: ScriptRecord,
  wordsPerMin = 220
): StoryboardShot[] {
  const activeSections = script.sections.filter((s) => stripNonSpokenCues(s.content).length > 0);
  if (activeSections.length === 0) {
    return [
      {
        id: createId('shot'),
        order: 1,
        sectionTitle: '黄金三秒开头',
        durationSec: 4,
        visualContent: '人物正面近景直视镜头，提出本条视频核心问题',
        shotSize: '近景',
        cameraAngle: '正面拍摄',
        cameraMovement: '固定镜头',
        actorAction: '身体微微前倾，自然手势吸引注意力',
        expressionTip: '专注有力，第一句语速干脆',
        spokenText: '（请先在脚本编辑器中填写口播内容，再点击自动拆分分镜）',
        screenSubtitle: '开场核心问题',
        props: '核心产品或道具',
        location: '干净明亮的主拍摄点',
        bRollNotes: '准备 1 个开场空镜备用',
        status: '待拍摄',
      },
    ];
  }

  const shots: StoryboardShot[] = [];
  let order = 1;

  activeSections.forEach((section, idx) => {
    const clean = stripNonSpokenCues(section.content);
    const metrics = countTextMetrics(section.content, wordsPerMin);
    const preset = pickPresetBySection(section.title, idx, activeSections.length);

    // If a single section is long (> 18s), split into 2 shots for better visual rhythm
    if (metrics.estimatedSec > 18 && clean.length > 60) {
      const sentences = clean.split(/(?<=[。！？!?])/).filter((s) => s.trim().length > 0);
      const mid = Math.max(1, Math.ceil(sentences.length / 2));
      const part1 = sentences.slice(0, mid).join('').trim();
      const part2 = sentences.slice(mid).join('').trim();

      const dur1 = Math.max(3, countTextMetrics(part1, wordsPerMin).estimatedSec);
      const dur2 = Math.max(3, countTextMetrics(part2, wordsPerMin).estimatedSec);

      shots.push({
        id: createId('shot'),
        order: order++,
        sectionId: section.id,
        sectionTitle: `${section.title}（上半段）`,
        durationSec: dur1,
        visualContent: preset.visualHint,
        shotSize: preset.shotSize,
        cameraAngle: preset.cameraAngle,
        cameraMovement: preset.cameraMovement,
        actorAction: preset.actorAction,
        expressionTip: preset.expressionTip,
        spokenText: part1,
        screenSubtitle: buildSubtitleSnippet(part1),
        props: preset.props,
        location: preset.location,
        bRollNotes: preset.bRollNotes,
        status: '待拍摄',
      });

      if (part2) {
        shots.push({
          id: createId('shot'),
          order: order++,
          sectionId: section.id,
          sectionTitle: `${section.title}（下半段）`,
          durationSec: dur2,
          visualContent: `切换景别展示「${script.productOrService || script.industry}」细节或实操过程，打破单一画面疲劳`,
          shotSize: preset.shotSize === '特写' ? '中景' : '特写',
          cameraAngle: preset.cameraAngle === '正面拍摄' ? '侧拍' : '平视',
          cameraMovement: '推镜',
          actorAction: '配合口播节奏展示细节或切换手势',
          expressionTip: '语气自然衔接上一段，重点词稍作停顿',
          spokenText: part2,
          screenSubtitle: buildSubtitleSnippet(part2),
          props: preset.props,
          location: preset.location,
          bRollNotes: '用产品细节或使用画面覆盖部分口播',
          status: '待拍摄',
        });
      }
    } else {
      shots.push({
        id: createId('shot'),
        order: order++,
        sectionId: section.id,
        sectionTitle: section.title,
        durationSec: Math.max(3, metrics.estimatedSec),
        visualContent: preset.visualHint,
        shotSize: preset.shotSize,
        cameraAngle: preset.cameraAngle,
        cameraMovement: preset.cameraMovement,
        actorAction: preset.actorAction,
        expressionTip: preset.expressionTip,
        spokenText: clean,
        screenSubtitle: buildSubtitleSnippet(clean),
        props: preset.props,
        location: preset.location,
        bRollNotes: preset.bRollNotes,
        status: '待拍摄',
      });
    }
  });

  return shots;
}

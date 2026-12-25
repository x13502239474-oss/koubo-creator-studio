import { describe, expect, it } from 'vitest';
import { INDUSTRIES, INDUSTRY_NAMES } from '../../src/data/industries';
import { HOOKS } from '../../src/data/hooks';
import { PAIN_POINTS } from '../../src/data/painPoints';
import { CLOSINGS } from '../../src/data/closings';
import { SCRIPT_TEMPLATES } from '../../src/data/templates';
import { DEMO_CASES } from '../../src/data/cases';
import {
  SHOT_SIZE_GUIDE,
  CAMERA_ANGLE_GUIDE,
  CAMERA_MOVEMENT_GUIDE,
  SHOOTING_CHECKLIST_ITEMS,
} from '../../src/data/shootingKnowledge';
import {
  HOOK_TYPES,
  PAIN_DIMENSIONS,
  CLOSING_CATEGORIES,
  TEMPLATE_CATEGORIES,
  SHOT_SIZES,
  CAMERA_ANGLES,
  CAMERA_MOVEMENTS,
} from '../../src/types';
import {
  analyzeScriptDuration,
  createBlankScript,
  exportScriptAsMarkdown,
  exportScriptAsTxt,
  generateTitleAndCoverCopy,
  parseScriptText,
  stripNonSpokenCues,
} from '../../src/utils/scriptUtils';
import { autoSplitScriptToStoryboard } from '../../src/services/storyboardSplitter';
import {
  generateLocalScriptVariants,
  variantToScriptRecord,
} from '../../src/services/scriptGenerator';
import { validateBackupPayload } from '../../src/storage/db';

describe('Offline Inspiration Library Integrity', () => {
  it('covers all 36 industries', () => {
    expect(INDUSTRIES.length).toBeGreaterThanOrEqual(36);
    expect(new Set(INDUSTRY_NAMES).size).toBe(INDUSTRIES.length);
  });

  it('contains >= 300 unique hooks covering all 15 hook types and valid industries', () => {
    expect(HOOKS.length).toBeGreaterThanOrEqual(300);
    expect(new Set(HOOKS.map((h) => h.id)).size).toBe(HOOKS.length);
    const types = new Set(HOOKS.map((h) => h.type));
    for (const t of HOOK_TYPES) {
      expect(types.has(t)).toBe(true);
    }
    const validInd = new Set(INDUSTRY_NAMES);
    for (const h of HOOKS) {
      expect(validInd.has(h.industry)).toBe(true);
      expect(h.content.trim().length).toBeGreaterThan(8);
    }
  });

  it('contains >= 150 unique pain points covering all 8 dimensions', () => {
    expect(PAIN_POINTS.length).toBeGreaterThanOrEqual(150);
    expect(new Set(PAIN_POINTS.map((p) => p.id)).size).toBe(PAIN_POINTS.length);
    const dims = new Set(PAIN_POINTS.map((p) => p.dimension));
    for (const d of PAIN_DIMENSIONS) {
      expect(dims.has(d)).toBe(true);
    }
  });

  it('contains >= 150 unique compliant closing CTAs covering all 11 categories', () => {
    expect(CLOSINGS.length).toBeGreaterThanOrEqual(150);
    expect(new Set(CLOSINGS.map((c) => c.id)).size).toBe(CLOSINGS.length);
    const cats = new Set(CLOSINGS.map((c) => c.category));
    for (const c of CLOSING_CATEGORIES) {
      expect(cats.has(c)).toBe(true);
    }
  });

  it('contains >= 60 complete multi-section script templates covering all 15 categories', () => {
    expect(SCRIPT_TEMPLATES.length).toBeGreaterThanOrEqual(60);
    const cats = new Set(SCRIPT_TEMPLATES.map((t) => t.category));
    for (const c of TEMPLATE_CATEGORIES) {
      expect(cats.has(c)).toBe(true);
    }
    for (const tpl of SCRIPT_TEMPLATES) {
      expect(tpl.sections.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('contains 5 complete industry demo cases including bilingual foreign trade script', () => {
    expect(DEMO_CASES.length).toBeGreaterThanOrEqual(5);
    for (const demo of DEMO_CASES) {
      expect(demo.sections.length).toBeGreaterThanOrEqual(5);
      expect(demo.shots.length).toBeGreaterThanOrEqual(5);
    }
    const foreignTrade = DEMO_CASES.find((c) => c.industry === '外贸出口');
    expect(foreignTrade).toBeDefined();
    const combined = foreignTrade!.sections.map((s) => s.content).join(' ');
    expect(/[A-Za-z]{4,}/.test(combined)).toBe(true);
    expect(/[\u4e00-\u9fff]{10,}/.test(combined)).toBe(true);
  });

  it('contains complete shot size, angle, movement guides and 8 pre-shoot checklist items', () => {
    for (const sz of SHOT_SIZES) expect(SHOT_SIZE_GUIDE[sz]).toBeDefined();
    for (const ag of CAMERA_ANGLES) expect(CAMERA_ANGLE_GUIDE[ag]).toBeDefined();
    for (const mv of CAMERA_MOVEMENTS) expect(CAMERA_MOVEMENT_GUIDE[mv]).toBeDefined();
    expect(SHOOTING_CHECKLIST_ITEMS.length).toBeGreaterThanOrEqual(8);
  });
});

describe('Script Markup, Duration Calculator & Exporters', () => {
  it('parses highlight and shooter-only cues accurately and strips cues for spoken text', () => {
    const raw =
      '你是不是也遇到过[重读:隔音差]的问题？[停顿:1.5s][看镜头]重点看[蓝:三道密封胶条]和[橙:PA66隔热条][微笑]。';
    const parsed = parseScriptText(raw);
    expect(parsed.some((p) => p.type === 'emphasis' && p.text === '隔音差')).toBe(true);
    expect(parsed.some((p) => p.type === 'cue' && p.cueKind === 'pause')).toBe(true);
    expect(parsed.some((p) => p.type === 'highlight-blue' && p.text === '三道密封胶条')).toBe(true);
    expect(parsed.some((p) => p.type === 'highlight-orange' && p.text === 'PA66隔热条')).toBe(true);

    const pure = stripNonSpokenCues(raw);
    expect(pure).toBe('你是不是也遇到过隔音差的问题？重点看三道密封胶条和PA66隔热条。');
    expect(pure).not.toContain('停顿');
    expect(pure).not.toContain('看镜头');
    expect(pure).not.toContain('微笑');
  });

  it('calculates Chinese chars, English words, pause seconds, and section breakdown', () => {
    const demo = DEMO_CASES[2]; // bilingual foreign trade case
    const analysis = analyzeScriptDuration(demo.sections, 220, 60);
    expect(analysis.chineseChars).toBeGreaterThan(50);
    expect(analysis.englishWords).toBeGreaterThan(20);
    expect(analysis.totalEstimatedSec).toBeGreaterThan(15);
    expect(analysis.perSection.length).toBe(demo.sections.length);
  });

  it('exports TXT and Markdown cleanly and generates 8 title styles & cover copy', () => {
    const demo = DEMO_CASES[0];
    const txt = exportScriptAsTxt(demo, false);
    const md = exportScriptAsMarkdown(demo);
    expect(txt).toContain(demo.title);
    expect(txt).not.toContain('[停顿');
    expect(md).toContain(`# ${demo.title}`);
    expect(md).toContain('## 分镜脚手架');

    const { titles, covers } = generateTitleAndCoverCopy({
      topic: '断桥铝门窗价格差',
      industry: '门窗定制',
      product: '断桥铝系统窗',
      audience: '新房业主',
    });
    expect(titles.length).toBe(8);
    expect(covers.length).toBe(3);
  });
});

describe('Local Script Generator, Storyboard Splitter & Backup Validator', () => {
  it('generates 3 distinct variants and converts to a script with auto-split shots', () => {
    const input = {
      industry: '全屋定制',
      productName: 'ENF级实木颗粒板衣柜',
      productFeatures: '激光封边、海蒂诗缓冲铰链、透明投影报价',
      targetAudience: '刚收房的新房业主',
      painPoint: '低价套餐进店后各种五金见光板加钱增项',
      sellingPoint: '清单式一口价透明核算',
      videoGoal: '预约免费量尺',
      durationSec: 60,
      style: '老板口吻' as const,
      closingType: '引导咨询' as const,
      platform: '抖音' as const,
    };
    const variants = generateLocalScriptVariants(input, 0);
    expect(variants.length).toBe(3);
    expect(new Set(variants.map((v) => v.hook)).size).toBe(3);

    const record = variantToScriptRecord(variants[0], input);
    expect(record.sections.length).toBeGreaterThanOrEqual(5);
    expect(record.shots.length).toBeGreaterThanOrEqual(4);
  });

  it('splits an empty script safely with a fallback starter shot', () => {
    const blank = createBlankScript();
    const shots = autoSplitScriptToStoryboard(blank);
    expect(shots.length).toBe(1);
    expect(shots[0].order).toBe(1);
  });

  it('rejects malformed backup JSON and accepts valid backup payloads', () => {
    expect(validateBackupPayload(null).valid).toBe(false);
    expect(validateBackupPayload({ appName: 'wrong' }).valid).toBe(false);
    expect(
      validateBackupPayload({
        schemaVersion: 1,
        appName: 'koubo-creator-studio',
        exportedAt: new Date().toISOString(),
        scripts: [DEMO_CASES[0]],
        favorites: [],
        rehearsals: [],
        shootingRecords: [],
      }).valid
    ).toBe(true);
  });
});

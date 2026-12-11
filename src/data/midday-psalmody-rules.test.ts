import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { HourSectionItem, StructuredLiturgyBlock } from '../types/liturgy';
import {
  applyMiddayPsalmodyRulesToHourItems,
  getSeasonalSingleMiddayAntiphon,
  resolveMiddayAntiphonMode,
} from './midday-psalmody-rules';
import {
  enrichPsalmCanticleClosingBlocks,
  normalizeDisplayBlocks,
} from '../lib/liturgy-block-format';
import { DATA_SCHEMA_VERSION, DATA_VERSION } from '../services/data-schema-version';

function loadPsalterDayHourSections(
  week: 1 | 2 | 3 | 4,
  day: number,
  hour: 'MIDDAY_TERCE' | 'MIDDAY_SEXT' | 'MIDDAY_NONE'
): HourSectionItem[] {
  const filePath = path.resolve(process.cwd(), `public/data/kpv-book/psalter-w${week}.json`);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const rawSections = data.days[String(day)].hours[hour] ?? [];
  return rawSections.map((s: any) => ({
    id: s.id,
    titleByLang: { vi: s.title },
    citation: s.citation,
    blocksByLang: { vi: s.blocks ?? [] },
  }));
}

function renderSectionBlocks(sec: HourSectionItem, lang = 'vi'): StructuredLiturgyBlock[] {
  const raw = sec.blocksByLang[lang] ?? sec.blocksByLang.vi ?? [];
  const title = sec.titleByLang[lang] ?? sec.titleByLang.vi ?? sec.id;
  const normalized = normalizeDisplayBlocks(raw, title);
  const explicitClosing =
    sec.psalmodyClosing?.explicitClosingAntiphonByLang?.[lang] ??
    sec.psalmodyClosing?.explicitClosingAntiphonByLang?.vi ??
    null;
  return enrichPsalmCanticleClosingBlocks(normalized, {
    sectionTitle: title,
    sectionCitation: sec.citation,
    lang,
    suppressClosingAntiphon: sec.psalmodyClosing?.suppressClosingAntiphon,
    explicitClosingAntiphon: explicitClosing,
    keepAsSingleUnit: sec.psalmodyClosing?.keepAsSingleUnit,
    singleAntiphonAcrossSubUnits: sec.psalmodyClosing?.singleAntiphonAcrossSubUnits,
  });
}

test('resolveMiddayAntiphonMode enforces SINGLE for Special Seasons & Solemnities/Feasts and TRIPLE for Ordinary Time', () => {
  assert.equal(resolveMiddayAntiphonMode({ season: 'ADVENT', rankCode: 'WEEKDAY' }), 'SINGLE');
  assert.equal(resolveMiddayAntiphonMode({ season: 'CHRISTMAS', rankCode: 'WEEKDAY' }), 'SINGLE');
  assert.equal(resolveMiddayAntiphonMode({ season: 'LENT', rankCode: 'WEEKDAY' }), 'SINGLE');
  assert.equal(resolveMiddayAntiphonMode({ season: 'TRIDUUM', rankCode: 'TRIDUUM' }), 'SINGLE');
  assert.equal(resolveMiddayAntiphonMode({ season: 'EASTER', rankCode: 'WEEKDAY' }), 'SINGLE');
  assert.equal(
    resolveMiddayAntiphonMode({ season: 'ORDINARY_2', rankCode: 'SOLEMNITY_PROPER' }),
    'SINGLE'
  );
  assert.equal(resolveMiddayAntiphonMode({ season: 'ORDINARY_2', rankCode: 'FEAST' }), 'SINGLE');

  assert.equal(resolveMiddayAntiphonMode({ season: 'ORDINARY_1', rankCode: 'WEEKDAY' }), 'TRIPLE');
  assert.equal(
    resolveMiddayAntiphonMode({ season: 'ORDINARY_2', rankCode: 'MEMORIAL_OBLIGATORY' }),
    'TRIPLE'
  );
  assert.equal(
    resolveMiddayAntiphonMode({ season: 'ORDINARY_2', rankCode: 'SUNDAY_ORDINARY' }),
    'TRIPLE'
  );
});

test('Case A — Friday Week II Advent (2026-12-11) Giờ Sáu uses 1 single Advent antiphon across all 3 psalms with exact order', () => {
  const rawW2D5Sext = loadPsalterDayHourSections(2, 5, 'MIDDAY_SEXT');
  const ruled = applyMiddayPsalmodyRulesToHourItems(rawW2D5Sext, {
    activeHour: 'MIDDAY_SEXT',
    season: 'ADVENT',
    seasonWeek: 2,
    dayOfWeek: 5,
    celebrationSlug: 'seasonal-default',
    rankCode: 'WEEKDAY',
    lang: 'vi',
  });

  const psalmSections = ruled.filter((s) =>
    /^(?:Ca vịnh|Tv\s*\d+)/i.test(s.titleByLang.vi ?? '')
  );
  assert.equal(psalmSections.length, 3);

  const expectedAnt = getSeasonalSingleMiddayAntiphon({
    season: 'ADVENT',
    activeHour: 'MIDDAY_SEXT',
  })!.vi;
  assert.ok(expectedAnt.includes('Thiên Thần Gáp-ri-en nói cùng Đức Ma-ri-a'));

  const p1Blocks = renderSectionBlocks(psalmSections[0]);
  const p2Blocks = renderSectionBlocks(psalmSections[1]);
  const p3Blocks = renderSectionBlocks(psalmSections[2]);

  // Psalm 1: Opening single ĐC: -> verses -> Doxology -> NO closing ĐC:
  assert.equal(p1Blocks[0].type, 'antiphon');
  assert.equal(p1Blocks[0].text, expectedAnt);
  assert.equal(p1Blocks.filter((b) => b.type === 'antiphon').length, 1);
  assert.equal(p1Blocks.filter((b) => b.type === 'doxology').length, 1);
  assert.equal(p1Blocks[p1Blocks.length - 1].type, 'doxology');

  // Psalm 2: NO antiphon at all -> verses -> Doxology
  assert.equal(p2Blocks.filter((b) => b.type === 'antiphon').length, 0);
  assert.equal(p2Blocks.filter((b) => b.type === 'doxology').length, 1);
  assert.equal(p2Blocks[p2Blocks.length - 1].type, 'doxology');

  // Psalm 3: NO opening antiphon -> verses -> Doxology -> 1 repeated single ĐC: at the very end
  assert.notEqual(p3Blocks[0].type, 'antiphon');
  assert.equal(p3Blocks.filter((b) => b.type === 'doxology').length, 1);
  assert.equal(p3Blocks.filter((b) => b.type === 'antiphon').length, 1);
  assert.equal(p3Blocks[p3Blocks.length - 2].type, 'doxology');
  assert.equal(p3Blocks[p3Blocks.length - 1].type, 'antiphon');
  assert.equal(p3Blocks[p3Blocks.length - 1].text, expectedAnt);

  // Confirm zero Ordinary Time weekday antiphons leaked into Advent
  const allRenderedText = [...p1Blocks, ...p2Blocks, ...p3Blocks]
    .map((b) => b.text ?? '')
    .join('\n');
  assert.ok(!allRenderedText.includes('Xin Chúa lấy tình thương mà an ủi'));
  assert.ok(!allRenderedText.includes('bênh đỡ con chống lại kẻ tấn công'));
  assert.ok(!allRenderedText.includes('Hạnh phúc thay ai được Thiên Chúa sửa sai'));
});

test('Case A — Advent Giờ Ba & Giờ Chín and Lent/Easter/Christmas/Solemnity apply exact single antiphon rules', () => {
  const w2d5Terce = applyMiddayPsalmodyRulesToHourItems(
    loadPsalterDayHourSections(2, 5, 'MIDDAY_TERCE'),
    { activeHour: 'MIDDAY_TERCE', season: 'ADVENT', seasonWeek: 2, dayOfWeek: 5, rankCode: 'WEEKDAY' }
  );
  const terceP1 = renderSectionBlocks(w2d5Terce.find((s) => /Tv 118/i.test(s.titleByLang.vi))!);
  const terceP3 = renderSectionBlocks(w2d5Terce.find((s) => /Tv 59/i.test(s.titleByLang.vi))!);
  assert.ok(terceP1[0].text?.includes('Như lời các ngôn sứ đã báo trước'));
  assert.equal(terceP3[terceP3.length - 1].text, terceP1[0].text);

  const w2d5None = applyMiddayPsalmodyRulesToHourItems(
    loadPsalterDayHourSections(2, 5, 'MIDDAY_NONE'),
    { activeHour: 'MIDDAY_NONE', season: 'ADVENT', seasonWeek: 2, dayOfWeek: 5, rankCode: 'WEEKDAY' }
  );
  const noneP1 = renderSectionBlocks(w2d5None.find((s) => /Tv 118/i.test(s.titleByLang.vi))!);
  const noneP3 = renderSectionBlocks(w2d5None.find((s) => /Tv 59/i.test(s.titleByLang.vi))!);
  assert.ok(noneP1[0].text?.includes('Đức Ma-ri-a nói: Lời chào như vậy có nghĩa gì?'));
  assert.equal(noneP3[noneP3.length - 1].text, noneP1[0].text);

  // Easter Sext
  const easterSext = applyMiddayPsalmodyRulesToHourItems(
    loadPsalterDayHourSections(1, 2, 'MIDDAY_SEXT'),
    { activeHour: 'MIDDAY_SEXT', season: 'EASTER', seasonWeek: 2, dayOfWeek: 2, rankCode: 'WEEKDAY' }
  );
  const easterPsalms = easterSext.filter((s) => /^(?:Ca vịnh|Tv\s*\d+)/i.test(s.titleByLang.vi));
  assert.equal(renderSectionBlocks(easterPsalms[0])[0].text, getSeasonalSingleMiddayAntiphon({ season: 'EASTER', activeHour: 'MIDDAY_SEXT' })!.vi);
  assert.equal(renderSectionBlocks(easterPsalms[1]).filter((b) => b.type === 'antiphon').length, 0);
  assert.equal(renderSectionBlocks(easterPsalms[2]).slice(-1)[0].text, getSeasonalSingleMiddayAntiphon({ season: 'EASTER', activeHour: 'MIDDAY_SEXT' })!.vi);

  // Multi-division single-section psalm in Special Season (W1 d0 Sunday Tv 117 I/II/III in Advent)
  const w1d0Sext = applyMiddayPsalmodyRulesToHourItems(
    loadPsalterDayHourSections(1, 0, 'MIDDAY_SEXT'),
    { activeHour: 'MIDDAY_SEXT', season: 'ADVENT', seasonWeek: 1, dayOfWeek: 0, rankCode: 'SUNDAY_ADVENT_LENT_EASTER' }
  );
  const tv117Sec = w1d0Sext.find((s) => /Tv 117/i.test(s.titleByLang.vi))!;
  const tv117Rendered = renderSectionBlocks(tv117Sec);
  const tv117Ants = tv117Rendered.filter((b) => b.type === 'antiphon');
  const tv117Dox = tv117Rendered.filter((b) => b.type === 'doxology');
  assert.equal(tv117Dox.length, 3, 'Tv 117 I/II/III has 3 official psalm divisions -> 3 Doxologies');
  assert.equal(tv117Ants.length, 2, 'Single-antiphon mode has 1 opening ĐC: and 1 closing ĐC:');
  assert.equal(tv117Rendered[0].type, 'antiphon');
  assert.equal(tv117Rendered[tv117Rendered.length - 1].type, 'antiphon');
  assert.equal(tv117Ants[0].text, tv117Ants[1].text);
});

test('Case B — Ordinary Time Weekday Giờ Sáu preserves 3 distinct antiphons repeated after each psalm + Doxology', () => {
  const rawW2D5Sext = loadPsalterDayHourSections(2, 5, 'MIDDAY_SEXT');
  const ruled = applyMiddayPsalmodyRulesToHourItems(rawW2D5Sext, {
    activeHour: 'MIDDAY_SEXT',
    season: 'ORDINARY_2',
    seasonWeek: 15,
    dayOfWeek: 5,
    celebrationSlug: 'seasonal-default',
    rankCode: 'WEEKDAY',
    lang: 'vi',
  });

  const psalmSections = ruled.filter((s) =>
    /^(?:Ca vịnh|Tv\s*\d+)/i.test(s.titleByLang.vi ?? '')
  );
  assert.equal(psalmSections.length, 3);

  const openingTexts: string[] = [];
  for (const sec of psalmSections) {
    const blocks = renderSectionBlocks(sec);
    const ants = blocks.filter((b) => b.type === 'antiphon');
    const dox = blocks.filter((b) => b.type === 'doxology');
    assert.equal(ants.length, 2, `${sec.titleByLang.vi} must have opening & closing ĐC:`);
    assert.equal(dox.length, 1, `${sec.titleByLang.vi} must have 1 Doxology`);
    assert.equal(blocks[0].type, 'antiphon');
    assert.equal(blocks[blocks.length - 2].type, 'doxology');
    assert.equal(blocks[blocks.length - 1].type, 'antiphon');
    assert.equal(ants[0].text, ants[1].text);
    openingTexts.push(ants[0].text!);
  }
  assert.equal(new Set(openingTexts).size, 3, 'All 3 Ordinary Time psalms must have 3 distinct antiphons');
});

test('Rule 2 — Continuous single-unit multi-segment psalm (e.g. 2 parts of Tv 118 merged into 1 unit) never inserts mid-unit Doxology', () => {
  const mergedTv118: HourSectionItem = {
    id: 'merged-tv-118',
    titleByLang: { vi: 'Ca vịnh · Tv 118 (119), 73-88' },
    citation: 'Tv 118 (119), 73-88',
    blocksByLang: {
      vi: [
        { type: 'antiphon', role: 'ALL', label: 'ĐC:', text: 'Xin Chúa lấy tình thương mà an ủi.' },
        { type: 'rubric', label: 'HEADING', text: 'Tv 118, 73-80' },
        { type: 'verse', role: 'CHOIR_1', stanza: 1, lines: ['Tay Chúa đã nắn con nên hình nên dạng,'] },
        { type: 'doxology', role: 'ALL', text: 'Vinh danh Chúa Cha và Chúa Con...' },
        { type: 'rubric', label: 'HEADING', text: 'Tv 118, 81-88' },
        { type: 'verse', role: 'CHOIR_2', stanza: 2, lines: ['Hồn con khao khát ơn Ngài cứu độ,'] },
      ],
    },
  };

  const ruled = applyMiddayPsalmodyRulesToHourItems([mergedTv118], {
    activeHour: 'MIDDAY_SEXT',
    season: 'ORDINARY_2',
    rankCode: 'WEEKDAY',
  });
  const rendered = renderSectionBlocks(ruled[0]);
  const doxIndices = rendered
    .map((b, i) => (b.type === 'doxology' ? i : -1))
    .filter((i) => i >= 0);

  assert.equal(doxIndices.length, 1, 'Merged single psalm unit must have ONLY ONE Doxology');
  assert.equal(
    doxIndices[0],
    rendered.length - 2,
    'Single Doxology must appear only after ALL verses (right before repeated ĐC:)'
  );
  assert.equal(rendered[rendered.length - 1].type, 'antiphon');
});

test('Rule 3 — All 28 days × 3 Midday hours in 4-Week Psalter have valid psalms, clean titles, and bumped DATA_SCHEMA_VERSION', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.11.3');
  assert.equal(DATA_VERSION, '2026.12.11.3');

  for (const week of [1, 2, 3, 4] as const) {
    const filePath = path.resolve(process.cwd(), `public/data/kpv-book/psalter-w${week}.json`);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    for (let d = 0; d <= 6; d++) {
      for (const h of ['MIDDAY_TERCE', 'MIDDAY_SEXT', 'MIDDAY_NONE'] as const) {
        const secs: any[] = data.days[String(d)].hours[h] ?? [];
        const psalms = secs.filter((s) => /^(?:Ca vịnh|Tv\s*\d+|Thánh vịnh)/i.test(s.title ?? ''));
        assert.ok(
          psalms.length >= 1 && psalms.length <= 3,
          `W${week} d${d} ${h} must have 1..3 psalm sections, found ${psalms.length}`
        );
        const totalAntiphons = psalms.reduce(
          (sum, s) => sum + (s.blocks ?? []).filter((b: any) => b.type === 'antiphon').length,
          0
        );
        assert.equal(
          totalAntiphons,
          3,
          `W${week} d${d} ${h} must contain all 3 Ordinary Time Midday psalm antiphons`
        );
      }
    }
  }

  // Spot-check specific repaired entries
  const w2d6Terce = loadPsalterDayHourSections(2, 6, 'MIDDAY_TERCE');
  assert.equal(
    w2d6Terce.filter((s) => /^(?:Ca vịnh|Tv\s*\d+)/i.test(s.titleByLang.vi)).length,
    3,
    'W2 d6 MIDDAY_TERCE must have all 3 psalms restored'
  );
  const w2d6Sext = loadPsalterDayHourSections(2, 6, 'MIDDAY_SEXT');
  assert.equal(
    w2d6Sext.filter((s) => /^(?:Ca vịnh|Tv\s*\d+)/i.test(s.titleByLang.vi)).length,
    3,
    'W2 d6 MIDDAY_SEXT must have all 3 psalms restored'
  );
  const w4d1Sext = loadPsalterDayHourSections(4, 1, 'MIDDAY_SEXT');
  assert.ok(
    w4d1Sext.some((s) => s.titleByLang.vi === 'Ca vịnh · Tv 118 (119), 129-136'),
    'W4 d1 must show Tv 118 (119), 129-136'
  );
  const w4d4Sext = loadPsalterDayHourSections(4, 4, 'MIDDAY_SEXT');
  const w4d4Prayer = w4d4Sext.find((s) => /Lời nguyện/i.test(s.titleByLang.vi));
  assert.equal(w4d4Prayer?.blocksByLang.vi.length, 1, 'W4 d4 Lời nguyện must contain only Thursday prayer');
});

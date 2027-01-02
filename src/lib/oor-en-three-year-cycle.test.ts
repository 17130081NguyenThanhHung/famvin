import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  clearKpvBookEnMemoryCache,
  clearKpvBookMemoryCache,
  getEnglishKpvUnavailableNotice,
  loadEnOorReadings,
  lookupOorReadingsEnEntry,
  mergeEnglishMemorialOrFeastWithBase,
  resolveEnglishKpvHourSections,
  resolveSeasonalCycleOorEntry,
} from './kpv-book-loader';
import { assembleEnglishLiturgicalHour } from '../engine/liturgical-hour-assembler';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { buildInstantForLocalDateTime } from '../engine/timezone-clock';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import { enrichPsalmCanticleClosingBlocks } from './liturgy-block-format';
import { formatScriptureVerses } from '../services/scripture-verse-formatter';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import type { HourSectionItem } from '../types/liturgy';

const VIETNAMESE_DIACRITICS_RE =
  /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/;

function installFsFetch(): { restore: () => void } {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    const match = urlStr.match(/\/data\/(kpv-book(?:-en)?)\/(.+)$/);
    if (!match) {
      return new Response('Not found', { status: 404 });
    }
    const filePath = path.resolve(process.cwd(), 'public/data', match[1], match[2]);
    const raw = await fs.readFile(filePath, 'utf8');
    return new Response(raw, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  return {
    restore: () => {
      globalThis.fetch = originalFetch;
      clearKpvBookMemoryCache();
      clearKpvBookEnMemoryCache();
    },
  };
}

function resolveDay(dateISO: string, timeHHMM = '08:00', branchCode = 'CM') {
  const instant = buildInstantForLocalDateTime(dateISO, timeHHMM, 'Asia/Ho_Chi_Minh');
  return resolveLiturgicalDay({
    instant,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: 'en',
  });
}

function flattenEn(sections: HourSectionItem[]): string {
  return sections
    .map((sec) => {
      const title = sec.titleByLang?.en ?? '';
      const citation = sec.citation ?? '';
      const blocks = (sec.blocksByLang?.en ?? [])
        .map((b) =>
          [b.label, b.text, b.leader, b.people, ...(b.lines ?? [])]
            .filter(Boolean)
            .join('\n')
        )
        .join('\n');
      return `${title} ${citation}\n${blocks}`;
    })
    .join('\n\n');
}

function getSectionText(sec: HourSectionItem | undefined): string {
  if (!sec) return '';
  return (sec.blocksByLang?.en ?? [])
    .map((b) =>
      [b.label, b.text, b.leader, b.people, ...(b.lines ?? [])]
        .filter(Boolean)
        .join('\n')
    )
    .join('\n');
}

test('1. 2026-12-30 EN OFFICE_OF_READINGS renders full 8-part office with zero placeholder, inline Psalm 89 verses, Colossians 1:15–2:3, St. Hippolytus, Te Deum, and Collect', async () => {
  const { restore } = installFsFetch();
  try {
    const day = resolveDay('2026-12-30', '08:00');
    const resolved = await assembleEnglishLiturgicalHour(day, 'OFFICE_OF_READINGS');
    assert.ok(resolved, '2026-12-30 EN OOR must resolve');
    assert.ok(resolved.sections.length >= 12, `Expected >= 12 sections, got ${resolved.sections.length}`);

    const allText = flattenEn(resolved.sections);
    assert.equal(VIETNAMESE_DIACRITICS_RE.test(allText), false, 'Zero Vietnamese leakage on 2026-12-30 EN OOR');
    assert.equal(/being prepared for the English edition/i.test(allText), false, 'Must have ZERO "being prepared" placeholder');

    // Hymn: "Bethlehem, of noblest cities" (NOT "Oh, come, all ye faithful")
    const hymnSec = resolved.sections.find((s) => /^Hymn$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(hymnSec, 'Missing Hymn section');
    const hymnText = getSectionText(hymnSec);
    assert.match(hymnText, /Bethlehem, of noblest cities/i);
    assert.equal(/Oh, come, all ye faithful/i.test(hymnText), false, 'Hymn must NOT be "Oh, come, all ye faithful"');

    // 3 Psalms: Psalm 85, Psalm 89:2–38 (Part I), Psalm 89:2–38 (Part II)
    const psalmSections = resolved.sections.filter((s) =>
      /^Psalmody\s*·/i.test((s.titleByLang?.en ?? '').trim())
    );
    assert.equal(psalmSections.length, 3, 'Expected exactly 3 Psalmody sections');

    const [ps85, ps89p1, ps89p2] = psalmSections;
    assert.match(ps85.titleByLang?.en ?? '', /Psalm 85\b/);
    assert.match(ps89p1.titleByLang?.en ?? '', /Psalm 89:2[–-]38\s*\(Part I\)/);
    assert.match(ps89p2.titleByLang?.en ?? '', /Psalm 89:2[–-]38\s*\(Part II\)/);

    // Every psalm has full verses
    for (const ps of psalmSections) {
      const verseBlocks = (ps.blocksByLang?.en ?? []).filter((b) => b.type === 'verse');
      assert.ok(
        verseBlocks.length >= 4,
        `${ps.titleByLang?.en} must render full poetic stanzas (got ${verseBlocks.length})`
      );
    }

    // Psalm 85 has Psalm-prayer between Doxology and Closing Ant.
    const ps85Blocks = enrichPsalmCanticleClosingBlocks(ps85.blocksByLang?.en ?? [], {
      sectionTitle: ps85.titleByLang?.en,
      lang: 'en',
    });
    const ps85DoxIdx = ps85Blocks.findIndex((b) => b.type === 'doxology');
    const ps85PrayerIdx = ps85Blocks.findIndex((b) => b.label === 'PSALM_PRAYER');
    assert.ok(ps85DoxIdx >= 0 && ps85PrayerIdx > ps85DoxIdx && ps85Blocks.length - 1 > ps85PrayerIdx);
    assert.equal(ps85Blocks[ps85Blocks.length - 1].type, 'antiphon');

    // Psalm 89 Part I has NO Psalm-prayer (followed by Part II); Part II HAS Psalm-prayer strictly between Doxology and Closing Ant.
    const ps89p1Blocks = ps89p1.blocksByLang?.en ?? [];
    assert.equal(
      ps89p1Blocks.some((b) => b.label === 'PSALM_PRAYER'),
      false,
      'Psalm 89 Part I must NOT have Psalm-prayer before Part II'
    );
    const ps89p2Blocks = enrichPsalmCanticleClosingBlocks(ps89p2.blocksByLang?.en ?? [], {
      sectionTitle: ps89p2.titleByLang?.en,
      lang: 'en',
    });
    const ps89p2DoxIdx = ps89p2Blocks.findIndex((b) => b.type === 'doxology');
    const ps89p2PrayerIdx = ps89p2Blocks.findIndex((b) => b.label === 'PSALM_PRAYER');
    assert.ok(ps89p2DoxIdx >= 0 && ps89p2PrayerIdx > ps89p2DoxIdx && ps89p2Blocks.length - 1 > ps89p2PrayerIdx);
    assert.equal(ps89p2Blocks[ps89p2Blocks.length - 1].type, 'antiphon');

    // Transition Responsory
    assert.match(allText, /The Lord has made known, alleluia\./);
    assert.match(allText, /His saving power, alleluia\./);

    // First Reading: Colossians 1:15–2:3 with verse numbers for <sup> + Responsory (Colossians 1:18, 17)
    const r1Sec = resolved.sections.find((s) => /^First Reading$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(r1Sec, 'Missing First Reading section');
    assert.match(r1Sec.citation ?? '', /Colossians 1:15[–-]2:3/);
    const r1Paragraphs = (r1Sec.blocksByLang?.en ?? [])
      .filter((b) => b.type === 'paragraph' && !b.label && b.text)
      .map((b) => b.text!);
    assert.ok(r1Paragraphs.length >= 2, 'First Reading must have multiple scripture paragraphs');
    const tokenizedR1 = formatScriptureVerses(r1Paragraphs);
    const supCount = tokenizedR1.flat().filter((tok) => tok.type === 'verse').length;
    assert.ok(supCount >= 5, `Expected superscript verse tokens in Colossians 1:15–2:3, got ${supCount}`);

    const resp1Sec = resolved.sections.find((s) => /Colossians 1:18,\s*17/i.test(s.citation ?? ''));
    assert.ok(resp1Sec, 'Missing Responsory 1 with citation Colossians 1:18, 17');

    // Second Reading: Saint Hippolytus, priest — On the Refutation of All Heresies + Responsory (John 1:14; Baruch 3:38)
    const r2Sec = resolved.sections.find((s) => /^Second Reading$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(r2Sec, 'Missing Second Reading section');
    const r2Text = getSectionText(r2Sec);
    assert.match(r2Text, /Saint Hippolytus, priest/i);
    assert.match(r2Text, /On the Refutation of All Heresies/i);

    const resp2Sec = resolved.sections.find((s) => /John 1:14;\s*Baruch 3:38/i.test(s.citation ?? ''));
    assert.ok(resp2Sec, 'Missing Responsory 2 with citation John 1:14; Baruch 3:38');

    // Te Deum + Concluding Prayer present
    const teDeumSec = resolved.sections.find((s) => /Te Deum/i.test(s.titleByLang?.en ?? ''));
    assert.ok(teDeumSec, 'Te Deum must be present during Christmas Octave (2026-12-30)');
    assert.match(getSectionText(teDeumSec), /You are God: we praise you;/);

    const collectSec = resolved.sections.find((s) => /^Concluding Prayer$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(collectSec && getSectionText(collectSec).length > 30, 'Concluding Prayer must be present');

    // Notice helper no longer says "being prepared" for OFFICE_OF_READINGS
    const notice = getEnglishKpvUnavailableNotice('OFFICE_OF_READINGS', 'CHRISTMAS');
    assert.equal(/being prepared/i.test(notice), false);
    assert.match(notice, /Office of Readings/i);
  } finally {
    restore();
  }
});

test('2. Canonical single-year OOR default across Years A/B/C (Advent, Lent, Easter, Ordinary) + Sunday Gospel Canticle Antiphons A/B/C', async () => {
  const { restore } = installFsFetch();
  try {
    const { getYearCycleGospelAntiphon } = await import('../data/liturgical-year-abc-antiphons');

    // A. Sunday Gospel Canticle Antiphons follow the 3-year A/B/C cycle distinctly
    for (const key of ['ADVENT_1', 'LENT_1', 'EASTER_2'] as const) {
      const mpAntiphons = new Set(
        (['A', 'B', 'C'] as const).map((sundayCycle) =>
          getYearCycleGospelAntiphon({ key, sundayCycle, activeHour: 'MORNING_PRAYER' })
        )
      );
      const ep2Antiphons = new Set(
        (['A', 'B', 'C'] as const).map((sundayCycle) =>
          getYearCycleGospelAntiphon({ key, sundayCycle, activeHour: 'EVENING_PRAYER_2' })
        )
      );
      assert.equal(mpAntiphons.size, 3, `${key}: Morning Prayer Benedictus antiphons must vary across A/B/C`);
      assert.equal(ep2Antiphons.size, 3, `${key}: Evening Prayer II Magnificat antiphons must vary across A/B/C`);
    }

    // B. Office of Readings uses canonical single-year default across Years A/B/C (no artificial 3-year duplication)
    const seasonalSundayGroups: Array<{
      seasonName: string;
      dates: Array<{ dateISO: string; expectedCycle: 'A' | 'B' | 'C' }>;
    }> = [
      {
        seasonName: 'ADVENT',
        dates: [
          { dateISO: '2025-12-07', expectedCycle: 'A' },
          { dateISO: '2026-12-06', expectedCycle: 'B' },
          { dateISO: '2027-12-05', expectedCycle: 'C' },
        ],
      },
      {
        seasonName: 'LENT',
        dates: [
          { dateISO: '2026-03-01', expectedCycle: 'A' },
          { dateISO: '2027-02-21', expectedCycle: 'B' },
          { dateISO: '2028-03-12', expectedCycle: 'C' },
        ],
      },
      {
        seasonName: 'EASTER',
        dates: [
          { dateISO: '2026-04-19', expectedCycle: 'A' },
          { dateISO: '2027-04-11', expectedCycle: 'B' },
          { dateISO: '2028-04-30', expectedCycle: 'C' },
        ],
      },
      {
        seasonName: 'ORDINARY',
        dates: [
          { dateISO: '2026-07-19', expectedCycle: 'A' },
          { dateISO: '2027-07-18', expectedCycle: 'B' },
          { dateISO: '2028-07-16', expectedCycle: 'C' },
        ],
      },
    ];

    for (const group of seasonalSundayGroups) {
      const r1Signatures = new Set<string>();

      for (const { dateISO, expectedCycle } of group.dates) {
        const day = resolveDay(dateISO, '08:00');
        assert.equal(
          day.sundayCycle,
          expectedCycle,
          `${dateISO} (${group.seasonName}) expected Sunday Cycle ${expectedCycle}, got ${day.sundayCycle}`
        );

        const resolved = await assembleEnglishLiturgicalHour(day, 'OFFICE_OF_READINGS');
        assert.ok(resolved, `${dateISO} (${group.seasonName} Year ${expectedCycle}) must resolve`);

        const fullText = flattenEn(resolved.sections);
        assert.equal(VIETNAMESE_DIACRITICS_RE.test(fullText), false, `${dateISO}: zero Vietnamese leakage`);
        assert.equal(/being prepared/i.test(fullText), false, `${dateISO}: zero placeholder`);

        const hymnSec = resolved.sections.find((s) => /^Hymn$/i.test((s.titleByLang?.en ?? '').trim()));
        assert.ok(hymnSec && getSectionText(hymnSec).length > 40, `${dateISO}: missing Hymn`);

        const psalmSections = resolved.sections.filter((s) =>
          /^Psalmody\s*·/i.test((s.titleByLang?.en ?? '').trim())
        );
        assert.equal(psalmSections.length, 3, `${dateISO}: expected 3 Psalms`);
        for (const ps of psalmSections) {
          const verses = (ps.blocksByLang?.en ?? []).filter((b) => b.type === 'verse');
          assert.ok(verses.length >= 2, `${dateISO} ${ps.titleByLang?.en}: expected non-empty verses`);
        }

        const r1Sec = resolved.sections.find((s) => /^First Reading$/i.test((s.titleByLang?.en ?? '').trim()));
        const r2Sec = resolved.sections.find((s) => /^Second Reading$/i.test((s.titleByLang?.en ?? '').trim()));
        const collectSec = resolved.sections.find((s) => /^Concluding Prayer$/i.test((s.titleByLang?.en ?? '').trim()));

        assert.ok(r1Sec && getSectionText(r1Sec).length > 80, `${dateISO}: missing First Reading`);
        assert.ok(r2Sec && getSectionText(r2Sec).length > 80, `${dateISO}: missing Second Reading`);
        assert.ok(collectSec && getSectionText(collectSec).length > 30, `${dateISO}: missing Concluding Prayer`);

        // Te Deum rule check: omitted in Lent, included in Advent/Easter/Ordinary Sundays
        const hasTeDeum = resolved.sections.some((s) => /Te Deum/i.test(s.titleByLang?.en ?? ''));
        if (group.seasonName === 'LENT') {
          assert.equal(hasTeDeum, false, `${dateISO}: Lent Sunday must NOT include Te Deum`);
        } else {
          assert.equal(hasTeDeum, true, `${dateISO}: ${group.seasonName} Sunday must include Te Deum`);
        }

        r1Signatures.add(`${r1Sec.citation ?? ''}|${getSectionText(r1Sec).slice(0, 80)}`);
      }

      assert.equal(
        r1Signatures.size,
        1,
        `${group.seasonName}: canonical single-year default OOR must share the same primary First Reading across Years A/B/C`
      );
    }
  } finally {
    restore();
  }
});

test('3. Optional 2-Year OOR Biblical Lectionary override (yearCycle: "I" | "II") selects distinct Year I (ODD) vs Year II (EVEN) readings across seasons', async () => {
  const { restore } = installFsFetch();
  try {
    const oorData = await loadEnOorReadings();

    for (const season of ['ADVENT', 'CHRISTMAS', 'LENT', 'EASTER', 'ORDINARY_2'] as const) {
      // Single-year default (no yearCycle passed)
      const defA = resolveSeasonalCycleOorEntry(oorData, {
        season,
        sundayCycle: 'A',
        weekdayCycle: 'ODD',
        psalterWeek: 1,
        dayOfWeek: 3,
        isSundayOrSolemnity: false,
      });
      const defB = resolveSeasonalCycleOorEntry(oorData, {
        season,
        sundayCycle: 'B',
        weekdayCycle: 'EVEN',
        psalterWeek: 1,
        dayOfWeek: 3,
        isSundayOrSolemnity: false,
      });
      assert.ok(defA && defB, `${season}: default single-year OOR must resolve`);
      assert.equal(defA.yearCycle, undefined);
      assert.equal(defA.reading1.citation, defB.reading1.citation, `${season}: default OOR stays consistent single-year`);

      // Explicit optional 2-year lectionary: yearCycle 'I' (ODD) vs 'II' (EVEN)
      const yearI = resolveSeasonalCycleOorEntry(oorData, {
        season,
        yearCycle: 'I',
        psalterWeek: 2,
        dayOfWeek: 3,
        isSundayOrSolemnity: false,
      });
      const yearII = resolveSeasonalCycleOorEntry(oorData, {
        season,
        yearCycle: 'II',
        psalterWeek: 2,
        dayOfWeek: 3,
        isSundayOrSolemnity: false,
      });
      assert.ok(yearI && yearII, `${season}: yearCycle I & II must resolve`);
      assert.equal(yearI.yearCycle, 'I');
      assert.equal(yearII.yearCycle, 'II');
      assert.notEqual(
        yearI.reading1.citation,
        yearII.reading1.citation,
        `${season}: yearCycle I (ODD) vs II (EVEN) First Readings must be distinct`
      );
      assert.notEqual(
        yearI.reading2.source,
        yearII.reading2.source,
        `${season}: yearCycle I (ODD) vs II (EVEN) Second Readings must be distinct`
      );
    }

    // Also verify explicit legacy bySundayCycle query compatibility
    const sunA = resolveSeasonalCycleOorEntry(oorData, {
      season: 'ORDINARY_2',
      sundayCycle: 'A',
      useSundayCycleOverride: true,
      psalterWeek: 1,
      dayOfWeek: 0,
      isSundayOrSolemnity: true,
    });
    const sunC = resolveSeasonalCycleOorEntry(oorData, {
      season: 'ORDINARY_2',
      sundayCycle: 'C',
      useSundayCycleOverride: true,
      psalterWeek: 1,
      dayOfWeek: 0,
      isSundayOrSolemnity: true,
    });
    assert.ok(sunA && sunC);
    assert.notEqual(sunA.reading1.citation, sunC.reading1.citation);
  } finally {
    restore();
  }
});

test('4. Newly verified proper entries: 01-02 (Sts. Basil & Gregory), 01-04 (St. Elizabeth Ann Seton incl. bySlug), 12-20 (Advent IV Sunday), 12-24 (Late Advent)', async () => {
  const { restore } = installFsFetch();
  try {
    const oorData = await loadEnOorReadings();

    // Verify bySlug['elizabeth-ann-seton'] === '01-04' and byFixedMmDd registrations
    assert.equal(oorData.bySlug?.['elizabeth-ann-seton'], '01-04');
    assert.equal(oorData.byFixedMmDd?.['01-02'], '01-02');
    assert.equal(oorData.byFixedMmDd?.['01-04'], '01-04');
    assert.equal(oorData.byFixedMmDd?.['12-20'], '12-20');
    assert.equal(oorData.byFixedMmDd?.['12-24'], '12-24');

    // Direct bySlug lookup for St. Elizabeth Ann Seton
    const setonLookup = lookupOorReadingsEnEntry(oorData, {
      displayedSlug: 'elizabeth-ann-seton',
      mmdd: '01-04',
      lookupMmdd: '01-04',
      isHolyFamilyDay: false,
      isSeasonalOption: false,
    });
    assert.equal(setonLookup?.key, '01-04');

    // 1) 01-02: Saints Basil the Great and Gregory Nazianzen (Psalter Week I Saturday: Psalm 105 Parts I/II/III; Isaiah 61:1-11; St. Gregory Nazianzen Oration 43; hasTeDeum: false)
    const jan02Day = resolveDay('2027-01-02', '08:00');
    const jan02Res = await assembleEnglishLiturgicalHour(jan02Day, 'OFFICE_OF_READINGS');
    assert.ok(jan02Res, '2027-01-02 EN OOR must resolve');
    const jan02Txt = flattenEn(jan02Res.sections);
    assert.equal(VIETNAMESE_DIACRITICS_RE.test(jan02Txt), false);
    assert.equal(/being prepared/i.test(jan02Txt), false);
    assert.match(jan02Txt, /Psalm 105 \(Part I\)/);
    assert.match(jan02Txt, /Psalm 105 \(Part II\)/);
    assert.match(jan02Txt, /Psalm 105 \(Part III\)/);
    assert.match(jan02Txt, /Isaiah 61:1[–-]11/);
    assert.match(jan02Txt, /Gregory Nazianzen/i);
    assert.match(jan02Txt, /Two bodies, but a single spirit/i);
    assert.equal(
      jan02Res.sections.some((s) => /Te Deum/i.test(s.titleByLang?.en ?? '')),
      false,
      '01-02 memorial must NOT include Te Deum'
    );
    const jan02Psalms = jan02Res.sections.filter((s) => /^Psalmody\s*·/i.test((s.titleByLang?.en ?? '').trim()));
    assert.equal(jan02Psalms.length, 3);
    for (const ps of jan02Psalms) {
      assert.ok((ps.blocksByLang?.en ?? []).filter((b) => b.type === 'verse').length >= 4);
    }

    // 2) 01-04: Saint Elizabeth Ann Seton (Vincentian Family proper option on 2027-01-04)
    const jan04Day = resolveDay('2027-01-04', '08:00');
    const setonOpt = jan04Day.availableOptions.find((o) => /elizabeth-ann-seton/i.test(o.celebrationSlug));
    assert.ok(setonOpt, '2027-01-04 must expose St. Elizabeth Ann Seton Vincentian option');
    const jan04Res = await assembleEnglishLiturgicalHour(jan04Day, 'OFFICE_OF_READINGS', setonOpt);
    assert.ok(jan04Res, '2027-01-04 St. Elizabeth Ann Seton EN OOR must resolve');
    const jan04Txt = flattenEn(jan04Res.sections);
    assert.equal(VIETNAMESE_DIACRITICS_RE.test(jan04Txt), false);
    assert.equal(/being prepared/i.test(jan04Txt), false);
    assert.match(jan04Txt, /Isaiah 61:1[–-]11/);
    assert.match(jan04Txt, /Elizabeth Ann Seton/i);
    assert.match(jan04Txt, /Our daily work is to do the will of God/i);
    assert.equal(
      jan04Res.sections.some((s) => /Te Deum/i.test(s.titleByLang?.en ?? '')),
      false,
      '01-04 memorial must NOT include Te Deum'
    );

    // 3) 12-20: Fourth Sunday of Advent (Psalms 24, 67, 118; Isaiah 48:1-11; St. Bernard; hasTeDeum: true)
    const dec20Day = resolveDay('2026-12-20', '08:00');
    const dec20Res = await assembleEnglishLiturgicalHour(dec20Day, 'OFFICE_OF_READINGS');
    assert.ok(dec20Res, '2026-12-20 EN OOR must resolve');
    const dec20Txt = flattenEn(dec20Res.sections);
    assert.equal(VIETNAMESE_DIACRITICS_RE.test(dec20Txt), false);
    assert.equal(/being prepared/i.test(dec20Txt), false);
    assert.match(dec20Txt, /Psalm 24/);
    assert.match(dec20Txt, /Psalm 67/);
    assert.match(dec20Txt, /Psalm 118/);
    assert.match(dec20Txt, /Isaiah 48:1[–-]11/);
    assert.match(dec20Txt, /Saint Bernard/i);
    assert.match(dec20Txt, /The whole world awaits Mary’s reply/i);
    assert.equal(
      dec20Res.sections.some((s) => /Te Deum/i.test(s.titleByLang?.en ?? '')),
      true,
      '12-20 Fourth Sunday of Advent must include Te Deum'
    );

    // 4) 12-24: December 24th Late Advent (Isaiah 51:17-52:2, 7-10; St. Augustine; hasTeDeum: false)
    const dec24Day = resolveDay('2026-12-24', '08:00');
    const dec24Res = await assembleEnglishLiturgicalHour(dec24Day, 'OFFICE_OF_READINGS');
    assert.ok(dec24Res, '2026-12-24 EN OOR must resolve');
    const dec24Txt = flattenEn(dec24Res.sections);
    assert.equal(VIETNAMESE_DIACRITICS_RE.test(dec24Txt), false);
    assert.equal(/being prepared/i.test(dec24Txt), false);
    assert.match(dec24Txt, /Isaiah 51:17[–-]52:2,\s*7[–-]10/);
    assert.match(dec24Txt, /Saint Augustine/i);
    assert.match(dec24Txt, /Truth has arisen from the earth/i);
    assert.equal(
      dec24Res.sections.some((s) => /Te Deum/i.test(s.titleByLang?.en ?? '')),
      false,
      '12-24 Late Advent weekday must NOT include Te Deum'
    );

    // Verify WEB verse numbers tokenize cleanly into <sup> tokens on all 4 new entries
    for (const key of ['01-02', '01-04', '12-20', '12-24'] as const) {
      const paras = oorData.byKey[key]?.reading1?.paragraphs ?? [];
      const verseTokens = formatScriptureVerses(paras).flat().filter((t) => t.type === 'verse');
      assert.ok(verseTokens.length >= 4, `${key}: expected >= 4 verse tokens in WEB Reading 1, got ${verseTokens.length}`);
    }
  } finally {
    restore();
  }
});

test('5. Christmas Octave (12-25, 12-29, 12-31, 01-01), Epiphany, Baptism of the Lord, VI 23-date integrity & schema guards', async () => {
  const { restore } = installFsFetch();
  try {
    const oorData = await loadEnOorReadings();

    // Direct lookup checks for Epiphany and Baptism flags
    const epLookup = lookupOorReadingsEnEntry(oorData, {
      displayedSlug: 'seasonal-default',
      mmdd: '01-03',
      lookupMmdd: '01-03',
      isHolyFamilyDay: false,
      isEpiphanyDay: true,
      isBaptismDay: false,
      isSeasonalOption: true,
    });
    assert.equal(epLookup?.key, 'epiphany-of-the-lord');

    const bpLookup = lookupOorReadingsEnEntry(oorData, {
      displayedSlug: 'seasonal-default',
      mmdd: '01-10',
      lookupMmdd: '01-10',
      isHolyFamilyDay: false,
      isEpiphanyDay: false,
      isBaptismDay: true,
      isSeasonalOption: true,
    });
    assert.equal(bpLookup?.key, 'baptism-of-the-lord');

    // Pure helper check for resolveSeasonalCycleOorEntry
    const pureOrdDefault = resolveSeasonalCycleOorEntry(oorData, {
      season: 'ORDINARY_2',
      sundayCycle: 'C',
      weekdayCycle: 'EVEN',
      psalterWeek: 3,
      dayOfWeek: 0,
      isSundayOrSolemnity: true,
      feastTitle: '15th Sunday in Ordinary Time',
      fallbackCollect: 'O God, who show the light of your truth to those who go astray.',
    });
    assert.ok(pureOrdDefault);
    assert.equal(pureOrdDefault.psalms.length, 3);
    assert.equal(pureOrdDefault.concludingPrayer, 'O God, who show the light of your truth to those who go astray.');

    // End-to-end resolution for 12-25, 12-29, 12-31, 01-01, Epiphany (2027-01-03), Baptism (2027-01-10)
    const specialDates: Array<{ dateISO: string; expectedTitleOrText: RegExp }> = [
      { dateISO: '2026-12-25', expectedTitleOrText: /Isaiah 11|Nativity|Psalm 2/i },
      { dateISO: '2026-12-29', expectedTitleOrText: /Psalm 46|Psalm 72/i },
      { dateISO: '2026-12-31', expectedTitleOrText: /Psalm 96|Psalm 97|Psalm 98/i },
      { dateISO: '2027-01-01', expectedTitleOrText: /Psalm 24|Psalm 87|Psalm 99/i },
      { dateISO: '2027-01-03', expectedTitleOrText: /Psalm 72|Psalm 96/i },
      { dateISO: '2027-01-10', expectedTitleOrText: /Psalm 2|Psalm 29|Psalm 114/i },
    ];

    for (const { dateISO, expectedTitleOrText } of specialDates) {
      const day = resolveDay(dateISO, '08:00');
      const resolved = await assembleEnglishLiturgicalHour(day, 'OFFICE_OF_READINGS');
      assert.ok(resolved, `${dateISO} must resolve`);
      const text = flattenEn(resolved.sections);
      assert.equal(VIETNAMESE_DIACRITICS_RE.test(text), false, `${dateISO}: zero Vietnamese leakage`);
      assert.equal(/being prepared/i.test(text), false, `${dateISO}: zero placeholder`);
      assert.match(text, expectedTitleOrText, `${dateISO}: expected proper content`);

      const psalmSections = resolved.sections.filter((s) =>
        /^Psalmody\s*·/i.test((s.titleByLang?.en ?? '').trim())
      );
      assert.equal(psalmSections.length, 3, `${dateISO}: expected 3 Psalms`);
      for (const ps of psalmSections) {
        const verses = (ps.blocksByLang?.en ?? []).filter((b) => b.type === 'verse');
        assert.ok(verses.length >= 3, `${dateISO} ${ps.titleByLang?.en}: expected full verses (got ${verses.length})`);
      }

      const r1 = resolved.sections.find((s) => /^First Reading$/i.test((s.titleByLang?.en ?? '').trim()));
      const r2 = resolved.sections.find((s) => /^Second Reading$/i.test((s.titleByLang?.en ?? '').trim()));
      assert.ok(r1 && getSectionText(r1).length > 80, `${dateISO}: missing First Reading`);
      assert.ok(r2 && getSectionText(r2).length > 80, `${dateISO}: missing Second Reading`);
    }

    // Verify VI oor-readings-vi.json preserves all 23 canonical dates (2026-12-17..2027-01-08) untouched
    const viOorRaw = await fs.readFile(
      path.resolve(process.cwd(), 'public/data/kpv-book/oor-readings-vi.json'),
      'utf8'
    );
    const viOor = JSON.parse(viOorRaw) as { byDate: Record<string, unknown> };
    assert.equal(Object.keys(viOor.byDate).length, 23, 'oor-readings-vi.json must preserve all 23 dates');

    // Verify guardrails: DATA_SCHEMA_VERSION untouched
    assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
    assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
  } finally {
    restore();
  }
});

test('6. 2027-01-02 EN OFFICE_OF_READINGS (Sts. Basil & Gregory, Memorial) uses O God Our Help hymn, dynamic Psalter Week I Saturday Psalm 105 Parts I–III, Isaiah 61:1–11, St. Gregory Nazianzen, no Te Deum, and Basil & Gregory collect', async () => {
  const { restore } = installFsFetch();
  try {
    const day = resolveDay('2027-01-02', '08:00');
    const resolved = await assembleEnglishLiturgicalHour(day, 'OFFICE_OF_READINGS');
    assert.ok(resolved, '2027-01-02 EN OOR must resolve');

    // 1. Hymn starts with "O God, our help in ages past" (NOT "Bethlehem, of noblest cities" and NOT "Praise, my soul")
    const hymnSec = resolved.sections.find((s) => /^Hymn$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(hymnSec, 'Missing Hymn section on 2027-01-02');
    const hymnText = getSectionText(hymnSec).trim();
    assert.equal(
      hymnText.startsWith('O God, our help in ages past'),
      true,
      `Expected Hymn to start with "O God, our help in ages past", got: ${hymnText.slice(0, 80)}`
    );
    assert.equal(/Bethlehem, of noblest cities/i.test(hymnText), false, 'Hymn must NOT be "Bethlehem, of noblest cities"');
    assert.equal(/Praise, my soul/i.test(hymnText), false, 'Hymn must NOT be "Praise, my soul"');

    // 2. Psalmody sections are Psalm 105 (Part I), Psalm 105 (Part II), Psalm 105 (Part III) with non-empty verse stanzas
    const psalmSections = resolved.sections.filter((s) =>
      /^Psalmody\s*·/i.test((s.titleByLang?.en ?? '').trim())
    );
    assert.equal(psalmSections.length, 3, 'Expected exactly 3 Psalmody sections on 2027-01-02');
    assert.deepEqual(
      psalmSections.map((s) => s.titleByLang?.en?.trim()),
      [
        'Psalmody · Psalm 105 (Part I)',
        'Psalmody · Psalm 105 (Part II)',
        'Psalmody · Psalm 105 (Part III)',
      ]
    );
    for (const ps of psalmSections) {
      const verseBlocks = (ps.blocksByLang?.en ?? []).filter(
        (b) => b.type === 'verse' && Array.isArray(b.lines) && b.lines.length > 0
      );
      assert.ok(
        verseBlocks.length >= 4,
        `${ps.titleByLang?.en} must contain non-empty verse stanzas (got ${verseBlocks.length})`
      );
    }

    // 3. First Reading: Isaiah 61:1-11
    const r1Sec = resolved.sections.find((s) => /^First Reading$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(r1Sec, 'Missing First Reading on 2027-01-02');
    assert.match(r1Sec.citation ?? '', /Isaiah 61:1[–-]11/);

    // 4. Second Reading: Saint Gregory Nazianzen ("Two bodies, but a single spirit")
    const r2Sec = resolved.sections.find((s) => /^Second Reading$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(r2Sec, 'Missing Second Reading on 2027-01-02');
    const r2Text = getSectionText(r2Sec);
    assert.match(r2Text, /Saint Gregory Nazianzen/i);
    assert.match(r2Text, /Two bodies, but a single spirit/i);

    // 5. Te Deum is NOT included
    const teDeumSec = resolved.sections.find((s) => /Te Deum/i.test(s.titleByLang?.en ?? ''));
    assert.equal(teDeumSec, undefined, 'Te Deum must NOT be included on 2027-01-02 Memorial');

    // 6. Concluding Prayer is the St. Basil & Gregory collect
    const collectSec = resolved.sections.find((s) => /^Concluding Prayer$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(collectSec, 'Missing Concluding Prayer on 2027-01-02');
    const collectText = getSectionText(collectSec);
    assert.match(collectText, /Saints Basil and Gregory/i);
    assert.match(collectText, /give light to your Church/i);
  } finally {
    restore();
  }
});

test('7. Christmas season-advent-christmas.json has zero hymn title-lists, 2027-01-02 EN MORNING_PRAYER default Memorial uses 5-stanza "Jesus, our Teacher" Hymn, seasonal option uses 4-stanza "O come, all ye faithful", and Memorial Common Hymn priority works', async () => {
  const { restore } = installFsFetch();
  try {
    const raw = await fs.readFile(
      path.resolve(process.cwd(), 'public/data/kpv-book-en/season-advent-christmas.json'),
      'utf8'
    );
    assert.equal(
      /Go tell it on the mountain/i.test(raw),
      false,
      'season-advent-christmas.json must not contain "Go tell it on the mountain"'
    );
    assert.equal(
      /From Heaven high I come to you/i.test(raw),
      false,
      'season-advent-christmas.json must not contain "From Heaven high I come to you"'
    );

    const parsed = JSON.parse(raw) as {
      entriesById: Record<
        string,
        {
          hours?: Record<
            string,
            Array<{
              title?: string;
              blocks?: Array<{ type?: string; stanza?: number; lines?: string[] }>;
            }>
          >;
        }
      >;
    };

    // christmas-after-epiphany-d6 MORNING_PRAYER Hymn starts with a capitalized full stanza (not truncated "born in our darkness")
    const afterEp6MpSections = parsed.entriesById['christmas-after-epiphany-d6']?.hours?.MORNING_PRAYER ?? [];
    const afterEp6Hymn = afterEp6MpSections.find((s) => /^Hymn$/i.test((s.title ?? '').trim()));
    assert.ok(afterEp6Hymn, 'Missing christmas-after-epiphany-d6 MORNING_PRAYER Hymn section');
    const afterEp6Verses = (afterEp6Hymn.blocks ?? []).filter((b) => b.type === 'verse');
    assert.equal(afterEp6Verses.length, 4, 'christmas-after-epiphany-d6 MORNING_PRAYER Hymn must have 4 stanzas');
    const afterEp6FirstLine = (afterEp6Verses[0]?.lines?.[0] ?? '').trim();
    assert.match(afterEp6FirstLine, /^[A-Z]/, `First line must be capitalized, got: ${afterEp6FirstLine}`);
    assert.equal(
      /^born in our darkness/i.test(afterEp6FirstLine),
      false,
      'christmas-after-epiphany-d6 MORNING_PRAYER Hymn must not start with truncated "born in our darkness"'
    );
    assert.equal(afterEp6FirstLine.startsWith('O come, all ye faithful'), true);

    // Verify advent-w2-d6 remains untouched
    const advW2D6Hymn = (parsed.entriesById['advent-w2-d6']?.hours?.MORNING_PRAYER ?? []).find((s) =>
      /^Hymn$/i.test((s.title ?? '').trim())
    );
    assert.ok(advW2D6Hymn);
    assert.equal(
      advW2D6Hymn.blocks?.[1]?.lines?.[0],
      "Christ is the world's light, he and none other"
    );

    // Verify commons.json THANH_TIEN_SI MORNING_PRAYER Hymn is the 5-stanza Common of Doctors hymn (singular patron)
    const commonsRaw = await fs.readFile(
      path.resolve(process.cwd(), 'public/data/kpv-book-en/commons.json'),
      'utf8'
    );
    const commonsParsed = JSON.parse(commonsRaw) as {
      items: Record<
        string,
        {
          hours?: Record<
            string,
            Array<{
              id?: string;
              title?: string;
              blocks?: Array<{ type?: string; stanza?: number; lines?: string[] }>;
            }>
          >;
        }
      >;
    };
    const doctorsMpHymn = (commonsParsed.items.THANH_TIEN_SI?.hours?.MORNING_PRAYER ?? []).find((s) =>
      /^Hymn$/i.test((s.title ?? '').trim())
    );
    assert.ok(doctorsMpHymn, 'Missing THANH_TIEN_SI MORNING_PRAYER Hymn in commons.json');
    const doctorsVerses = (doctorsMpHymn.blocks ?? []).filter((b) => b.type === 'verse');
    assert.equal(doctorsVerses.length, 5, 'THANH_TIEN_SI MORNING_PRAYER Hymn must have 5 stanzas');
    assert.equal(doctorsVerses[0]?.lines?.[0], 'Jesus, our Teacher, loving Lord and Master,');
    assert.equal(doctorsVerses[4]?.lines?.[0], "May this day's patron, whom we gladly honor,");
    assert.equal(doctorsVerses[4]?.lines?.[3], 'In light eternal. Amen.');

    // 1) Verify 2027-01-02 EN MORNING_PRAYER (default Memorial — Sts. Basil & Gregory):
    //    Hymn starts with "Jesus, our Teacher, loving Lord and Master,", has 5 stanzas, and ends with "In light eternal. Amen."
    const jan02Day = resolveDay('2027-01-02', '08:00');
    const jan02Mp = await assembleEnglishLiturgicalHour(jan02Day, 'MORNING_PRAYER');
    assert.ok(jan02Mp, '2027-01-02 EN MORNING_PRAYER must resolve');
    const hymnSec = jan02Mp.sections.find((s) => /^Hymn$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(hymnSec, 'Missing Hymn section on 2027-01-02 EN MORNING_PRAYER');
    const verseBlocks = (hymnSec.blocksByLang?.en ?? []).filter((b) => b.type === 'verse');
    assert.equal(
      verseBlocks.length,
      5,
      `Expected 5 stanzas for 2027-01-02 EN MORNING_PRAYER Memorial Hymn, got ${verseBlocks.length}`
    );
    const firstLine = (verseBlocks[0]?.lines?.[0] ?? '').trim();
    assert.equal(
      firstLine,
      'Jesus, our Teacher, loving Lord and Master,',
      `Expected 2027-01-02 EN MORNING_PRAYER Hymn to start with "Jesus, our Teacher, loving Lord and Master,", got: ${firstLine}`
    );
    const lastLines = verseBlocks[verseBlocks.length - 1]?.lines ?? [];
    assert.equal(lastLines[0], "May this day's patrons, whom we gladly honor,");
    assert.equal(
      (lastLines[lastLines.length - 1] ?? '').trim(),
      'In light eternal. Amen.',
      `Expected 2027-01-02 EN MORNING_PRAYER Hymn to end with "In light eternal. Amen.", got: ${lastLines[lastLines.length - 1]}`
    );
    const hymnText = getSectionText(hymnSec);
    assert.equal(/Go tell it on the mountain|From Heaven high I come to you/i.test(hymnText), false);

    // 2) Verify 2027-01-02 EN MORNING_PRAYER (isSeasonalOption: true — Saturday before Epiphany):
    //    Hymn starts with "O come, all ye faithful, joyful and triumphant," (4 stanzas, zero title-list bug)
    const jan02SeasonalMp = await resolveEnglishKpvHourSections({
      resolvedDay: jan02Day,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'seasonal-default',
      displayedTitle: 'Saturday before Epiphany',
      displayedRankCode: 'WEEKDAY_CHRISTMAS',
      isSeasonalOption: true,
    });
    assert.ok(jan02SeasonalMp, '2027-01-02 EN MORNING_PRAYER (isSeasonalOption: true) must resolve');
    const seasonalHymnSec = jan02SeasonalMp.sections.find((s) =>
      /^Hymn$/i.test((s.titleByLang?.en ?? '').trim())
    );
    assert.ok(seasonalHymnSec, 'Missing Hymn section on 2027-01-02 EN MORNING_PRAYER seasonal option');
    const seasonalVerses = (seasonalHymnSec.blocksByLang?.en ?? []).filter((b) => b.type === 'verse');
    assert.equal(
      seasonalVerses.length,
      4,
      `Expected 4 stanzas for 2027-01-02 seasonal MORNING_PRAYER Hymn, got ${seasonalVerses.length}`
    );
    const seasonalFirstLine = (seasonalVerses[0]?.lines?.[0] ?? '').trim();
    assert.equal(
      seasonalFirstLine,
      'O come, all ye faithful, joyful and triumphant,',
      `Expected seasonal Hymn to start with "O come, all ye faithful, joyful and triumphant,", got: ${seasonalFirstLine}`
    );
    const seasonalHymnText = getSectionText(seasonalHymnSec);
    assert.equal(/Go tell it on the mountain|From Heaven high I come to you/i.test(seasonalHymnText), false);

    // 3) Verify Memorial Common Hymn Priority in mergeEnglishMemorialOrFeastWithBase when properHour omits Hymn
    for (const hour of ['MORNING_PRAYER', 'EVENING_PRAYER_2'] as const) {
      const mergedWithCommonHymn = mergeEnglishMemorialOrFeastWithBase({
        basePsalterSections: [
          {
            id: 'seasonal-hymn',
            title: 'Hymn',
            blocks: [{ type: 'verse', role: 'ALL', stanza: 1, lines: ['Seasonal weekday hymn line'] }],
          },
          {
            id: 'psalm-1',
            title: 'Psalmody · Psalm 119',
            blocks: [{ type: 'verse', role: 'ALL', stanza: 1, lines: ['Psalm line'] }],
          },
        ],
        sundayW1Sections: [],
        commonSections: [
          {
            id: 'common-hymn',
            title: 'Hymn',
            blocks: [{ type: 'verse', role: 'ALL', stanza: 1, lines: ['Common of Saints hymn line'] }],
          },
        ],
        entry: {
          id: 'test-memorial',
          mmdd: '01-05',
          day: 5,
          month: 1,
          title: 'Test Memorial',
          rankNote: 'Memorial',
          commonRef: 'THANH_TIEN_SI',
          hours: { [hour]: [] },
          properSections: [],
        },
        activeHour: hour,
        isMemorial: true,
      });
      const mergedHymn = mergedWithCommonHymn.find((s) => /^Hymn$/i.test(s.title));
      assert.equal(
        mergedHymn?.blocks[0]?.lines?.[0],
        'Common of Saints hymn line',
        `Memorial without proper Hymn (${hour}) must use matched Common of Saints Hymn over seasonal weekday Hymn`
      );
    }
  } finally {
    restore();
  }
});


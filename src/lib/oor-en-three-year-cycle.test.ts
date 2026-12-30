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

test('2. 3-Year Sunday Cycle (A / B / C) across Advent, Lent, Easter, and Ordinary Time resolves complete 8-part OOR with distinct Year A/B/C First Readings and ZERO placeholder', async () => {
  const { restore } = installFsFetch();
  try {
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
        3,
        `${group.seasonName}: Year A, B, C Sunday First Readings must all be distinct`
      );
    }
  } finally {
    restore();
  }
});

test('3. 2-Year Weekday Cycle (ODD Year I vs EVEN Year II) selects distinct First & Second Readings across 2026 (EVEN), 2027 (ODD), and 2028 (EVEN) with ZERO placeholder', async () => {
  const { restore } = installFsFetch();
  try {
    const seasonalWeekdayGroups: Array<{
      seasonName: string;
      evenDate1: string;
      oddDate: string;
      evenDate2: string;
    }> = [
      { seasonName: 'ORDINARY', evenDate1: '2026-07-15', oddDate: '2027-07-14', evenDate2: '2028-07-12' },
      { seasonName: 'LENT', evenDate1: '2026-03-04', oddDate: '2027-02-24', evenDate2: '2028-03-15' },
      { seasonName: 'EASTER', evenDate1: '2026-04-22', oddDate: '2027-04-14', evenDate2: '2028-05-03' },
      { seasonName: 'ADVENT', evenDate1: '2025-12-10', oddDate: '2026-12-09', evenDate2: '2027-12-09' },
    ];

    for (const group of seasonalWeekdayGroups) {
      const resolveWeekday = async (dateISO: string, expectedWeekdayCycle: 'ODD' | 'EVEN') => {
        const day = resolveDay(dateISO, '08:00');
        assert.equal(
          day.weekdayCycle,
          expectedWeekdayCycle,
          `${dateISO} (${group.seasonName}) expected ${expectedWeekdayCycle}, got ${day.weekdayCycle}`
        );
        const seasonalOpt = day.availableOptions.find((o) => o.optionType === 'SEASONAL_WEEKDAY') ?? null;
        const resolved = await assembleEnglishLiturgicalHour(day, 'OFFICE_OF_READINGS', seasonalOpt);
        assert.ok(resolved, `${dateISO} must resolve`);

        const text = flattenEn(resolved.sections);
        assert.equal(VIETNAMESE_DIACRITICS_RE.test(text), false, `${dateISO}: zero Vietnamese leakage`);
        assert.equal(/being prepared/i.test(text), false, `${dateISO}: zero placeholder`);

        const psalmSections = resolved.sections.filter((s) =>
          /^Psalmody\s*·/i.test((s.titleByLang?.en ?? '').trim())
        );
        assert.equal(psalmSections.length, 3, `${dateISO}: expected 3 Psalms`);
        for (const ps of psalmSections) {
          const verses = (ps.blocksByLang?.en ?? []).filter((b) => b.type === 'verse');
          assert.ok(verses.length >= 2, `${dateISO} ${ps.titleByLang?.en}: expected verses`);
        }

        const r1 = resolved.sections.find((s) => /^First Reading$/i.test((s.titleByLang?.en ?? '').trim()));
        const r2 = resolved.sections.find((s) => /^Second Reading$/i.test((s.titleByLang?.en ?? '').trim()));
        assert.ok(r1 && r2, `${dateISO}: missing First or Second Reading`);
        return {
          r1Sig: `${r1.citation ?? ''}|${getSectionText(r1).slice(0, 80)}`,
          r2Sig: getSectionText(r2).slice(0, 100),
        };
      };

      const even1 = await resolveWeekday(group.evenDate1, 'EVEN');
      const odd = await resolveWeekday(group.oddDate, 'ODD');
      const even2 = await resolveWeekday(group.evenDate2, 'EVEN');

      assert.notEqual(
        odd.r1Sig,
        even1.r1Sig,
        `${group.seasonName}: Year I (ODD) vs Year II (EVEN) First Readings must be distinct`
      );
      assert.notEqual(
        odd.r2Sig,
        even1.r2Sig,
        `${group.seasonName}: Year I (ODD) vs Year II (EVEN) Second Readings must be distinct`
      );
      assert.equal(
        even1.r1Sig,
        even2.r1Sig,
        `${group.seasonName}: both EVEN years should share Year II First Reading`
      );
    }
  } finally {
    restore();
  }
});

test('4. Christmas Octave (12-25, 12-29, 12-31, 01-01), Epiphany, and Baptism of the Lord resolve cleanly with full verses and hydrated Psalm-prayers', async () => {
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
    const pureOrdC = resolveSeasonalCycleOorEntry(oorData, {
      season: 'ORDINARY_2',
      sundayCycle: 'C',
      weekdayCycle: 'EVEN',
      psalterWeek: 3,
      dayOfWeek: 0,
      isSundayOrSolemnity: true,
      feastTitle: '15th Sunday in Ordinary Time',
      fallbackCollect: 'O God, who show the light of your truth to those who go astray.',
    });
    assert.ok(pureOrdC);
    assert.equal(pureOrdC.psalms.length, 3);
    assert.equal(pureOrdC.concludingPrayer, 'O God, who show the light of your truth to those who go astray.');

    // End-to-end resolution for 12-25, 12-29, 12-31, 01-01, Epiphany (2027-01-03), Baptism (2027-01-10)
    const specialDates: Array<{ dateISO: string; expectedTitleOrText: RegExp }> = [
      { dateISO: '2026-12-25', expectedTitleOrText: /Isaiah 9|Nativity|Psalm 2/i },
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

    // Verify guardrails: DATA_SCHEMA_VERSION untouched
    assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
    assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
  } finally {
    restore();
  }
});

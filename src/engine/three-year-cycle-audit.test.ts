import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  addDaysUTC,
  computeSeasonalContext,
  parseISODateUTC,
  toISODateUTC,
} from './easter-calendar';
import { resolveLiturgicalDay } from './precedence-engine';
import { buildInstantForLocalDateTime } from './timezone-clock';
import {
  assembleEnglishLiturgicalHour,
  assembleLiturgicalHour,
} from './liturgical-hour-assembler';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import {
  clearKpvBookMemoryCache,
  lookupOorReadingsEnEntry,
  type KpvEnOorReadingsData,
  type KpvSeasonData,
} from '../lib/kpv-book-loader';
import { buildAfterEpiphanyDaySections } from '../data/christmas-liturgy-proper';
import type { LiturgicalSeasonCode } from '../types/liturgy';

const VALID_SEASONS = new Set<LiturgicalSeasonCode>([
  'ADVENT',
  'CHRISTMAS',
  'ORDINARY_1',
  'LENT',
  'TRIDUUM',
  'EASTER',
  'ORDINARY_2',
]);

function installFsFetchForAllKpvData(): () => void {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    const match = urlStr.match(/\/data\/(.+)$/);
    if (!match) {
      throw new Error(`Unexpected fetch URL in unit test: ${urlStr}`);
    }
    const filePath = path.resolve(process.cwd(), 'public/data', match[1]);
    const raw = await fs.readFile(filePath, 'utf8');
    return new Response(raw, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
    clearKpvBookMemoryCache();
  };
}

function resolveDayForBranch(
  dateISO: string,
  branchCode: 'CM' | 'DC',
  languageCode: 'vi' | 'en' = 'vi',
  timeHHMM = '08:00',
  celebrations = INITIAL_CELEBRATIONS
) {
  const instant = buildInstantForLocalDateTime(dateISO, timeHHMM, 'Asia/Ho_Chi_Minh');
  return resolveLiturgicalDay({
    instant,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    celebrations,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode,
  });
}

test('3-Year Liturgical Cycle Full Audit (2025-11-30 -> 2028-11-25, Years A/B/C + leap day 2028-02-29, CM & DC)', () => {
  const startDate = parseISODateUTC('2025-11-30');
  const endDate = parseISODateUTC('2028-11-25');
  const allDates: string[] = [];
  for (let cur = startDate; cur.getTime() <= endDate.getTime(); cur = addDaysUTC(cur, 1)) {
    allDates.push(toISODateUTC(cur));
  }

  assert.equal(allDates[0], '2025-11-30');
  assert.equal(allDates[allDates.length - 1], '2028-11-25');
  assert.ok(allDates.includes('2028-02-29'), 'Must include leap day 2028-02-29');
  assert.ok(allDates.length >= 1092, `Expected full 3 liturgical years, got ${allDates.length} days`);

  for (const branch of ['CM', 'DC'] as const) {
    for (const dateISO of allDates) {
      const seasonal = computeSeasonalContext(dateISO);
      assert.ok(
        VALID_SEASONS.has(seasonal.season),
        `[${branch} ${dateISO}] Invalid season: ${seasonal.season}`
      );
      assert.ok(
        seasonal.psalterWeek >= 1 && seasonal.psalterWeek <= 4,
        `[${branch} ${dateISO}] Invalid psalterWeek: ${seasonal.psalterWeek}`
      );

      const resolved = resolveDayForBranch(dateISO, branch, 'vi', '08:00');
      assert.equal(resolved.localDateISO, dateISO);
      assert.ok(
        VALID_SEASONS.has(resolved.season),
        `[${branch} ${dateISO}] Resolved invalid season: ${resolved.season}`
      );
      assert.ok(
        resolved.psalterWeek >= 1 && resolved.psalterWeek <= 4,
        `[${branch} ${dateISO}] Resolved invalid psalterWeek: ${resolved.psalterWeek}`
      );
      assert.ok(
        resolved.primaryCelebration.title.trim().length > 0,
        `[${branch} ${dateISO}] Primary celebration must have a title`
      );
      assert.ok(
        resolved.primaryCelebration.rankLabel.trim().length > 0,
        `[${branch} ${dateISO}] Primary celebration must have a rankLabel`
      );
    }
  }

  // 1. First Sunday of Advent year transitions (Year A / B / C)
  const advA = computeSeasonalContext('2025-11-30');
  assert.equal(advA.season, 'ADVENT');
  assert.equal(advA.seasonWeek, 1);
  assert.equal(advA.psalterWeek, 1);
  assert.equal(advA.sundayCycle, 'A');

  const advB = computeSeasonalContext('2026-11-29');
  assert.equal(advB.season, 'ADVENT');
  assert.equal(advB.seasonWeek, 1);
  assert.equal(advB.psalterWeek, 1);
  assert.equal(advB.sundayCycle, 'B');

  const advC = computeSeasonalContext('2027-11-28');
  assert.equal(advC.season, 'ADVENT');
  assert.equal(advC.seasonWeek, 1);
  assert.equal(advC.psalterWeek, 1);
  assert.equal(advC.sundayCycle, 'C');

  // Leap day 2028-02-29 (Tuesday before Ash Wednesday 2028-03-01)
  const leapDay = computeSeasonalContext('2028-02-29');
  assert.equal(leapDay.season, 'ORDINARY_1');
  assert.equal(leapDay.sundayCycle, 'C');
  assert.ok(leapDay.psalterWeek >= 1 && leapDay.psalterWeek <= 4);

  // 2. Ordinary Time Week 1 immediately after Baptism of the Lord (2026, 2027, 2028)
  for (const [baptismISO, ordWeek1StartISO] of [
    ['2026-01-11', '2026-01-12'],
    ['2027-01-10', '2027-01-11'],
    ['2028-01-09', '2028-01-10'],
  ] as const) {
    const bap = resolveDayForBranch(baptismISO, 'CM');
    assert.equal(bap.primaryCelebration.slug, 'baptism-of-the-lord', `${baptismISO} must be Baptism of the Lord`);
    const nextDay = computeSeasonalContext(ordWeek1StartISO);
    assert.equal(nextDay.season, 'ORDINARY_1', `${ordWeek1StartISO} must begin Ordinary Time I`);
    assert.equal(nextDay.seasonWeek, 1, `${ordWeek1StartISO} must be Ordinary Time Week 1`);
    assert.equal(nextDay.psalterWeek, 1, `${ordWeek1StartISO} must be Psalter Week 1`);
  }

  // 3. Ash Wednesday (W4) -> 1st Sunday of Lent (W1) across all 3 years
  for (const [ashWedISO, lent1ISO] of [
    ['2026-02-18', '2026-02-22'],
    ['2027-02-10', '2027-02-14'],
    ['2028-03-01', '2028-03-05'],
  ] as const) {
    const ash = computeSeasonalContext(ashWedISO);
    assert.equal(ash.season, 'LENT', `${ashWedISO} must be Lent`);
    assert.equal(ash.psalterWeek, 4, `${ashWedISO} (Ash Wednesday) must use Psalter Week 4`);

    const lent1 = computeSeasonalContext(lent1ISO);
    assert.equal(lent1.season, 'LENT', `${lent1ISO} must be Lent`);
    assert.equal(lent1.seasonWeek, 1, `${lent1ISO} must be 1st Sunday of Lent`);
    assert.equal(lent1.psalterWeek, 1, `${lent1ISO} must reset to Psalter Week 1`);
  }

  // 4. Resuming Ordinary Time II on Monday after Pentecost (2026-05-25, 2027-05-17, 2028-06-05)
  for (const [resumeISO, expectedWeek] of [
    ['2026-05-25', 8],
    ['2027-05-17', 7],
    ['2028-06-05', 9],
  ] as const) {
    const resumed = computeSeasonalContext(resumeISO);
    assert.equal(resumed.season, 'ORDINARY_2', `${resumeISO} must resume Ordinary Time II`);
    assert.equal(resumed.seasonWeek, expectedWeek, `${resumeISO} must resume at Ordinary Week ${expectedWeek}`);
    assert.equal(resumed.psalterWeek, ((expectedWeek - 1) % 4) + 1);
  }

  // 5. Canonical Solemnity transfers
  // 2027-03-25 (Holy Thursday) -> Annunciation transferred to 2027-04-05 (Mon after 2nd Sun of Easter)
  const mar25_2027 = resolveDayForBranch('2027-03-25', 'CM');
  assert.ok(
    mar25_2027.transferredOutCelebrations?.some(
      (t) => t.slug === 'annunciation' && t.observedDateISO === '2027-04-05'
    ),
    '2027-03-25 must transfer Annunciation to 2027-04-05'
  );
  const apr05_2027 = resolveDayForBranch('2027-04-05', 'CM');
  assert.equal(apr05_2027.primaryCelebration.slug, 'annunciation');
  assert.equal(apr05_2027.transferredFromISO, '2027-03-25');

  // 2028-03-19 (3rd Sunday of Lent) -> St. Joseph transferred to 2028-03-20
  const mar19_2028 = resolveDayForBranch('2028-03-19', 'CM');
  assert.ok(
    mar19_2028.transferredOutCelebrations?.some(
      (t) => t.slug === 'st-joseph' && t.observedDateISO === '2028-03-20'
    ),
    '2028-03-19 must transfer St. Joseph to 2028-03-20'
  );
  const mar20_2028 = resolveDayForBranch('2028-03-20', 'CM');
  assert.equal(mar20_2028.primaryCelebration.slug, 'st-joseph');
  assert.equal(mar20_2028.transferredFromISO, '2028-03-19');

  // 2027-05-09 (Ascension Sunday) on DC -> St. Louise de Marillac (SOLEMNITY_PROPER) transferred to 2027-05-10
  const may09_2027_dc = resolveDayForBranch('2027-05-09', 'DC');
  assert.equal(may09_2027_dc.primaryCelebration.slug, 'ascension-of-the-lord');
  assert.ok(
    may09_2027_dc.transferredOutCelebrations?.some(
      (t) => t.slug === 'st-louise-de-marillac' && t.observedDateISO === '2027-05-10'
    ),
    '2027-05-09 (DC) must transfer St. Louise de Marillac to 2027-05-10'
  );
  const may10_2027_dc = resolveDayForBranch('2027-05-10', 'DC');
  assert.equal(may10_2027_dc.primaryCelebration.slug, 'st-louise-de-marillac');
  assert.equal(may10_2027_dc.transferredFromISO, '2027-05-09');
});

test('BUG 1 Regression: FEAST_SAINT Morning Prayer (vi) ALWAYS uses Sunday Week I psalmody (Tv 62, Tc Đn 3, Tv 149)', async () => {
  const restore = installFsFetchForAllKpvData();
  try {
    const feastDates = [
      '2026-08-24', // St. Bartholomew
      '2026-09-21', // St. Matthew
      '2026-10-01', // St. Thérèse of the Child Jesus (FEAST in VN)
      '2026-10-28', // Sts. Simon & Jude
      '2026-11-30', // St. Andrew
    ];
    for (const dateISO of feastDates) {
      const day = resolveDayForBranch(dateISO, 'CM', 'vi', '08:00');
      assert.equal(day.primaryCelebration.rankCode, 'FEAST', `${dateISO} must be FEAST in vi`);

      const mp = await assembleLiturgicalHour(day, 'MORNING_PRAYER');
      assert.ok(mp, `${dateISO} Morning Prayer must resolve`);
      const titles = mp.sections.map((s) => s.titleByLang.vi);
      assert.ok(
        titles.some((t) => /Tv\s*62\s*\(63\)/i.test(t)),
        `${dateISO} Morning Prayer must include Sunday W1 Tv 62 (63); got: ${titles.join(' | ')}`
      );
      assert.ok(
        titles.some((t) => /Tc\s*Đn\s*3,57-88\.56/i.test(t)),
        `${dateISO} Morning Prayer must include Sunday W1 Tc Đn 3,57-88.56; got: ${titles.join(' | ')}`
      );
      assert.ok(
        titles.some((t) => /Tv\s*149/i.test(t)),
        `${dateISO} Morning Prayer must include Sunday W1 Tv 149; got: ${titles.join(' | ')}`
      );
    }
  } finally {
    restore();
  }
});

test('BUG 2 Regression: public/data/kpv-book-en/commons.json THANH_TIEN_SI Morning Prayer includes canonical Psalmody section', async () => {
  const raw = await fs.readFile(
    path.resolve(process.cwd(), 'public/data/kpv-book-en/commons.json'),
    'utf8'
  );
  const commons = JSON.parse(raw) as {
    items: Record<string, { hours: { MORNING_PRAYER?: Array<{ id: string; title: string; blocks: Array<{ type: string; text?: string }> }> } }>;
  };
  const doctorMp = commons.items.THANH_TIEN_SI?.hours?.MORNING_PRAYER ?? [];
  const psalmody = doctorMp.find((s) => s.title === 'Psalmody');
  assert.ok(psalmody, 'THANH_TIEN_SI MORNING_PRAYER must contain a Psalmody section');
  assert.ok(
    psalmody.blocks.some(
      (b) => b.type === 'rubric' && b.text === 'Psalms and canticle from Sunday, Week I, p. 23.'
    ),
    'THANH_TIEN_SI Psalmody must reference Sunday, Week I, p. 23.'
  );
  const antiphons = psalmody.blocks.filter((b) => b.type === 'antiphon');
  assert.equal(antiphons.length, 3, 'THANH_TIEN_SI Psalmody must have 3 Morning Prayer antiphons');
});

test('BUG 3 Regression: After-Epiphany Saturday EVENING_PRAYER_2 is non-null and 2026-01-10 Baptism First Vespers splits Tc 1 Tm 3,16 cleanly', async () => {
  const restore = installFsFetchForAllKpvData();
  try {
    // 3a. Direct check: buildAfterEpiphanyDaySections with dayOfWeek = 6 and EVENING_PRAYER_2 must not return null
    const seasonRaw = await fs.readFile(
      path.resolve(process.cwd(), 'public/data/kpv-book/season-advent-christmas.json'),
      'utf8'
    );
    const seasonData = JSON.parse(seasonRaw) as KpvSeasonData;
    const advent46 = seasonData.entries.find((e) => e.id === 'advent-46');
    assert.ok(advent46, 'advent-46 must exist in season-advent-christmas.json');

    const satEp2 = buildAfterEpiphanyDaySections({
      advent46,
      dayOfWeek: 6,
      activeHour: 'EVENING_PRAYER_2',
    });
    assert.ok(satEp2 && satEp2.length > 0, 'Saturday after Epiphany EVENING_PRAYER_2 must not return null');
    assert.ok(
      satEp2.some((s) => /Tc\s*1\s*Tm\s*3,16/i.test(s.title)),
      'Saturday after Epiphany evening must include separated Tc 1 Tm 3,16'
    );

    // 3b. End-to-end check on 2026-01-10 EVENING_PRAYER_1 (Kinh Chiều I · Lễ Chúa Giêsu Chịu Phép Rửa)
    const jan10Eve = resolveDayForBranch('2026-01-10', 'CM', 'vi', '17:00');
    assert.equal(jan10Eve.primaryCelebration.slug, 'baptism-of-the-lord');
    assert.equal(jan10Eve.isFirstVespersActive, true);

    const ep1 = await assembleLiturgicalHour(jan10Eve, 'EVENING_PRAYER_1');
    assert.ok(ep1, '2026-01-10 EVENING_PRAYER_1 must resolve');
    const titles = ep1.sections.map((s) => s.titleByLang.vi);
    const tv134Part2Sec = ep1.sections.find((s) => /Tv\s*134\s*\(135\)\s*,\s*II/i.test(s.titleByLang.vi));
    const tc1TmSec = ep1.sections.find((s) => /Tc\s*1\s*Tm\s*3,16/i.test(s.titleByLang.vi));

    assert.ok(tv134Part2Sec, `Must have Tv 134 (135), II section; got: ${titles.join(' | ')}`);
    assert.ok(tc1TmSec, `Must have separate 3rd canticle section Tc 1 Tm 3,16; got: ${titles.join(' | ')}`);

    const tv134Part2Text = tv134Part2Sec.blocksByLang.vi
      .map((b) => b.text ?? b.lines?.join(' ') ?? '')
      .join('\n');
    assert.equal(
      /Tc\s*1\s*Tm\s*3,16|Đức Kitô xuất hiện trong thân phận người phàm/i.test(tv134Part2Text),
      false,
      'Tv 134 (135), II must NOT embed Tc 1 Tm 3,16 text'
    );

    const tc1TmText = tc1TmSec.blocksByLang.vi
      .map((b) => b.text ?? b.lines?.join(' ') ?? '')
      .join('\n');
    assert.match(tc1TmText, /Đức Kitô xuất hiện trong thân phận người phàm/i);
  } finally {
    restore();
  }
});

test('BUG 4 Regression: 2027-05-09 (CM) St. Louise rankLabel is "Lễ Nhớ Bắt Buộc" and 2026-12-28 (EN) Midday Psalm 7 Part II title is explicit', async () => {
  const restore = installFsFetchForAllKpvData();
  try {
    // 4a. Standard seed & CMS shorthand rankCode ('OBL_MEMORIAL') on 2027-05-09 CM
    const celsWithShorthand = INITIAL_CELEBRATIONS.map((c) =>
      c.slug === 'st-louise-de-marillac' ? { ...c, baseRankCode: 'OBL_MEMORIAL' } : c
    );
    for (const cels of [INITIAL_CELEBRATIONS, celsWithShorthand]) {
      const may09Cm = resolveDayForBranch('2027-05-09', 'CM', 'vi', '08:00', cels);
      assert.equal(may09Cm.primaryCelebration.slug, 'ascension-of-the-lord');
      assert.ok(may09Cm.availableOptions.length >= 2, '2027-05-09 CM must have at least 2 in-day options');
      const louiseOpt = may09Cm.availableOptions[1];
      assert.equal(louiseOpt.celebrationSlug, 'st-louise-de-marillac');
      assert.equal(louiseOpt.rankCode, 'MEMORIAL_OBLIGATORY');
      assert.equal(louiseOpt.rankLabel, 'Lễ Nhớ Bắt Buộc');
    }

    // 4b. 2026-12-28 EN Midday (Terce / Sext / None) — Psalm 7 Part II title must not be generic "Psalmody"
    const dec28En = resolveDayForBranch('2026-12-28', 'CM', 'en', '12:00');
    for (const middayHour of ['MIDDAY_TERCE', 'MIDDAY_SEXT', 'MIDDAY_NONE'] as const) {
      const hour = await assembleEnglishLiturgicalHour(dec28En, middayHour);
      assert.ok(hour, `2026-12-28 EN ${middayHour} must resolve`);
      const titles = hour.sections.map((s) => s.titleByLang.en);
      assert.ok(
        titles.includes('Psalmody · Psalm 7 (Part II)'),
        `2026-12-28 EN ${middayHour} must label 2nd half as "Psalmody · Psalm 7 (Part II)"; got: ${titles.join(' | ')}`
      );
      assert.equal(
        titles.includes('Psalmody'),
        false,
        `2026-12-28 EN ${middayHour} must not contain generic bare "Psalmody" section title`
      );
    }
  } finally {
    restore();
  }
});

test('EN Office of Readings 12-28 (The Holy Innocents, Martyrs) loads automatically via lookupOorReadingsEnEntry and assembleLiturgicalHour', async () => {
  const restore = installFsFetchForAllKpvData();
  try {
    const oorRaw = await fs.readFile(
      path.resolve(process.cwd(), 'public/data/kpv-book-en/oor-readings-en.json'),
      'utf8'
    );
    const oorData = JSON.parse(oorRaw) as KpvEnOorReadingsData;
    assert.equal(oorData.byFixedMmDd?.['12-28'], '12-28');
    assert.equal(oorData.bySlug?.['holy-innocents'], '12-28');

    const hitBySlug = lookupOorReadingsEnEntry(oorData, {
      displayedSlug: 'holy-innocents',
      mmdd: '12-28',
      lookupMmdd: '12-28',
      isHolyFamilyDay: false,
      isSeasonalOption: false,
    });
    assert.ok(hitBySlug);
    assert.equal(hitBySlug.key, '12-28');
    assert.equal(hitBySlug.entry.feast, 'The Holy Innocents, Martyrs');
    assert.equal(hitBySlug.entry.hasTeDeum, true);
    assert.equal(hitBySlug.entry.psalms.length, 3);
    assert.deepEqual(
      hitBySlug.entry.psalms.map((p) => p.ref),
      ['Psalm 2', 'Psalm 33 (Part I)', 'Psalm 33 (Part II)']
    );
    assert.equal(hitBySlug.entry.reading1.citation, 'Exodus 1:8-16, 22');
    assert.equal(hitBySlug.entry.reading1.paragraphs.length, 3);
    assert.equal(hitBySlug.entry.reading2.paragraphs.length, 7);
    assert.match(hitBySlug.entry.reading2.source ?? '', /Saint Quodvultdeus/i);

    const dec28En = resolveDayForBranch('2026-12-28', 'CM', 'en', '06:00');
    const oor = await assembleEnglishLiturgicalHour(dec28En, 'OFFICE_OF_READINGS');
    assert.ok(oor, '2026-12-28 EN OFFICE_OF_READINGS must resolve');
    const titles = oor.sections.map((s) => s.titleByLang.en);
    assert.ok(titles.includes('Psalmody · Psalm 2'));
    assert.ok(titles.includes('Psalmody · Psalm 33 (Part I)'));
    assert.ok(titles.includes('Psalmody · Psalm 33 (Part II)'));
    assert.ok(titles.includes('First Reading'));
    assert.ok(titles.includes('Second Reading'));
    assert.ok(titles.some((t) => /Te Deum/i.test(t)));

    // Verify Psalm 33 Part I & Part II are distinct halves (not duplicated full psalm)
    const ps33Part1 = oor.sections.find((s) => s.titleByLang.en === 'Psalmody · Psalm 33 (Part I)');
    const ps33Part2 = oor.sections.find((s) => s.titleByLang.en === 'Psalmody · Psalm 33 (Part II)');
    assert.ok(ps33Part1 && ps33Part2);
    const p1Text = ps33Part1.blocksByLang.en.map((b) => b.lines?.join(' ') ?? '').join('\n');
    const p2Text = ps33Part2.blocksByLang.en.map((b) => b.lines?.join(' ') ?? '').join('\n');
    assert.match(p1Text, /Ring out your joy to the Lord/i);
    assert.equal(/They are happy, whose God is the Lord/i.test(p1Text), false);
    assert.match(p2Text, /They are happy, whose God is the Lord/i);
    assert.equal(/Ring out your joy to the Lord/i.test(p2Text), false);
  } finally {
    restore();
  }
});

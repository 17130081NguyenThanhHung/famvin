import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  computeSeasonalContext,
  getLiturgicalYearCycle,
  calculateEpiphanyVietnamUTC,
  calculateBaptismOfLordUTC,
  calculateHolyFamilyUTC,
  toISODateUTC,
} from './easter-calendar';
import { resolveLiturgicalDay } from './precedence-engine';
import { CANONICAL_RANKS, ROMAN_VIETNAM_CELEBRATIONS } from '../data/roman-vietnam-sanctorale';
import {
  clearKpvBookMemoryCache,
  resolveVerbatimPdfHourSections,
} from '../lib/kpv-book-loader';
import {
  LITURGICAL_YEAR_ABC_ANTIPHONS,
  SPECIAL_TRANSITION_LITURGY,
  getYearCycleGospelAntiphon,
  resolveYearCycleAntiphonKey,
  type YearCycleAntiphonKey,
} from '../data/liturgical-year-abc-antiphons';
import { normalizeDisplayBlocks } from '../lib/liturgy-block-format';
import type { LiturgicalHourType } from '../types/liturgy';

const PUBLIC_ROOT = path.resolve(process.cwd(), 'public');

function installDiskFetchMock(): () => void {
  const originalFetch = globalThis.fetch;
  clearKpvBookMemoryCache();
  globalThis.fetch = (async (input: string | URL | Request) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
    const relPath = rawUrl.replace(/^\/+/, '');
    const absPath = path.join(PUBLIC_ROOT, relPath);
    const content = await fs.readFile(absPath, 'utf8');
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => JSON.parse(content),
    } as Response;
  }) as typeof fetch;
  return () => {
    globalThis.fetch = originalFetch;
    clearKpvBookMemoryCache();
  };
}

function flattenHourText(sections: Array<{ blocksByLang: Record<string, Array<{ text?: string; lines?: string[]; leader?: string; people?: string }>> }>): string {
  return sections
    .flatMap((s) =>
      (s.blocksByLang.vi ?? []).map(
        (b) => b.text ?? b.lines?.join(' ') ?? `${b.leader ?? ''} ${b.people ?? ''}`
      )
    )
    .join('\n');
}

function resolveDayAt(dateISO: string, timeHHMM = '08:00') {
  return resolveLiturgicalDay({
    instant: new Date(`${dateISO}T${timeHHMM}:00+07:00`),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    branchOverrides: [],
    languageCode: 'vi',
    celebrations: ROMAN_VIETNAM_CELEBRATIONS,
    ranks: CANONICAL_RANKS,
  });
}

// ============================================================================
// 1. LITURGICAL YEAR CYCLE (A / B / C) & TRANSITION AT FIRST VESPERS OF ADVENT 1
// ============================================================================

test('Liturgical Year Cycle (A / B / C) transitions accurately at First Sunday of Advent via getLiturgicalYearCycle', () => {
  // 2024–2025 = Year C (starts Dec 1, 2024)
  assert.equal(getLiturgicalYearCycle('2024-11-30'), 'B');
  assert.equal(getLiturgicalYearCycle('2024-12-01'), 'C');
  assert.equal(computeSeasonalContext('2024-12-01').sundayCycle, 'C');
  assert.equal(computeSeasonalContext('2024-12-01').season, 'ADVENT');

  // 2025–2026 = Year A (starts Nov 30, 2025)
  assert.equal(getLiturgicalYearCycle('2025-11-29'), 'C');
  assert.equal(getLiturgicalYearCycle('2025-11-30'), 'A');
  assert.equal(getLiturgicalYearCycle(new Date(Date.UTC(2025, 11, 14))), 'A');

  // 2026–2027 = Year B (starts Nov 29, 2026) — does NOT wait for Jan 1, 2027!
  assert.equal(getLiturgicalYearCycle('2026-11-28'), 'A');
  assert.equal(getLiturgicalYearCycle('2026-11-29'), 'B');
  assert.equal(getLiturgicalYearCycle('2026-12-13'), 'B');
  assert.equal(getLiturgicalYearCycle(new Date(Date.UTC(2026, 11, 13))), 'B');
  assert.equal(computeSeasonalContext('2026-12-13').sundayCycle, 'B');

  // 2027–2028 = Year C (starts Nov 28, 2027)
  assert.equal(getLiturgicalYearCycle('2027-11-27'), 'B');
  assert.equal(getLiturgicalYearCycle('2027-11-28'), 'C');
  assert.equal(getLiturgicalYearCycle('2027-12-12'), 'C');

  // First Vespers on Saturday evening before Advent I (2026-11-28 17:00 VN) MUST flip to Year B & Advent Week 1!
  const satEveBeforeAdvent1 = resolveDayAt('2026-11-28', '17:00');
  assert.equal(satEveBeforeAdvent1.isFirstVespersActive, true);
  assert.equal(satEveBeforeAdvent1.sundayCycle, 'B');
  assert.equal(satEveBeforeAdvent1.season, 'ADVENT');
  assert.equal(satEveBeforeAdvent1.seasonWeek, 1);

  // Earlier on Saturday 2026-11-28 (09:00 VN), daytime is Year A Ordinary Week 34,
  // while firstVespersContext already points to Year B Advent Week 1!
  const satMorningBeforeAdvent1 = resolveDayAt('2026-11-28', '09:00');
  assert.equal(satMorningBeforeAdvent1.sundayCycle, 'A');
  assert.equal(satMorningBeforeAdvent1.season, 'ORDINARY_2');
  assert.equal(satMorningBeforeAdvent1.seasonWeek, 34);
  assert.equal(satMorningBeforeAdvent1.hasFirstVespersEve, true);
  assert.equal(satMorningBeforeAdvent1.firstVespersContext?.sundayCycle, 'B');
  assert.equal(satMorningBeforeAdvent1.firstVespersContext?.season, 'ADVENT');
});

test('CN III Mùa Vọng Kinh Chiều II (13/12/2026 Year B) displays exact Year B Magnificat antiphon and unified Magnificat heading without split Chúa" line', async () => {
  const restore = installDiskFetchMock();
  try {
    const exactA =
      'Trước Ta, không có một Thiên Chúa nào hết, và sau Ta cũng không, vì mọi người sẽ quỳ lạy và tán dương Ta.';
    const exactB =
      'Phần tôi, tôi làm phép rửa bằng nước. Nhưng có một Đấng đang ở giữa các ông mà các ông không biết, Người sẽ đến sau tôi.';
    const exactC =
      'Các anh hãy vui lên trong Chúa luôn mãi, tôi nhắc lại một lần nữa: hãy vui lên, vì Chúa đã gần đến rồi. Ha-lê-lui-a.';

    // Year A (2025-12-14)
    const dayA = resolveDayAt('2025-12-14', '17:30');
    assert.equal(dayA.sundayCycle, 'A');
    const epA = await resolveVerbatimPdfHourSections({ resolvedDay: dayA, activeHour: 'EVENING_PRAYER_2' });
    assert.ok(epA && flattenHourText(epA.sections).includes(exactA), 'CN.3A EP2 must include Year A Magnificat antiphon');

    // Year B (2026-12-13 — today!)
    const dayB = resolveDayAt('2026-12-13', '17:30');
    assert.equal(dayB.sundayCycle, 'B');
    const epB = await resolveVerbatimPdfHourSections({ resolvedDay: dayB, activeHour: 'EVENING_PRAYER_2' });
    assert.ok(epB);
    const txtB = flattenHourText(epB.sections);
    assert.ok(txtB.includes(exactB), 'CN.3B (2026-12-13) EP2 must include exact Year B Magnificat antiphon');
    assert.equal(txtB.includes('Trước Ta, không có một Thiên Chúa nào hết'), false, 'CN.3B must NOT display Year A antiphon');

    const magSec = epB.sections.find((s) =>
      s.titleByLang.vi === 'Thánh ca Tin Mừng “Linh hồn tôi ngợi khen Đức Chúa” (Magnificat)'
    );
    assert.ok(magSec, 'Magnificat section must use unified title');
    assert.equal(magSec.citation, 'Lc 1,46-55');
    assert.equal(
      magSec.blocksByLang.vi.some((b) =>
        /chúa["”]?\s*\(?magnificat\)?|^magnificat$/i.test((b.text ?? b.lines?.join(' ') ?? '').trim())
      ),
      false,
      'Magnificat body must contain zero split Chúa" (Magnificat) or bare Magnificat lines'
    );

    // Year C (2027-12-12)
    const dayC = resolveDayAt('2027-12-12', '17:30');
    assert.equal(dayC.sundayCycle, 'C');
    const epC = await resolveVerbatimPdfHourSections({ resolvedDay: dayC, activeHour: 'EVENING_PRAYER_2' });
    assert.ok(epC && flattenHourText(epC.sections).includes(exactC), 'CN.3C EP2 must include Year C Magnificat antiphon');
  } finally {
    restore();
  }
});

// ============================================================================
// 2. COMPLETE A / B / C ANTIPHON COVERAGE ACROSS ALL 19 THREE-YEAR CYCLE DAYS
// ============================================================================

test('All 19 three-year cycle Sundays/Feasts define distinct, non-empty Vietnamese A / B / C antiphons for EP1, MP, EP2', () => {
  const expectedKeys: YearCycleAntiphonKey[] = [
    'ADVENT_1', 'ADVENT_2', 'ADVENT_3', 'ADVENT_4',
    'HOLY_FAMILY', 'BAPTISM_OF_LORD',
    'LENT_1', 'LENT_2', 'LENT_3', 'LENT_4', 'LENT_5', 'PALM_SUNDAY',
    'EASTER_2', 'EASTER_3', 'EASTER_4', 'EASTER_5', 'EASTER_6', 'EASTER_7', 'ASCENSION',
  ];

  for (const key of expectedKeys) {
    const entry = LITURGICAL_YEAR_ABC_ANTIPHONS[key];
    assert.ok(entry, `Missing entry for ${key}`);
    for (const hour of ['EVENING_PRAYER_1', 'MORNING_PRAYER', 'EVENING_PRAYER_2'] as const) {
      const a = entry[hour].A.trim();
      const b = entry[hour].B.trim();
      const c = entry[hour].C.trim();
      assert.ok(a.length > 20, `${key} ${hour} Year A antiphon too short`);
      assert.ok(b.length > 20, `${key} ${hour} Year B antiphon too short`);
      assert.ok(c.length > 20, `${key} ${hour} Year C antiphon too short`);
      assert.notEqual(a, b, `${key} ${hour} Year A and B must differ`);
      assert.notEqual(b, c, `${key} ${hour} Year B and C must differ`);
      assert.notEqual(a, c, `${key} ${hour} Year A and C must differ`);
    }
  }
});

test('End-to-end Year A / B / C Benedictus & Magnificat resolution across Advent, Holy Family, Baptism, Lent, Palm Sunday, Easter & Ascension', async () => {
  const restore = installDiskFetchMock();
  try {
    const cases: Array<{
      label: string;
      key: YearCycleAntiphonKey;
      yearDates: Record<'A' | 'B' | 'C', string>;
      checkHours: LiturgicalHourType[];
    }> = [
      {
        label: 'CN I Mùa Vọng',
        key: 'ADVENT_1',
        yearDates: { A: '2025-11-30', B: '2026-11-29', C: '2024-12-01' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'CN II Mùa Vọng',
        key: 'ADVENT_2',
        yearDates: { A: '2025-12-07', B: '2026-12-06', C: '2024-12-08' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'CN III Mùa Vọng',
        key: 'ADVENT_3',
        yearDates: { A: '2025-12-14', B: '2026-12-13', C: '2024-12-15' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'CN IV Mùa Vọng (Morning Benedictus A/B/C)',
        key: 'ADVENT_4',
        yearDates: { A: '2025-12-21', B: '2026-12-20', C: '2024-12-22' },
        checkHours: ['MORNING_PRAYER'],
      },
      {
        label: 'Lễ Thánh Gia (T.GIA)',
        key: 'HOLY_FAMILY',
        yearDates: { A: '2025-12-28', B: '2026-12-27', C: '2024-12-29' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'Lễ Chúa Chịu Phép Rửa (CPR)',
        key: 'BAPTISM_OF_LORD',
        yearDates: { A: '2026-01-11', B: '2027-01-10', C: '2025-01-12' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'CN I Mùa Chay (1MC)',
        key: 'LENT_1',
        yearDates: { A: '2026-02-22', B: '2027-02-14', C: '2025-03-09' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'CN III Mùa Chay (3MC)',
        key: 'LENT_3',
        yearDates: { A: '2026-03-08', B: '2027-02-28', C: '2025-03-23' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'Chúa Nhật Lễ Lá (L.LÁ)',
        key: 'PALM_SUNDAY',
        yearDates: { A: '2026-03-29', B: '2027-03-21', C: '2025-04-13' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'CN II Phục Sinh (CN2PS)',
        key: 'EASTER_2',
        yearDates: { A: '2026-04-12', B: '2027-04-04', C: '2025-04-27' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'CN IV Phục Sinh (CN4PS)',
        key: 'EASTER_4',
        yearDates: { A: '2026-04-26', B: '2027-04-18', C: '2025-05-11' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'CN V Phục Sinh (CN5PS)',
        key: 'EASTER_5',
        yearDates: { A: '2026-05-03', B: '2027-04-25', C: '2025-05-18' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
      {
        label: 'Lễ Chúa Lên Trời (THĂNG THIÊN)',
        key: 'ASCENSION',
        yearDates: { A: '2026-05-17', B: '2027-05-09', C: '2025-06-01' },
        checkHours: ['MORNING_PRAYER', 'EVENING_PRAYER_2'],
      },
    ];

    for (const c of cases) {
      for (const cycle of ['A', 'B', 'C'] as const) {
        const dateISO = c.yearDates[cycle];
        const day = resolveDayAt(dateISO, '08:00');
        assert.equal(day.sundayCycle, cycle, `${c.label} on ${dateISO} must be Year ${cycle}`);
        for (const hour of c.checkHours) {
          const res = await resolveVerbatimPdfHourSections({
            resolvedDay: day,
            activeHour: hour,
          });
          assert.ok(res && res.sections.length >= 4, `${c.label} (${dateISO}) ${hour} returned empty sections`);
          const expectedAntiphon = getYearCycleGospelAntiphon({
            key: c.key,
            sundayCycle: cycle,
            activeHour: hour,
          })!;
          const txt = flattenHourText(res.sections);
          assert.ok(
            txt.includes(expectedAntiphon),
            `${c.label} (${dateISO} Year ${cycle}) ${hour} missing exact antiphon:\nExpected: ${expectedAntiphon}`
          );
        }
      }
    }
  } finally {
    restore();
  }
});

// ============================================================================
// 3. ADVENT & CHRISTMAS CHAIN (DEC 17-24, VIGIL, OCTAVE, HOLY FAMILY, JAN 1-7, EPIPHANY, POST-EPIPHANY, BAPTISM)
// ============================================================================

test('Christmas transition chain: Vigil 24/12, Christmas 25/12, Holy Family (Sunday & Dec 30 edge), Jan 1, Jan 2-7, Epiphany, T.2-T.7 SHL, Baptism', async () => {
  // Holy Family edge case: 2028 Dec 25 is Monday -> Sun Dec 31; 2022 Dec 25 is Sunday -> Fri Dec 30!
  assert.equal(toISODateUTC(calculateHolyFamilyUTC(2022)), '2022-12-30');
  assert.equal(toISODateUTC(calculateHolyFamilyUTC(2026)), '2026-12-27');
  assert.equal(toISODateUTC(calculateHolyFamilyUTC(2028)), '2028-12-31');

  // First Vespers of Holy Family when on Sunday (2026-12-26 eve -> 2026-12-27 Sunday) = TRUE
  const eveHolyFamilySun = resolveDayAt('2026-12-26', '17:00');
  assert.equal(eveHolyFamilySun.hasFirstVespersEve, true);
  assert.equal(eveHolyFamilySun.isFirstVespersActive, true);
  assert.equal(eveHolyFamilySun.primaryCelebration.slug, 'holy-family');

  // First Vespers of Holy Family when on Friday Dec 30 (2022-12-29 eve) = FALSE (not Sunday!)
  const eveHolyFamilyFri = resolveDayAt('2022-12-29', '17:00');
  assert.equal(eveHolyFamilyFri.hasFirstVespersEve, false);

  // Epiphany & Baptism of the Lord Vietnam norms (incl. Jan 7/8 -> Monday Baptism!)
  assert.equal(toISODateUTC(calculateEpiphanyVietnamUTC(2023)), '2023-01-08');
  assert.equal(toISODateUTC(calculateBaptismOfLordUTC(2023)), '2023-01-09'); // Monday!
  assert.equal(toISODateUTC(calculateEpiphanyVietnamUTC(2026)), '2026-01-04');
  assert.equal(toISODateUTC(calculateBaptismOfLordUTC(2026)), '2026-01-11'); // Sunday!

  // First Vespers of Baptism of the Lord when on Sunday (2026-01-10 eve -> 2026-01-11) = TRUE
  const eveBaptismSun = resolveDayAt('2026-01-10', '17:00');
  assert.equal(eveBaptismSun.hasFirstVespersEve, true);
  assert.equal(eveBaptismSun.primaryCelebration.slug, 'baptism-of-the-lord');

  // Before Epiphany vs After Epiphany sub-period classification in 2026 (Epiphany = Jan 4)
  assert.equal(computeSeasonalContext('2026-01-03').christmasSubPeriod, 'BEFORE_EPIPHANY');
  assert.equal(computeSeasonalContext('2026-01-05').christmasSubPeriod, 'AFTER_EPIPHANY');
  assert.equal(computeSeasonalContext('2026-01-06').christmasSubPeriod, 'AFTER_EPIPHANY');
  const jan5Day = resolveDayAt('2026-01-05', '08:00');
  assert.ok(jan5Day.primaryCelebration.title.includes('sau Lễ Hiển Linh'), `Expected post-Epiphany title, got: ${jan5Day.primaryCelebration.title}`);
  const jan3Day = resolveDayAt('2026-01-03', '08:00');
  assert.ok(jan3Day.primaryCelebration.title.includes('Trước Lễ Hiển Linh'), `Expected pre-Epiphany title, got: ${jan3Day.primaryCelebration.title}`);

  // Before Epiphany on Jan 7, 2023 (when Epiphany is Jan 8)
  assert.equal(computeSeasonalContext('2023-01-07').christmasSubPeriod, 'BEFORE_EPIPHANY');

  const restore = installDiskFetchMock();
  try {
    // 1. Christmas Vigil (Evening of Dec 24 -> First Vespers of Dec 25)
    const dec24Eve = resolveDayAt('2026-12-24', '17:30');
    assert.equal(dec24Eve.isFirstVespersActive, true);
    assert.equal(dec24Eve.primaryCelebration.slug, 'nativity-of-the-lord');
    const vigilRes = await resolveVerbatimPdfHourSections({
      resolvedDay: dec24Eve,
      activeHour: 'EVENING_PRAYER_1',
    });
    assert.ok(vigilRes);
    assert.ok(vigilRes.sourceLabel.includes('Vọng Lễ Chúa Giáng Sinh'));
    assert.ok(
      flattenHourText(vigilRes.sections).includes(
        SPECIAL_TRANSITION_LITURGY.CHRISTMAS_VIGIL_EVENING_1.magnificatAntiphon
      )
    );

    // 2. Christmas Day (Dec 25)
    const dec25 = resolveDayAt('2026-12-25', '08:00');
    const dec25Mp = await resolveVerbatimPdfHourSections({ resolvedDay: dec25, activeHour: 'MORNING_PRAYER' });
    assert.ok(dec25Mp && dec25Mp.sections.length >= 6);
    assert.ok(flattenHourText(dec25Mp.sections).includes('Vinh danh Thiên Chúa trên trời'));

    // 3. Jan 1 Mary, Mother of God (MẸ TC)
    const jan1 = resolveDayAt('2026-01-01', '08:00');
    assert.equal(jan1.primaryCelebration.slug, 'mary-mother-of-god');
    const jan1Mp = await resolveVerbatimPdfHourSections({ resolvedDay: jan1, activeHour: 'MORNING_PRAYER' });
    assert.ok(jan1Mp && jan1Mp.sections.length >= 6);

    // 4. Jan 5, 2026 (Monday after Epiphany = T.2 SHL) must resolve post-Epiphany cycle, NOT pre-Epiphany!
    const jan5Ep = await resolveVerbatimPdfHourSections({ resolvedDay: jan5Day, activeHour: 'EVENING_PRAYER_2' });
    assert.ok(jan5Ep && jan5Ep.sections.length >= 5);
    assert.ok(flattenHourText(jan5Ep.sections).includes('hiền sĩ'), 'T.2 SHL Evening should use post-Epiphany Magi antiphon');

    // 5. Jan 2, 2026 Evening Prayer II must use Ngày 2 (NOT Ngày 3 off-by-one!)
    const jan2 = resolveDayAt('2026-01-02', '17:30');
    const jan2Ep = await resolveVerbatimPdfHourSections({
      resolvedDay: jan2,
      activeHour: 'EVENING_PRAYER_2',
      isSeasonalOption: true,
    });
    assert.ok(jan2Ep);
    assert.ok(
      flattenHourText(jan2Ep.sections).includes('Ôi Giê-su, Hài Nhi diễm phúc'),
      'Jan 2 Evening Prayer must load exact Ngày 2 Magnificat antiphon'
    );
  } finally {
    restore();
  }
});

// ============================================================================
// 4. LENT OPENING DAYS (PSALTER WEEK IV), HOLY WEEK, TRIDUUM, EASTER OCTAVE, PENTECOST VIGIL & DAY
// ============================================================================

test('Ash Wednesday + Thu/Fri/Sat after Ash Wed use Psalter Week IV and resolve all hours cleanly', async () => {
  // 2026 Ash Wednesday = Feb 18
  for (const [dateISO, expectedDow] of [
    ['2026-02-18', 3],
    ['2026-02-19', 4],
    ['2026-02-20', 5],
    ['2026-02-21', 6],
  ] as const) {
    const ctx = computeSeasonalContext(dateISO);
    assert.equal(ctx.season, 'LENT');
    assert.equal(ctx.seasonWeek, 0);
    assert.equal(ctx.psalterWeek, 4, `${dateISO} must be Psalter Week IV`);
    assert.equal(ctx.dayOfWeek, expectedDow);
  }

  const restore = installDiskFetchMock();
  try {
    for (const dateISO of ['2026-02-18', '2026-02-19', '2026-02-20', '2026-02-21']) {
      const day = resolveDayAt(dateISO, '08:00');
      for (const hour of ['OFFICE_OF_READINGS', 'MORNING_PRAYER', 'EVENING_PRAYER_2'] as const) {
        const res = await resolveVerbatimPdfHourSections({
          resolvedDay: day,
          activeHour: hour,
          isSeasonalOption: dateISO !== '2026-02-18',
        });
        assert.ok(res && res.sections.length >= 4, `${dateISO} ${hour} should resolve non-empty sections`);
      }
    }
  } finally {
    restore();
  }
});

test('Holy Week, Paschal Triduum (CTVQ), Easter Octave, Pentecost Vigil & Pentecost Sunday resolve cleanly', async () => {
  const restore = installDiskFetchMock();
  try {
    // 2026 Holy Week & Triduum & Easter Octave (Easter = 2026-04-05)
    const triduumAndOctave = [
      { date: '2026-03-30', slug: 'monday-holy-week' },
      { date: '2026-03-31', slug: 'tuesday-holy-week' },
      { date: '2026-04-01', slug: 'wednesday-holy-week' },
      { date: '2026-04-02', slug: 'holy-thursday' },
      { date: '2026-04-03', slug: 'good-friday' },
      { date: '2026-04-04', slug: 'holy-saturday' },
      { date: '2026-04-05', slug: 'easter-sunday' },
      { date: '2026-04-06', slug: 'monday-easter-octave' },
      { date: '2026-04-09', slug: 'thursday-easter-octave' },
      { date: '2026-04-11', slug: 'saturday-easter-octave' },
    ];
    for (const item of triduumAndOctave) {
      const day = resolveDayAt(item.date, '08:00');
      assert.equal(day.primaryCelebration.slug, item.slug, `${item.date} slug mismatch`);
      const mp = await resolveVerbatimPdfHourSections({ resolvedDay: day, activeHour: 'MORNING_PRAYER' });
      assert.ok(mp && mp.sections.length >= 5, `${item.date} Morning Prayer missing sections`);
    }

    // Holy Saturday must NOT trigger normal First Vespers eve
    const holySatEve = resolveDayAt('2026-04-04', '17:30');
    assert.equal(holySatEve.hasFirstVespersEve, false);

    // Pentecost Vigil (Saturday evening 2026-05-23 17:30 -> First Vespers of Pentecost 2026-05-24)
    const pentVigil = resolveDayAt('2026-05-23', '17:30');
    assert.equal(pentVigil.isFirstVespersActive, true);
    assert.equal(pentVigil.primaryCelebration.slug, 'pentecost-sunday');
    const pentVigilRes = await resolveVerbatimPdfHourSections({
      resolvedDay: pentVigil,
      activeHour: 'EVENING_PRAYER_1',
    });
    assert.ok(pentVigilRes);
    assert.ok(pentVigilRes.sourceLabel.includes('Vọng Lễ Chúa Thánh Thần Hiện Xuống'));
    assert.ok(
      flattenHourText(pentVigilRes.sections).includes(
        SPECIAL_TRANSITION_LITURGY.PENTECOST_VIGIL_EVENING_1.magnificatAntiphon
      )
    );

    // Pentecost Sunday (2026-05-24, seasonWeek === 8!)
    const pentDay = resolveDayAt('2026-05-24', '08:00');
    assert.equal(pentDay.primaryCelebration.slug, 'pentecost-sunday');
    assert.equal(pentDay.primaryCelebration.color, 'RED');
    const pentMp = await resolveVerbatimPdfHourSections({ resolvedDay: pentDay, activeHour: 'MORNING_PRAYER' });
    const pentEp = await resolveVerbatimPdfHourSections({ resolvedDay: pentDay, activeHour: 'EVENING_PRAYER_2' });
    assert.ok(pentMp && flattenHourText(pentMp.sections).includes('Anh em hãy nhận lấy Thánh Thần'));
    assert.ok(pentEp && flattenHourText(pentEp.sections).includes('Hôm nay là ngày lễ Ngũ Tuần'));
  } finally {
    restore();
  }
});

// ============================================================================
// 5. ORDINARY TIME PART 1 & PART 2 + ALL 6 POST-EASTER MOVEABLE CELEBRATIONS
// ============================================================================

test('Ordinary Time Part 1 & Part 2 week calculation matches Roman Ordo across early, normal, and late Easter years', () => {
  // 2026 (Easter Apr 5, Pentecost May 24, Christ the King Nov 22)
  assert.equal(computeSeasonalContext('2026-01-12').season, 'ORDINARY_1');
  assert.equal(computeSeasonalContext('2026-01-12').seasonWeek, 1); // Mon after Baptism
  assert.equal(computeSeasonalContext('2026-02-17').season, 'ORDINARY_1');
  assert.equal(computeSeasonalContext('2026-02-17').seasonWeek, 6); // Tue before Ash Wed
  assert.equal(computeSeasonalContext('2026-05-25').season, 'ORDINARY_2');
  assert.equal(computeSeasonalContext('2026-05-25').seasonWeek, 8); // Mon after Pentecost
  assert.equal(computeSeasonalContext('2026-05-31').seasonWeek, 9); // Trinity Sunday
  assert.equal(computeSeasonalContext('2026-11-22').seasonWeek, 34); // Christ the King
  assert.equal(computeSeasonalContext('2026-11-28').seasonWeek, 34); // Sat Week 34

  // 2027 (Early Easter Mar 28, Pentecost May 16, Christ the King Nov 21)
  assert.equal(computeSeasonalContext('2027-05-17').season, 'ORDINARY_2');
  assert.equal(computeSeasonalContext('2027-05-17').seasonWeek, 7);
  assert.equal(computeSeasonalContext('2027-11-21').seasonWeek, 34);

  // 2025 (Late Easter Apr 20, Pentecost Jun 8, Christ the King Nov 23)
  assert.equal(computeSeasonalContext('2025-06-09').season, 'ORDINARY_2');
  assert.equal(computeSeasonalContext('2025-06-09').seasonWeek, 10);
  assert.equal(computeSeasonalContext('2025-11-23').seasonWeek, 34);
});

test('All 6 Post-Easter Moveable Feasts/Solemnities resolve with accurate dates, ranks, colors & liturgy texts', async () => {
  const restore = installDiskFetchMock();
  try {
    // 2026 Easter = 2026-04-05
    const feasts = [
      { date: '2026-05-25', slug: 'mary-mother-of-the-church', rank: 'MEMORIAL_OBLIGATORY', color: 'WHITE', expectedSnippet: 'Đứng gần thập giá Đức Giê-su' },
      { date: '2026-05-31', slug: 'most-holy-trinity', rank: 'SOLEMNITY_LORD', color: 'WHITE', expectedSnippet: 'Ba Ngôi' },
      { date: '2026-06-07', slug: 'corpus-christi', rank: 'SOLEMNITY_LORD', color: 'WHITE', expectedSnippet: 'Mình' },
      { date: '2026-06-12', slug: 'sacred-heart', rank: 'SOLEMNITY_LORD', color: 'WHITE', expectedSnippet: 'Thánh Tâm' },
      { date: '2026-06-13', slug: 'immaculate-heart', rank: 'MEMORIAL_OBLIGATORY', color: 'WHITE', expectedSnippet: 'Trái Tim' },
      { date: '2026-11-22', slug: 'christ-the-king', rank: 'SOLEMNITY_LORD', color: 'WHITE', expectedSnippet: 'Vua' },
    ];

    for (const f of feasts) {
      const day = resolveDayAt(f.date, '08:00');
      assert.equal(day.primaryCelebration.slug, f.slug, `${f.date} must resolve ${f.slug}`);
      assert.equal(day.primaryCelebration.rankCode, f.rank, `${f.slug} rank mismatch`);
      assert.equal(day.primaryCelebration.color, f.color, `${f.slug} color mismatch`);

      const mp = await resolveVerbatimPdfHourSections({ resolvedDay: day, activeHour: 'MORNING_PRAYER' });
      assert.ok(mp && mp.sections.length >= 5, `${f.slug} Morning Prayer must have complete sections`);
      const text = flattenHourText(mp.sections) + '\n' + mp.sourceLabel;
      assert.ok(
        text.includes(f.expectedSnippet),
        `${f.slug} (${f.date}) Morning Prayer missing expected text "${f.expectedSnippet}"`
      );
    }
  } finally {
    restore();
  }
});

test('liturgy-block-format filters multi-block A./B./C. and A-/B-/C- Gospel antiphons to active sundayCycle', () => {
  const hyphenBlocks = [
    { type: 'verse' as const, lines: ['A- Giờ đã đến.', 'B- Cứ phá hủy đền thờ này đi.', 'C- Chúng ta được nên công chính.'] },
  ];
  const normB = normalizeDisplayBlocks(hyphenBlocks, 'Tc Tin Mừng ĐC', { sundayCycle: 'B' });
  assert.equal(normB.length, 1);
  assert.equal(normB[0].type, 'antiphon');
  assert.equal(normB[0].label, 'ĐC (Năm B):');
  assert.ok(normB[0].text?.includes('Cứ phá hủy đền thờ này đi'));

  const multiBlockAntiphons = [
    { type: 'paragraph' as const, text: 'A.' },
    { type: 'antiphon' as const, label: 'ĐC:', text: 'Antiphon A.' },
    { type: 'paragraph' as const, text: 'B.' },
    { type: 'antiphon' as const, label: 'ĐC:', text: 'Antiphon B.' },
    { type: 'paragraph' as const, text: 'C.' },
    { type: 'antiphon' as const, label: 'ĐC:', text: 'Antiphon C.' },
  ];
  const normC = normalizeDisplayBlocks(multiBlockAntiphons, 'Tc Tin Mừng ĐC', { sundayCycle: 'C' });
  assert.equal(normC.length, 1);
  assert.equal(normC[0].type, 'antiphon');
  assert.equal(normC[0].label, 'ĐC (Năm C):');
  assert.equal(normC[0].text, 'Antiphon C.');

  assert.equal(
    resolveYearCycleAntiphonKey({ season: 'LENT', seasonWeek: 6, dayOfWeek: 0, displayedSlug: 'palm-sunday' }),
    'PALM_SUNDAY'
  );
  assert.equal(
    resolveYearCycleAntiphonKey({ season: 'EASTER', seasonWeek: 7, dayOfWeek: 0, displayedSlug: 'ascension-of-the-lord' }),
    'ASCENSION'
  );
});

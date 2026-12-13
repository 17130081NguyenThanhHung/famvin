import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMoveableFeastsForYear,
  computeSeasonalContext,
} from './easter-calendar';
import {
  getVietnameseLunarLiturgicalEvents,
  solarToVietnameseLunar,
  VIETNAMESE_TET_TABLE,
} from './lunar-tet';
import { resolveLiturgicalDay } from './precedence-engine';
import { evaluateMassRubricsIM372 } from './mass-rubrics-im372';
import { buildInstantForLocalDateTime } from './timezone-clock';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import { INITIAL_SAINTS } from '../data/saints-seed';

function resolveDay(
  dateISO: string,
  branchCode = 'CM',
  timeHHMM = '08:00',
  languageCode = 'vi'
) {
  return resolveLiturgicalDay({
    instant: buildInstantForLocalDateTime(dateISO, timeHHMM, 'Asia/Ho_Chi_Minh'),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode,
  });
}

test('1. Solemnity transfer in 2027: Annunciation (25/03 = Holy Thursday) transfers to Easter + 8 (05/04/2027)', () => {
  const feasts2027 = calculateMoveableFeastsForYear(2027);
  assert.equal(feasts2027.easterSunday, '2027-03-28');
  assert.equal(feasts2027.holyThursday, '2027-03-25');

  const mar25 = resolveDay('2027-03-25', 'CM', '08:00');
  assert.equal(mar25.primaryCelebration.slug, 'holy-thursday');
  assert.ok(
    mar25.transferredOutCelebrations?.some(
      (t) => t.slug === 'annunciation' && t.observedDateISO === '2027-04-05'
    ),
    '2027-03-25 should note Annunciation transferred to 2027-04-05'
  );

  const apr5 = resolveDay('2027-04-05', 'CM', '08:00');
  assert.equal(apr5.primaryCelebration.slug, 'annunciation');
  assert.equal(apr5.primaryCelebration.rankCode, 'SOLEMNITY_LORD');
  assert.equal(apr5.primaryCelebration.color, 'WHITE');
  assert.equal(apr5.transferredFromISO, '2027-03-25');
  assert.equal(apr5.sourceMonth, 3);
  assert.equal(apr5.sourceDay, 25);
});

test('2. Post-Pentecost 2027 Ordinary Time week skip: skips Week 6, resumes Week 7 (17/05/2027) and ends Week 34 (27/11/2027)', () => {
  const tueBeforeAsh = computeSeasonalContext('2027-02-09');
  assert.equal(tueBeforeAsh.season, 'ORDINARY_1');
  assert.equal(tueBeforeAsh.seasonWeek, 5);

  const pentecost = resolveDay('2027-05-16');
  assert.equal(pentecost.primaryCelebration.slug, 'pentecost-sunday');
  assert.equal(pentecost.primaryCelebration.color, 'RED');

  const monAfterPentecost = computeSeasonalContext('2027-05-17');
  assert.equal(monAfterPentecost.season, 'ORDINARY_2');
  assert.equal(monAfterPentecost.seasonWeek, 7);

  const satEndYear = computeSeasonalContext('2027-11-27');
  assert.equal(satEndYear.season, 'ORDINARY_2');
  assert.equal(satEndYear.seasonWeek, 34);

  const advent1Next = computeSeasonalContext('2027-11-28');
  assert.equal(advent1Next.season, 'ADVENT');
  assert.equal(advent1Next.seasonWeek, 1);
  assert.equal(advent1Next.sundayCycle, 'C');
});

test('3. Liturgical Year (A/B/C) & Weekday Reading Cycle (Năm I / Năm II) transitions accurately across 2026–2028', () => {
  // 2026 Ordinary Time: Year A · Năm II (EVEN)
  const ord2026 = resolveDay('2026-06-10');
  assert.equal(ord2026.sundayCycle, 'A');
  assert.equal(ord2026.weekdayCycle, 'EVEN');

  // 2027 Ordinary Time (2027-01-11 .. 2027-11-27): Year B · Năm I (ODD)
  const jan11_2027 = resolveDay('2027-01-11');
  assert.equal(jan11_2027.sundayCycle, 'B');
  assert.equal(jan11_2027.weekdayCycle, 'ODD');

  const nov27_2027 = resolveDay('2027-11-27');
  assert.equal(nov27_2027.sundayCycle, 'B');
  assert.equal(nov27_2027.weekdayCycle, 'ODD');

  // 2028 Ordinary Time (from 2028-01-10): Year C · Năm II (EVEN)
  const jan10_2028 = resolveDay('2028-01-10');
  assert.equal(jan10_2028.sundayCycle, 'C');
  assert.equal(jan10_2028.weekdayCycle, 'EVEN');
});

test('4A. Vietnamese Lunar Calendar converter (UTC+7) matches every Tết Mùng 1 from 2015–2050 and exact 2027 dates', () => {
  for (const [yearStr, info] of Object.entries(VIETNAMESE_TET_TABLE)) {
    const lunar = solarToVietnameseLunar(info.tetDay1ISO);
    assert.equal(
      lunar.month,
      1,
      `Year ${yearStr} (${info.tetDay1ISO}) must be Lunar Month 1`
    );
    assert.equal(
      lunar.day,
      1,
      `Year ${yearStr} (${info.tetDay1ISO}) must be Lunar Day 1`
    );
    assert.equal(lunar.isLeapMonth, false);
  }

  // Exact 2027 lunar dates
  const tetEve2027 = solarToVietnameseLunar('2027-02-05');
  assert.equal(tetEve2027.month, 12);
  assert.equal(tetEve2027.day, 29);
  assert.equal(tetEve2027.isTetEve, true);
  assert.equal(tetEve2027.isTraditionalDay, true);

  const tet1_2027 = solarToVietnameseLunar('2027-02-06');
  assert.equal(tet1_2027.month, 1);
  assert.equal(tet1_2027.day, 1);
  assert.equal(tet1_2027.canChiYearVi, 'Đinh Mùi');

  const midAutumn2027 = solarToVietnameseLunar('2027-09-15');
  assert.equal(midAutumn2027.month, 8);
  assert.equal(midAutumn2027.day, 15);
  assert.equal(midAutumn2027.isLeapMonth, false);
  assert.equal(midAutumn2027.isTraditionalDay, true);
  assert.ok(
    getVietnameseLunarLiturgicalEvents('2027-09-15').eventKeys.includes('MID_AUTUMN_FESTIVAL')
  );
});

test('4B. 2027 Vietnamese Traditional Church Celebrations: Tất Niên/Giao Thừa (05/02), Mùng 1-3 Tết (06-08/02 incl. Sunday Mùng 2!), Trung Thu (15/09), and Vietnamese Martyrs (14/11 Sunday + 24/11)', () => {
  // 2027-02-05 (29 Tết): St. Agatha primary + Tất Niên & Giao Thừa selectable options
  const feb5 = resolveDay('2027-02-05', 'CM', '15:00');
  assert.equal(feb5.vietnameseLunarDate?.isTetEve, true);
  assert.ok(
    feb5.availableOptions.some((o) => o.celebrationSlug === 'tet-eve-tat-nien'),
    '29 Tết must offer Lễ Tất Niên option'
  );
  assert.ok(
    feb5.availableOptions.some((o) => o.celebrationSlug === 'tet-eve-giao-thua'),
    '29 Tết must offer Lễ Giao Thừa option'
  );

  // 2027-02-06: Mùng 1 Tết (Solemnity, White) in VI — AND exposes General Roman St. Paul Miki + Seasonal Weekday
  const feb6 = resolveDay('2027-02-06');
  assert.equal(feb6.primaryCelebration.slug, 'tet-nguyen-dan-mung-1');
  assert.equal(feb6.primaryCelebration.color, 'WHITE');
  assert.ok(feb6.availableOptions.some((o) => o.celebrationSlug === 'st-paul-miki-companions'));
  assert.ok(feb6.availableOptions.some((o) => o.celebrationSlug === 'seasonal-default'));
  assert.ok(
    feb6.availableOptions.some(
      (o) =>
        o.celebrationSlug === 'tet-nguyen-dan-mung-1' &&
        o.optionType === 'VIETNAM_TRADITIONAL'
    )
  );

  // 2027-02-07: Sunday in Ordinary Time + Mùng 2 Tết + Bl. Rosalie Rendu
  // In VI: Mùng 2 Tết is default primary (White), AND General Roman Sunday + Bl. Rosalie Rendu are 1-tap selectable!
  const feb7 = resolveDay('2027-02-07');
  assert.equal(feb7.primaryCelebration.slug, 'tet-nguyen-dan-mung-2');
  assert.equal(feb7.primaryCelebration.color, 'WHITE');
  assert.ok(
    feb7.availableOptions.some(
      (o) => o.celebrationSlug === 'seasonal-default' && o.optionType === 'SEASONAL_WEEKDAY'
    ),
    '2027-02-07 must keep 5th Sunday in Ordinary Time selectable'
  );
  assert.ok(
    feb7.availableOptions.some(
      (o) => o.celebrationSlug === 'bl-rosalie-rendu' && o.optionType === 'PROPER_CONGREGATION'
    ),
    '2027-02-07 must keep Bl. Rosalie Rendu selectable'
  );
  assert.ok(
    feb7.availableOptions.some(
      (o) =>
        o.celebrationSlug === 'tet-nguyen-dan-mung-2' &&
        o.optionType === 'VIETNAM_TRADITIONAL'
    ),
    '2027-02-07 must keep Mùng 2 Tết selectable'
  );

  // 2027-02-08: Mùng 3 Tết (White) + General Weekday + Optional Memorials
  const feb8 = resolveDay('2027-02-08');
  assert.equal(feb8.primaryCelebration.slug, 'tet-nguyen-dan-mung-3');
  assert.equal(feb8.primaryCelebration.color, 'WHITE');
  assert.ok(feb8.availableOptions.some((o) => o.celebrationSlug === 'seasonal-default'));
  assert.ok(feb8.availableOptions.some((o) => o.celebrationSlug === 'st-josephine-bakhita'));

  // 2027-09-15: Rằm tháng 8 Trung Thu -> selectable pastoral option alongside Our Lady of Sorrows
  const sep15 = resolveDay('2027-09-15');
  assert.equal(sep15.primaryCelebration.slug, 'our-lady-of-sorrows');
  assert.ok(
    sep15.availableOptions.some(
      (o) =>
        o.celebrationSlug === 'mid-autumn-festival' &&
        o.optionType === 'VIETNAM_TRADITIONAL'
    ),
    'Rằm tháng 8 (2027-09-15) must offer Mid-Autumn Festival option'
  );

  // 2027-11-14: Penultimate Sunday (before Christ the King 21/11) = Solemnity of Vietnamese Martyrs (RED) in VI
  // AND keeps 33rd Sunday in Ordinary Time selectable!
  const feasts2027 = calculateMoveableFeastsForYear(2027);
  assert.equal(feasts2027.vietnameseMartyrsSunday, '2027-11-14');
  assert.equal(feasts2027.christTheKing, '2027-11-21');

  const nov14 = resolveDay('2027-11-14');
  assert.equal(nov14.primaryCelebration.slug, 'vietnamese-martyrs-solemn-sunday');
  assert.equal(nov14.primaryCelebration.rankCode, 'SOLEMNITY_GENERAL');
  assert.equal(nov14.primaryCelebration.color, 'RED');
  assert.ok(nov14.availableOptions.some((o) => o.celebrationSlug === 'seasonal-default'));
  assert.ok(
    nov14.availableOptions.some(
      (o) => o.celebrationSlug === 'vietnamese-martyrs-solemn-sunday'
    )
  );

  // 2027-11-24: Official fixed date of Vietnamese Martyrs (RED)
  const nov24 = resolveDay('2027-11-24');
  assert.equal(nov24.primaryCelebration.slug, 'vietnamese-martyrs');
  assert.equal(nov24.primaryCelebration.rankCode, 'SOLEMNITY_GENERAL');
  assert.equal(nov24.primaryCelebration.color, 'RED');
});

test('4C. Global Locale-Aware Defaults (EN / FR / ES): Universal Roman & Global Vincentian Calendar wins by default while Vietnam feasts sit at end of options', () => {
  for (const locale of ['en', 'fr', 'es'] as const) {
    // 2027-02-06 (Mùng 1 Tết): Global calendar defaults to St. Paul Miki & Companions (Red)
    const feb6 = resolveDay('2027-02-06', 'CM', '08:00', locale);
    assert.equal(feb6.primaryCelebration.slug, 'st-paul-miki-companions', `[${locale}] 2027-02-06 default must be St. Paul Miki`);
    assert.equal(feb6.primaryCelebration.color, 'RED');
    assert.equal(
      feb6.availableOptions[feb6.availableOptions.length - 1]?.celebrationSlug,
      'tet-nguyen-dan-mung-1',
      `[${locale}] Lunar New Year Day 1 must be at end of options`
    );

    // 2027-02-07 (Mùng 2 Tết + 5th Sunday Ordinary Time + Bl. Rosalie Rendu): Global calendar defaults to 5th Sunday (Green)!
    const feb7 = resolveDay('2027-02-07', 'CM', '08:00', locale);
    assert.equal(feb7.primaryCelebration.slug, 'seasonal-default', `[${locale}] 2027-02-07 default must be 5th Sunday Ordinary Time`);
    assert.equal(feb7.primaryCelebration.rankCode, 'SUNDAY_ORDINARY');
    assert.equal(feb7.primaryCelebration.color, 'GREEN');
    assert.ok(feb7.availableOptions.some((o) => o.celebrationSlug === 'bl-rosalie-rendu'));
    assert.equal(
      feb7.availableOptions[feb7.availableOptions.length - 1]?.celebrationSlug,
      'tet-nguyen-dan-mung-2',
      `[${locale}] Lunar New Year Day 2 must be at end of options`
    );

    // 2027-02-08 (Mùng 3 Tết): Global calendar defaults to Monday Week 5 Ordinary Time (Green)!
    const feb8 = resolveDay('2027-02-08', 'CM', '08:00', locale);
    assert.equal(feb8.primaryCelebration.slug, 'seasonal-default', `[${locale}] 2027-02-08 default must be Seasonal Weekday`);
    assert.equal(feb8.primaryCelebration.color, 'GREEN');
    assert.equal(
      feb8.availableOptions[feb8.availableOptions.length - 1]?.celebrationSlug,
      'tet-nguyen-dan-mung-3',
      `[${locale}] Lunar New Year Day 3 must be at end of options`
    );

    // 2027-11-14 (Vietnamese Martyrs Sunday): Global calendar defaults to 33rd Sunday Ordinary Time (Green)!
    const nov14 = resolveDay('2027-11-14', 'CM', '08:00', locale);
    assert.equal(nov14.primaryCelebration.slug, 'seasonal-default', `[${locale}] 2027-11-14 default must be 33rd Sunday Ordinary Time`);
    assert.equal(nov14.primaryCelebration.rankCode, 'SUNDAY_ORDINARY');
    assert.equal(nov14.primaryCelebration.color, 'GREEN');
    assert.equal(
      nov14.availableOptions[nov14.availableOptions.length - 1]?.celebrationSlug,
      'vietnamese-martyrs-solemn-sunday',
      `[${locale}] Vietnamese Martyrs Sunday must be at end of options`
    );

    // 2027-11-24: Global calendar treats St. Andrew Dũng-Lạc & Companions as Universal Obligatory Memorial
    const nov24 = resolveDay('2027-11-24', 'CM', '08:00', locale);
    assert.equal(nov24.primaryCelebration.slug, 'vietnamese-martyrs');
    assert.equal(nov24.primaryCelebration.rankCode, 'MEMORIAL_OBLIGATORY');
  }
});

test('5. GIRM / IM 372–381 Mass Rubrics (V1–V3, D1–D3) evaluate accurately across liturgical tiers', () => {
  const byCode = (dateISO: string) => {
    const res = evaluateMassRubricsIM372(resolveDay(dateISO));
    return Object.fromEntries(res.items.map((i) => [i.code, i.status]));
  };

  // Easter Sunday (Triduum) -> ALL forbidden
  assert.deepEqual(byCode('2027-03-28'), {
    V1: 'FORBIDDEN',
    V2: 'FORBIDDEN',
    V3: 'FORBIDDEN',
    D1: 'FORBIDDEN',
    D2: 'FORBIDDEN',
    D3: 'FORBIDDEN',
  });

  // Sunday of Advent (2026-12-13) -> ALL forbidden
  assert.deepEqual(byCode('2026-12-13'), {
    V1: 'FORBIDDEN',
    V2: 'FORBIDDEN',
    V3: 'FORBIDDEN',
    D1: 'FORBIDDEN',
    D2: 'FORBIDDEN',
    D3: 'FORBIDDEN',
  });

  // Non-obligation Solemnity (2027-09-27 St. Vincent de Paul on CM branch) -> D1 allowed, rest forbidden
  assert.deepEqual(byCode('2027-09-27'), {
    V1: 'FORBIDDEN',
    V2: 'FORBIDDEN',
    V3: 'FORBIDDEN',
    D1: 'ALLOWED',
    D2: 'FORBIDDEN',
    D3: 'FORBIDDEN',
  });

  // All Souls (2027-11-02) -> V1-V3 forbidden, D1-D3 allowed
  assert.deepEqual(byCode('2027-11-02'), {
    V1: 'FORBIDDEN',
    V2: 'FORBIDDEN',
    V3: 'FORBIDDEN',
    D1: 'ALLOWED',
    D2: 'ALLOWED',
    D3: 'ALLOWED',
  });

  // Ordinary Time Sunday (2027-06-13) -> V1/V3/D2/D3 forbidden, V2 restricted, D1 allowed
  assert.deepEqual(byCode('2027-06-13'), {
    V1: 'FORBIDDEN',
    V2: 'RESTRICTED',
    V3: 'FORBIDDEN',
    D1: 'ALLOWED',
    D2: 'FORBIDDEN',
    D3: 'FORBIDDEN',
  });

  // Lent Weekday (2027-02-18) -> V1/D1/D2 allowed, V2 restricted, V3/D3 forbidden
  assert.deepEqual(byCode('2027-02-18'), {
    V1: 'ALLOWED',
    V2: 'RESTRICTED',
    V3: 'FORBIDDEN',
    D1: 'ALLOWED',
    D2: 'ALLOWED',
    D3: 'FORBIDDEN',
  });

  // Ordinary Time Weekday without Obligatory Memorial (2027-06-08) -> ALL allowed
  assert.deepEqual(byCode('2027-06-08'), {
    V1: 'ALLOWED',
    V2: 'ALLOWED',
    V3: 'ALLOWED',
    D1: 'ALLOWED',
    D2: 'ALLOWED',
    D3: 'ALLOWED',
  });
});

test('6. Vincentian Family Proper Calendar Lock: INITIAL_SAINTS & Vincentian celebrations remain 100% intact', () => {
  assert.ok(INITIAL_SAINTS.length >= 50, 'Vincentian saints seed catalog remains intact');
  const sep27 = resolveDay('2027-09-27', 'CM');
  assert.equal(sep27.primaryCelebration.slug, 'st-vincent-de-paul');
  assert.equal(sep27.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');

  const jan4 = resolveDay('2027-01-04', 'CM');
  assert.ok(
    jan4.primaryCelebration.slug === 'st-elizabeth-ann-seton' ||
      jan4.availableOptions.some((o) => o.celebrationSlug === 'st-elizabeth-ann-seton'),
    'St. Elizabeth Ann Seton (04/01) remains intact in Vincentian Proper Calendar'
  );
});

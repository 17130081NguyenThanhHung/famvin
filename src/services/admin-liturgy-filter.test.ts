import test from 'node:test';
import assert from 'node:assert/strict';
import type { CelebrationRecord } from '../types/liturgy';
import {
  getWeekFilterOptionsForSeason,
  matchesAdminSeasonWeekFilter,
  resolveCelebrationSeasonPlacement,
  resolvePsalterWeekFromFilter,
} from './admin-liturgy-filter';

function makeCel(partial: Partial<CelebrationRecord> & { slug: string }): CelebrationRecord {
  return {
    id: `cel-${partial.slug}`,
    calendarScope: 'VINCENTIAN_FAMILY',
    celebrationType: 'FIXED_DATE',
    baseRankCode: 'MEMORIAL',
    liturgicalColor: 'WHITE',
    linkedSaintIds: [],
    translations: { vi: { title: partial.slug } },
    ...partial,
  };
}

test('getWeekFilterOptionsForSeason returns accurate week counts per liturgical season', () => {
  const allOpts = getWeekFilterOptionsForSeason('ALL');
  assert.equal(allOpts.length, 5); // ALL + Psalter I..IV

  const adventOpts = getWeekFilterOptionsForSeason('ADVENT');
  assert.equal(adventOpts.length, 5); // ALL + 4 weeks

  const lentOpts = getWeekFilterOptionsForSeason('LENT');
  assert.equal(lentOpts.length, 7); // ALL + 6 weeks (incl. Holy Week)

  const easterOpts = getWeekFilterOptionsForSeason('EASTER');
  assert.equal(easterOpts.length, 9); // ALL + 8 weeks

  const ordinaryOpts = getWeekFilterOptionsForSeason('ORDINARY');
  assert.equal(ordinaryOpts.length, 35); // ALL + 34 weeks
});

test('resolveCelebrationSeasonPlacement maps fixed and moveable feasts accurately for 2026', () => {
  // Dec 8, 2026 is Tuesday of Advent Week 2
  const immConception = makeCel({
    slug: 'immaculate-conception',
    fixedMonth: 12,
    fixedDay: 8,
  });
  const dec8 = resolveCelebrationSeasonPlacement(immConception, 2026);
  assert.equal(dec8.season, 'ADVENT');
  assert.equal(dec8.seasonWeek, 2);
  assert.equal(dec8.psalterWeek, 2);

  // Sep 27, 2026 is Ordinary Time Week 26
  const stVincent = makeCel({
    slug: 'st-vincent-de-paul',
    fixedMonth: 9,
    fixedDay: 27,
  });
  const sep27 = resolveCelebrationSeasonPlacement(stVincent, 2026);
  assert.equal(sep27.season, 'ORDINARY');
  assert.equal(sep27.seasonWeek, 26);

  // Pentecost is Easter Season Week 8
  const pentecost = makeCel({
    slug: 'pentecost',
    celebrationType: 'MOVEABLE',
    moveableFormula: 'PENTECOST',
  });
  const pent = resolveCelebrationSeasonPlacement(pentecost, 2026);
  assert.equal(pent.season, 'EASTER');
});

test('matchesAdminSeasonWeekFilter narrows celebrations cleanly by Season, Season Week, or Psalter Week', () => {
  const immConception = makeCel({ slug: 'immaculate-conception', fixedMonth: 12, fixedDay: 8 });
  const stVincent = makeCel({ slug: 'st-vincent-de-paul', fixedMonth: 9, fixedDay: 27 });
  const stLouise = makeCel({ slug: 'st-louise-de-marillac', fixedMonth: 5, fixedDay: 9 }); // Easter 2026

  // Filter by Advent -> only Immaculate Conception matches
  assert.equal(
    matchesAdminSeasonWeekFilter({
      celebration: immConception,
      seasonFilter: 'ADVENT',
      weekFilter: 'ALL',
      referenceYear: 2026,
    }),
    true
  );
  assert.equal(
    matchesAdminSeasonWeekFilter({
      celebration: stVincent,
      seasonFilter: 'ADVENT',
      weekFilter: 'ALL',
      referenceYear: 2026,
    }),
    false
  );

  // Narrow further to Advent Week 2 vs Advent Week 1
  assert.equal(
    matchesAdminSeasonWeekFilter({
      celebration: immConception,
      seasonFilter: 'ADVENT',
      weekFilter: '2',
      referenceYear: 2026,
    }),
    true
  );
  assert.equal(
    matchesAdminSeasonWeekFilter({
      celebration: immConception,
      seasonFilter: 'ADVENT',
      weekFilter: '1',
      referenceYear: 2026,
    }),
    false
  );

  // Filter by Easter -> St. Louise (May 9, 2026) matches
  assert.equal(
    matchesAdminSeasonWeekFilter({
      celebration: stLouise,
      seasonFilter: 'EASTER',
      weekFilter: 'ALL',
      referenceYear: 2026,
    }),
    true
  );

  // Psalter Week mapping works cleanly
  assert.equal(resolvePsalterWeekFromFilter('ALL', 'PSALTER_3'), 3);
  assert.equal(resolvePsalterWeekFromFilter('ADVENT', '2'), 2);
  assert.equal(resolvePsalterWeekFromFilter('ORDINARY', '6'), 2); // (6-1)%4 + 1 = 2
  assert.equal(resolvePsalterWeekFromFilter('ADVENT', 'ALL'), null);
});

test('resolveCelebrationSeasonPlacement accurately handles EASTER±n formulas, Triduum, Epiphany/Baptism, Tết, and Feb 29 across years', () => {
  // EASTER-46 (Ash Wednesday) -> LENT, NOT Easter Week 1!
  const ashWed = makeCel({
    slug: 'ash-wednesday',
    celebrationType: 'MOVEABLE',
    moveableFormula: 'EASTER-46',
  });
  const ash2026 = resolveCelebrationSeasonPlacement(ashWed, 2026);
  assert.equal(ash2026.season, 'LENT');
  assert.equal(ash2026.resolvedDateISO, '2026-02-18');
  assert.equal(ash2026.psalterWeek, 4);

  // EASTER-2 (Good Friday) -> TRIDUUM with Psalter Week 2 (synced with easter-calendar & filter option)
  const goodFriday = makeCel({
    slug: 'good-friday',
    celebrationType: 'MOVEABLE',
    moveableFormula: 'EASTER-2',
  });
  const gf2026 = resolveCelebrationSeasonPlacement(goodFriday, 2026);
  assert.equal(gf2026.season, 'TRIDUUM');
  assert.equal(gf2026.seasonWeek, 1);
  assert.equal(gf2026.psalterWeek, 2);
  assert.equal(gf2026.resolvedDateISO, '2026-04-03');
  assert.equal(resolvePsalterWeekFromFilter('TRIDUUM', '1'), gf2026.psalterWeek);

  // EASTER+49 (Pentecost) -> EASTER Week 8
  const pentecost = makeCel({
    slug: 'pentecost-sunday',
    celebrationType: 'MOVEABLE',
    moveableFormula: 'EASTER+49',
  });
  const pent2026 = resolveCelebrationSeasonPlacement(pentecost, 2026);
  assert.equal(pent2026.season, 'EASTER');
  assert.equal(pent2026.seasonWeek, 8);
  assert.equal(pent2026.resolvedDateISO, '2026-05-24');

  // EASTER+56 (Most Holy Trinity) & EASTER+68 (Sacred Heart) -> ORDINARY (NOT Easter Week 1!)
  const trinity = makeCel({
    slug: 'most-holy-trinity',
    celebrationType: 'MOVEABLE',
    moveableFormula: 'EASTER+56',
  });
  const trin2026 = resolveCelebrationSeasonPlacement(trinity, 2026);
  assert.equal(trin2026.season, 'ORDINARY');
  assert.equal(trin2026.resolvedDateISO, '2026-05-31');

  // BAPTISM_OF_LORD across 2024 (Jan 8), 2026 (Jan 11), 2027 (Jan 10) -> ALWAYS CHRISTMAS Week 2!
  const baptism = makeCel({
    slug: 'baptism-of-the-lord',
    celebrationType: 'MOVEABLE',
    moveableFormula: 'BAPTISM_OF_LORD',
  });
  for (const [year, expectedISO] of [
    [2024, '2024-01-08'],
    [2026, '2026-01-11'],
    [2027, '2027-01-10'],
  ] as const) {
    const res = resolveCelebrationSeasonPlacement(baptism, year);
    assert.equal(res.season, 'CHRISTMAS', `Baptism in ${year} must be CHRISTMAS`);
    assert.equal(res.seasonWeek, 2, `Baptism in ${year} must be Christmas Week 2`);
    assert.equal(res.psalterWeek, 2);
    assert.equal(res.resolvedDateISO, expectedISO);
  }

  // Jan 11 fixed feast (Bl. Anna Maria Janer) in 2026 (Baptism = Jan 11) is reachable by CHRISTMAS Week 2 filter
  const jan11 = makeCel({ slug: 'bl-anna-maria-janer', fixedMonth: 1, fixedDay: 11 });
  assert.equal(
    matchesAdminSeasonWeekFilter({
      celebration: jan11,
      seasonFilter: 'CHRISTMAS',
      weekFilter: '2',
      referenceYear: 2026,
    }),
    true
  );

  // Tết Nguyên Đán 2026: Mùng 1 = Feb 17 (Ordinary W6), Mùng 2 = Feb 18 (Ash Wed / Lent)
  const tet1 = makeCel({
    slug: 'tet-nguyen-dan-mung-1',
    celebrationType: 'MOVEABLE',
    moveableFormula: 'TET_DAY_1',
  });
  const tet1_2026 = resolveCelebrationSeasonPlacement(tet1, 2026);
  assert.equal(tet1_2026.resolvedDateISO, '2026-02-17');
  assert.equal(tet1_2026.season, 'ORDINARY');
  assert.equal(tet1_2026.seasonWeek, 6);

  const tet2 = makeCel({
    slug: 'tet-nguyen-dan-mung-2',
    celebrationType: 'MOVEABLE',
    moveableFormula: 'TET_DAY_2',
  });
  const tet2_2026 = resolveCelebrationSeasonPlacement(tet2, 2026);
  assert.equal(tet2_2026.resolvedDateISO, '2026-02-18');
  assert.equal(tet2_2026.season, 'LENT');

  // Feb 29 leap-day celebration clamps cleanly to Feb 28 in non-leap year 2026 (never falls back to today)
  const leapSaint = makeCel({ slug: 'leap-day-saint', fixedMonth: 2, fixedDay: 29 });
  const leap2026 = resolveCelebrationSeasonPlacement(leapSaint, 2026);
  assert.equal(leap2026.resolvedDateISO, '2026-02-28');
  assert.equal(leap2026.season, 'LENT');
});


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

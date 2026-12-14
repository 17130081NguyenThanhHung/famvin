import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_SUPERIORS } from '../data/superiors-seed';
import {
  filterSuperiors,
  formatRomanNumeral,
  formatSuperiorTerm,
  getAdjacentSuperiors,
  getSuperiorInitials,
  isIncumbentSuperior,
  mergeSuperiorsWithEnrichedDefaults,
  resolveInitialSuperiorId,
  sortSuperiors,
} from './superiors-profile';
import type { SuperiorGeneralProfile } from '../types/heritage';

test('INITIAL_SUPERIORS contains all 25 unique Superiors General in chronological order with authentic portraits', () => {
  assert.equal(INITIAL_SUPERIORS.length, 25);

  const orders = INITIAL_SUPERIORS.map((s) => s.orderNumber);
  assert.deepEqual(
    orders,
    Array.from({ length: 25 }, (_, i) => i + 1)
  );

  // Verify #8 Louis de Bras is properly restored and #24 is Gregory Gay, #25 is incumbent Tomaž Mavrič
  assert.match(INITIAL_SUPERIORS[7].translations.vi.fullName, /Louis de Bras/i);
  assert.equal(INITIAL_SUPERIORS[7].termStartYear, 1747);
  assert.equal(INITIAL_SUPERIORS[7].termEndYear, 1761);

  assert.match(INITIAL_SUPERIORS[23].translations.vi.fullName, /Gregory Gay/i);
  assert.equal(INITIAL_SUPERIORS[23].termStartYear, 2004);
  assert.equal(INITIAL_SUPERIORS[23].termEndYear, 2016);

  const incumbent = INITIAL_SUPERIORS[24];
  assert.match(incumbent.translations.vi.fullName, /Tomaž Mavrič/i);
  assert.equal(incumbent.termStartYear, 2016);
  assert.equal(incumbent.termEndYear, null);
  assert.equal(incumbent.isCurrent, true);
  assert.equal(incumbent.birthDate, '09/05/1959');
  assert.equal(incumbent.perpetualVowsDate, '08/04/1982');
  assert.equal(incumbent.ordinationDate, '29/06/1983');
  assert.ok(incumbent.generalAssemblies.some((ga) => ga.number === 43 && ga.year === 2022));

  // Verify every Superior General has a valid local portrait path and basic biographical fields
  for (const sup of INITIAL_SUPERIORS) {
    assert.equal(
      sup.portraitUrl,
      `/assets/superiors/superior-${String(sup.orderNumber).padStart(2, '0')}.jpg`
    );
    assert.ok(sup.birthDate, `Missing birthDate for #${sup.orderNumber}`);
    assert.ok(sup.translations.vi.birthPlace, `Missing vi birthPlace for #${sup.orderNumber}`);
    assert.ok(sup.translations.vi.education, `Missing vi education for #${sup.orderNumber}`);
    assert.ok(sup.perpetualVowsDate, `Missing perpetualVowsDate for #${sup.orderNumber}`);
    assert.ok(sup.ordinationDate, `Missing ordinationDate for #${sup.orderNumber}`);
  }
});

test('formatRomanNumeral formats assembly and order numbers accurately', () => {
  assert.equal(formatRomanNumeral(1), 'I');
  assert.equal(formatRomanNumeral(14), 'XIV');
  assert.equal(formatRomanNumeral(24), 'XXIV');
  assert.equal(formatRomanNumeral(25), 'XXV');
  assert.equal(formatRomanNumeral(42), 'XLII');
  assert.equal(formatRomanNumeral(43), 'XLIII');
});

test('formatSuperiorTerm and getSuperiorInitials work cleanly', () => {
  assert.equal(
    formatSuperiorTerm({ termStartYear: 2016, termEndYear: null }, 'Hiện nay'),
    '2016 – Hiện nay'
  );
  assert.equal(
    formatSuperiorTerm({ termStartYear: 1625, termEndYear: 1660 }, 'Present'),
    '1625 – 1660'
  );
  assert.equal(getSuperiorInitials('Cha Tomaž Mavrič, C.M.'), 'TM');
  assert.equal(getSuperiorInitials('Thánh Vinh Sơn Phaolô (St. Vincent de Paul)'), 'VP');
});

test('filterSuperiors matches diacritic-insensitively across name, birthplace, education, and assembly themes', () => {
  const byName = filterSuperiors(INITIAL_SUPERIORS, 'tomaz mavric', 'vi');
  assert.equal(byName.length, 1);
  assert.equal(byName[0].orderNumber, 25);

  const byBirthplace = filterSuperiors(INITIAL_SUPERIORS, 'Buenos Aires', 'vi');
  assert.equal(byBirthplace.length, 1);
  assert.equal(byBirthplace[0].orderNumber, 25);

  const byEducation = filterSuperiors(INITIAL_SUPERIORS, 'Angelicum', 'vi');
  assert.ok(byEducation.length >= 3);

  const byAssemblyRoman = filterSuperiors(INITIAL_SUPERIORS, 'XLIII', 'vi');
  assert.equal(byAssemblyRoman.length, 1);
  assert.equal(byAssemblyRoman[0].orderNumber, 25);
});

test('mergeSuperiorsWithEnrichedDefaults upgrades legacy shifted snapshots while preserving #26+ custom additions', () => {
  const legacyCache: SuperiorGeneralProfile[] = [
    {
      id: 'sg-08',
      orderNumber: 8,
      termStartYear: 1762,
      termEndYear: 1787,
      nationalityCode: 'FR',
      generalAssemblies: [{ number: 11, year: 1762, location: 'Paris' }],
      translations: {
        vi: { fullName: 'Cha Antoine Jacquier, CM', summaryBio: 'Old', pastoralLetters: [] },
      },
    },
    {
      id: 'sg-24',
      orderNumber: 24,
      termStartYear: 2016,
      termEndYear: 2022,
      nationalityCode: 'AR',
      generalAssemblies: [{ number: 42, year: 2016, location: 'Chicago' }],
      translations: {
        vi: {
          fullName: 'Cha Tomaž Mavrič, CM (Nhiệm kỳ I)',
          summaryBio: 'Old',
          pastoralLetters: [],
        },
      },
    },
    {
      id: 'sg-26',
      orderNumber: 26,
      termStartYear: 2028,
      termEndYear: null,
      nationalityCode: 'VN',
      generalAssemblies: [],
      translations: {
        vi: { fullName: 'Cha Kế Nhiệm Tương Lai', summaryBio: 'Custom', pastoralLetters: [] },
      },
    },
  ];

  const upgraded = mergeSuperiorsWithEnrichedDefaults(INITIAL_SUPERIORS, legacyCache);
  assert.equal(upgraded.length, 26);
  assert.match(upgraded[7].translations.vi.fullName, /Louis de Bras/i);
  assert.match(upgraded[24].translations.vi.fullName, /Tomaž Mavrič/i);
  assert.equal(upgraded[25].id, 'sg-26');
});

test('mergeSuperiorsWithEnrichedDefaults preserves custom Admin edits (portrait, bio, education) on updated snapshots', () => {
  const customEdited: SuperiorGeneralProfile[] = INITIAL_SUPERIORS.map((sup) =>
    sup.id === 'sg-25'
      ? {
          ...sup,
          portraitUrl: 'https://example.org/custom-mavric.jpg',
          translations: {
            ...sup.translations,
            vi: {
              ...sup.translations.vi,
              education: 'Học vấn tùy chỉnh bởi Admin',
            },
          },
        }
      : sup
  );

  const merged = mergeSuperiorsWithEnrichedDefaults(INITIAL_SUPERIORS, customEdited);
  const sg25 = merged.find((s) => s.id === 'sg-25')!;
  assert.equal(sg25.portraitUrl, 'https://example.org/custom-mavric.jpg');
  assert.equal(sg25.translations.vi.education, 'Học vấn tùy chỉnh bởi Admin');
  assert.equal(sg25.birthDate, '09/05/1959');
});

test('sortSuperiors defaults to newest_first with incumbent #25 first and Founder #1 last without mutating input', () => {
  const snapshotBefore = INITIAL_SUPERIORS.map((s) => s.id);
  const newestFirst = sortSuperiors(INITIAL_SUPERIORS);
  assert.equal(newestFirst.length, 25);
  assert.equal(newestFirst[0].orderNumber, 25);
  assert.equal(isIncumbentSuperior(newestFirst[0]), true);
  assert.match(newestFirst[0].translations.vi.fullName, /Tomaž Mavrič/i);
  assert.equal(newestFirst[24].orderNumber, 1);
  assert.equal(isIncumbentSuperior(newestFirst[24]), false);
  assert.match(newestFirst[24].translations.vi.fullName, /Vinh Sơn Phaolô/i);

  // Verify strict descending order
  for (let i = 1; i < newestFirst.length; i++) {
    assert.ok(newestFirst[i - 1].orderNumber > newestFirst[i].orderNumber);
  }

  // Verify input array was not mutated
  assert.deepEqual(
    INITIAL_SUPERIORS.map((s) => s.id),
    snapshotBefore
  );
});

test('sortSuperiors oldest_first restores historical order #1 to #25 and resolveInitialSuperiorId prefers incumbent', () => {
  const oldestFirst = sortSuperiors(INITIAL_SUPERIORS, 'oldest_first');
  assert.equal(oldestFirst[0].orderNumber, 1);
  assert.equal(oldestFirst[24].orderNumber, 25);
  assert.equal(resolveInitialSuperiorId(oldestFirst, true), 'sg-25');
  assert.equal(resolveInitialSuperiorId(sortSuperiors(INITIAL_SUPERIORS, 'newest_first'), true), 'sg-25');
});

test('getAdjacentSuperiors preserves true historical predecessor and successor regardless of UI sort order', () => {
  const asc = sortSuperiors(INITIAL_SUPERIORS, 'oldest_first');

  const forIncumbent = getAdjacentSuperiors(asc, 'sg-25');
  assert.equal(forIncumbent.prev?.orderNumber, 24);
  assert.equal(forIncumbent.next, null);

  const forFounder = getAdjacentSuperiors(asc, 'sg-01');
  assert.equal(forFounder.prev, null);
  assert.equal(forFounder.next?.orderNumber, 2);

  const forMiddle = getAdjacentSuperiors(asc, 'sg-24');
  assert.equal(forMiddle.prev?.orderNumber, 23);
  assert.equal(forMiddle.next?.orderNumber, 25);
});


import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_SAINTS } from '../data/saints-seed';
import { INITIAL_OVERRIDES, INITIAL_CELEBRATIONS } from '../data/liturgy-seed';
import { UI_LABELS, type SupportedLang } from '../lib/i18n';
import type { SaintProfile } from '../types/heritage';
import {
  filterAndGroupSaintsDirectory,
  formatSaintMonthHeading,
  formatSaintShortMonthLabel,
  getEffectiveLiturgicalRankLabel,
  groupDirectorySaintsByMonth,
  mapRankCodeToEffectiveRank,
  normalizeSaintSearchText,
  resolveEffectiveSaintRank,
} from './saints-directory-filter';

function makeSyntheticSaint(overrides: Partial<SaintProfile> = {}): SaintProfile {
  return {
    id: 'saint-synthetic-test',
    slug: 'synthetic-test-saint',
    feastMonth: 6,
    feastDay: 14,
    canonizationRank: 'SAINT',
    branchCode: 'CM',
    countryCode: 'VN',
    translations: {
      vi: {
        fullName: 'Thánh Đường Đa Minh Mẫu',
        religiousTitle: 'Linh mục Tu hội Truyền giáo',
        countryName: 'Việt Nam',
        famousQuote: '',
        shortBio: 'Hồ sơ kiểm thử tìm kiếm không dấu với chữ Đ/đ.',
        fullBiography: '',
      },
      en: {
        fullName: 'Saint Sample Vincentian',
        religiousTitle: 'Priest of the Congregation of the Mission',
        countryName: 'Vietnam',
        famousQuote: '',
        shortBio: 'Synthetic saint profile for unit testing.',
        fullBiography: '',
      },
    },
    ...overrides,
  };
}

test('normalizeSaintSearchText strips Vietnamese diacritics including đ and Đ', () => {
  assert.equal(normalizeSaintSearchText('Thánh Vinh Sơn Phaolô'), 'thanh vinh son phaolo');
  assert.equal(normalizeSaintSearchText('Đấng Sáng Lập — Đường Đạo Đức'), 'dang sang lap — duong dao duc');
  assert.equal(normalizeSaintSearchText('Thánh Louise de Marillac'), 'thanh louise de marillac');
});

test('saints directory search finds Vincentian founders without diacritics and by date formats', () => {
  const vinhSonRes = filterAndGroupSaintsDirectory(INITIAL_SAINTS, {
    query: 'vinh son',
    activeBranchCode: 'CM',
    lang: 'vi',
  });
  assert.ok(
    vinhSonRes.entries.some((e) => e.saint.id === 'saint-vincent-de-paul'),
    'Expected "vinh son" to match St. Vincent de Paul'
  );

  const louiseRes = filterAndGroupSaintsDirectory(INITIAL_SAINTS, {
    query: 'louise',
    activeBranchCode: 'DC',
    lang: 'vi',
  });
  assert.ok(
    louiseRes.entries.some((e) => e.saint.id === 'saint-louise-de-marillac'),
    'Expected "louise" to match St. Louise de Marillac'
  );

  // Date query DD/MM and ISO MM-DD for 27/09
  const bySlashDate = filterAndGroupSaintsDirectory(INITIAL_SAINTS, {
    query: '27/09',
    activeBranchCode: 'CM',
    lang: 'vi',
  });
  assert.ok(
    bySlashDate.entries.some((e) => e.saint.id === 'saint-vincent-de-paul'),
    'Expected "27/09" to match St. Vincent de Paul (27/09)'
  );
  assert.ok(
    bySlashDate.entries.every((e) => e.feastMonth === 9 && e.feastDay === 27),
    'Expected all matches for "27/09" to have feast date 27/09'
  );

  const byIsoDate = filterAndGroupSaintsDirectory(INITIAL_SAINTS, {
    query: '09-27',
    activeBranchCode: 'CM',
    lang: 'vi',
  });
  assert.ok(
    byIsoDate.entries.some((e) => e.saint.id === 'saint-vincent-de-paul'),
    'Expected "09-27" to match St. Vincent de Paul (27/09)'
  );
  assert.ok(
    byIsoDate.entries.every((e) => e.feastMonth === 9 && e.feastDay === 27),
    'Expected all matches for "09-27" to have feast date 27/09'
  );

  // Date query 09/05 and 05-09 for St. Louise de Marillac
  const byLouiseDate = filterAndGroupSaintsDirectory(INITIAL_SAINTS, {
    query: '09/05',
    activeBranchCode: 'DC',
    lang: 'vi',
  });
  assert.ok(
    byLouiseDate.entries.some((e) => e.saint.id === 'saint-louise-de-marillac'),
    'Expected "09/05" to match St. Louise de Marillac'
  );

  // Synthetic đ/Đ search
  const synthetic = makeSyntheticSaint();
  const byDNormalized = filterAndGroupSaintsDirectory([synthetic], {
    query: 'duong da minh',
    lang: 'vi',
  });
  assert.equal(byDNormalized.filteredCount, 1);
  assert.equal(byDNormalized.entries[0]?.saint.id, synthetic.id);
});

test('effective liturgical rank applies CM (27/09) and DC (09/05) Founder elevation rules', () => {
  const stVincent = INITIAL_SAINTS.find((s) => s.id === 'saint-vincent-de-paul');
  const stLouise = INITIAL_SAINTS.find((s) => s.id === 'saint-louise-de-marillac');
  assert.ok(stVincent, 'St. Vincent de Paul must exist in INITIAL_SAINTS');
  assert.ok(stLouise, 'St. Louise de Marillac must exist in INITIAL_SAINTS');

  // Under CM: St. Vincent (27/09) is elevated to SOLEMNITY; St. Louise (09/05) stays MEMORIAL
  assert.equal(
    resolveEffectiveSaintRank(stVincent, {
      activeBranchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      overrides: INITIAL_OVERRIDES,
    }),
    'SOLEMNITY'
  );
  assert.equal(
    resolveEffectiveSaintRank(stLouise, {
      activeBranchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      overrides: INITIAL_OVERRIDES,
    }),
    'MEMORIAL'
  );

  // Under DC: St. Louise (09/05) is elevated to SOLEMNITY; St. Vincent (27/09) stays MEMORIAL
  assert.equal(
    resolveEffectiveSaintRank(stLouise, {
      activeBranchCode: 'DC',
      celebrations: INITIAL_CELEBRATIONS,
      overrides: INITIAL_OVERRIDES,
    }),
    'SOLEMNITY'
  );
  assert.equal(
    resolveEffectiveSaintRank(stVincent, {
      activeBranchCode: 'DC',
      celebrations: INITIAL_CELEBRATIONS,
      overrides: INITIAL_OVERRIDES,
    }),
    'MEMORIAL'
  );

  // Explicit FEAST rank mapping
  assert.equal(mapRankCodeToEffectiveRank('SOLEMNITY_PROPER'), 'SOLEMNITY');
  assert.equal(mapRankCodeToEffectiveRank('FEAST_PROPER'), 'FEAST');
  assert.equal(mapRankCodeToEffectiveRank('MEMORIAL_OBLIGATORY'), 'MEMORIAL');
  assert.equal(mapRankCodeToEffectiveRank('MEMORIAL_OPTIONAL'), 'MEMORIAL');
});

test('2-tier filtering combines Community (ALL | CM | DC) and Effective Rank (ALL | SOLEMNITY | FEAST | MEMORIAL)', () => {
  const feastSample = makeSyntheticSaint({
    id: 'saint-feast-sample',
    slug: 'feast-sample',
    branchCode: 'CM',
    liturgicalRankCode: 'FEAST',
    feastMonth: 1,
    feastDay: 25,
  });
  const pool = [...INITIAL_SAINTS, feastSample];

  // Tier 1: CM only
  const cmAll = filterAndGroupSaintsDirectory(pool, {
    branch: 'CM',
    rank: 'ALL',
    activeBranchCode: 'CM',
    celebrations: INITIAL_CELEBRATIONS,
    overrides: INITIAL_OVERRIDES,
  });
  assert.ok(cmAll.filteredCount > 0);
  assert.ok(cmAll.entries.every((e) => e.saint.branchCode === 'CM'));

  // Tier 1 + Tier 2: CM + SOLEMNITY includes St. Vincent de Paul (27/09)
  const cmSolemnities = filterAndGroupSaintsDirectory(pool, {
    branch: 'CM',
    rank: 'SOLEMNITY',
    activeBranchCode: 'DC', // branchFilter='CM' takes precedence over activeBranchCode
    celebrations: INITIAL_CELEBRATIONS,
    overrides: INITIAL_OVERRIDES,
  });
  assert.ok(cmSolemnities.entries.some((e) => e.saint.id === 'saint-vincent-de-paul'));
  assert.ok(cmSolemnities.entries.every((e) => e.effectiveRank === 'SOLEMNITY'));

  // Tier 1 + Tier 2: DC + SOLEMNITY includes St. Louise de Marillac (09/05)
  const dcSolemnities = filterAndGroupSaintsDirectory(pool, {
    branch: 'DC',
    rank: 'SOLEMNITY',
    activeBranchCode: 'CM', // branchFilter='DC' takes precedence over activeBranchCode
    celebrations: INITIAL_CELEBRATIONS,
    overrides: INITIAL_OVERRIDES,
  });
  assert.ok(dcSolemnities.entries.some((e) => e.saint.id === 'saint-louise-de-marillac'));
  assert.ok(dcSolemnities.entries.every((e) => e.saint.branchCode === 'DC'));
  assert.ok(dcSolemnities.entries.every((e) => e.effectiveRank === 'SOLEMNITY'));

  // Tier 2: FEAST picks up feastSample
  const feasts = filterAndGroupSaintsDirectory(pool, {
    branch: 'CM',
    rank: 'FEAST',
    activeBranchCode: 'CM',
    celebrations: INITIAL_CELEBRATIONS,
    overrides: INITIAL_OVERRIDES,
  });
  assert.ok(feasts.entries.some((e) => e.saint.id === 'saint-feast-sample'));
  assert.ok(feasts.entries.every((e) => e.effectiveRank === 'FEAST'));
});

test('monthly grouping orders months 1..12 ascending, days ascending, and places undated profiles last', () => {
  const undated = makeSyntheticSaint({
    id: 'saint-undated',
    slug: 'saint-undated',
    feastMonth: 0,
    feastDay: 0,
  });
  const res = filterAndGroupSaintsDirectory([...INITIAL_SAINTS, undated], {
    lang: 'vi',
    activeBranchCode: 'CM',
  });

  assert.ok(res.groups.length >= 2);
  const lastGroup = res.groups[res.groups.length - 1];
  assert.equal(lastGroup?.month, null, 'Undated saints must be placed in the last group');
  assert.ok(lastGroup?.entries.some((e) => e.saint.id === 'saint-undated'));

  const datedGroups = res.groups.filter((g) => g.month !== null);
  for (let i = 1; i < datedGroups.length; i += 1) {
    assert.ok(
      (datedGroups[i - 1].month as number) < (datedGroups[i].month as number),
      'Dated month groups must be strictly ascending 1..12'
    );
  }
  for (const group of datedGroups) {
    for (let i = 1; i < group.entries.length; i += 1) {
      assert.ok(
        (group.entries[i - 1].feastDay ?? 0) <= (group.entries[i].feastDay ?? 0),
        `Entries in month ${group.month} must be sorted by feastDay ascending`
      );
    }
  }

  // Localized month headings & short month labels across all 5 languages
  const langs: SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];
  for (const lang of langs) {
    assert.ok(formatSaintMonthHeading(9, lang).trim().length > 0);
    assert.ok(formatSaintShortMonthLabel(9, lang).trim().length > 0);
    assert.ok(formatSaintMonthHeading(null, lang).trim().length > 0);
    assert.equal(formatSaintShortMonthLabel(null, lang), '--');
    assert.ok(getEffectiveLiturgicalRankLabel('SOLEMNITY', lang).trim().length > 0);
    assert.ok(getEffectiveLiturgicalRankLabel('FEAST', lang).trim().length > 0);
    assert.ok(getEffectiveLiturgicalRankLabel('MEMORIAL', lang).trim().length > 0);
  }

  assert.equal(formatSaintMonthHeading(9, 'vi'), 'Tháng 9');
  assert.equal(formatSaintShortMonthLabel(9, 'vi'), 'Th9');
  assert.equal(formatSaintMonthHeading(9, 'en'), 'September');
  assert.equal(formatSaintShortMonthLabel(9, 'en'), 'Sep');
  assert.equal(formatSaintMonthHeading(5, 'fr'), 'Mai');
  assert.equal(formatSaintMonthHeading(5, 'es'), 'Mayo');
  assert.equal(formatSaintMonthHeading(5, 'it'), 'Maggio');

  // Direct groupDirectorySaintsByMonth sanity check
  const directGroups = groupDirectorySaintsByMonth(res.entries, 'en');
  assert.equal(directGroups[0]?.heading, formatSaintMonthHeading(directGroups[0]?.month ?? null, 'en'));
});

test('UI_LABELS maintains 100% key parity across all 5 languages (vi | en | fr | es | it)', () => {
  const langs: SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];
  const baseKeys = Object.keys(UI_LABELS.vi).sort();
  assert.ok(baseKeys.length > 400, `Expected > 400 UI_LABELS keys, got ${baseKeys.length}`);

  for (const lang of langs) {
    const langDict = UI_LABELS[lang];
    const langKeys = Object.keys(langDict).sort();

    const missing = baseKeys.filter((k) => !(k in langDict));
    const extra = langKeys.filter((k) => !(k in UI_LABELS.vi));

    assert.deepEqual(missing, [], `Language "${lang}" is missing keys: ${missing.join(', ')}`);
    assert.deepEqual(extra, [], `Language "${lang}" has extra keys: ${extra.join(', ')}`);

    for (const key of baseKeys) {
      const value = langDict[key as keyof typeof UI_LABELS.vi];
      assert.equal(typeof value, 'string', `UI_LABELS.${lang}.${key} must be a string`);
      assert.ok(value.trim().length > 0, `UI_LABELS.${lang}.${key} must not be empty`);
    }
  }
});

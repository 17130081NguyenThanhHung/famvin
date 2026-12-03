import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GLOBAL_CONTENT_SECTIONS,
  buildGlobalContentCatalog,
  countModifiedEntriesInSection,
  exportGlobalContentCsv,
  filterGlobalContentEntries,
  getDefaultGlobalText,
  isGlobalContentKeyCustomized,
  resolveGlobalContentText,
  restoreGlobalContentKeyToDefault,
  setGlobalContentValue,
} from './global-content-cms';

describe('global-content-cms (Site-wide Admin Content Dictionary & Safe Fallback)', () => {
  it('indexes all 5 site sections with non-empty entries including hours, prayer categories, and UI labels', () => {
    const catalog = buildGlobalContentCatalog();
    assert.ok(catalog.length >= 180, `Expected >= 180 catalog entries, got ${catalog.length}`);

    for (const sec of GLOBAL_CONTENT_SECTIONS) {
      const items = catalog.filter((e) => e.section === sec.id);
      assert.ok(items.length > 0, `Section ${sec.id} should contain entries`);
    }

    assert.ok(catalog.some((e) => e.key === 'brandTitle' && e.section === 'GENERAL_NAV'));
    assert.ok(catalog.some((e) => e.key === 'hour.MORNING_PRAYER' && e.section === 'LITURGY'));
    assert.ok(catalog.some((e) => e.key === 'saintsEyebrow' && e.section === 'HERITAGE'));
    assert.ok(catalog.some((e) => e.key === 'prayerCat.DAILY_PRAYER' && e.section === 'PRAYERS'));
    assert.ok(catalog.some((e) => e.key === 'studioResetDefaults' && e.section === 'STUDIO_SYSTEM'));
  });

  it('safely falls back to built-in default copy when override is missing or blank', () => {
    const emptyOverrides = { vi: { brandTitle: '   ' }, en: {} };
    assert.equal(
      resolveGlobalContentText('brandTitle', 'vi', emptyOverrides),
      'Phụng Vụ Vinh Sơn'
    );
    assert.equal(
      resolveGlobalContentText('hour.MORNING_PRAYER', 'vi', emptyOverrides),
      'Kinh Sáng'
    );
    assert.equal(
      resolveGlobalContentText('hour.MORNING_PRAYER', 'en', emptyOverrides),
      'Morning Prayer'
    );
    assert.equal(
      resolveGlobalContentText('saintsHeading', 'vi', {}, { n: 54 }),
      '54 Thánh & Chân phước Gia đình Vinh Sơn'
    );
  });

  it('applies custom overrides immediately and restores a single key cleanly to its built-in default', () => {
    let overrides: Record<string, Record<string, string>> = {};
    overrides = setGlobalContentValue(overrides, 'vi', 'brandTitle', 'Phụng Vụ Vinh Sơn Việt Nam');
    overrides = setGlobalContentValue(overrides, 'en', 'brandTitle', 'Vincentian Liturgy Vietnam');

    assert.equal(isGlobalContentKeyCustomized('brandTitle', 'vi', overrides), true);
    assert.equal(
      resolveGlobalContentText('brandTitle', 'vi', overrides),
      'Phụng Vụ Vinh Sơn Việt Nam'
    );

    const catalog = buildGlobalContentCatalog();
    assert.equal(countModifiedEntriesInSection(catalog, 'GENERAL_NAV', ['vi', 'en'], overrides), 1);

    overrides = restoreGlobalContentKeyToDefault(overrides, 'brandTitle', ['vi', 'en']);
    assert.equal(isGlobalContentKeyCustomized('brandTitle', 'vi', overrides), false);
    assert.equal(
      resolveGlobalContentText('brandTitle', 'vi', overrides),
      getDefaultGlobalText('brandTitle', 'vi')
    );
  });

  it('supports diacritic-insensitive fast search such as "Sổ tay Kinh" or "So tay Kinh"', () => {
    const catalog = buildGlobalContentCatalog();
    const matchWithDiacritics = filterGlobalContentEntries(catalog, {
      section: 'ALL',
      query: 'Sổ tay Kinh',
      targetLang: 'en',
      overrides: {},
    });
    const matchWithoutDiacritics = filterGlobalContentEntries(catalog, {
      section: 'ALL',
      query: 'So tay Kinh',
      targetLang: 'en',
      overrides: {},
    });

    assert.ok(matchWithDiacritics.some((e) => e.key === 'prayersSubtitle'));
    assert.ok(matchWithoutDiacritics.some((e) => e.key === 'prayersSubtitle'));
  });

  it('filters to onlyModified entries and exports valid CSV rows', () => {
    const catalog = buildGlobalContentCatalog();
    const overrides = setGlobalContentValue({}, 'vi', 'prayersHeading', 'Kinh Nguyện Vinh Sơn Mới');

    const onlyMod = filterGlobalContentEntries(catalog, {
      section: 'ALL',
      query: '',
      targetLang: 'en',
      overrides,
      onlyModified: true,
    });
    assert.equal(onlyMod.length, 1);
    assert.equal(onlyMod[0].key, 'prayersHeading');

    const csv = exportGlobalContentCsv(
      onlyMod,
      [
        { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', isActive: true },
        { code: 'en', name: 'English', nativeName: 'English', isActive: true },
      ],
      overrides
    );
    assert.ok(csv.includes('"PRAYERS","prayersHeading","Kinh Nguyện Vinh Sơn Mới"'));
  });
});

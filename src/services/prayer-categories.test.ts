import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PRAYER_CATEGORIES,
  UNCATEGORIZED_PRAYER_CATEGORY_ID,
  buildUniquePrayerCategorySlug,
  countPrayersInCategory,
  deletePrayerCategoryPreservingPrayers,
  getDynamicPrayerCategoryLabel,
  reorderPrayerCategoryInList,
  resolvePrayerCategoryId,
  upsertPrayerCategoryInList,
} from './prayer-categories';
import {
  deletePrayerCategoryFromCmsState,
  hydrateCmsSnapshot,
  serializeCmsPayload,
  type PersistentCmsState,
} from './cms-persistence';
import { filterAndSortAdminPrayers } from './admin-advanced-filter';
import {
  buildPrayersPath,
  parseAppPathname,
  translateAppPathname,
} from './app-router';
import {
  INITIAL_BRANCHES,
  INITIAL_CELEBRATIONS,
  INITIAL_CUSTOM_FONTS,
  INITIAL_HOURS_CONTENT,
  INITIAL_LANGUAGES,
  INITIAL_MASS_CONTENT,
  INITIAL_MODULE_VISIBILITY,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
  INITIAL_UI_TRANSLATIONS,
} from '../data/liturgy-seed';
import {
  INITIAL_BOOKS,
  INITIAL_PRAYERS,
  INITIAL_PROVINCES,
  INITIAL_SUPERIORS,
} from '../data/heritage-seed';
import { INITIAL_SAINTS } from '../data/saints-seed';
import type { VincentianPrayerItem } from '../types/heritage';

function makeBaseCmsState(): PersistentCmsState {
  return {
    version: 1,
    isInitialized: false,
    deletedIds: [],
    languages: INITIAL_LANGUAGES,
    uiTranslations: INITIAL_UI_TRANSLATIONS,
    customFonts: INITIAL_CUSTOM_FONTS,
    moduleVisibility: INITIAL_MODULE_VISIBILITY,
    branches: INITIAL_BRANCHES,
    ranks: INITIAL_RANKS,
    celebrations: INITIAL_CELEBRATIONS,
    overrides: INITIAL_OVERRIDES,
    hoursContent: INITIAL_HOURS_CONTENT,
    hourSlotOverrides: {},
    celebrationCommonRefs: {},
    massContent: INITIAL_MASS_CONTENT,
    saints: INITIAL_SAINTS,
    books: INITIAL_BOOKS,
    superiors: INITIAL_SUPERIORS,
    provinces: INITIAL_PROVINCES,
    prayers: INITIAL_PRAYERS,
    prayerCategories: DEFAULT_PRAYER_CATEGORIES,
    pageBanners: {},
  };
}

test('adding a custom category generates unique accent-free slug and preserves sortOrder', () => {
  const { nextCategories, record, isNew } = upsertPrayerCategoryInList(
    DEFAULT_PRAYER_CATEGORIES,
    {
      nameByLang: {
        vi: 'Kinh Linh Đạo Vinh Sơn',
        en: 'Vincentian Spirituality',
      },
      sortOrder: 5,
    }
  );

  assert.equal(isNew, true);
  assert.equal(record.slug, 'kinh-linh-dao-vinh-son');
  assert.equal(record.slugsByLang?.en, 'vincentian-spirituality');
  assert.equal(record.sortOrder, 5);
  assert.equal(nextCategories.length, 5);

  // Adding a duplicate Vietnamese name appends a numeric suffix to keep URL slug unique
  const duplicateSlug = buildUniquePrayerCategorySlug('Kinh Linh Đạo Vinh Sơn', nextCategories);
  assert.equal(duplicateSlug, 'kinh-linh-dao-vinh-son-2');
});

test('renaming and reordering a category keeps stable categoryId linkage intact for all prayers', () => {
  const { nextCategories: renamed, record, isNew } = upsertPrayerCategoryInList(
    DEFAULT_PRAYER_CATEGORIES,
    {
      id: 'DAILY_PRAYER',
      nameByLang: {
        vi: 'Kinh Nguyện Hằng Ngày (Mới)',
        en: 'Daily Vincentian Prayers',
      },
      slug: 'kinh-nguyen-hang-ngay',
      sortOrder: 1,
    }
  );

  assert.equal(isNew, false);
  assert.equal(record.id, 'DAILY_PRAYER');
  assert.equal(
    getDynamicPrayerCategoryLabel('DAILY_PRAYER', renamed, 'vi', 'READER'),
    'Kinh Nguyện Hằng Ngày (Mới)'
  );
  // Existing prayers with category='DAILY_PRAYER' remain linked seamlessly
  const linkedCount = countPrayersInCategory(INITIAL_PRAYERS, 'DAILY_PRAYER', renamed);
  assert.ok(linkedCount > 0);

  // Move LITANY up by one position
  const reordered = reorderPrayerCategoryInList(renamed, 'LITANY', 'UP');
  assert.deepEqual(
    reordered.map((c) => c.id),
    ['DAILY_PRAYER', 'LITANY', 'MIRACULOUS_MEDAL_NOVENA', 'COMMUNITY_RITE']
  );
  assert.deepEqual(
    reordered.map((c) => c.sortOrder),
    [1, 2, 3, 4]
  );
});

test('deleting a category preserves 100% of prayers and transitions them to Safe Uncategorized (categoryId = null)', () => {
  const defaults = makeBaseCmsState();
  const novenaPrayersBefore = defaults.prayers.filter(
    (p) => resolvePrayerCategoryId(p, defaults.prayerCategories) === 'MIRACULOUS_MEDAL_NOVENA'
  );
  assert.ok(novenaPrayersBefore.length > 0);

  const { nextState, reassignedCount } = deletePrayerCategoryFromCmsState(
    defaults,
    'MIRACULOUS_MEDAL_NOVENA'
  );

  assert.equal(reassignedCount, novenaPrayersBefore.length);
  // Zero prayers are deleted!
  assert.equal(nextState.prayers.length, defaults.prayers.length);
  // Category is removed
  assert.equal(
    nextState.prayerCategories?.some((c) => c.id === 'MIRACULOUS_MEDAL_NOVENA'),
    false
  );

  // Every previously linked prayer now has categoryId = null, category = null, and identical content
  for (const original of novenaPrayersBefore) {
    const updated = nextState.prayers.find((p) => p.id === original.id);
    assert.ok(updated, `Prayer ${original.id} must still exist`);
    assert.equal(updated.categoryId, null);
    assert.equal(updated.category, null);
    assert.deepEqual(updated.translations, original.translations);
  }

  // Reloading from IndexedDB / Cloud MUST NOT resurrect the deleted category
  const serialized = serializeCmsPayload(nextState);
  const reloaded = hydrateCmsSnapshot(defaults, serialized as Partial<PersistentCmsState>, {
    fromCloud: true,
  });
  assert.equal(
    reloaded.prayerCategories?.some((c) => c.id === 'MIRACULOUS_MEDAL_NOVENA'),
    false
  );
  assert.equal(
    countPrayersInCategory(
      reloaded.prayers,
      UNCATEGORIZED_PRAYER_CATEGORY_ID,
      reloaded.prayerCategories
    ),
    novenaPrayersBefore.length
  );
});

test('admin filter supports ALL, dynamic categories, and UNCATEGORIZED_PRAYER_CATEGORY_ID accurately', () => {
  const samplePrayers: VincentianPrayerItem[] = [
    {
      id: 'p1',
      slug: 'kinh-1',
      categoryId: 'DAILY_PRAYER',
      category: 'DAILY_PRAYER',
      translations: { vi: { title: 'Kinh Một', blocks: [{ type: 'paragraph', text: 'Nội dung 1' }] } },
    },
    {
      id: 'p2',
      slug: 'kinh-2',
      categoryId: 'LITANY',
      category: 'LITANY',
      translations: { vi: { title: 'Kinh Hai', blocks: [{ type: 'paragraph', text: 'Nội dung 2' }] } },
    },
  ];

  const { nextCategories, nextPrayers } = deletePrayerCategoryPreservingPrayers(
    DEFAULT_PRAYER_CATEGORIES,
    samplePrayers,
    'LITANY'
  );

  const allResult = filterAndSortAdminPrayers(nextPrayers, {
    category: 'ALL',
    categories: nextCategories,
  });
  assert.equal(allResult.length, 2);

  const uncatResult = filterAndSortAdminPrayers(nextPrayers, {
    category: UNCATEGORIZED_PRAYER_CATEGORY_ID,
    categories: nextCategories,
  });
  assert.deepEqual(
    uncatResult.map((p) => p.id),
    ['p2']
  );

  const dailyResult = filterAndSortAdminPrayers(nextPrayers, {
    category: 'DAILY_PRAYER',
    categories: nextCategories,
  });
  assert.deepEqual(
    dailyResult.map((p) => p.id),
    ['p1']
  );
});

test('app-router builds, parses, and translates URLs for custom dynamic categories and Other Prayers', () => {
  const { nextCategories, record } = upsertPrayerCategoryInList(DEFAULT_PRAYER_CATEGORIES, {
    nameByLang: {
      vi: 'Kinh Linh Đạo Vinh Sơn',
      en: 'Vincentian Spirituality',
    },
  });

  const viUrl = buildPrayersPath({
    category: record.id,
    lang: 'vi',
    prayerCategories: nextCategories,
  });
  assert.equal(viUrl, '/kinh-nguyen/kinh-linh-dao-vinh-son');

  const parsedVi = parseAppPathname(viUrl, undefined, nextCategories);
  assert.equal(parsedVi.main, 'PRAYERS');
  if (parsedVi.main === 'PRAYERS') {
    assert.equal(parsedVi.category, record.id);
    assert.equal(parsedVi.prayerSlug, null);
  }

  const translatedEn = translateAppPathname({
    pathname: viUrl,
    targetLang: 'en',
    prayerCategories: nextCategories,
  });
  assert.equal(translatedEn, '/en/prayers/vincentian-spirituality');

  const uncatViUrl = buildPrayersPath({
    category: UNCATEGORIZED_PRAYER_CATEGORY_ID,
    lang: 'vi',
    prayerCategories: nextCategories,
  });
  assert.equal(uncatViUrl, '/kinh-nguyen/cac-kinh-nguyen-khac');
  const parsedUncat = parseAppPathname(uncatViUrl, undefined, nextCategories);
  assert.equal(parsedUncat.main, 'PRAYERS');
  if (parsedUncat.main === 'PRAYERS') {
    assert.equal(parsedUncat.category, UNCATEGORIZED_PRAYER_CATEGORY_ID);
  }
});

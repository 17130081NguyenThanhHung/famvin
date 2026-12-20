import test from 'node:test';
import assert from 'node:assert/strict';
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
import { INITIAL_SAINTS } from '../data/saints-seed';
import {
  INITIAL_BOOKS,
  INITIAL_PRAYERS,
  INITIAL_PROVINCES,
  INITIAL_SUPERIORS,
} from '../data/heritage-seed';
import {
  countMissingDefaultPrayers,
  deleteEntityFromCmsState,
  deleteHourFromCmsState,
  hydrateCmsSnapshot,
  makeHourDeletionId,
  restoreDefaultPrayersInCmsState,
  serializeCmsPayload,
  shouldApplyCloudSnapshotOnBoot,
  type PersistentCmsState,
} from './cms-persistence';

function createDefaults(): PersistentCmsState {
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
    massContent: INITIAL_MASS_CONTENT,
    saints: INITIAL_SAINTS,
    books: INITIAL_BOOKS,
    superiors: INITIAL_SUPERIORS,
    provinces: INITIAL_PROVINCES,
    prayers: INITIAL_PRAYERS,
  };
}

test('deleting a built-in prayer records tombstone in deletedIds and NEVER resurrects on F5 reload', () => {
  const defaults = createDefaults();
  const targetPrayer = defaults.prayers[0];
  assert.ok(targetPrayer, 'Expected at least one built-in prayer');

  const afterDelete = deleteEntityFromCmsState(defaults, 'prayers', targetPrayer.id);
  assert.equal(afterDelete.isInitialized, true);
  assert.ok(afterDelete.deletedIds.includes(targetPrayer.id));
  assert.equal(
    afterDelete.prayers.some((p) => p.id === targetPrayer.id),
    false
  );

  // Simulate F5 hydration from IndexedDB AND from Firestore Cloud
  const serialized = serializeCmsPayload({ ...afterDelete, version: 2 });
  const reloadedLocal = hydrateCmsSnapshot(defaults, serialized as Partial<PersistentCmsState>);
  const reloadedCloud = hydrateCmsSnapshot(defaults, serialized as Partial<PersistentCmsState>, {
    fromCloud: true,
  });

  assert.equal(
    reloadedLocal.prayers.some((p) => p.id === targetPrayer.id),
    false,
    'Deleted built-in prayer must not resurrect from IndexedDB on F5'
  );
  assert.equal(
    reloadedCloud.prayers.some((p) => p.id === targetPrayer.id),
    false,
    'Deleted built-in prayer must not resurrect from Cloud on F5'
  );
  assert.equal(reloadedCloud.prayers.length, defaults.prayers.length - 1);
});

test('isInitialized / fromCloud prevents resurrection even when deletedIds is empty (legacy cloud doc)', () => {
  const defaults = createDefaults();
  const remainingPrayers = defaults.prayers.slice(2);
  const remainingSaints = defaults.saints.slice(1);
  const remainingSuperiors = defaults.superiors.slice(1);
  const remainingOverrides = defaults.overrides.slice(1);

  const cloudPayload: Partial<PersistentCmsState> = {
    version: 3,
    prayers: remainingPrayers,
    saints: remainingSaints,
    superiors: remainingSuperiors,
    overrides: remainingOverrides,
    books: [],
    provinces: [],
  };

  const hydrated = hydrateCmsSnapshot(defaults, cloudPayload, { fromCloud: true });
  assert.equal(hydrated.isInitialized, true);
  // Missing non-deleted default prayers are auto-appended while preserving all existing CMS prayers
  assert.equal(hydrated.prayers.length, defaults.prayers.length);
  assert.equal(hydrated.saints.length, remainingSaints.length);
  assert.equal(hydrated.superiors.length, remainingSuperiors.length);
  assert.equal(hydrated.overrides.length, remainingOverrides.length);
  assert.equal(hydrated.books.length, 0);
  assert.equal(hydrated.provinces.length, 0);
});

test('deleting a Liturgical Hour records composite tombstone and stays deleted after F5', () => {
  const defaults = createDefaults();
  const slug = Object.keys(defaults.hoursContent).find((k) => k !== 'DEFAULT_PSALTER') ?? 'DEFAULT_PSALTER';
  const hourType = Object.keys(defaults.hoursContent[slug] ?? {})[0] as keyof NonNullable<
    PersistentCmsState['hoursContent'][string]
  >;
  assert.ok(hourType, 'Expected an initial liturgical hour');

  const afterDelete = deleteHourFromCmsState(defaults, slug, hourType);
  assert.ok(afterDelete.deletedIds.includes(makeHourDeletionId(slug, hourType)));
  assert.equal(afterDelete.hoursContent[slug]?.[hourType], undefined);

  const reloaded = hydrateCmsSnapshot(
    defaults,
    serializeCmsPayload({ ...afterDelete, version: 2 }) as Partial<PersistentCmsState>,
    { fromCloud: true }
  );
  assert.equal(reloaded.hoursContent[slug]?.[hourType], undefined);
});

test('deleting heritage items (Saint, Book, Superior, Province) persists across F5', () => {
  const defaults = createDefaults();
  const saintId = defaults.saints[0].id;
  const bookId = defaults.books[0].id;
  const superiorId = defaults.superiors[0].id;
  const provinceId = defaults.provinces[0].id;

  let state = deleteEntityFromCmsState(defaults, 'saints', saintId);
  state = deleteEntityFromCmsState(state, 'books', bookId);
  state = deleteEntityFromCmsState(state, 'superiors', superiorId);
  state = deleteEntityFromCmsState(state, 'provinces', provinceId);

  const reloaded = hydrateCmsSnapshot(
    defaults,
    serializeCmsPayload({ ...state, version: 5 }) as Partial<PersistentCmsState>,
    { fromCloud: true }
  );

  assert.equal(reloaded.saints.some((s) => s.id === saintId), false);
  assert.equal(reloaded.books.some((b) => b.id === bookId), false);
  assert.equal(reloaded.superiors.some((s) => s.id === superiorId), false);
  assert.equal(reloaded.provinces.some((p) => p.id === provinceId), false);
});

test('restoreDefaultPrayersInCmsState restores deleted built-in prayers while preserving custom Admin prayers', () => {
  const defaults = createDefaults();
  const deletedA = defaults.prayers[0];
  const deletedB = defaults.prayers[1];

  let state = deleteEntityFromCmsState(defaults, 'prayers', deletedA.id);
  state = deleteEntityFromCmsState(state, 'prayers', deletedB.id);
  // Add a custom Admin prayer
  const customPrayer = {
    ...deletedA,
    id: 'prayer-cms-custom-999',
    slug: 'kinh-rieng-cong-doan',
  };
  state = {
    ...state,
    prayers: [customPrayer, ...state.prayers],
  };

  assert.equal(countMissingDefaultPrayers(state.prayers, defaults.prayers), 2);

  const { nextState, restoredCount } = restoreDefaultPrayersInCmsState(state, defaults.prayers);
  assert.equal(restoredCount, 2);
  assert.equal(countMissingDefaultPrayers(nextState.prayers, defaults.prayers), 0);
  assert.equal(nextState.deletedIds.includes(deletedA.id), false);
  assert.equal(nextState.deletedIds.includes(deletedB.id), false);
  assert.equal(
    nextState.prayers.some((p) => p.id === 'prayer-cms-custom-999'),
    true,
    'Custom Admin prayers must be preserved when restoring default prayers'
  );
});

test('shouldApplyCloudSnapshotOnBoot never overwrites a newer local IndexedDB deletion with an older Cloud version', () => {
  // Admin deleted locally (v6) while Cloud is still at v5
  assert.equal(
    shouldApplyCloudSnapshotOnBoot({
      hasLocalSnapshot: true,
      localVersion: 6,
      cloudVersion: 5,
      cloudUpdatedAtIso: '2026-12-04T08:00:00.000Z',
      lastCloudUpdatedAtIso: null,
    }),
    false
  );

  // Newer Cloud version (v7) overrides local (v6)
  assert.equal(
    shouldApplyCloudSnapshotOnBoot({
      hasLocalSnapshot: true,
      localVersion: 6,
      cloudVersion: 7,
      cloudUpdatedAtIso: '2026-12-04T08:05:00.000Z',
      lastCloudUpdatedAtIso: '2026-12-04T08:00:00.000Z',
    }),
    true
  );

  // Fresh browser without IndexedDB always hydrates from Cloud
  assert.equal(
    shouldApplyCloudSnapshotOnBoot({
      hasLocalSnapshot: false,
      localVersion: 0,
      cloudVersion: 1,
      cloudUpdatedAtIso: '2026-12-04T08:00:00.000Z',
      lastCloudUpdatedAtIso: null,
    }),
    true
  );

  // Same version & same timestamp -> no redundant overwrite
  assert.equal(
    shouldApplyCloudSnapshotOnBoot({
      hasLocalSnapshot: true,
      localVersion: 6,
      cloudVersion: 6,
      cloudUpdatedAtIso: '2026-12-04T08:00:00.000Z',
      lastCloudUpdatedAtIso: '2026-12-04T08:00:00.000Z',
    }),
    false
  );
});

test('catalogRevision v1 -> v2 upgrade seeds newly shipped Vincentian celebrations/saints while NEVER resurrecting deleted prayers or tombstoned IDs', () => {
  const defaults = createDefaults();
  const deletedPrayer = defaults.prayers[0];
  const deletedNewCelId = 'cel-anna-maria-janer';

  // Simulate an existing initialized v1 snapshot missing new v2 celebrations and having deleted a prayer + tombstoned one celebration
  const v1Snap: Partial<PersistentCmsState> = {
    version: 3,
    catalogRevision: 1,
    isInitialized: true,
    deletedIds: [deletedPrayer.id, deletedNewCelId],
    prayers: defaults.prayers.filter((p) => p.id !== deletedPrayer.id),
    celebrations: defaults.celebrations.filter((c) => c.id !== 'cel-cottolengo' && c.id !== deletedNewCelId),
    saints: defaults.saints.filter((s) => s.id !== 'saint-joseph-benedict-cottolengo'),
  };

  const hydrated = hydrateCmsSnapshot(defaults, v1Snap, { fromCloud: true });

  // Newly shipped non-deleted milestone IS added
  assert.equal(hydrated.celebrations.some((c) => c.id === 'cel-cottolengo'), true);
  assert.equal(hydrated.saints.some((s) => s.id === 'saint-joseph-benedict-cottolengo'), true);
  // Tombstoned celebration stays deleted
  assert.equal(hydrated.celebrations.some((c) => c.id === deletedNewCelId), false);
  // Deleted prayer stays permanently deleted!
  assert.equal(hydrated.prayers.some((p) => p.id === deletedPrayer.id), false);
});

test('sparse hourSlotOverrides and celebrationCommonRefs round-trip cleanly through serializeCmsPayload and hydrateCmsSnapshot', () => {
  const defaults = createDefaults();
  const stateWithSlots: PersistentCmsState = {
    ...defaults,
    version: 5,
    hourSlotOverrides: {
      'vincentian:st-vincent-de-paul': {
        MORNING_PRAYER: {
          slot_prayer: { textByLang: { vi: 'Lời nguyện riêng kính thánh Vinh Sơn.' } },
        },
        OFFICE_OF_READINGS: {
          slot_te_deum: { teDeumEnabled: true },
        },
      },
      'empty:layer': {},
    },
    celebrationCommonRefs: {
      'st-vincent-de-paul': 'THANH_MUC_TU',
    },
  };

  const payload = serializeCmsPayload(stateWithSlots);
  const hydrated = hydrateCmsSnapshot(defaults, payload as Partial<PersistentCmsState>, {
    fromCloud: true,
  });

  assert.equal(
    hydrated.hourSlotOverrides?.['vincentian:st-vincent-de-paul']?.MORNING_PRAYER?.slot_prayer
      ?.textByLang?.vi,
    'Lời nguyện riêng kính thánh Vinh Sơn.'
  );
  assert.equal(
    hydrated.hourSlotOverrides?.['vincentian:st-vincent-de-paul']?.OFFICE_OF_READINGS?.slot_te_deum
      ?.teDeumEnabled,
    true
  );
  assert.equal(hydrated.hourSlotOverrides?.['empty:layer'], undefined);
  assert.equal(hydrated.celebrationCommonRefs?.['st-vincent-de-paul'], 'THANH_MUC_TU');
});

test('catalogRevision v2 -> v3 upgrade restores missing Vincentian feasts (e.g., 10/12 Durando & 18/12 Giulia) while honoring deletedIds tombstones', () => {
  const defaults = createDefaults();
  const tombstonedId = 'cel-rosalie-rendu';

  const v2Snap: Partial<PersistentCmsState> = {
    version: 8,
    catalogRevision: 2,
    isInitialized: true,
    deletedIds: [tombstonedId],
    celebrations: defaults.celebrations
      .filter((c) => c.id !== 'cel-durando' && c.id !== tombstonedId)
      .map((c) =>
        c.id === 'cel-giulia-nemesia-valle' ? { ...c, fixedMonth: 12, fixedDay: 12 } : c
      ),
  };

  const hydrated = hydrateCmsSnapshot(defaults, v2Snap, { fromCloud: true });
  assert.equal(hydrated.catalogRevision, 5);
  assert.equal(
    hydrated.celebrations.some((c) => c.id === 'cel-durando'),
    true,
    'Missing 10/12 Bl. Marc Antonio Durando celebration must be synced on v2 -> v3 upgrade'
  );
  const giulia = hydrated.celebrations.find((c) => c.id === 'cel-giulia-nemesia-valle');
  assert.ok(giulia, 'Bl. Giulia Nemesia Valle celebration must be present');
  assert.equal(giulia.fixedMonth, 12);
  assert.equal(giulia.fixedDay, 18, 'Legacy 12/12 date must migrate to canonical 18/12');
  assert.equal(
    hydrated.celebrations.some((c) => c.id === tombstonedId),
    false,
    'Explicitly deleted celebration in deletedIds must remain deleted'
  );
});

test('dataSchemaVersion upgrade & forceCatalogRefresh restores 10/12 Bl. Marc Antonio Durando while preserving Cloud edits and deletedIds', () => {
  const defaults = createDefaults();
  const tombstonedId = 'cel-rosalie-rendu';
  const targetEdit = defaults.celebrations.find(
    (c) => c.id !== 'cel-durando' && c.id !== tombstonedId
  );
  assert.ok(targetEdit, 'Expected a target celebration to customize');

  const staleSnap: Partial<PersistentCmsState> = {
    version: 12,
    catalogRevision: 3,
    dataSchemaVersion: '2026.12.10.1',
    isInitialized: true,
    deletedIds: [tombstonedId],
    celebrations: defaults.celebrations
      .filter((c) => c.id !== 'cel-durando' && c.id !== tombstonedId)
      .map((c) =>
        c.id === targetEdit.id
          ? {
              ...c,
              translations: {
                ...c.translations,
                vi: {
                  ...c.translations.vi,
                  title: 'Lễ Thánh (Chỉnh sửa Cloud)',
                },
              },
            }
          : c
      ),
  };

  const hydrated = hydrateCmsSnapshot(defaults, staleSnap, {
    fromCloud: true,
    forceCatalogRefresh: true,
  });

  assert.equal(hydrated.dataSchemaVersion, '2026.12.20.3');
  assert.equal(
    hydrated.celebrations.some((c) => c.id === 'cel-durando'),
    true,
    '10/12 Bl. Marc Antonio Durando must be restored when dataSchemaVersion upgrades'
  );
  const edited = hydrated.celebrations.find((c) => c.id === targetEdit.id);
  assert.equal(
    edited?.translations.vi?.title,
    'Lễ Thánh (Chỉnh sửa Cloud)',
    'Cloud admin edits must be preserved on top of refreshed defaults'
  );
  assert.equal(
    hydrated.celebrations.some((c) => c.id === tombstonedId),
    false,
    'Deleted IDs must never resurrect during schema upgrade'
  );
});

test('auto-merges missing default prayers and categories from old CMS snapshots without overwriting existing CMS content or resurrecting deletedIds', () => {
  const defaults = createDefaults();
  const hiddenIds = new Set([
    'prayer-booklet-evening-thanksgiving',
    'prayer-booklet-da-pacem',
    'prayer-booklet-office-chants',
    'prayer-vocation-daily',
    'prayer-miraculous-medal-novena',
    'prayer-litany-vincentian',
    'prayer-community-examen',
  ]);
  const explicitlyDeletedId = 'prayer-booklet-da-pacem';

  // Existing CMS prayers: keep subset + customize one existing prayer's text to verify zero overwrite
  const existingCmsPrayers = defaults.prayers
    .filter((p) => !hiddenIds.has(p.id))
    .map((p) =>
      p.id === 'prayer-booklet-daily-offering'
        ? {
            ...p,
            translations: {
              ...p.translations,
              vi: {
                ...p.translations.vi,
                title: 'Kinh Dâng Ngày (Bản Tùy Chỉnh Cộng Đoàn)',
              },
            },
          }
        : p
    );

  const oldSnapshot: Partial<PersistentCmsState> = {
    version: 10,
    catalogRevision: 4,
    isInitialized: true,
    deletedIds: [explicitlyDeletedId],
    prayers: existingCmsPrayers,
    // Simulate legacy snapshot missing MIRACULOUS_MEDAL_NOVENA and LITANY categories
    prayerCategories: [
      {
        id: 'DAILY_PRAYER',
        slug: 'kinh-hang-ngay',
        translations: {
          vi: { name: 'Kinh Hằng Ngày' },
          en: { name: 'Daily Prayers' },
        },
        sortOrder: 1,
      },
      {
        id: 'COMMUNITY_RITE',
        slug: 'nghi-thuc-cong-doan',
        translations: {
          vi: { name: 'Nghi Thức Cộng Đoàn' },
          en: { name: 'Community Rites' },
        },
        sortOrder: 4,
      },
    ],
  };

  const hydrated = hydrateCmsSnapshot(defaults, oldSnapshot, { fromCloud: true });

  // 1. Existing customized CMS prayer is 100% preserved
  const dailyOffering = hydrated.prayers.find((p) => p.id === 'prayer-booklet-daily-offering');
  assert.equal(dailyOffering?.translations.vi?.title, 'Kinh Dâng Ngày (Bản Tùy Chỉnh Cộng Đoàn)');

  // 2. All 6 non-deleted missing default prayers are appended
  for (const id of hiddenIds) {
    if (id === explicitlyDeletedId) {
      assert.equal(
        hydrated.prayers.some((p) => p.id === id),
        false,
        `Explicitly deleted prayer ${id} must remain deleted`
      );
    } else {
      assert.equal(
        hydrated.prayers.some((p) => p.id === id),
        true,
        `Missing default prayer ${id} must be auto-appended`
      );
    }
  }

  // 3. Missing non-tombstoned default categories referenced by appended prayers are restored
  const catIds = new Set((hydrated.prayerCategories ?? []).map((c) => c.id));
  assert.equal(catIds.has('DAILY_PRAYER'), true);
  assert.equal(catIds.has('MIRACULOUS_MEDAL_NOVENA'), true);
  assert.equal(catIds.has('LITANY'), true);
  assert.equal(catIds.has('COMMUNITY_RITE'), true);
});

test('backfills only the missing language side for evening thanksgiving (vi) and St. Vincent maxims (en) while preserving existing side', () => {
  const defaults = createDefaults();
  const baseThanksgiving = defaults.prayers.find(
    (p) => p.id === 'prayer-booklet-evening-thanksgiving'
  )!;
  const baseMaxims = defaults.prayers.find(
    (p) => p.id === 'prayer-booklet-st-vincent-maxims'
  )!;

  const legacySnapshot: Partial<PersistentCmsState> = {
    version: 14,
    isInitialized: true,
    deletedIds: [],
    prayers: [
      {
        ...baseThanksgiving,
        translations: {
          vi: {
            title: 'Act Of Thanksgiving (Evening) — Kinh Tạ Ơn Buổi Tối',
            blocks: [
              {
                type: 'paragraph',
                text: 'I adore you, my God, and thank you for having created me...',
              },
            ],
          },
          en: {
            title: 'Act Of Thanksgiving (Evening) — Custom EN Keep',
            blocks: [
              {
                type: 'paragraph',
                text: 'Custom English text preserved 100%.',
              },
            ],
          },
        },
      },
      {
        ...baseMaxims,
        translations: {
          vi: {
            title: 'Những Lời Nhắn Nhủ (Giữ Nguyên Bản Việt)',
            blocks: [
              {
                type: 'paragraph',
                text: '1. “Tình yêu sáng tạo đến vô tận” (SV XI, 145-146)',
              },
            ],
          },
          en: {
            title: 'Maxims of Our Holy Founder Saint Vincent de Paul (Vietnamese Original)',
            blocks: [
              {
                type: 'paragraph',
                text: '1. “Tình yêu sáng tạo đến vô tận” (SV XI, 145-146)',
              },
            ],
          },
        },
      },
    ],
  };

  const hydrated = hydrateCmsSnapshot(defaults, legacySnapshot, { fromCloud: true });

  const tg = hydrated.prayers.find((p) => p.id === 'prayer-booklet-evening-thanksgiving')!;
  assert.equal(tg.translations.en?.title, 'Act Of Thanksgiving (Evening) — Custom EN Keep');
  assert.equal(tg.translations.en?.blocks[0]?.text, 'Custom English text preserved 100%.');
  assert.match(tg.translations.vi?.blocks[0]?.text ?? '', /Lạy Thiên Chúa của con/);

  const mx = hydrated.prayers.find((p) => p.id === 'prayer-booklet-st-vincent-maxims')!;
  assert.equal(mx.translations.vi?.title, 'Những Lời Nhắn Nhủ (Giữ Nguyên Bản Việt)');
  assert.equal(mx.translations.vi?.blocks.length, 1);
  assert.equal(mx.translations.en?.title, 'Maxims of Our Holy Founder Saint Vincent de Paul');
  assert.equal(mx.translations.en?.blocks.length, 15);
  assert.match(mx.translations.en?.blocks[0]?.text ?? '', /Love is inventive to infinity/);
  assert.doesNotMatch(mx.translations.en?.blocks[0]?.text ?? '', /Tình yêu sáng tạo/);
});

test('catalogRevision < 4 legacy Cloud snapshot restores all 7 hidden default prayers while keeping unrelated deletedIds tombstoned', () => {
  const defaults = createDefaults();
  const legacyDeletedSeven = [
    'prayer-booklet-evening-thanksgiving',
    'prayer-community-examen',
    'prayer-litany-vincentian',
    'prayer-miraculous-medal-novena',
    'prayer-vocation-daily',
    'prayer-booklet-office-chants',
    'prayer-booklet-da-pacem',
  ];
  const hiddenSet = new Set(legacyDeletedSeven);

  const legacyCloudV3: Partial<PersistentCmsState> = {
    version: 272,
    catalogRevision: 3,
    isInitialized: true,
    deletedIds: [...legacyDeletedSeven, 'prov-dc-vietnam', 'blessed-odile-baumgarten'],
    prayers: defaults.prayers.filter((p) => !hiddenSet.has(p.id)),
  };

  const hydrated = hydrateCmsSnapshot(defaults, legacyCloudV3, { fromCloud: true });
  assert.equal(hydrated.catalogRevision, 5);
  for (const id of legacyDeletedSeven) {
    assert.equal(
      hydrated.prayers.some((p) => p.id === id),
      true,
      `Legacy v3 hidden default prayer ${id} must be restored on v4 upgrade`
    );
    assert.equal(hydrated.deletedIds.includes(id), false);
  }
  // Non-prayer tombstones remain strictly intact
  assert.equal(hydrated.deletedIds.includes('prov-dc-vietnam'), true);
  assert.equal(hydrated.deletedIds.includes('blessed-odile-baumgarten'), true);

  // Subsequent deletion at catalogRevision 5 stays permanently deleted
  const afterAdminDelete = deleteEntityFromCmsState(
    hydrated,
    'prayers',
    'prayer-booklet-da-pacem'
  );
  const reloadedAfterDelete = hydrateCmsSnapshot(
    defaults,
    serializeCmsPayload({ ...afterAdminDelete, version: 273 }) as Partial<PersistentCmsState>,
    { fromCloud: true }
  );
  assert.equal(
    reloadedAfterDelete.prayers.some((p) => p.id === 'prayer-booklet-da-pacem'),
    false,
    'Deletion after catalogRevision 5 must never resurrect'
  );
});

test('catalogRevision < 5 migration standardizes CM/DC overrides and descriptions while preserving all saints and future custom Admin overrides', () => {
  const defaults = createDefaults();
  const legacyV4: Partial<PersistentCmsState> = {
    version: 300,
    catalogRevision: 4,
    isInitialized: true,
    deletedIds: [],
    branches: INITIAL_BRANCHES.map((b) =>
      b.code === 'CM'
        ? {
            ...b,
            translations: {
              ...b.translations,
              vi: {
                ...b.translations.vi,
                description:
                  'Nâng lễ Thánh Vinh Sơn (27/9), Lễ Thành lập Tu Hội (25/1) & Đức Mẹ Ảnh Phép Lạ (27/11) lên Đại Lễ.',
              },
            },
          }
        : b
    ),
    overrides: [
      ...defaults.overrides,
      { id: 'ov-cm-louise', branchCode: 'CM', celebrationId: 'cel-louise', overrideRankCode: 'SOLEMNITY_PROPER', isObligatory: true, isSuppressed: false, customPrecedenceBoost: 0 },
      { id: 'ov-dc-vincent', branchCode: 'DC', celebrationId: 'cel-vincent', overrideRankCode: 'SOLEMNITY_PROPER', isObligatory: true, isSuppressed: false, customPrecedenceBoost: 0 },
      { id: 'ov-custom-admin-dc', branchCode: 'DC', celebrationId: 'cel-catherine-laboure', overrideRankCode: 'SOLEMNITY_PROPER', isObligatory: true, isSuppressed: false, customPrecedenceBoost: 0 },
    ],
  };

  const hydrated = hydrateCmsSnapshot(defaults, legacyV4, { fromCloud: true });
  assert.equal(hydrated.catalogRevision, 5);
  assert.equal(hydrated.overrides.some((o) => o.id === 'ov-cm-vincent'), true);
  assert.equal(hydrated.overrides.some((o) => o.id === 'ov-dc-louise'), true);
  assert.equal(hydrated.overrides.some((o) => o.id === 'ov-cm-louise'), false);
  assert.equal(hydrated.overrides.some((o) => o.id === 'ov-dc-vincent'), false);
  assert.equal(
    hydrated.overrides.some((o) => o.id === 'ov-custom-admin-dc'),
    true,
    'Custom Admin overrides must be preserved'
  );
  // All 7 branches and all Vincentian Saint records stay 100% intact in storage
  assert.equal(hydrated.branches.length, INITIAL_BRANCHES.length);
  assert.equal(hydrated.saints.length, defaults.saints.length);
  const cmBranch = hydrated.branches.find((b) => b.code === 'CM');
  assert.match(cmBranch?.translations.vi?.description ?? '', /Thánh Vinh Sơn Phaolô \(27\/09\)/);
  assert.doesNotMatch(cmBranch?.translations.vi?.description ?? '', /25\/1|27\/11/);
});




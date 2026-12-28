import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanForFirestore,
  containsUndefinedDeep,
  estimateFirestoreDocumentBytes,
  PublishTimeoutError,
  withTimeout,
} from '../lib/firestore-sanitize';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  buildFirestoreUpgradeUrl,
  FIRESTORE_PUBLISH_TIMEOUT_MS,
  formatPublishedTimeHHmm,
  formatPublishErrorMessage,
  hasValidLocalCmsSnapshot,
  hydrateMediaPointers,
  isFirestoreQuotaError,
  planIncrementalChunkedPublish,
  preserveMediaUrlsFromFallback,
  reassembleCmsStateFromFirestoreChunks,
  shouldSkipFullChunkedCmsFetch,
  splitCmsStateIntoFirestoreChunks,
  toSafeFirestoreDocId,
} from './firestore-chunked-cms';
import {
  fetchChunkedCmsFromServer,
  isSessionReadQuotaExhausted,
  resetSessionReadQuotaFlag,
} from '../lib/firebase';
import { MAX_BANNER_BYTES, MAX_PORTRAIT_BYTES } from './portrait-image-optimizer';
import { INITIAL_SAINTS } from '../data/saints-seed';
import { INITIAL_BOOKS, INITIAL_PRAYERS, INITIAL_PROVINCES, INITIAL_SUPERIORS } from '../data/heritage-seed';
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
import { DEFAULT_PRAYER_CATEGORIES } from './prayer-categories';

const FIRESTORE_HARD_LIMIT_BYTES = 1_048_576;

test('cleanForFirestore recursively strips undefined, functions, NaN/Infinity while preserving Date & sentinels', () => {
  class MockFieldValueSentinel {
    readonly _methodName = 'serverTimestamp';
  }
  const sentinel = new MockFieldValueSentinel();
  const sampleDate = new Date('2026-12-11T12:00:00.000Z');

  const dirty = {
    title: 'Kinh Chiều',
    missing: undefined,
    nested: {
      ok: true,
      bad: undefined,
      nanVal: Number.NaN,
      infVal: Number.POSITIVE_INFINITY,
      fn: () => 'drop',
      arr: [1, undefined, { a: 'x', b: undefined }, null],
    },
    createdAt: sampleDate,
    updatedAt: sentinel,
  };

  const cleaned = cleanForFirestore(dirty);
  assert.equal(containsUndefinedDeep(cleaned), false);
  assert.equal('missing' in cleaned, false);
  assert.equal('bad' in cleaned.nested, false);
  assert.equal('fn' in cleaned.nested, false);
  assert.equal(cleaned.nested.nanVal, 0);
  assert.equal(cleaned.nested.infVal, 0);
  assert.deepEqual(cleaned.nested.arr, [1, { a: 'x' }, null]);
  assert.equal(cleaned.createdAt, sampleDate);
  assert.equal(cleaned.updatedAt, sentinel);

  const nullMode = cleanForFirestore({ a: undefined, arr: [1, undefined] }, { undefinedAsNull: true });
  assert.equal(containsUndefinedDeep(nullMode), false);
  assert.equal(nullMode.a, null);
  assert.deepEqual(nullMode.arr, [1, null]);
});

test('withTimeout resolves fast promises and rejects stalled promises with PublishTimeoutError', async () => {
  assert.equal(FIRESTORE_PUBLISH_TIMEOUT_MS, 15_000);

  const fast = await withTimeout(Promise.resolve('ok'), 500);
  assert.equal(fast, 'ok');

  const stalled = new Promise<string>(() => {
    // intentionally never resolves
  });
  await assert.rejects(
    () => withTimeout(stalled, 60, 'Quá thời gian 15 giây'),
    (err: unknown) => {
      assert.ok(err instanceof PublishTimeoutError);
      assert.equal(err.code, 'deadline-exceeded');
      assert.match(err.message, /15 giây/);
      return true;
    }
  );
});

test('toSafeFirestoreDocId guarantees Firestore-rules-compliant IDs', () => {
  assert.equal(toSafeFirestoreDocId('st-vincent-de-paul', 'saint', 0), 'st-vincent-de-paul');
  const weird = toSafeFirestoreDocId('Thánh Vinh Sơn / #1 (VN)', 'saint', 3);
  assert.match(weird, /^[a-zA-Z0-9_-]{1,120}$/);
  assert.equal(weird, toSafeFirestoreDocId('Thánh Vinh Sơn / #1 (VN)', 'saint', 3));
});

test('splitCmsStateIntoFirestoreChunks + reassembleCmsStateFromFirestoreChunks round-trips full seed + large banners safely under 1 MiB', () => {
  const fakeBannerA = `data:image/webp;base64,${'A'.repeat(180_000)}`;
  const fakeBannerB = `data:image/webp;base64,${'B'.repeat(180_000)}`;
  const fakeBannerC = `data:image/webp;base64,${'C'.repeat(180_000)}`;

  const fullState: Record<string, unknown> = {
    version: 42,
    isInitialized: true,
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
    saints: INITIAL_SAINTS.map((s, idx) =>
      idx === 0 ? { ...s, optionalGhost: undefined } : s
    ),
    books: INITIAL_BOOKS,
    superiors: INITIAL_SUPERIORS,
    provinces: INITIAL_PROVINCES,
    prayers: INITIAL_PRAYERS.map((p, idx) =>
      idx === 0 ? { ...p, emptyNote: undefined } : p
    ),
    prayerCategories: DEFAULT_PRAYER_CATEGORIES,
    pageBanners: {
      liturgy: { imageUrl: fakeBannerA, overlayOpacity: 0.45 },
      heritage: { imageUrl: fakeBannerB, overlayOpacity: 0.45 },
      prayers: { imageUrl: fakeBannerC, overlayOpacity: 0.45 },
    },
  };

  const chunks = splitCmsStateIntoFirestoreChunks(fullState);

  // Every single document must have 0 undefineds and be strictly beneath Firestore's 1 MiB ceiling
  assert.equal(containsUndefinedDeep(chunks), false);
  assert.ok(
    estimateFirestoreDocumentBytes(chunks.liturgyConfigPayload) < FIRESTORE_HARD_LIMIT_BYTES,
    'liturgy_config/main must stay below 1 MiB'
  );
  assert.ok(chunks.mediaShards.length >= 2, 'Large banners should shard into liturgy_config/media_shard_*');
  for (const shard of chunks.mediaShards) {
    assert.ok(
      estimateFirestoreDocumentBytes(shard.payload) < FIRESTORE_HARD_LIMIT_BYTES,
      `media shard ${shard.configKey} must stay below 1 MiB`
    );
  }
  for (const shard of chunks.extraConfigShards) {
    assert.ok(
      estimateFirestoreDocumentBytes(shard.payload) < FIRESTORE_HARD_LIMIT_BYTES,
      `extra shard ${shard.configKey} must stay below 1 MiB`
    );
  }
  assert.equal(chunks.saintsRecords.length, INITIAL_SAINTS.length);
  for (const saintDoc of chunks.saintsRecords) {
    assert.match(saintDoc.docId, /^[a-zA-Z0-9_-]{1,120}$/);
    assert.ok(estimateFirestoreDocumentBytes(saintDoc.record) < FIRESTORE_HARD_LIMIT_BYTES);
  }
  assert.equal(chunks.prayerItemsRecords.length, INITIAL_PRAYERS.length);
  for (const prayerDoc of chunks.prayerItemsRecords) {
    assert.match(prayerDoc.docId, /^[a-zA-Z0-9_-]{1,120}$/);
    assert.ok(estimateFirestoreDocumentBytes(prayerDoc.record) < FIRESTORE_HARD_LIMIT_BYTES);
  }
  assert.equal(chunks.prayerCategories.length, DEFAULT_PRAYER_CATEGORIES.length);

  // Round-trip reassembly
  const mediaShardsMap: Record<string, Record<string, unknown>> = {};
  for (const s of chunks.mediaShards) mediaShardsMap[s.configKey] = s.payload;
  const extraShardsMap: Record<string, Record<string, unknown>> = {};
  for (const s of chunks.extraConfigShards) extraShardsMap[s.configKey] = s.payload;

  const reassembled = reassembleCmsStateFromFirestoreChunks({
    liturgyConfigPayload: chunks.liturgyConfigPayload,
    extraConfigShards: extraShardsMap,
    mediaShards: mediaShardsMap,
    prayerCategories: chunks.prayerCategories,
    saintsRecords: chunks.saintsRecords,
    prayerItemsRecords: chunks.prayerItemsRecords,
  });

  assert.equal(reassembled.version, 42);
  assert.equal('__chunkedSchema' in reassembled, false);
  assert.equal('__mediaShardIds' in reassembled, false);
  assert.equal((reassembled.saints as unknown[]).length, INITIAL_SAINTS.length);
  assert.equal((reassembled.prayers as unknown[]).length, INITIAL_PRAYERS.length);
  assert.equal((reassembled.prayerCategories as unknown[]).length, DEFAULT_PRAYER_CATEGORIES.length);
  const restoredBanners = reassembled.pageBanners as Record<string, { imageUrl: string }>;
  assert.equal(restoredBanners.liturgy.imageUrl, fakeBannerA);
  assert.equal(restoredBanners.heritage.imageUrl, fakeBannerB);
  assert.equal(restoredBanners.prayers.imageUrl, fakeBannerC);
});

test('formatPublishErrorMessage explains timeout, permission, size limit, and offline causes while preserving error.message', () => {
  const timeoutMsg = formatPublishErrorMessage(new PublishTimeoutError('Quá thời gian chờ (15 giây)'));
  assert.match(timeoutMsg, /15 giây/);

  const permJsonErr = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'write',
      path: 'liturgy_config/main',
    })
  );
  const permMsg = formatPublishErrorMessage(permJsonErr);
  assert.match(permMsg, /Không có quyền ghi/);
  assert.match(permMsg, /Missing or insufficient permissions/);
  assert.match(permMsg, /liturgy_config\/main/);

  const sizeMsg = formatPublishErrorMessage(
    new Error('Document exceeds the maximum allowed size of 1,048,576 bytes')
  );
  assert.match(sizeMsg, /1 MB/);
  assert.match(sizeMsg, /1,048,576/);

  const offlineMsg = formatPublishErrorMessage(new Error('Failed to get document because the client is offline.'));
  assert.match(offlineMsg, /Mất kết nối/);
  assert.match(offlineMsg, /offline/i);
});

test('formatPublishedTimeHHmm formats Vietnam UTC+7 HH:mm accurately and enforces 150 KB image ceilings', () => {
  assert.equal(formatPublishedTimeHHmm('2026-12-11T12:43:00.000Z', 'Asia/Ho_Chi_Minh'), '19:43');
  assert.equal(formatPublishedTimeHHmm('2026-12-11T17:05:00.000Z', 'Asia/Ho_Chi_Minh'), '00:05');
  assert.equal(formatPublishedTimeHHmm(null), null);
  assert.equal(formatPublishedTimeHHmm('not-a-date'), null);

  assert.ok(MAX_PORTRAIT_BYTES <= 150 * 1024, 'Portraits must cap at <= 150 KB');
  assert.ok(MAX_BANNER_BYTES <= 150 * 1024, 'Banners must cap at <= 150 KB');
});

test('planIncrementalChunkedPublish skips unchanged docs (0 writes on no-op, 2 writes on single prayer edit)', () => {
  const baseState: Record<string, unknown> = {
    version: 1,
    isInitialized: true,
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

  const firstChunks = splitCmsStateIntoFirestoreChunks(baseState);
  // First publish has no previous manifest: writes all chunked docs
  const firstPlan = planIncrementalChunkedPublish(firstChunks, null);
  assert.equal(firstPlan.isNoOp, false);
  assert.equal(firstPlan.saintsToWrite.length, INITIAL_SAINTS.length);
  assert.equal(firstPlan.prayersToWrite.length, INITIAL_PRAYERS.length);
  assert.ok(firstChunks.extraConfigShards.length >= 2, 'Heavy CMS maps should be isolated into ext_* shards');
  assert.ok(
    estimateFirestoreDocumentBytes(firstChunks.liturgyConfigPayload) < 60_000,
    'liturgy_config/main manifest must stay ultra-compact (< 60 KB)'
  );

  // Re-publish with identical content (only version bumped): 0 writes!
  const secondChunks = splitCmsStateIntoFirestoreChunks({ ...baseState, version: 2 });
  const noOpPlan = planIncrementalChunkedPublish(secondChunks, firstChunks.liturgyConfigPayload);
  assert.equal(noOpPlan.isNoOp, true);
  assert.equal(noOpPlan.totalWriteOps, 0);
  assert.equal(noOpPlan.totalDeleteOps, 0);
  assert.ok(noOpPlan.skippedUnchangedDocs > INITIAL_SAINTS.length);

  // Edit 1 single prayer: writes ONLY 1 prayer doc + 1 compact manifest doc = 2 writes total!
  const editedPrayers = INITIAL_PRAYERS.map((p, idx) =>
    idx === 0 ? { ...p, note: 'Đã cập nhật một câu ghi chú nhỏ' } : p
  );
  const prayerEditChunks = splitCmsStateIntoFirestoreChunks({
    ...baseState,
    version: 3,
    prayers: editedPrayers,
  });
  const prayerEditPlan = planIncrementalChunkedPublish(
    prayerEditChunks,
    firstChunks.liturgyConfigPayload
  );
  assert.equal(prayerEditPlan.isNoOp, false);
  assert.equal(prayerEditPlan.prayersToWrite.length, 1);
  assert.equal(prayerEditPlan.saintsToWrite.length, 0);
  assert.equal(prayerEditPlan.extraShardsToWrite.length, 0);
  assert.equal(prayerEditPlan.mediaShardsToWrite.length, 0);
  assert.equal(prayerEditPlan.writePrayerCategories, false);
  assert.equal(prayerEditPlan.writeMainConfig, true);
  assert.equal(prayerEditPlan.totalWriteOps, 2);
  assert.equal(prayerEditPlan.totalDeleteOps, 0);

  // Delete last saint: deletes ONLY that 1 saint + updates compact manifest
  const trimmedSaints = INITIAL_SAINTS.slice(0, -1);
  const removedSaintId = firstChunks.saintsRecords[firstChunks.saintsRecords.length - 1].docId;
  const deleteSaintChunks = splitCmsStateIntoFirestoreChunks({
    ...baseState,
    version: 4,
    saints: trimmedSaints,
  });
  const deletePlan = planIncrementalChunkedPublish(
    deleteSaintChunks,
    firstChunks.liturgyConfigPayload
  );
  assert.equal(deletePlan.saintsToWrite.length, 0);
  assert.deepEqual(deletePlan.saintIdsToDelete, [removedSaintId]);
  assert.equal(deletePlan.totalWriteOps, 1);
  assert.equal(deletePlan.totalDeleteOps, 1);
});

test('isFirestoreQuotaError & formatPublishErrorMessage accurately detect Firestore daily free-tier quota errors', () => {
  const quotaErr = Object.assign(
    new Error(
      "FirebaseError: [code=resource-exhausted]: Quota limit exceeded. Cause - Quota exceeded for quota metric 'Free daily write units per project (free tier database)'"
    ),
    { code: 'resource-exhausted' }
  );
  assert.equal(isFirestoreQuotaError(quotaErr), true);

  const formatted = formatPublishErrorMessage(quotaErr);
  assert.match(formatted, /40\.000 write units/);
  assert.match(formatted, /Quota exceeded/);
  assert.doesNotMatch(formatted, /1 MB/);

  const sizeErr = Object.assign(
    new Error('Document exceeds the maximum allowed size of 1,048,576 bytes'),
    { code: 'invalid-argument' }
  );
  assert.equal(isFirestoreQuotaError(sizeErr), false);

  const upgradeUrl = buildFirestoreUpgradeUrl(
    'gen-lang-client-0891743075',
    'ai-studio-a4f8c9b5-5dd5-4ef8-a49c-20a260824a46'
  );
  assert.equal(
    upgradeUrl,
    'https://console.firebase.google.com/project/gen-lang-client-0891743075/firestore/databases/ai-studio-a4f8c9b5-5dd5-4ef8-a49c-20a260824a46/data?openUpgradeDialog=true'
  );

  // Also detects Firestore daily free-tier READ quota errors (raw & JSON-wrapped)
  const readQuotaErr = new Error(
    "Quota limit exceeded. Retry after quota limits are reset or enable billing for this project to avoid quota checks. Cause - Quota exceeded for quota metric 'Free daily read units per project (free tier database)' and limit 'Free daily read units per project (free tier database) per day' of service 'firestore.googleapis.com'"
  );
  assert.equal(isFirestoreQuotaError(readQuotaErr), true);
  assert.match(formatPublishErrorMessage(readQuotaErr), /50\.000 read units/);

  const wrappedReadQuotaErr = new Error(
    JSON.stringify({
      error: readQuotaErr.message,
      operationType: 'list',
      path: 'analytics_daily',
    })
  );
  assert.equal(isFirestoreQuotaError(wrappedReadQuotaErr), true);
});

test('shouldSkipFullChunkedCmsFetch avoids scanning collections when local cache matches cloud manifest', () => {
  // Exact match -> skip full collection scan (1 read instead of ~200+)
  assert.equal(
    shouldSkipFullChunkedCmsFetch({
      hasLocalSnapshot: true,
      localVersion: 12,
      cloudVersion: 12,
      localUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      cloudUpdatedAtIso: '2026-12-13T10:00:00.000Z',
    }),
    true
  );

  // Newer local version with matching timestamp -> skip full scan
  assert.equal(
    shouldSkipFullChunkedCmsFetch({
      hasLocalSnapshot: true,
      localVersion: 14,
      cloudVersion: 12,
      localUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      cloudUpdatedAtIso: '2026-12-13T10:00:00.000Z',
    }),
    true
  );

  // Missing local snapshot (first install) -> must fetch full chunks
  assert.equal(
    shouldSkipFullChunkedCmsFetch({
      hasLocalSnapshot: false,
      localVersion: 0,
      cloudVersion: 12,
      localUpdatedAtIso: null,
      cloudUpdatedAtIso: '2026-12-13T10:00:00.000Z',
    }),
    false
  );

  // Newer cloud version -> must fetch full chunks
  assert.equal(
    shouldSkipFullChunkedCmsFetch({
      hasLocalSnapshot: true,
      localVersion: 12,
      cloudVersion: 13,
      localUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      cloudUpdatedAtIso: '2026-12-13T10:00:00.000Z',
    }),
    false
  );

  // Equal version but newer cloud updatedAt -> must fetch full chunks
  assert.equal(
    shouldSkipFullChunkedCmsFetch({
      hasLocalSnapshot: true,
      localVersion: 12,
      cloudVersion: 12,
      localUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      cloudUpdatedAtIso: '2026-12-13T11:30:00.000Z',
    }),
    false
  );

  // Explicit manual forceFullFetch -> must fetch full chunks
  assert.equal(
    shouldSkipFullChunkedCmsFetch({
      hasLocalSnapshot: true,
      localVersion: 12,
      cloudVersion: 12,
      localUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      cloudUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      forceFullFetch: true,
    }),
    false
  );

  // schemaUpgradeNeeded MUST NOT force full chunk fetch when Cloud version & updatedAt match localSnap
  assert.equal(
    shouldSkipFullChunkedCmsFetch({
      hasLocalSnapshot: true,
      localVersion: 12,
      cloudVersion: 12,
      localUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      cloudUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      schemaUpgradeNeeded: true,
    }),
    true
  );

  // pullIfVersionDiffers skips when identical, fetches when Cloud version/updatedAt differs
  assert.equal(
    shouldSkipFullChunkedCmsFetch({
      hasLocalSnapshot: true,
      localVersion: 12,
      cloudVersion: 12,
      localUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      cloudUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      pullIfVersionDiffers: true,
    }),
    true
  );
  assert.equal(
    shouldSkipFullChunkedCmsFetch({
      hasLocalSnapshot: true,
      localVersion: 14,
      cloudVersion: 12,
      localUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      cloudUpdatedAtIso: '2026-12-13T10:00:00.000Z',
      pullIfVersionDiffers: true,
    }),
    false
  );
});

test('hydrateMediaPointers & preserveMediaUrlsFromFallback NEVER turn unresolved pointers into empty string and preserve localSnap portraitUrl', () => {
  const existingPortrait = 'data:image/webp;base64,VALIDLOCALPORTRAIT12345';
  const existingBanner = 'data:image/webp;base64,VALIDLOCALBANNER67890';
  const unresolvedPointer = {
    __vMediaShard: 'media_shard_0',
    __vMediaKey: 'm0',
  };

  const incomingWithUnresolved = {
    saints: [
      { id: 'st-vincent-de-paul', portraitUrl: unresolvedPointer },
      { id: 'st-louise', portraitUrl: { __vMediaShard: 'media_shard_1', __vMediaKey: 'm_missing' } },
    ],
    pageBanners: {
      liturgy: { imageUrl: { __vMediaShard: 'media_shard_0', __vMediaKey: 'm1' } },
    },
  };

  const localSnap = {
    saints: [
      { id: 'st-vincent-de-paul', portraitUrl: existingPortrait },
      { id: 'st-louise', portraitUrl: '' },
    ],
    pageBanners: {
      liturgy: { imageUrl: existingBanner },
    },
  };

  // Missing media_shard_0 and media_shard_1: must fall back to localSnap when valid,
  // and NEVER erase to '' when fallback is also absent
  const hydrated = hydrateMediaPointers(incomingWithUnresolved, new Map(), localSnap) as {
    saints: Array<{ id: string; portraitUrl: unknown }>;
    pageBanners: { liturgy: { imageUrl: unknown } };
  };

  assert.equal(hydrated.saints[0].portraitUrl, existingPortrait);
  assert.notEqual(hydrated.saints[1].portraitUrl, '');
  assert.deepEqual(hydrated.saints[1].portraitUrl, {
    __vMediaShard: 'media_shard_1',
    __vMediaKey: 'm_missing',
  });
  assert.equal(hydrated.pageBanners.liturgy.imageUrl, existingBanner);

  // Even when incoming has empty portraitUrl / missing imageUrl, preserveMediaUrlsFromFallback keeps localSnap URLs
  const preserved = preserveMediaUrlsFromFallback(
    {
      saints: [{ id: 'st-vincent-de-paul', portraitUrl: '' }],
      pageBanners: { liturgy: { imageUrl: '' } },
    },
    localSnap
  ) as {
    saints: Array<{ id: string; portraitUrl: string }>;
    pageBanners: { liturgy: { imageUrl: string } };
  };
  assert.equal(preserved.saints[0].portraitUrl, existingPortrait);
  assert.equal(preserved.pageBanners.liturgy.imageUrl, existingBanner);

  assert.equal(hasValidLocalCmsSnapshot(localSnap), true);
  assert.equal(hasValidLocalCmsSnapshot(null), false);
  assert.equal(hasValidLocalCmsSnapshot({}), false);
});

test('fetchChunkedCmsFromServer rejects partial-fetch / 429 / missing shards / missing expected docs with status error and preserves IndexedDB', async () => {
  resetSessionReadQuotaFlag();
  const baseMainConfig = {
    exists: () => true,
    data: () => ({
      version: 25,
      updatedAt: '2026-12-28T08:00:00.000Z',
      payload: {
        __chunkedSchema: 2,
        version: 25,
        __saintDocIds: ['st-vincent', 'st-louise'],
        __prayerDocIds: ['prayer-1'],
        __mediaShardIds: ['media_shard_0'],
        __extraConfigShardIds: ['ext_hours'],
      },
    }),
  };

  const validCategories = {
    exists: () => true,
    data: () => ({ categories: [{ id: 'cat-1', name: 'Kinh Vinh Sơn' }] }),
  };
  const validSaints = {
    forEach: (cb: (d: { id: string; data: () => Record<string, unknown> }) => void) => {
      cb({ id: 'st-vincent', data: () => ({ docId: 'st-vincent', orderIndex: 0, record: { id: 'st-vincent' } }) });
      cb({ id: 'st-louise', data: () => ({ docId: 'st-louise', orderIndex: 1, record: { id: 'st-louise' } }) });
    },
  };
  const validPrayers = {
    forEach: (cb: (d: { id: string; data: () => Record<string, unknown> }) => void) => {
      cb({ id: 'prayer-1', data: () => ({ docId: 'prayer-1', orderIndex: 0, record: { id: 'prayer-1' } }) });
    },
  };

  // 1. 429 / resource-exhausted in saints_records -> status: 'error' + sessionReadQuotaExhausted = true
  const err429 = Object.assign(new Error('HTTP 429 Too Many Requests: resource-exhausted'), {
    status: 429,
    code: 'resource-exhausted',
  });
  assert.equal(isFirestoreQuotaError(err429), true);
  const resSaints429 = await fetchChunkedCmsFromServer({
    hasLocalSnapshot: false,
    deps: {
      isOnline: () => true,
      getConfigDoc: async () => baseMainConfig,
      getCategoriesDoc: async () => validCategories,
      getSaintsDocs: async () => {
        throw err429;
      },
      getPrayersDocs: async () => validPrayers,
      getShardDoc: async () => ({ exists: () => true, data: () => ({ payload: { entries: {} } }) }),
    },
  });
  assert.equal(resSaints429.status, 'error');
  assert.equal(isSessionReadQuotaExhausted(), true);

  // Subsequent non-forced call is immediately skipped with status: 'error' while quota flag is set
  let configReadsAfterQuota = 0;
  const skippedAfterQuota = await fetchChunkedCmsFromServer({
    hasLocalSnapshot: true,
    knownVersion: 25,
    deps: {
      isOnline: () => true,
      getConfigDoc: async () => {
        configReadsAfterQuota += 1;
        return baseMainConfig;
      },
    },
  });
  assert.equal(skippedAfterQuota.status, 'error');
  assert.equal(configReadsAfterQuota, 0);

  // 2. Network error in prayers_items -> status: 'error' (never 'ok')
  resetSessionReadQuotaFlag();
  const resPrayersErr = await fetchChunkedCmsFromServer({
    hasLocalSnapshot: false,
    deps: {
      isOnline: () => true,
      getConfigDoc: async () => baseMainConfig,
      getCategoriesDoc: async () => validCategories,
      getSaintsDocs: async () => validSaints,
      getPrayersDocs: async () => {
        throw new Error('network reset while reading prayers_items');
      },
      getShardDoc: async () => ({ exists: () => true, data: () => ({ payload: { entries: {} } }) }),
    },
  });
  assert.equal(resPrayersErr.status, 'error');

  // 3. Missing media_shard_0 (!snap.exists()) -> status: 'error' (never 'ok')
  resetSessionReadQuotaFlag();
  const resMissingShard = await fetchChunkedCmsFromServer({
    hasLocalSnapshot: false,
    deps: {
      isOnline: () => true,
      getConfigDoc: async () => baseMainConfig,
      getCategoriesDoc: async () => validCategories,
      getSaintsDocs: async () => validSaints,
      getPrayersDocs: async () => validPrayers,
      getShardDoc: async (shardId) =>
        shardId === 'media_shard_0'
          ? { exists: () => false, data: () => undefined }
          : { exists: () => true, data: () => ({ payload: { hoursContent: {} } }) },
    },
  });
  assert.equal(resMissingShard.status, 'error');

  // 4. Missing expected saint doc compared to __saintDocIds -> status: 'error'
  resetSessionReadQuotaFlag();
  const resPartialSaints = await fetchChunkedCmsFromServer({
    hasLocalSnapshot: false,
    deps: {
      isOnline: () => true,
      getConfigDoc: async () => baseMainConfig,
      getCategoriesDoc: async () => validCategories,
      getSaintsDocs: async () => ({
        forEach: (cb) => {
          cb({ id: 'st-vincent', data: () => ({ docId: 'st-vincent', orderIndex: 0, record: { id: 'st-vincent' } }) });
        },
      }),
      getPrayersDocs: async () => validPrayers,
      getShardDoc: async (shardId) =>
        shardId === 'media_shard_0'
          ? { exists: () => true, data: () => ({ payload: { entries: {} } }) }
          : { exists: () => true, data: () => ({ payload: { hoursContent: {} } }) },
    },
  });
  assert.equal(resPartialSaints.status, 'error');

  // 5. Manifest-first optimization: matching version & updatedAt skips ALL collection & shard reads (1 read total!)
  resetSessionReadQuotaFlag();
  let extraReads = 0;
  const resNotModified = await fetchChunkedCmsFromServer({
    hasLocalSnapshot: true,
    knownVersion: 25,
    knownUpdatedAtIso: '2026-12-28T08:00:00.000Z',
    forceFullFetch: false,
    deps: {
      isOnline: () => true,
      getConfigDoc: async () => baseMainConfig,
      getCategoriesDoc: async () => {
        extraReads += 1;
        return validCategories;
      },
      getSaintsDocs: async () => {
        extraReads += 1;
        return validSaints;
      },
      getPrayersDocs: async () => {
        extraReads += 1;
        return validPrayers;
      },
      getShardDoc: async () => {
        extraReads += 1;
        return { exists: () => true, data: () => ({ payload: { entries: {} } }) };
      },
    },
  });
  assert.equal(resNotModified.status, 'not_modified');
  assert.equal(extraReads, 0);

  // Source audit: AppDataContext MUST NOT pass forceFullFetch: schemaUpgradeNeeded
  const appDataSource = readFileSync(
    resolve(process.cwd(), 'src/context/AppDataContext.tsx'),
    'utf8'
  );
  assert.equal(/forceFullFetch\s*:\s*schemaUpgradeNeeded/.test(appDataSource), false);
  assert.equal(/forceFullFetch\s*:\s*forceRefresh\s*\|\|\s*hadSchemaUpgrade/.test(appDataSource), false);
});




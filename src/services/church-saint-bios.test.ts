import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChurchSaintBioFirestorePayload,
  buildSortedChurchSaintBioMap,
  CHURCH_SAINT_BIO_ALLOWED_KEYS,
  CHURCH_SAINT_BIO_ALLOWED_KEYS_WITH_TRANSLATIONS,
  CHURCH_SAINT_BIO_LOCALES,
  CHURCH_SAINT_BIO_RANK_LABELS,
  CHURCH_SAINT_BIO_RANKS,
  CHURCH_SAINT_BIOS_STORAGE_KEY,
  CHURCH_SAINT_BIOS_SYNC_TTL_MS,
  extractMonthDayKey,
  filterChurchSaintBios,
  getChurchSaintBioPopulatedLocales,
  getLocalizedChurchSaintBioRank,
  hasChurchSaintBiosStoredCache,
  isPermissionDeniedError,
  isValidChurchSaintBioSourceUrl,
  isValidMonthDayKey,
  loadChurchSaintBiosFromLocalStorage,
  loadChurchSaintBiosLastSyncMs,
  mapLiturgicalRankToChurchSaintBioRank,
  normalizeChurchSaintBioRank,
  resolveDailySaintBiographyTier,
  resolveLocalizedChurchSaintBio,
  saveChurchSaintBiosLastSyncMs,
  saveChurchSaintBiosToLocalStorage,
  shouldFetchChurchSaintBiosFromCloud,
  splitChurchSaintFullBioParagraphs,
  syncChurchSaintBiosPreservingCache,
  validateChurchSaintBioInput,
  type ChurchSaintBioRecord,
} from './church-saint-bios';
import { saveChurchSaintBioToCloud } from '../lib/firebase';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from './data-schema-version';
import { DEFAULT_LOGO_URL } from './branding';
import { resolveRomanSaintBiography } from '../data/roman-saints-biographies';
import type { SaintProfile } from '../types/heritage';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

test('1. MM-DD validation matches firestore.rules isValidMonthDayKey', () => {
  assert.equal(isValidMonthDayKey('12-28'), true);
  assert.equal(isValidMonthDayKey('02-29'), true);
  assert.equal(isValidMonthDayKey('01-01'), true);
  assert.equal(isValidMonthDayKey('01-31'), true);
  assert.equal(isValidMonthDayKey('04-30'), true);
  assert.equal(isValidMonthDayKey('11-30'), true);
  assert.equal(isValidMonthDayKey('12-31'), true);

  // Invalid dates / formats
  assert.equal(isValidMonthDayKey('02-30'), false);
  assert.equal(isValidMonthDayKey('02-31'), false);
  assert.equal(isValidMonthDayKey('04-31'), false);
  assert.equal(isValidMonthDayKey('13-01'), false);
  assert.equal(isValidMonthDayKey('00-15'), false);
  assert.equal(isValidMonthDayKey('01-00'), false);
  assert.equal(isValidMonthDayKey('2026-12-28'), false);
  assert.equal(isValidMonthDayKey('1-5'), false);
  assert.equal(isValidMonthDayKey(''), false);
  assert.equal(isValidMonthDayKey(null), false);
});

test('2. Client validation enforces NFC ranks, field bounds, and sourceUrl format', () => {
  // All 4 ranks in NFC
  assert.deepEqual([...CHURCH_SAINT_BIO_RANKS], [
    'Lễ Trọng',
    'Lễ Kính',
    'Lễ Nhớ',
    'Lễ Nhớ Tự Do',
  ]);
  for (const r of CHURCH_SAINT_BIO_RANKS) {
    assert.equal(r, r.normalize('NFC'));
    // Even if an input comes in NFD, normalizeChurchSaintBioRank converts to NFC
    assert.equal(normalizeChurchSaintBioRank(r.normalize('NFD')), r);
  }
  assert.equal(normalizeChurchSaintBioRank('Lễ Khác'), null);

  assert.equal(isValidChurchSaintBioSourceUrl(''), true);
  assert.equal(isValidChurchSaintBioSourceUrl('https://hdgmvietnam.com/chi-tiet/123'), true);
  assert.equal(isValidChurchSaintBioSourceUrl('http://example.org/saint'), true);
  assert.equal(isValidChurchSaintBioSourceUrl('javascript:alert(1)'), false);
  assert.equal(isValidChurchSaintBioSourceUrl('https://example.org/with space'), false);
  assert.equal(isValidChurchSaintBioSourceUrl(`https://a.co/${'x'.repeat(500)}`), false);

  const valid = validateChurchSaintBioInput({
    dateKey: '12-28',
    title: '  Các Thánh Anh Hài, Tử đạo  ',
    rank: 'Lễ Kính'.normalize('NFD'),
    summary: '  Các trẻ em tại Bê-lem bị vua Hê-rô-đê sát hại vì Chúa Giê-su.  ',
    fullBio: 'Đoạn 1.\n\nĐoạn 2.',
    sourceUrl: '  https://hdgmvietnam.com/anh-hai  ',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.record.title, 'Các Thánh Anh Hài, Tử đạo');
    assert.equal(valid.record.rank, 'Lễ Kính');
    assert.equal(valid.record.sourceUrl, 'https://hdgmvietnam.com/anh-hai');
  }

  assert.equal(
    validateChurchSaintBioInput({
      dateKey: '02-30',
      title: 'Test',
      rank: 'Lễ Nhớ',
      summary: 'Summary',
    }).ok,
    false
  );
  assert.equal(
    validateChurchSaintBioInput({
      dateKey: '12-28',
      title: '   ',
      rank: 'Lễ Nhớ',
      summary: 'Summary',
    }).ok,
    false
  );
  assert.equal(
    validateChurchSaintBioInput({
      dateKey: '12-28',
      title: 'T'.repeat(201),
      rank: 'Lễ Nhớ',
      summary: 'Summary',
    }).ok,
    false
  );
  assert.equal(
    validateChurchSaintBioInput({
      dateKey: '12-28',
      title: 'Title',
      rank: 'Lễ Nhớ',
      summary: 'S'.repeat(2001),
    }).ok,
    false
  );
  assert.equal(
    validateChurchSaintBioInput({
      dateKey: '12-28',
      title: 'Title',
      rank: 'Lễ Nhớ',
      summary: 'Summary',
      fullBio: 'F'.repeat(30001),
    }).ok,
    false
  );
});

test('3. saveChurchSaintBioToCloud writes exact 9 allowed keys with { merge: true }', async () => {
  const sentinelTs = { __serverTimestamp: true };
  let capturedDateKey = '';
  let capturedPayload: Record<string, unknown> | null = null;
  let capturedOptions: { merge: true } | null = null;

  const saved = await saveChurchSaintBioToCloud(
    {
      dateKey: '12-28',
      title: '  Các Thánh Anh Hài  ',
      rank: 'Lễ Kính',
      summary: '  Tóm tắt ngắn gọn.  ',
      fullBio: 'Đoạn thứ nhất.\n\nĐoạn thứ hai.',
      sourceUrl: '  https://hdgmvietnam.com/cac-thanh-anh-hai  ',
    },
    'admin-uid-001',
    {
      createDocRef: (dateKey) => {
        capturedDateKey = dateKey;
        return { id: dateKey, path: `church_saint_bios/${dateKey}` } as never;
      },
      writeDoc: async (_ref, data, options) => {
        capturedPayload = data;
        capturedOptions = options;
      },
      getServerTimestamp: () => sentinelTs,
    }
  );

  assert.equal(capturedDateKey, '12-28');
  assert.deepEqual(capturedOptions, { merge: true });
  assert.ok(capturedPayload);
  const payload = capturedPayload as unknown as Record<string, unknown>;
  assert.deepEqual(
    Object.keys(payload).sort(),
    [...CHURCH_SAINT_BIO_ALLOWED_KEYS].sort()
  );
  assert.equal(Object.keys(payload).length, 9);
  assert.equal(payload.dateKey, '12-28');
  assert.equal(payload.title, 'Các Thánh Anh Hài');
  assert.equal(payload.rank, 'Lễ Kính');
  assert.equal(payload.summary, 'Tóm tắt ngắn gọn.');
  assert.equal(payload.fullBio, 'Đoạn thứ nhất.\n\nĐoạn thứ hai.');
  assert.equal(payload.sourceUrl, 'https://hdgmvietnam.com/cac-thanh-anh-hai');
  assert.equal(payload.visibility, 'PUBLIC');
  assert.equal(payload.updatedBy, 'admin-uid-001');
  assert.equal(payload.updatedAt, sentinelTs);

  assert.equal(saved.dateKey, '12-28');
  assert.equal(saved.visibility, 'PUBLIC');
  assert.equal(saved.updatedBy, 'admin-uid-001');

  // Also verify pure builder strips any extra properties if passed via cast
  const pure = buildChurchSaintBioFirestorePayload(
    {
      dateKey: '02-29',
      title: 'Thánh Ngày Nhuận',
      rank: 'Lễ Nhớ Tự Do',
      summary: 'Tóm tắt.',
      fullBio: '',
      sourceUrl: '',
    },
    'uid-leap',
    sentinelTs
  );
  assert.equal(Object.keys(pure).length, 9);
  assert.equal(pure.sourceUrl, '');
});

test('4. 3-tier priority in "TIỂU SỬ VỊ THÁNH HÔM NAY": Tier 1 Vincentian > Tier 2 church_saint_bios > Tier 3 Roman fallback', () => {
  const mockVincentianSaint: SaintProfile = {
    id: 'st-vincent-de-paul',
    slug: 'thanh-vinh-son-phaolo',
    canonizationRank: 'SAINT',
    feastDay: 27,
    feastMonth: 9,
    countryCode: 'FR',
    branchCode: 'CM',
    translations: {
      vi: {
        fullName: 'Thánh Vinh Sơn Phaolô',
        religiousTitle: 'Linh mục, Đấng Sáng Lập',
        countryName: 'Pháp',
        famousQuote: 'Đức ái là điều sáng tạo vô tận.',
        shortBio: 'Cha của người nghèo.',
        fullBiography: 'Tiểu sử đầy đủ.',
      },
    },
  };

  const churchBioMap: Record<string, ChurchSaintBioRecord> = {
    '09-27': {
      dateKey: '09-27',
      title: 'Lễ Lịch Chung 27/09 (phải nhường Tầng 1 Vinh Sơn)',
      rank: 'Lễ Nhớ',
      summary: 'Nội dung Lịch Chung 27/09.',
      fullBio: 'Chi tiết 27/09.',
      sourceUrl: 'https://example.org/09-27',
      visibility: 'PUBLIC',
    },
    '12-28': {
      dateKey: '12-28',
      title: 'Các Thánh Anh Hài, Tử đạo',
      rank: 'Lễ Kính',
      summary: 'Các trẻ nhỏ tại Bê-lem chịu sát hại vì Chúa Ki-tô.',
      fullBio: 'Đoạn 1 về Các Thánh Anh Hài.\n\nĐoạn 2 về phụng vụ ngày 28/12.',
      sourceUrl: 'https://hdgmvietnam.com/anh-hai',
      visibility: 'PUBLIC',
    },
  };

  // Tier 1 (Highest): Vincentian saint present -> overrides both Tier 2 and Tier 3
  const tier1 = resolveDailySaintBiographyTier({
    linkedSaints: [mockVincentianSaint],
    churchSaintBios: churchBioMap,
    sourceMonth: 9,
    sourceDay: 27,
    localDateISO: '2026-09-27',
    isEligibleForRomanFallback: true,
    resolveRomanFallback: () =>
      resolveRomanSaintBiography({
        slug: 'st-vincent-de-paul',
        title: 'Thánh Vinh Sơn Phaolô',
        sourceMonth: 9,
        sourceDay: 27,
      }),
  });
  assert.equal(tier1.tier, 'VINCENTIAN');
  assert.equal(tier1.vincentianSaints.length, 1);
  assert.equal(tier1.churchSaintBio, null);
  assert.equal(tier1.romanSaintBio, null);

  // Tier 2: Not Vincentian -> church_saint_bios[dateKey] wins over Tier 3 and ALWAYS shows even if isEligibleForRomanFallback is false
  const tier2BySourceDate = resolveDailySaintBiographyTier({
    linkedSaints: [],
    churchSaintBios: churchBioMap,
    sourceMonth: 12,
    sourceDay: 28,
    localDateISO: '2026-12-28',
    isEligibleForRomanFallback: false,
    resolveRomanFallback: () => {
      throw new Error('Tier 3 fallback must not be called when Tier 2 matches');
    },
  });
  assert.equal(tier2BySourceDate.tier, 'CHURCH_CALENDAR');
  assert.equal(tier2BySourceDate.dateKey, '12-28');
  assert.equal(tier2BySourceDate.churchSaintBio?.title, 'Các Thánh Anh Hài, Tử đạo');
  assert.equal(tier2BySourceDate.churchSaintBio?.rank, 'Lễ Kính');
  assert.deepEqual(
    splitChurchSaintFullBioParagraphs(tier2BySourceDate.churchSaintBio?.fullBio),
    ['Đoạn 1 về Các Thánh Anh Hài.', 'Đoạn 2 về phụng vụ ngày 28/12.']
  );

  // Tier 2 also falls back to localDateISO.slice(5, 10) when sourceMonth/sourceDay absent
  const tier2ByLocalDate = resolveDailySaintBiographyTier({
    linkedSaints: [],
    churchSaintBios: churchBioMap,
    sourceMonth: undefined,
    sourceDay: undefined,
    localDateISO: '2026-12-28',
    isEligibleForRomanFallback: false,
    resolveRomanFallback: () => null,
  });
  assert.equal(tier2ByLocalDate.tier, 'CHURCH_CALENDAR');
  assert.equal(tier2ByLocalDate.dateKey, '12-28');

  // Tier 3 (Fallback): Neither Tier 1 nor Tier 2 -> resolves built-in Roman saint bio
  const tier3 = resolveDailySaintBiographyTier({
    linkedSaints: [],
    churchSaintBios: churchBioMap,
    sourceMonth: 12,
    sourceDay: 14,
    localDateISO: '2026-12-14',
    isEligibleForRomanFallback: true,
    resolveRomanFallback: () =>
      resolveRomanSaintBiography({
        slug: 'st-john-of-the-cross',
        title: 'Thánh Gioan Thánh Giá',
        sourceMonth: 12,
        sourceDay: 14,
      }),
  });
  assert.equal(tier3.tier, 'ROMAN_FALLBACK');
  assert.equal(tier3.churchSaintBio, null);
  assert.equal(tier3.romanSaintBio?.slug, 'st-john-of-the-cross');

  // None: No Tier 1, no Tier 2, and not eligible for Tier 3
  const none = resolveDailySaintBiographyTier({
    linkedSaints: [],
    churchSaintBios: churchBioMap,
    sourceMonth: undefined,
    sourceDay: undefined,
    localDateISO: '2026-07-02',
    isEligibleForRomanFallback: false,
    resolveRomanFallback: () => null,
  });
  assert.equal(none.tier, 'NONE');
});

test('5. Cache preservation on offline / network error / permission-denied + localStorage round-trip', async () => {
  const storage = createMemoryStorage();
  const initialCache = buildSortedChurchSaintBioMap([
    {
      dateKey: '12-28',
      title: 'Các Thánh Anh Hài',
      rank: 'Lễ Kính',
      summary: 'Bản lưu cục bộ trước khi mất mạng.',
      fullBio: 'Chi tiết cục bộ.',
      sourceUrl: '',
      visibility: 'PUBLIC',
    },
    {
      dateKey: '01-01',
      title: 'Đức Maria, Mẹ Thiên Chúa',
      rank: 'Lễ Trọng',
      summary: 'Đầu năm dương lịch.',
      fullBio: '',
      sourceUrl: '',
      visibility: 'PUBLIC',
    },
  ]);

  // Keys are deterministically sorted 01-01 -> 12-31
  assert.deepEqual(Object.keys(initialCache), ['01-01', '12-28']);

  saveChurchSaintBiosToLocalStorage(initialCache, storage);
  assert.ok(storage.getItem(CHURCH_SAINT_BIOS_STORAGE_KEY));
  const reloaded = loadChurchSaintBiosFromLocalStorage(storage);
  assert.deepEqual(Object.keys(reloaded), ['01-01', '12-28']);

  // Case A: Offline / network failure -> cache MUST NOT be cleared or overwritten
  let persistCalls = 0;
  const offlineRes = await syncChurchSaintBiosPreservingCache({
    currentCache: reloaded,
    fetchFromCloud: async () => {
      throw new Error('Failed to get document because the client is offline.');
    },
    persistCache: () => {
      persistCalls += 1;
    },
  });
  assert.equal(offlineRes.ok, false);
  assert.equal(offlineRes.preservedCache, true);
  assert.equal(offlineRes.permissionDenied, false);
  assert.equal(persistCalls, 0);
  assert.deepEqual(Object.keys(offlineRes.data), ['01-01', '12-28']);
  assert.deepEqual(Object.keys(loadChurchSaintBiosFromLocalStorage(storage)), ['01-01', '12-28']);

  // Case B: Firestore permission-denied -> cache MUST NOT be cleared
  const permErr = Object.assign(new Error('Missing or insufficient permissions.'), {
    code: 'permission-denied',
  });
  assert.equal(isPermissionDeniedError(permErr), true);

  const permRes = await syncChurchSaintBiosPreservingCache({
    currentCache: reloaded,
    fetchFromCloud: async () => {
      throw permErr;
    },
    persistCache: () => {
      persistCalls += 1;
    },
  });
  assert.equal(permRes.ok, false);
  assert.equal(permRes.preservedCache, true);
  assert.equal(permRes.permissionDenied, true);
  assert.equal(persistCalls, 0);
  assert.equal(permRes.data['12-28']?.title, 'Các Thánh Anh Hài');

  // Case C: Successful cloud pull updates cache sorted 01-01 -> 12-31
  const cloudRes = await syncChurchSaintBiosPreservingCache({
    currentCache: reloaded,
    fetchFromCloud: async () => ({
      '12-28': initialCache['12-28'],
      '03-19': {
        dateKey: '03-19',
        title: 'Thánh Giuse, Bạn Trăm Năm Đức Trinh Nữ Maria',
        rank: 'Lễ Trọng',
        summary: 'Đấng bảo trợ Hội Thánh hoàn vũ.',
        fullBio: '',
        sourceUrl: '',
        visibility: 'PUBLIC',
      },
    }),
    persistCache: (next) => {
      persistCalls += 1;
      saveChurchSaintBiosToLocalStorage(next, storage);
    },
  });
  assert.equal(cloudRes.ok, true);
  assert.equal(cloudRes.preservedCache, false);
  assert.equal(persistCalls, 1);
  assert.deepEqual(Object.keys(cloudRes.data), ['03-19', '12-28']);
  assert.deepEqual(Object.keys(loadChurchSaintBiosFromLocalStorage(storage)), ['03-19', '12-28']);
});

test('6. Search/month filter, extractMonthDayKey, rank mapper & preservation guardrails', () => {
  assert.equal(extractMonthDayKey({ sourceMonth: 2, sourceDay: 29 }), '02-29');
  assert.equal(extractMonthDayKey({ localDateISO: '2026-12-28' }), '12-28');
  assert.equal(extractMonthDayKey({ sourceMonth: 2, sourceDay: 30, localDateISO: 'invalid' }), null);

  assert.equal(mapLiturgicalRankToChurchSaintBioRank('SOLEMNITY_GENERAL'), 'Lễ Trọng');
  assert.equal(mapLiturgicalRankToChurchSaintBioRank('FEAST_GENERAL'), 'Lễ Kính');
  assert.equal(mapLiturgicalRankToChurchSaintBioRank('OBL_MEMORIAL'), 'Lễ Nhớ');
  assert.equal(mapLiturgicalRankToChurchSaintBioRank('OPT_MEMORIAL'), 'Lễ Nhớ Tự Do');

  const items: ChurchSaintBioRecord[] = [
    {
      dateKey: '12-28',
      title: 'Các Thánh Anh Hài',
      rank: 'Lễ Kính',
      summary: 'Tử đạo tại Bê-lem',
      fullBio: '',
    },
    {
      dateKey: '01-25',
      title: 'Thánh Phaolô Tông Đồ trở lại',
      rank: 'Lễ Kính',
      summary: 'Biến cố Đa-mát',
      fullBio: '',
    },
  ];
  assert.deepEqual(
    filterChurchSaintBios(items, { month: 'ALL' }).map((i) => i.dateKey),
    ['01-25', '12-28']
  );
  assert.deepEqual(
    filterChurchSaintBios(items, { month: '12' }).map((i) => i.dateKey),
    ['12-28']
  );
  assert.deepEqual(
    filterChurchSaintBios(items, { query: '12-28' }).map((i) => i.dateKey),
    ['12-28']
  );
  assert.deepEqual(
    filterChurchSaintBios(items, { query: 'da-mat' }).map((i) => i.dateKey),
    ['01-25']
  );

  // Preservation guardrails
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
  assert.equal(DEFAULT_LOGO_URL, '/logo-sv.png');
});

test('7. 5-language church_saint_bios (vi|en|fr|es|it), rank map, { merge: true } payload sanitization, and resolveLocalizedChurchSaintBio', async () => {
  assert.deepEqual([...CHURCH_SAINT_BIO_LOCALES], ['vi', 'en', 'fr', 'es', 'it']);
  assert.equal(getLocalizedChurchSaintBioRank('Lễ Trọng', 'en'), 'Solemnity');
  assert.equal(getLocalizedChurchSaintBioRank('Lễ Trọng', 'fr'), 'Solennité');
  assert.equal(getLocalizedChurchSaintBioRank('Lễ Trọng', 'es'), 'Solemnidad');
  assert.equal(getLocalizedChurchSaintBioRank('Lễ Trọng', 'it'), 'Solennità');
  assert.equal(getLocalizedChurchSaintBioRank('Lễ Kính', 'fr'), 'Fête');
  assert.equal(getLocalizedChurchSaintBioRank('Lễ Nhớ', 'es'), 'Memoria');
  assert.equal(getLocalizedChurchSaintBioRank('Lễ Nhớ Tự Do', 'it'), 'Memoria facoltativa');
  assert.equal(CHURCH_SAINT_BIO_RANK_LABELS['Lễ Nhớ Tự Do'].fr, 'Mémoire facultative');

  const sentinelTs = { __serverTimestamp: true };
  let capturedPayload: Record<string, unknown> | null = null;
  let capturedOptions: { merge: true } | null = null;

  const saved = await saveChurchSaintBioToCloud(
    {
      dateKey: '12-28',
      title: 'Các Thánh Anh Hài, Tử đạo',
      rank: 'Lễ Kính',
      summary: 'Các trẻ nhỏ tại Bê-lem chịu sát hại vì Chúa Giê-su.',
      fullBio: 'Đoạn VI chi tiết.',
      sourceUrl: 'https://hdgmvietnam.com/anh-hai',
      translations: {
        vi: {
          title: 'Sẽ được đồng bộ với top-level VI',
          extraField: 'must be stripped',
        },
        en: {
          title: 'The Holy Innocents, Martyrs',
          rank: 'Feast',
          summary: 'The infants of Bethlehem slain for Christ.',
          fullBio: 'Full English biography.',
          unknownKey: 'strip-me',
          nullField: null,
          undefField: undefined,
        },
        fr: {
          title: 'Les Saints Innocents, martyrs',
          rank: 'Fête',
          summary: 'Les enfants de Bethléem mis à mort pour le Christ.',
          fullBio: undefined,
        },
        es: {
          title: 'Los Santos Inocentes, mártires',
          summary: 'Los niños de Belén sacrificados por Cristo.',
        },
        it: null,
        de: {
          title: 'Unsupported locale must be stripped',
        },
      },
    },
    'admin-uid-5lang',
    {
      createDocRef: (dateKey) => ({ id: dateKey, path: `church_saint_bios/${dateKey}` } as never),
      writeDoc: async (_ref, data, options) => {
        capturedPayload = data;
        capturedOptions = options;
      },
      getServerTimestamp: () => sentinelTs,
    }
  );

  assert.deepEqual(capturedOptions, { merge: true });
  assert.ok(capturedPayload);
  const payload = capturedPayload as unknown as Record<string, unknown>;
  assert.deepEqual(
    Object.keys(payload).sort(),
    [...CHURCH_SAINT_BIO_ALLOWED_KEYS_WITH_TRANSLATIONS].sort()
  );
  const tr = payload.translations as Record<string, Record<string, unknown>>;
  assert.deepEqual(Object.keys(tr).sort(), ['en', 'es', 'fr', 'vi']);
  assert.equal('de' in tr, false);
  assert.equal('it' in tr, false);
  assert.equal(tr.vi.title, 'Các Thánh Anh Hài, Tử đạo');
  assert.equal(tr.vi.rank, 'Lễ Kính');
  assert.equal('extraField' in tr.vi, false);
  assert.deepEqual(Object.keys(tr.en).sort(), ['fullBio', 'rank', 'summary', 'title']);
  assert.equal('unknownKey' in tr.en, false);
  assert.equal('nullField' in tr.en, false);
  assert.equal('undefField' in tr.en, false);
  assert.equal('fullBio' in tr.fr, false);

  // resolveLocalizedChurchSaintBio: exact match for vi/en/fr/es, fallback en -> vi for missing it
  const resVi = resolveLocalizedChurchSaintBio(saved, 'vi');
  assert.equal(resVi.resolvedLocale, 'vi');
  assert.equal(resVi.isFallback, false);
  assert.equal(resVi.title, 'Các Thánh Anh Hài, Tử đạo');

  const resFr = resolveLocalizedChurchSaintBio(saved, 'fr');
  assert.equal(resFr.resolvedLocale, 'fr');
  assert.equal(resFr.isFallback, false);
  assert.equal(resFr.title, 'Les Saints Innocents, martyrs');
  assert.equal(resFr.rank, 'Fête');

  const resEs = resolveLocalizedChurchSaintBio(saved, 'es');
  assert.equal(resEs.resolvedLocale, 'es');
  assert.equal(resEs.isFallback, false);
  assert.equal(resEs.rank, 'Fiesta'); // auto-resolved from canonical rank

  // Missing Italian falls back to English first
  const resItFallbackEn = resolveLocalizedChurchSaintBio(saved, 'it');
  assert.equal(resItFallbackEn.resolvedLocale, 'en');
  assert.equal(resItFallbackEn.isFallback, true);
  assert.equal(resItFallbackEn.title, 'The Holy Innocents, Martyrs');

  // When English is also missing, falls back cleanly to Vietnamese
  const viOnlyRecord: ChurchSaintBioRecord = {
    dateKey: '03-19',
    title: 'Thánh Giuse',
    rank: 'Lễ Trọng',
    summary: 'Bạn trăm năm Đức Maria.',
    fullBio: 'Tiểu sử tiếng Việt.',
  };
  const resItFallbackVi = resolveLocalizedChurchSaintBio(viOnlyRecord, 'it');
  assert.equal(resItFallbackVi.resolvedLocale, 'vi');
  assert.equal(resItFallbackVi.isFallback, true);
  assert.equal(resItFallbackVi.title, 'Thánh Giuse');

  // Populated locale badges helper
  assert.deepEqual(getChurchSaintBioPopulatedLocales(saved), ['vi', 'en', 'fr', 'es']);
  assert.deepEqual(getChurchSaintBioPopulatedLocales(viOnlyRecord), ['vi']);
});

test('8. 6-hour TTL cache (CHURCH_SAINT_BIOS_SYNC_TTL_MS) & session quota gating', () => {
  assert.equal(CHURCH_SAINT_BIOS_SYNC_TTL_MS, 6 * 60 * 60 * 1000);
  const storage = createMemoryStorage();

  assert.equal(hasChurchSaintBiosStoredCache(storage), false);
  assert.equal(loadChurchSaintBiosLastSyncMs(storage), null);

  // First boot with no cache -> should fetch
  assert.equal(
    shouldFetchChurchSaintBiosFromCloud({
      lastSyncedMs: loadChurchSaintBiosLastSyncMs(storage),
      hasStoredCache: hasChurchSaintBiosStoredCache(storage),
      nowMs: 1_700_000_000_000,
    }),
    true
  );

  // After syncing, cache is stored and timestamp recorded -> fresh (< 6h) skips Firestore read
  const syncedAt = 1_700_000_000_000;
  saveChurchSaintBiosToLocalStorage({}, storage);
  saveChurchSaintBiosLastSyncMs(syncedAt, storage);
  assert.equal(hasChurchSaintBiosStoredCache(storage), true);
  assert.equal(loadChurchSaintBiosLastSyncMs(storage), syncedAt);

  assert.equal(
    shouldFetchChurchSaintBiosFromCloud({
      lastSyncedMs: syncedAt,
      hasStoredCache: true,
      nowMs: syncedAt + 5 * 60 * 60 * 1000, // 5h < 6h
    }),
    false
  );

  // Expired (>= 6h) -> fetch again
  assert.equal(
    shouldFetchChurchSaintBiosFromCloud({
      lastSyncedMs: syncedAt,
      hasStoredCache: true,
      nowMs: syncedAt + CHURCH_SAINT_BIOS_SYNC_TTL_MS,
    }),
    true
  );

  // Fresh cache + Cloud manifest changed -> fetch
  assert.equal(
    shouldFetchChurchSaintBiosFromCloud({
      lastSyncedMs: syncedAt,
      hasStoredCache: true,
      nowMs: syncedAt + 60_000,
      manifestChanged: true,
    }),
    true
  );

  // Quota exhausted -> skip all non-forced reads even if expired or manifestChanged
  assert.equal(
    shouldFetchChurchSaintBiosFromCloud({
      lastSyncedMs: null,
      hasStoredCache: false,
      manifestChanged: true,
      quotaExhausted: true,
    }),
    false
  );
});


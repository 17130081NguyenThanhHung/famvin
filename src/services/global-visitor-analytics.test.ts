import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnalyticsDateKeysForRange,
  buildEditorialActivitySeries,
  buildReaderTrafficSeries,
  computeCountryDistribution,
  computeGlobalKpis,
  computeLanguageDistribution,
  computeLoyaltySegments,
  countLiveOnlineVisitors,
  deriveVisitorCodeFromId,
  detectCountryFromTimezoneAndLocale,
  filterAndSortVisitors,
  findStalePresenceKeys,
  getCountryDisplayName,
  LIVE_PRESENCE_WINDOW_MS,
  mergeAnonymizedVisitors,
  sanitizePresenceDoc,
  sanitizeSummaryDoc,
  sanitizeVisitorsDoc,
  selectVisitorKeysToPrune,
  type AnonymizedVisitorEntry,
  type GlobalAnalyticsBundle,
  type LocalVisitorProfile,
} from './global-visitor-analytics';
import type { DailyAnalyticsRecord } from './admin-analytics';

test('detectCountryFromTimezoneAndLocale maps global Vincentian regions without external APIs', () => {
  assert.equal(detectCountryFromTimezoneAndLocale('Asia/Ho_Chi_Minh', 'vi-VN'), 'VN');
  assert.equal(detectCountryFromTimezoneAndLocale('Europe/Paris', 'fr-FR'), 'FR');
  assert.equal(detectCountryFromTimezoneAndLocale('America/New_York', 'en-US'), 'US');
  assert.equal(detectCountryFromTimezoneAndLocale('Europe/Madrid', 'es-ES'), 'ES');
  assert.equal(detectCountryFromTimezoneAndLocale('Asia/Manila', 'en-PH'), 'PH');
  assert.equal(detectCountryFromTimezoneAndLocale('Australia/Sydney', 'en-AU'), 'AU');
  // Fallback to locale region subtag when timezone is UTC
  assert.equal(detectCountryFromTimezoneAndLocale('UTC', 'fr-CA'), 'CA');
  assert.equal(detectCountryFromTimezoneAndLocale('UTC', 'vi'), 'VN');
  assert.equal(detectCountryFromTimezoneAndLocale('', ''), 'OTHER');
});

test('deriveVisitorCodeFromId creates deterministic anonymized #V-XXXX codes', () => {
  const a = deriveVisitorCodeFromId('abc123def4567890');
  const b = deriveVisitorCodeFromId('abc123def4567890');
  const c = deriveVisitorCodeFromId('zzz999yyy8887776');
  assert.equal(a, b);
  assert.match(a, /^V-[A-F0-9]{4}$/);
  assert.notEqual(a, c);
});

test('countLiveOnlineVisitors counts only visitors active within the 5-minute presence window', () => {
  const now = 1_765_980_000_000;
  const presence = sanitizePresenceDoc({
    active: {
      'V-1111': { lastSeenMs: now - 60_000, country: 'VN', lang: 'vi' }, // 1 min ago -> LIVE
      'V-2222': { lastSeenMs: now - (LIVE_PRESENCE_WINDOW_MS - 1_000), country: 'FR', lang: 'fr' }, // 4m59s -> LIVE
      'V-3333': { lastSeenMs: now - (LIVE_PRESENCE_WINDOW_MS + 10_000), country: 'US', lang: 'en' }, // >5m -> STALE
    },
  });
  const localVisitor: LocalVisitorProfile = {
    visitorId: 'local-1',
    visitorCode: 'V-1111', // same as cloud V-1111 -> must not double count
    countryCode: 'VN',
    timezone: 'Asia/Ho_Chi_Minh',
    lang: 'vi',
    visits: 4,
    firstSeenMs: now - 86_400_000,
    lastSeenMs: now - 10_000,
    cloudRegistered: true,
  };

  assert.equal(countLiveOnlineVisitors(presence, localVisitor, now), 2);
  assert.deepEqual(
    findStalePresenceKeys(presence!.active, now, 5 * 60 * 1000),
    ['V-3333']
  );
});

test('separate reader traffic and editorial activity series keep independent scales and ALL range spans earliest record', () => {
  const anchor = new Date(2026, 11, 17, 9, 0, 0);
  const localMap: Record<string, DailyAnalyticsRecord> = {
    '2026-12-01': { dateKey: '2026-12-01', activeUsers: 2, readerSessions: 3, dataEntries: 40, publications: 120 },
    '2026-12-17': { dateKey: '2026-12-17', activeUsers: 1, readerSessions: 2, dataEntries: 5, publications: 1 },
  };
  const summary = sanitizeSummaryDoc({
    allTimeUniqueVisitors: 35,
    allTimeSessions: 120,
    countryCounts: { VN: 25, FR: 6, US: 4 },
    languageCounts: { vi: 26, fr: 5, en: 4 },
    dailyTraffic: {
      '2026-12-15': { users: 8, sessions: 14 },
      '2026-12-17': { users: 12, sessions: 22 },
    },
  });

  const allKeys = buildAnalyticsDateKeysForRange('ALL', localMap, [], summary, anchor);
  assert.equal(allKeys[0], '2026-12-01');
  assert.equal(allKeys[allKeys.length - 1], '2026-12-17');
  assert.equal(allKeys.length, 17);

  const readerSeries = buildReaderTrafficSeries(allKeys, localMap, [], summary, 'vi');
  const editorialSeries = buildEditorialActivitySeries(allKeys, localMap, [], 'vi');

  const dec1Reader = readerSeries.find((p) => p.dateKey === '2026-12-01')!;
  const dec1Editorial = editorialSeries.find((p) => p.dateKey === '2026-12-01')!;
  assert.equal(dec1Reader.activeUsers, 2);
  assert.equal(dec1Reader.readerSessions, 3);
  assert.equal(dec1Editorial.publications, 120);
  assert.equal(dec1Editorial.dataEntries, 40);

  const dec17Reader = readerSeries.find((p) => p.dateKey === '2026-12-17')!;
  assert.equal(dec17Reader.activeUsers, 12);
  assert.equal(dec17Reader.readerSessions, 22);
});

test('computeCountryDistribution, computeLanguageDistribution, computeLoyaltySegments, and computeGlobalKpis calculate exact figures', () => {
  const now = new Date(2026, 11, 17, 10, 0, 0).getTime();
  const visitorsDoc = sanitizeVisitorsDoc({
    entries: {
      'V-A001': { code: 'V-A001', country: 'VN', tz: 'Asia/Ho_Chi_Minh', lang: 'vi', visits: 1, firstSeenMs: now - 5_000, lastSeenMs: now - 5_000 },
      'V-B002': { code: 'V-B002', country: 'VN', tz: 'Asia/Ho_Chi_Minh', lang: 'vi', visits: 4, firstSeenMs: now - 100_000, lastSeenMs: now - 20_000 },
      'V-C003': { code: 'V-C003', country: 'FR', tz: 'Europe/Paris', lang: 'fr', visits: 9, firstSeenMs: now - 500_000, lastSeenMs: now - 30_000 },
      'V-D004': { code: 'V-D004', country: 'US', tz: 'America/New_York', lang: 'en', visits: 3, firstSeenMs: now - 200_000, lastSeenMs: now - 40_000 },
    },
  });
  const summaryDoc = sanitizeSummaryDoc({
    allTimeUniqueVisitors: 4,
    allTimeSessions: 17,
    countryCounts: { VN: 2, FR: 1, US: 1 },
    languageCounts: { vi: 2, fr: 1, en: 1 },
    dailyTraffic: { '2026-12-17': { users: 4, sessions: 6 } },
  });
  const presenceDoc = sanitizePresenceDoc({
    active: {
      'V-A001': { lastSeenMs: now - 15_000, country: 'VN', lang: 'vi' },
      'V-C003': { lastSeenMs: now - 45_000, country: 'FR', lang: 'fr' },
    },
  });

  const merged = mergeAnonymizedVisitors(visitorsDoc, null);
  assert.equal(merged.length, 4);

  const countries = computeCountryDistribution(summaryDoc, merged, 'vi');
  assert.equal(countries[0].countryCode, 'VN');
  assert.equal(countries[0].countryName, getCountryDisplayName('VN', 'vi'));
  assert.equal(countries[0].visitors, 2);
  assert.equal(countries[0].percent, 50);

  const langs = computeLanguageDistribution(summaryDoc, merged, 'vi');
  assert.equal(langs[0].langCode, 'vi');
  assert.equal(langs[0].percent, 50);

  const loyalty = computeLoyaltySegments(merged, 'vi');
  assert.equal(loyalty.find((s) => s.key === 'new_1')?.count, 1);
  assert.equal(loyalty.find((s) => s.key === 'regular_2_5')?.count, 2);
  assert.equal(loyalty.find((s) => s.key === 'loyal_gt_5')?.count, 1);
  assert.equal(loyalty.find((s) => s.key === 'regular_2_5')?.percent, 50);

  const bundle: GlobalAnalyticsBundle = {
    summary: summaryDoc,
    presence: presenceDoc,
    visitors: visitorsDoc,
  };
  const kpis = computeGlobalKpis({
    bundle,
    localVisitor: null,
    localAnalyticsMap: {},
    cloudAnalyticsRecords: [],
    lang: 'vi',
    nowMs: now,
  });

  assert.equal(kpis.liveOnlineCount, 2);
  assert.equal(kpis.allTimeUniqueVisitors, 4);
  assert.equal(kpis.allTimeSessions, 17);
  assert.equal(kpis.todaySessions, 6);
  assert.equal(kpis.distinctCountriesCount, 3);
  assert.equal(kpis.avgVisitsPerUser, 4.3); // 17 / 4 = 4.25 -> 4.3
});

test('filterAndSortVisitors searches by code, country name, timezone, and sorts accurately', () => {
  const rows: AnonymizedVisitorEntry[] = [
    { code: 'V-1001', country: 'VN', tz: 'Asia/Ho_Chi_Minh', lang: 'vi', visits: 3, firstSeenMs: 100, lastSeenMs: 500 },
    { code: 'V-84A2', country: 'FR', tz: 'Europe/Paris', lang: 'fr', visits: 11, firstSeenMs: 50, lastSeenMs: 900 },
    { code: 'V-3003', country: 'US', tz: 'America/New_York', lang: 'en', visits: 1, firstSeenMs: 300, lastSeenMs: 300 },
  ];

  const byVisitsDesc = filterAndSortVisitors(rows, { sortBy: 'visits', sortDir: 'desc' });
  assert.deepEqual(byVisitsDesc.map((r) => r.code), ['V-84A2', 'V-1001', 'V-3003']);

  const searchFrance = filterAndSortVisitors(rows, { search: 'Pháp', lang: 'vi' });
  assert.deepEqual(searchFrance.map((r) => r.code), ['V-84A2']);

  const searchCode = filterAndSortVisitors(rows, { search: '#V-3003', lang: 'vi' });
  assert.deepEqual(searchCode.map((r) => r.code), ['V-3003']);

  const toPrune = selectVisitorKeysToPrune(
    { 'V-1001': rows[0], 'V-84A2': rows[1], 'V-3003': rows[2] },
    2
  );
  assert.deepEqual(toPrune, ['V-3003']); // oldest lastSeenMs=300 pruned first
});

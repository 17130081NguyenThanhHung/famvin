import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAnalyticsEventToMap,
  buildLocalDateKey,
  buildRecentDateKeys,
  clampMetricCount,
  formatShortChartDate,
  isValidAnalyticsDateKey,
  mergeDailyAnalyticsSeries,
  pruneAnalyticsMap,
  sanitizeDailyAnalyticsRecord,
  summarizeAnalyticsSeries,
  type DailyAnalyticsRecord,
} from './admin-analytics';

test('isValidAnalyticsDateKey validates real YYYY-MM-DD calendar dates strictly', () => {
  assert.equal(isValidAnalyticsDateKey('2026-12-03'), true);
  assert.equal(isValidAnalyticsDateKey('2024-02-29'), true);
  assert.equal(isValidAnalyticsDateKey('2025-02-29'), false);
  assert.equal(isValidAnalyticsDateKey('2026-13-01'), false);
  assert.equal(isValidAnalyticsDateKey('2026-12-3'), false);
  assert.equal(isValidAnalyticsDateKey('../analytics'), false);
  assert.equal(isValidAnalyticsDateKey(null), false);
});

test('buildRecentDateKeys produces chronological sequences of 7, 14, and 30 calendar days', () => {
  const anchor = new Date(2026, 11, 3, 14, 30, 0); // Dec 3, 2026 local
  assert.equal(buildLocalDateKey(anchor), '2026-12-03');

  const keys7 = buildRecentDateKeys(7, anchor);
  assert.equal(keys7.length, 7);
  assert.equal(keys7[0], '2026-11-27');
  assert.equal(keys7[6], '2026-12-03');

  const keys14 = buildRecentDateKeys(14, anchor);
  assert.equal(keys14.length, 14);
  assert.equal(keys14[0], '2026-11-20');
  assert.equal(keys14[13], '2026-12-03');

  const keys30 = buildRecentDateKeys(30, anchor);
  assert.equal(keys30.length, 30);
  assert.equal(keys30[0], '2026-11-04');
  assert.equal(keys30[29], '2026-12-03');
});

test('formatShortChartDate formats chart axis ticks cleanly across locales', () => {
  assert.equal(formatShortChartDate('2026-12-03', 'vi'), '03/12');
  assert.equal(formatShortChartDate('2026-12-03', 'en'), 'Dec 3');
  assert.equal(formatShortChartDate('2026-02-14', 'fr'), 'fév 14');
  assert.equal(formatShortChartDate('2026-05-09', 'es'), 'may 9');
  assert.equal(formatShortChartDate('2026-09-27', 'it'), 'set 27');
});

test('clampMetricCount and sanitizeDailyAnalyticsRecord enforce Firestore integer bounds', () => {
  assert.equal(clampMetricCount(-5), 0);
  assert.equal(clampMetricCount(NaN), 0);
  assert.equal(clampMetricCount(12.9), 12);
  assert.equal(clampMetricCount(9_999_999), 1_000_000);

  assert.equal(sanitizeDailyAnalyticsRecord({ dateKey: 'bad-key' }), null);
  const clean = sanitizeDailyAnalyticsRecord({
    dateKey: '2026-12-03',
    activeUsers: 42.7,
    readerSessions: -2,
    dataEntries: 9,
    publications: 3,
  });
  assert.deepEqual(clean, {
    dateKey: '2026-12-03',
    activeUsers: 42,
    readerSessions: 0,
    dataEntries: 9,
    publications: 3,
    updatedAt: null,
  });
});

test('applyAnalyticsEventToMap tracks daily users, sessions, data entries, and publications accurately', () => {
  let map: Record<string, DailyAnalyticsRecord> = {};
  map = applyAnalyticsEventToMap(map, {
    kind: 'USER_ACTIVITY',
    dateKey: '2026-12-03',
    isNewDailyUser: true,
    isNewSession: true,
    nowIso: '2026-12-03T08:00:00.000Z',
  });
  map = applyAnalyticsEventToMap(map, {
    kind: 'USER_ACTIVITY',
    dateKey: '2026-12-03',
    isNewDailyUser: false,
    isNewSession: true,
    nowIso: '2026-12-03T09:00:00.000Z',
  });
  map = applyAnalyticsEventToMap(map, {
    kind: 'DATA_ENTRY',
    dateKey: '2026-12-03',
    nowIso: '2026-12-03T10:00:00.000Z',
  });
  map = applyAnalyticsEventToMap(map, {
    kind: 'DATA_ENTRY',
    dateKey: '2026-12-03',
    nowIso: '2026-12-03T10:05:00.000Z',
  });
  map = applyAnalyticsEventToMap(map, {
    kind: 'PUBLICATION',
    dateKey: '2026-12-03',
    nowIso: '2026-12-03T10:10:00.000Z',
  });

  assert.equal(map['2026-12-03'].activeUsers, 1);
  assert.equal(map['2026-12-03'].readerSessions, 2);
  assert.equal(map['2026-12-03'].dataEntries, 2);
  assert.equal(map['2026-12-03'].publications, 1);
});

test('mergeDailyAnalyticsSeries merges local and cloud metrics without double counting and summarizes accurately', () => {
  const dateKeys = buildRecentDateKeys(7, new Date(2026, 11, 3));
  const localRecords: Record<string, DailyAnalyticsRecord> = {
    '2026-12-02': {
      dateKey: '2026-12-02',
      activeUsers: 5,
      readerSessions: 7,
      dataEntries: 12,
      publications: 2,
    },
    '2026-12-03': {
      dateKey: '2026-12-03',
      activeUsers: 2,
      readerSessions: 3,
      dataEntries: 6,
      publications: 1,
    },
  };
  const cloudRecords: DailyAnalyticsRecord[] = [
    {
      dateKey: '2026-11-28',
      activeUsers: 10,
      readerSessions: 14,
      dataEntries: 4,
      publications: 1,
      updatedAt: '2026-11-28T18:00:00.000Z',
    },
    {
      dateKey: '2026-12-02',
      activeUsers: 18,
      readerSessions: 25,
      dataEntries: 10,
      publications: 3,
      updatedAt: '2026-12-02T20:00:00.000Z',
    },
  ];

  const series = mergeDailyAnalyticsSeries(dateKeys, localRecords, cloudRecords, 'en');
  assert.equal(series.length, 7);

  // 2026-12-02 should take max per metric (cloud activeUsers=18, local dataEntries=12, cloud publications=3)
  const dec2 = series.find((p) => p.dateKey === '2026-12-02');
  assert.ok(dec2);
  assert.equal(dec2.activeUsers, 18);
  assert.equal(dec2.readerSessions, 25);
  assert.equal(dec2.dataEntries, 12);
  assert.equal(dec2.publications, 3);
  assert.equal(dec2.shortLabel, 'Dec 2');

  // Empty days remain strictly 0 (no fabricated data)
  const nov27 = series.find((p) => p.dateKey === '2026-11-27');
  assert.ok(nov27);
  assert.equal(nov27.activeUsers, 0);
  assert.equal(nov27.dataEntries, 0);
  assert.equal(nov27.publications, 0);

  const summary = summarizeAnalyticsSeries(series);
  assert.equal(summary.totalActiveUsers, 30); // 10 + 18 + 2
  assert.equal(summary.totalReaderSessions, 42); // 14 + 25 + 3
  assert.equal(summary.totalDataEntries, 22); // 4 + 12 + 6
  assert.equal(summary.totalPublications, 5); // 1 + 3 + 1
  assert.equal(summary.activeDaysCount, 3);
  assert.deepEqual(summary.peakPublicationDay, { dateKey: '2026-12-02', count: 3 });
  assert.deepEqual(summary.peakActivityDay, { dateKey: '2026-12-02', count: 18 });
  // First 3 days sum = 10; last 4 days sum = 20 -> +100%
  assert.equal(summary.activityDeltaPercent, 100);
});

test('pruneAnalyticsMap drops invalid keys and keeps only the latest N days', () => {
  const input: Record<string, DailyAnalyticsRecord> = {
    '2026-11-01': { dateKey: '2026-11-01', activeUsers: 1, readerSessions: 1, dataEntries: 0, publications: 0 },
    '2026-11-02': { dateKey: '2026-11-02', activeUsers: 2, readerSessions: 2, dataEntries: 0, publications: 0 },
    '2026-11-03': { dateKey: '2026-11-03', activeUsers: 3, readerSessions: 3, dataEntries: 0, publications: 0 },
    'invalid': { dateKey: 'invalid', activeUsers: 9, readerSessions: 9, dataEntries: 9, publications: 9 },
  };
  const pruned = pruneAnalyticsMap(input, 2);
  assert.deepEqual(Object.keys(pruned), ['2026-11-02', '2026-11-03']);
});

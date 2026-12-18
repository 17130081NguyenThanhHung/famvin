import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCloudSyncDecision,
  formatLastSyncedTime,
  formatUserSyncMessage,
  isRuntimeLiturgicalCacheName,
  loadStoredSyncMeta,
  saveStoredSyncMeta,
  type UserDataSyncResult,
} from './user-data-sync';

test('evaluateCloudSyncDecision detects newer cloud version and marks updated', () => {
  const decision = evaluateCloudSyncDecision({
    serverResult: {
      status: 'ok',
      payload: { version: 5 },
      version: 5,
      updatedAtIso: '2026-12-03T10:15:00.000Z',
    },
    localVersion: 3,
    lastCloudUpdatedAtIso: '2026-12-02T09:00:00.000Z',
    forceRefresh: true,
  });

  assert.equal(decision.status, 'updated');
  assert.equal(decision.shouldApply, true);
  assert.equal(decision.nextVersion, 5);
  assert.equal(decision.cloudUpdatedAtIso, '2026-12-03T10:15:00.000Z');
});

test('evaluateCloudSyncDecision detects newer updatedAt even when version is equal', () => {
  const decision = evaluateCloudSyncDecision({
    serverResult: {
      status: 'ok',
      payload: { version: 4 },
      version: 4,
      updatedAtIso: '2026-12-03T11:00:00.000Z',
    },
    localVersion: 4,
    lastCloudUpdatedAtIso: '2026-12-03T08:00:00.000Z',
    forceRefresh: true,
  });

  assert.equal(decision.status, 'updated');
  assert.equal(decision.shouldApply, true);
  assert.equal(decision.nextVersion, 4);
});

test('evaluateCloudSyncDecision reports up_to_date when version and timestamp match', () => {
  const decision = evaluateCloudSyncDecision({
    serverResult: {
      status: 'ok',
      payload: { version: 4 },
      version: 4,
      updatedAtIso: '2026-12-03T08:00:00.000Z',
    },
    localVersion: 4,
    lastCloudUpdatedAtIso: '2026-12-03T08:00:00.000Z',
    forceRefresh: true,
  });

  assert.equal(decision.status, 'up_to_date');
  assert.equal(decision.shouldApply, true);
  assert.equal(decision.nextVersion, 4);
});

test('evaluateCloudSyncDecision honors cloud reset on manual forceRefresh', () => {
  const decision = evaluateCloudSyncDecision({
    serverResult: {
      status: 'ok',
      payload: { version: 1 },
      version: 1,
      updatedAtIso: '2026-12-03T12:00:00.000Z',
    },
    localVersion: 7,
    lastCloudUpdatedAtIso: '2026-12-01T12:00:00.000Z',
    forceRefresh: true,
  });

  assert.equal(decision.status, 'updated');
  assert.equal(decision.shouldApply, true);
  assert.equal(decision.nextVersion, 1);
});

test('evaluateCloudSyncDecision handles offline, empty, and error states safely', () => {
  const offline = evaluateCloudSyncDecision({
    serverResult: { status: 'offline' },
    localVersion: 3,
    lastCloudUpdatedAtIso: '2026-12-02T09:00:00.000Z',
  });
  assert.equal(offline.status, 'offline');
  assert.equal(offline.shouldApply, false);
  assert.equal(offline.nextVersion, 3);

  const empty = evaluateCloudSyncDecision({
    serverResult: { status: 'empty' },
    localVersion: 1,
    lastCloudUpdatedAtIso: null,
  });
  assert.equal(empty.status, 'up_to_date');
  assert.equal(empty.shouldApply, false);

  const notModified = evaluateCloudSyncDecision({
    serverResult: {
      status: 'not_modified',
      version: 4,
      updatedAtIso: '2026-12-03T08:00:00.000Z',
    },
    localVersion: 4,
    lastCloudUpdatedAtIso: '2026-12-03T08:00:00.000Z',
    forceRefresh: false,
  });
  assert.equal(notModified.status, 'up_to_date');
  assert.equal(notModified.shouldApply, false);
  assert.equal(notModified.nextVersion, 4);
  assert.equal(notModified.cloudUpdatedAtIso, '2026-12-03T08:00:00.000Z');

  const err = evaluateCloudSyncDecision({
    serverResult: { status: 'error', errorMessage: 'Timeout' },
    localVersion: 2,
    lastCloudUpdatedAtIso: null,
  });
  assert.equal(err.status, 'error');
  assert.equal(err.shouldApply, false);
  assert.equal(err.errorMessage, 'Timeout');
});

test('formatUserSyncMessage produces localized copy across all 5 languages', () => {
  const baseResult: UserDataSyncResult = {
    status: 'updated',
    previousVersion: 2,
    currentVersion: 5,
    cloudUpdatedAtIso: '2026-12-03T10:30:00.000Z',
    syncedAtIso: '2026-12-03T10:31:00.000Z',
    cachedDays: 7,
    appUpdateReady: true,
  };

  const viMsg = formatUserSyncMessage(baseResult, 'vi');
  assert.match(viMsg, /v5/);
  assert.match(viMsg, /phiên bản ứng dụng mới/i);

  const enMsg = formatUserSyncMessage(baseResult, 'en');
  assert.match(enMsg, /Updated to the latest liturgical data \(v5\)/);
  assert.match(enMsg, /newer app version is ready/i);

  const frMsg = formatUserSyncMessage({ ...baseResult, status: 'up_to_date', appUpdateReady: false }, 'fr');
  assert.match(frMsg, /déjà à jour \(v5\)/);

  const esMsg = formatUserSyncMessage({ ...baseResult, status: 'offline', appUpdateReady: false }, 'es');
  assert.match(esMsg, /Sin conexión/i);

  const itMsg = formatUserSyncMessage({ ...baseResult, status: 'updated', appUpdateReady: false }, 'it');
  assert.match(itMsg, /Dati liturgici aggiornati \(v5\)/);
});

test('stored sync metadata round-trips and recovers from corrupted storage', () => {
  const backing = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => backing.get(k) ?? null,
    setItem: (k: string, v: string) => {
      backing.set(k, v);
    },
  };

  assert.deepEqual(loadStoredSyncMeta(mockStorage), {
    lastSyncedAtIso: null,
    lastCloudUpdatedAtIso: null,
    lastSyncedVersion: null,
  });

  saveStoredSyncMeta(
    {
      lastSyncedAtIso: '2026-12-03T10:35:00.000Z',
      lastCloudUpdatedAtIso: '2026-12-03T10:30:00.000Z',
      lastSyncedVersion: 6,
    },
    mockStorage
  );

  assert.deepEqual(loadStoredSyncMeta(mockStorage), {
    lastSyncedAtIso: '2026-12-03T10:35:00.000Z',
    lastCloudUpdatedAtIso: '2026-12-03T10:30:00.000Z',
    lastSyncedVersion: 6,
  });

  backing.set('vincentian_user_data_sync_meta_v1', '{broken-json');
  assert.equal(loadStoredSyncMeta(mockStorage).lastSyncedAtIso, null);
  assert.match(formatLastSyncedTime(null, 'vi'), /Chưa đồng bộ/i);
  assert.match(formatLastSyncedTime(null, 'en'), /Not synced/i);
});

test('isRuntimeLiturgicalCacheName matches legacy and build-ID-versioned runtime caches while preserving font caches', () => {
  assert.equal(isRuntimeLiturgicalCacheName('kpv-book-json-cache'), true);
  assert.equal(isRuntimeLiturgicalCacheName('kpv-book-json-cache-202612180005-abc1234'), true);
  assert.equal(isRuntimeLiturgicalCacheName('kpv-book-en-json-cache'), true);
  assert.equal(isRuntimeLiturgicalCacheName('kpv-book-en-json-cache-202612180005-abc1234'), true);
  assert.equal(isRuntimeLiturgicalCacheName('vincentian-missal-json-cache-202612180005'), true);
  assert.equal(isRuntimeLiturgicalCacheName('lectionary-json-cache'), true);
  assert.equal(isRuntimeLiturgicalCacheName('lectionary-json-cache-202612180005'), true);
  assert.equal(isRuntimeLiturgicalCacheName('app-bundles-network-first'), true);
  assert.equal(isRuntimeLiturgicalCacheName('app-bundles-network-first-202612180005'), true);
  assert.equal(isRuntimeLiturgicalCacheName('vincentian-html-network-first-v2'), true);
  assert.equal(isRuntimeLiturgicalCacheName('vincentian-html-network-first-v3'), true);

  // Font caches must never be purged by runtime liturgical cache cleanup
  assert.equal(isRuntimeLiturgicalCacheName('google-fonts-cache'), false);
  assert.equal(isRuntimeLiturgicalCacheName('gstatic-fonts-cache'), false);
});

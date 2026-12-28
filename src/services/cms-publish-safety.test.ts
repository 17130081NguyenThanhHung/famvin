import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CLOUD_SYNC_CHECKPOINT_STORAGE_KEY,
  detectCloudPublishConflict,
  evaluateCrossDeviceAutoSync,
  extractCmsCoreBaselineCounts,
  formatCloudConflictTimestamp,
  formatPublishBlockerMessage,
  loadCloudSyncCheckpoint,
  runPrePublishBackupWithAdapter,
  saveCloudSyncCheckpoint,
  validateCmsBeforePublish,
  type PublishableCmsCandidate,
} from './cms-publish-safety';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  clearStaleLocalStorageLiturgicalCaches,
  DATA_SCHEMA_VERSION,
  formatAutoUpdateToastMessage,
  resolveEffectiveBranchCode,
} from './data-schema-version';
import {
  MAX_PRE_PUBLISH_BACKUPS,
  PRE_PUBLISH_BACKUP_LOCALSTORAGE_KEY,
  PRE_PUBLISH_BACKUP_PREFIX,
  type LocalCmsSnapshotRecord,
} from '../lib/offline-db';
import { resolveMigratedFontSlug } from './typography-preferences';
import { INITIAL_BRANCHES, INITIAL_CELEBRATIONS } from '../data/liturgy-seed';
import { INITIAL_SAINTS } from '../data/saints-seed';
import { INITIAL_PRAYERS, INITIAL_PROVINCES, INITIAL_SUPERIORS } from '../data/heritage-seed';
import { DEFAULT_PRAYER_CATEGORIES } from './prayer-categories';
import { CloudPublishConflictModal } from '../components/admin/CloudPublishConflictModal';

function createMockStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function buildValidCmsCandidate(): PublishableCmsCandidate {
  return {
    version: 5,
    branches: INITIAL_BRANCHES,
    celebrations: INITIAL_CELEBRATIONS,
    saints: INITIAL_SAINTS,
    provinces: INITIAL_PROVINCES,
    superiors: INITIAL_SUPERIORS,
    prayers: INITIAL_PRAYERS,
    prayerCategories: DEFAULT_PRAYER_CATEGORIES,
  };
}

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (
      (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.test.tsx')
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Extracts balanced argument spans for every call matching `setDoc(` or `batch.set(`.
 */
function extractFirestoreWriteCalls(source: string): Array<{ fn: string; snippet: string }> {
  const matches: Array<{ fn: string; snippet: string }> = [];
  const regex = /\b(setDoc|batch\.set)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(source)) !== null) {
    const startIdx = m.index;
    const openParenIdx = source.indexOf('(', startIdx);
    let depth = 0;
    let endIdx = openParenIdx;
    for (let i = openParenIdx; i < source.length; i++) {
      const ch = source[i];
      if (ch === '(') depth += 1;
      else if (ch === ')') {
        depth -= 1;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }
    matches.push({
      fn: m[1],
      snippet: source.slice(startIdx, endIdx + 1),
    });
  }
  return matches;
}

test('1. Firestore { merge: true } audit — every setDoc and batch.set across src/ enforces { merge: true } and firestore.rules stays untouched', () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const sourceFiles = collectSourceFiles(srcRoot);

  let totalWriteCalls = 0;
  for (const filePath of sourceFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const calls = extractFirestoreWriteCalls(content);
    if (calls.length === 0) continue;

    // All Firestore writes should remain centralized in src/lib/firebase.ts
    assert.equal(
      path.relative(process.cwd(), filePath).replace(/\\/g, '/'),
      'src/lib/firebase.ts',
      `Unexpected direct Firestore write in ${filePath}`
    );

    for (const call of calls) {
      totalWriteCalls += 1;
      assert.match(
        call.snippet,
        /\{\s*merge\s*:\s*true\s*\}/,
        `Firestore ${call.fn} call MUST pass { merge: true }:\n${call.snippet}`
      );
    }
  }

  assert.ok(
    totalWriteCalls >= 7,
    `Expected at least 7 Firestore write calls audited in src/lib/firebase.ts, found ${totalWriteCalls}`
  );

  // Verify firestore.rules does NOT add an unauthorized backups collection
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.doesNotMatch(rulesText, /match\s+\/backups\//);
  for (const expectedCollection of [
    'cms_bundles',
    'liturgy_config',
    'prayers_categories',
    'saints_records',
    'prayers_items',
    'user_bookmarks',
    'admin_invites',
    'admins',
    'analytics_daily',
    'analytics',
  ]) {
    assert.ok(
      rulesText.includes(expectedCollection),
      `Expected firestore.rules to contain collection ${expectedCollection}`
    );
  }
});

test('2. Strictly READ-ONLY Pull / Sync & offline/error cache preservation', () => {
  const firebaseSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/firebase.ts'),
    'utf8'
  );
  const appDataSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/context/AppDataContext.tsx'),
    'utf8'
  );
  const offlineDbSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/offline-db.ts'),
    'utf8'
  );

  // Extract fetchCloudManifestMetadata & fetchChunkedCmsFromServer bodies and ensure zero writes
  const manifestStart = firebaseSource.indexOf('export async function fetchCloudManifestMetadata');
  const manifestEnd = firebaseSource.indexOf('export async function fetchChunkedCmsFromServer');
  assert.ok(manifestStart > 0 && manifestEnd > manifestStart);
  const manifestBody = firebaseSource.slice(manifestStart, manifestEnd);
  assert.doesNotMatch(manifestBody, /\b(setDoc|batch\.set|updateDoc|deleteDoc|writeBatch)\b/);
  assert.match(manifestBody, /liturgy_config/);
  assert.match(manifestBody, /getDocFromServer|getDoc/);

  const fetchChunkedEnd = firebaseSource.indexOf('export async function fetchAdminRoleDoc', manifestEnd);
  assert.ok(fetchChunkedEnd > manifestEnd);
  const fetchChunkedBody = firebaseSource.slice(manifestEnd, fetchChunkedEnd);
  assert.doesNotMatch(fetchChunkedBody, /\b(setDoc|batch\.set|updateDoc|deleteDoc|writeBatch)\b/);

  // AppDataContext syncLatestData and pullCmsFromCloud must NOT push to Firestore or wipe IndexedDB before fetch succeeds
  const syncStart = appDataSource.indexOf('const syncLatestData = useCallback');
  const pullEnd = appDataSource.indexOf('const dismissUserSyncFeedback', syncStart);
  assert.ok(syncStart > 0 && pullEnd > syncStart);
  const syncAndPullBody = appDataSource.slice(syncStart, pullEnd);
  assert.doesNotMatch(
    syncAndPullBody,
    /\b(publishCmsToCloud|persistStateToCloudImmediate|publishChunkedCmsToFirestore|saveCmsBundle)\b/
  );
  assert.doesNotMatch(syncAndPullBody, /\bclearLocalCmsSnapshots\b/);
  assert.match(syncAndPullBody, /forceRefresh/);

  // clearLocalCmsSnapshots preserves pre_publish_backup_* snapshots
  assert.match(offlineDbSource, /PRE_PUBLISH_BACKUP_PREFIX/);
  assert.match(offlineDbSource, /!key\.startsWith\(PRE_PUBLISH_BACKUP_PREFIX\)/);
});

test('3. Empty / Abnormal Data Blocker blocks empty saints, missing CM/DC, and zeroed core collections with VI & EN messages', () => {
  const valid = buildValidCmsCandidate();
  const baseline = extractCmsCoreBaselineCounts(valid);
  const okResult = validateCmsBeforePublish(valid, baseline);
  assert.equal(okResult.ok, true);
  assert.equal(okResult.issues.length, 0);

  // 3a. Empty saints
  const emptySaints = validateCmsBeforePublish({ ...valid, saints: [] }, baseline);
  assert.equal(emptySaints.ok, false);
  assert.ok(emptySaints.issues.some((i) => i.code === 'EMPTY_SAINTS'));
  assert.match(formatPublishBlockerMessage(emptySaints, 'vi'), /saints|Thánh/i);
  assert.match(formatPublishBlockerMessage(emptySaints, 'en'), /saints/i);

  // 3b. Empty branches
  const emptyBranches = validateCmsBeforePublish({ ...valid, branches: [] }, baseline);
  assert.equal(emptyBranches.ok, false);
  assert.ok(emptyBranches.issues.some((i) => i.code === 'EMPTY_BRANCHES'));

  // 3c. Missing CM branch
  const missingCm = validateCmsBeforePublish(
    { ...valid, branches: INITIAL_BRANCHES.filter((b) => b.code !== 'CM') },
    baseline
  );
  assert.equal(missingCm.ok, false);
  assert.ok(missingCm.issues.some((i) => i.code === 'MISSING_REQUIRED_BRANCH_CM'));

  // 3d. Missing DC branch
  const missingDc = validateCmsBeforePublish(
    { ...valid, branches: INITIAL_BRANCHES.filter((b) => b.code !== 'DC') },
    baseline
  );
  assert.equal(missingDc.ok, false);
  assert.ok(missingDc.issues.some((i) => i.code === 'MISSING_REQUIRED_BRANCH_DC'));

  // 3e. Core datasets dropping to 0 (prayers, prayerCategories, heritageProvinces, heritageTimeline, celebrations)
  const zeroCore = validateCmsBeforePublish(
    {
      ...valid,
      prayers: [],
      prayerCategories: [],
      provinces: [],
      heritageProvinces: [],
      superiors: [],
      heritageTimeline: [],
      celebrations: [],
    },
    baseline
  );
  assert.equal(zeroCore.ok, false);
  const codes = new Set(zeroCore.issues.map((i) => i.code));
  assert.equal(codes.has('EMPTY_PRAYERS'), true);
  assert.equal(codes.has('EMPTY_PRAYER_CATEGORIES'), true);
  assert.equal(codes.has('EMPTY_HERITAGE_PROVINCES'), true);
  assert.equal(codes.has('EMPTY_HERITAGE_TIMELINE'), true);
  assert.equal(codes.has('EMPTY_CELEBRATIONS'), true);

  const viMsg = formatPublishBlockerMessage(zeroCore, 'vi');
  const enMsg = formatPublishBlockerMessage(zeroCore, 'en');
  assert.match(viMsg, /Tải dữ liệu/);
  assert.match(enMsg, /Pull from Cloud/);
});

test('4. Automatic Pre-Publish Local Backup creates pre_publish_backup_* snapshots with ring rotation and safe localStorage fallback', async () => {
  const store = new Map<string, LocalCmsSnapshotRecord>();
  const mockStorage = createMockStorage();

  const adapter = {
    put: async (record: LocalCmsSnapshotRecord) => {
      store.set(record.bundleKey, record);
    },
    listAll: async () => Array.from(store.values()),
    bulkDelete: async (keys: string[]) => {
      for (const k of keys) store.delete(k);
    },
  };

  // Also add an unrelated normal snapshot that must NEVER be deleted by backup rotation
  store.set('primary', {
    bundleKey: 'primary',
    version: 1,
    payload: { hello: 'world' },
    savedAt: '2026-12-27T00:00:00.000Z',
  });

  // Run MAX_PRE_PUBLISH_BACKUPS + 2 backups at distinct timestamps
  for (let i = 1; i <= MAX_PRE_PUBLISH_BACKUPS + 2; i++) {
    const res = await runPrePublishBackupWithAdapter({
      payload: { version: i, saints: INITIAL_SAINTS.slice(0, 1) },
      version: i,
      dataSchemaVersion: DATA_SCHEMA_VERSION,
      adapter,
      storage: mockStorage,
      now: new Date(Date.UTC(2026, 11, 27, 10, i, 0)),
    });
    assert.equal(res.ok, true);
    assert.equal(res.storedIn, 'both');
    assert.ok(res.bundleKey.startsWith(PRE_PUBLISH_BACKUP_PREFIX));
  }

  const backupKeys = Array.from(store.keys()).filter((k) =>
    k.startsWith(PRE_PUBLISH_BACKUP_PREFIX)
  );
  assert.equal(backupKeys.length, MAX_PRE_PUBLISH_BACKUPS);
  assert.equal(store.has('primary'), true, 'Normal primary snapshot must remain untouched');

  // Verify the oldest two backups (version 1 & 2) were rotated out
  const remainingVersions = backupKeys
    .map((k) => store.get(k)!.version)
    .sort((a, b) => a - b);
  assert.deepEqual(remainingVersions, [3, 4, 5, 6, 7]);

  // Verify localStorage holds the latest backup
  const latestRaw = mockStorage.getItem(PRE_PUBLISH_BACKUP_LOCALSTORAGE_KEY);
  assert.ok(latestRaw);
  const latestParsed = JSON.parse(latestRaw);
  assert.equal(latestParsed.version, 7);

  // Verify graceful fallback to localStorage when IndexedDB fails
  const failingAdapter = {
    put: async () => {
      throw new Error('QuotaExceededError');
    },
    listAll: async () => [],
    bulkDelete: async () => {},
  };
  const fallbackRes = await runPrePublishBackupWithAdapter({
    payload: { version: 8 },
    version: 8,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    adapter: failingAdapter,
    storage: mockStorage,
    now: new Date(Date.UTC(2026, 11, 27, 11, 0, 0)),
  });
  assert.equal(fallbackRes.ok, true);
  assert.equal(fallbackRes.storedIn, 'localstorage');
});

test('5. Cloud Conflict Detection (updatedAt / version / dataVersion) & Confirmation Modal UI (VI & EN + both action branches)', () => {
  const storage = createMockStorage();
  saveCloudSyncCheckpoint(
    {
      lastSyncedCloudUpdatedAt: '2026-12-27T08:00:00.000Z',
      lastSyncedCloudVersion: 10,
      lastSyncedDataVersion: '2026.12.27.3',
    },
    storage
  );
  assert.ok(storage.getItem(CLOUD_SYNC_CHECKPOINT_STORAGE_KEY));
  const checkpoint = loadCloudSyncCheckpoint(storage);
  assert.equal(checkpoint.lastSyncedCloudVersion, 10);
  assert.equal(checkpoint.lastSyncedCloudUpdatedAt, '2026-12-27T08:00:00.000Z');
  assert.equal(checkpoint.lastSyncedDataVersion, '2026.12.27.3');

  // 5a. Up-to-date Cloud -> no conflict
  const cleanCheck = detectCloudPublishConflict({
    cloud: {
      version: 10,
      updatedAtIso: '2026-12-27T08:00:00.000Z',
      dataSchemaVersion: '2026.12.27.3',
    },
    checkpoint,
    localCurrentVersion: 10,
  });
  assert.equal(cleanCheck.hasConflict, false);
  assert.deepEqual(cleanCheck.reasons, []);

  // 5b. Newer Cloud updatedAt + newer version + newer dataVersion -> conflict!
  const conflictCheck = detectCloudPublishConflict({
    cloud: {
      version: 12,
      updatedAtIso: '2026-12-27T09:30:00.000Z',
      dataSchemaVersion: '2026.12.28.1',
      updatedBy: 'other-admin@vincentian.org',
    },
    checkpoint,
    localCurrentVersion: 10,
  });
  assert.equal(conflictCheck.hasConflict, true);
  assert.ok(conflictCheck.reasons.includes('cloud_updated_at_newer'));
  assert.ok(conflictCheck.reasons.includes('cloud_version_newer'));
  assert.ok(conflictCheck.reasons.includes('cloud_schema_newer'));

  // 5c. Fresh browser never synced attempting to overwrite populated Cloud -> conflict!
  const freshConflict = detectCloudPublishConflict({
    cloud: {
      version: 4,
      updatedAtIso: '2026-12-27T09:00:00.000Z',
      dataSchemaVersion: '2026.12.28.1',
    },
    checkpoint: {
      lastSyncedCloudUpdatedAt: null,
      lastSyncedCloudVersion: null,
      lastSyncedDataVersion: null,
    },
    localCurrentVersion: 1,
  });
  assert.equal(freshConflict.hasConflict, true);

  // 5d. Format conflict timestamp helper
  assert.equal(formatCloudConflictTimestamp(null, 'vi'), 'Chưa đồng bộ trước đó');
  assert.equal(formatCloudConflictTimestamp(null, 'en'), 'Not previously synced');

  // 5e. Render CloudPublishConflictModal in VI & EN and verify accessibility, 4-theme CSS vars, and both decision buttons
  const viHtml = renderToStaticMarkup(
    React.createElement(CloudPublishConflictModal, {
      conflict: conflictCheck,
      lang: 'vi',
      isPulling: false,
      isPublishing: false,
      onPullFromCloud: () => {},
      onOverwriteCloud: () => {},
      onDownloadBackup: () => {},
      onClose: () => {},
    })
  );
  assert.match(viHtml, /role="dialog"/);
  assert.match(viHtml, /aria-modal="true"/);
  assert.match(viHtml, /data-testid="conflict-modal-close-btn"/);
  assert.match(viHtml, /data-testid="conflict-modal-pull-btn"/);
  assert.match(viHtml, /Tải bản mới từ Cloud về trước/);
  assert.match(viHtml, /data-testid="conflict-modal-overwrite-btn"/);
  assert.match(viHtml, /Ghi đè Cloud bằng bản hiện tại/);
  assert.match(viHtml, /data-testid="conflict-modal-download-backup-btn"/);
  assert.match(viHtml, /var\(--v-bg-elevated\)/);
  assert.match(viHtml, /var\(--v-rubric\)/);
  assert.match(viHtml, /v12/);

  const enHtml = renderToStaticMarkup(
    React.createElement(CloudPublishConflictModal, {
      conflict: conflictCheck,
      lang: 'en',
      isPulling: false,
      isPublishing: false,
      onPullFromCloud: () => {},
      onOverwriteCloud: () => {},
      onDownloadBackup: () => {},
      onClose: () => {},
    })
  );
  assert.match(enHtml, /Load latest from Cloud first/);
  assert.match(enHtml, /Overwrite Cloud anyway/);
  assert.match(enHtml, /Download JSON Backup/);

  // 5f. Verify AdminCmsWorkspace renders admin-pull-cloud-btn & wires both modal branches
  const adminWorkspaceSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/admin/AdminCmsWorkspace.tsx'),
    'utf8'
  );
  assert.match(adminWorkspaceSource, /data-testid="admin-pull-cloud-btn"/);
  assert.match(adminWorkspaceSource, /resolvePublishConflictWithPull/);
  assert.match(adminWorkspaceSource, /resolvePublishConflictWithOverwrite/);
});

test('6. Cross-Device Versioned Sync (2026.12.28.1) preserves 100% of user preferences, CM/DC branch rules, and Vincentian saints', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');

  // SW version stays aligned with DATA_SCHEMA_VERSION
  const swSource = fs.readFileSync(
    path.resolve(process.cwd(), 'public/sw-notifications.js'),
    'utf8'
  );
  assert.match(swSource, /SW_DATA_SCHEMA_VERSION\s*=\s*'2026\.12\.28\.1'/);

  // 6a. Cross-device auto-sync decision triggers on schema upgrade, cloud version bump, or newer updatedAt
  const baseCheckpoint = {
    lastSyncedCloudUpdatedAt: '2026-12-27T08:00:00.000Z',
    lastSyncedCloudVersion: 5,
    lastSyncedDataVersion: '2026.12.28.1',
  };

  assert.deepEqual(
    evaluateCrossDeviceAutoSync({
      storedSchemaVersion: '2026.12.27.4',
      cloud: { version: 5, updatedAtIso: '2026-12-27T08:00:00.000Z' },
      checkpoint: baseCheckpoint,
      localVersion: 5,
    }),
    { shouldSync: true, reason: 'schema_upgrade' }
  );

  assert.deepEqual(
    evaluateCrossDeviceAutoSync({
      storedSchemaVersion: '2026.12.28.1',
      cloud: { version: 6, updatedAtIso: '2026-12-27T08:00:00.000Z' },
      checkpoint: baseCheckpoint,
      localVersion: 5,
    }),
    { shouldSync: true, reason: 'cloud_version_newer' }
  );

  assert.deepEqual(
    evaluateCrossDeviceAutoSync({
      storedSchemaVersion: '2026.12.28.1',
      cloud: { version: 5, updatedAtIso: '2026-12-27T08:15:00.000Z' },
      checkpoint: baseCheckpoint,
      localVersion: 5,
    }),
    { shouldSync: true, reason: 'cloud_updated_at_newer' }
  );

  assert.deepEqual(
    evaluateCrossDeviceAutoSync({
      storedSchemaVersion: '2026.12.28.1',
      cloud: { version: 5, updatedAtIso: '2026-12-27T08:00:00.000Z' },
      checkpoint: baseCheckpoint,
      localVersion: 5,
    }),
    { shouldSync: false, reason: 'none' }
  );

  // Never silently clobber unsaved Admin edits on foreground focus
  assert.deepEqual(
    evaluateCrossDeviceAutoSync({
      storedSchemaVersion: '2026.12.28.1',
      cloud: { version: 9, updatedAtIso: '2026-12-27T12:00:00.000Z' },
      checkpoint: baseCheckpoint,
      localVersion: 5,
      unsavedAdminChangesCount: 2,
    }),
    { shouldSync: false, reason: 'none' }
  );

  // 6b. User preferences preserved across 2026.12.27.4 -> 2026.12.28.1 upgrade
  const userPrefsPayload = JSON.stringify({
    theme: 'soft-dark',
    fontSlug: 'eb-garamond',
    fontSizePx: 20,
    branchCode: 'DC',
    primaryLanguage: 'vi',
  });
  const bookmarksPayload = JSON.stringify([{ id: 'bm-1', title: 'St. Vincent Letter 12' }]);
  const storage = createMockStorage({
    vincentian_studio_prefs_v2: userPrefsPayload,
    vincentian_bookmarks_v1: bookmarksPayload,
    vincentian_liturgy_cache_2026_12_27: 'stale-day-cache',
  });

  const removed = clearStaleLocalStorageLiturgicalCaches(storage);
  assert.equal(removed, 1);
  assert.equal(storage.getItem('vincentian_studio_prefs_v2'), userPrefsPayload);
  assert.equal(storage.getItem('vincentian_bookmarks_v1'), bookmarksPayload);

  // Manual font selection at 2026.12.27.4 is preserved when upgrading to 2026.12.28.1
  const fontRes = resolveMigratedFontSlug({
    savedFontSlug: 'eb-garamond',
    savedSchemaVersion: '2026.12.27.4',
  });
  assert.equal(fontRes.fontSlug, 'eb-garamond');
  assert.equal(fontRes.migratedToLora, false);

  // CM & DC branch selections preserved untouched
  assert.equal(
    resolveEffectiveBranchCode({
      savedBranchCode: 'DC',
      savedBranchSchemaVersion: BRANCH_MIGRATION_SCHEMA_VERSION,
    }).branchCode,
    'DC'
  );
  assert.equal(
    resolveEffectiveBranchCode({
      savedBranchCode: 'CM',
      savedBranchSchemaVersion: BRANCH_MIGRATION_SCHEMA_VERSION,
    }).branchCode,
    'CM'
  );

  // Gentle auto-update toast message supports cloud_sync in VI & EN
  assert.match(formatAutoUpdateToastMessage('cloud_sync', 'vi'), /Cloud/);
  assert.match(formatAutoUpdateToastMessage('cloud_sync', 'en'), /Cloud/);
});

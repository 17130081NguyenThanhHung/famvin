import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildCacheBustedUrl,
  collectStaticFilesToPrefetch,
  compareStaticVersionManifest,
  DEFAULT_STATIC_SYNC_TIMEOUT_MS,
  fetchStaticVersionManifest,
  loadStoredStaticVersionMeta,
  prefetchStaticJsonBundle,
  saveStoredStaticVersionMeta,
  STATIC_VERSION_MANIFEST_PATH,
  STATIC_VERSION_STORAGE_KEY,
  type StaticDataVersionManifest,
} from './static-data-sync';
import {
  formatUserSyncMessage,
  isRuntimeLiturgicalCacheName,
  type UserDataSyncResult,
} from './user-data-sync';
import { formatAutoUpdateToastMessage } from './data-schema-version';
import { bumpStaticDataVersionManifest } from '../../scripts/sync-liturgy-all.mjs';

const ROOT_DIR = process.cwd();

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
  };
}

test('1. public/data/version.json exists and has valid { version, updatedAt, files } schema', () => {
  const manifestPath = path.resolve(ROOT_DIR, 'public/data/version.json');
  assert.equal(fs.existsSync(manifestPath), true, 'public/data/version.json must exist');

  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as StaticDataVersionManifest;
  assert.match(raw.version, /^\d{4}\.\d{2}\.\d{2}\.\d+$/);
  assert.ok(!Number.isNaN(Date.parse(raw.updatedAt)), 'updatedAt must be a valid ISO timestamp');
  assert.ok(raw.files && typeof raw.files === 'object');

  for (const lang of ['vi', 'en', 'fr', 'es', 'it']) {
    assert.equal(raw.files.massReadings?.[lang], `/data/mass-readings/${lang}.json`);
    assert.equal(raw.files.liturgyHours?.[lang], `/data/liturgy-hours/${lang}.json`);
  }
  assert.equal(raw.files.globalPresence, '/data/global-presence.json');
});

test('2. static-data-sync.ts has ZERO Firebase/Firestore imports and exports expected constants', () => {
  const src = fs.readFileSync(
    path.resolve(ROOT_DIR, 'src/services/static-data-sync.ts'),
    'utf8'
  );
  assert.doesNotMatch(src, /from\s+['"](?:firebase|.*\/firebase)['"]/);
  assert.doesNotMatch(src, /\bfirestore\b/i);
  assert.equal(STATIC_VERSION_MANIFEST_PATH, '/data/version.json');
  assert.equal(STATIC_VERSION_STORAGE_KEY, 'vincentian_static_data_version_v1');
  assert.equal(DEFAULT_STATIC_SYNC_TIMEOUT_MS, 8_000);
});

test('3. buildCacheBustedUrl handles clean paths and URLs with existing query strings', () => {
  assert.equal(
    buildCacheBustedUrl('/data/version.json', 1735623000000),
    '/data/version.json?t=1735623000000'
  );
  assert.equal(
    buildCacheBustedUrl('/data/mass-readings/vi.json?lang=vi', 1735623000000),
    '/data/mass-readings/vi.json?lang=vi&t=1735623000000'
  );
});

test('4. fetchStaticVersionManifest handles ok, offline, timeout abort, and HTTP/malformed errors cleanly', async () => {
  const sampleManifest: StaticDataVersionManifest = {
    version: '2026.12.31.2',
    updatedAt: '2026-12-31T06:00:00.000Z',
    files: {
      massReadings: { vi: '/data/mass-readings/vi.json', en: '/data/mass-readings/en.json' },
      liturgyHours: { vi: '/data/liturgy-hours/vi.json', en: '/data/liturgy-hours/en.json' },
      globalPresence: '/data/global-presence.json',
    },
  };

  // 4a. OK response verifies cache-busting query, cache: no-store, and Cache-Control header
  let capturedUrl = '';
  let capturedInit: RequestInit | undefined;
  const okResult = await fetchStaticVersionManifest({
    timeoutMs: 1_000,
    fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = typeof input === 'string' ? input : input.toString();
      capturedInit = init;
      return new Response(JSON.stringify(sampleManifest), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch,
  });

  assert.equal(okResult.status, 'ok');
  if (okResult.status === 'ok') {
    assert.equal(okResult.manifest.version, '2026.12.31.2');
    assert.equal(okResult.manifest.updatedAt, '2026-12-31T06:00:00.000Z');
  }
  assert.match(capturedUrl, /^\/data\/version\.json\?t=\d+$/);
  assert.equal(capturedInit?.cache, 'no-store');
  assert.equal((capturedInit?.headers as Record<string, string>)?.['Cache-Control'], 'no-cache');

  // 4b. Offline detection via navigator.onLine === false
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { onLine: false },
    });
    let fetchCalled = false;
    const offlineResult = await fetchStaticVersionManifest({
      fetchImpl: (async () => {
        fetchCalled = true;
        return new Response('{}', { status: 200 });
      }) as typeof fetch,
    });
    assert.deepEqual(offlineResult, { status: 'offline' });
    assert.equal(fetchCalled, false);
  } finally {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
    } else {
      delete (globalThis as { navigator?: unknown }).navigator;
    }
  }

  // 4c. Timeout abort (uses short timeoutMs to test AbortController cleanly)
  const timeoutResult = await fetchStaticVersionManifest({
    timeoutMs: 25,
    fetchImpl: ((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const abortErr = new Error('The operation was aborted.');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });
    }) as typeof fetch,
  });
  assert.equal(timeoutResult.status, 'error');
  if (timeoutResult.status === 'error') {
    assert.match(timeoutResult.errorMessage, /timed out/i);
    assert.doesNotMatch(timeoutResult.errorMessage, /firestore/i);
  }

  // 4d. HTTP 500 error & invalid JSON manifest
  const httpErrResult = await fetchStaticVersionManifest({
    fetchImpl: (async () => new Response('Server error', { status: 500 })) as typeof fetch,
  });
  assert.equal(httpErrResult.status, 'error');
  if (httpErrResult.status === 'error') {
    assert.match(httpErrResult.errorMessage, /500/);
    assert.doesNotMatch(httpErrResult.errorMessage, /firestore/i);
  }

  const malformedResult = await fetchStaticVersionManifest({
    fetchImpl: (async () =>
      new Response(JSON.stringify({ version: '' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch,
  });
  assert.equal(malformedResult.status, 'error');
});

test('5. compareStaticVersionManifest & storage round-trip detect initial, unchanged, version bump, and updatedAt bump', () => {
  const remote: StaticDataVersionManifest = {
    version: '2026.12.31.2',
    updatedAt: '2026-12-31T06:00:00.000Z',
    files: {},
  };

  assert.deepEqual(compareStaticVersionManifest(null, remote), {
    hasUpdate: true,
    isInitial: true,
  });

  assert.deepEqual(
    compareStaticVersionManifest(
      { version: '2026.12.31.2', updatedAt: '2026-12-31T06:00:00.000Z', syncedAtIso: '2026-12-31T06:01:00.000Z' },
      remote
    ),
    { hasUpdate: false, isInitial: false }
  );

  assert.deepEqual(
    compareStaticVersionManifest(
      { version: '2026.12.31.1', updatedAt: '2026-12-31T05:30:00.000Z', syncedAtIso: '2026-12-31T05:35:00.000Z' },
      remote
    ),
    { hasUpdate: true, isInitial: false }
  );

  assert.deepEqual(
    compareStaticVersionManifest(
      { version: '2026.12.31.2', updatedAt: '2026-12-31T05:30:00.000Z', syncedAtIso: '2026-12-31T05:35:00.000Z' },
      remote
    ),
    { hasUpdate: true, isInitial: false }
  );

  const storage = createMemoryStorage();
  assert.deepEqual(loadStoredStaticVersionMeta(storage), {
    version: null,
    updatedAt: null,
    syncedAtIso: null,
  });
  saveStoredStaticVersionMeta(
    {
      version: '2026.12.31.2',
      updatedAt: '2026-12-31T06:00:00.000Z',
      syncedAtIso: '2026-12-31T06:02:00.000Z',
    },
    storage
  );
  assert.deepEqual(loadStoredStaticVersionMeta(storage), {
    version: '2026.12.31.2',
    updatedAt: '2026-12-31T06:00:00.000Z',
    syncedAtIso: '2026-12-31T06:02:00.000Z',
  });
});

test('6. collectStaticFilesToPrefetch & prefetchStaticJsonBundle deduplicate URLs and tolerate partial failures', async () => {
  const manifest: StaticDataVersionManifest = {
    version: '2026.12.31.1',
    updatedAt: '2026-12-31T05:30:00.000Z',
    files: {
      massReadings: {
        vi: '/data/mass-readings/vi.json',
        en: '/data/mass-readings/en.json',
        fr: '/data/mass-readings/fr.json',
      },
      liturgyHours: {
        vi: '/data/liturgy-hours/vi.json',
        en: '/data/liturgy-hours/en.json',
        fr: '/data/liturgy-hours/fr.json',
      },
      globalPresence: '/data/global-presence.json',
    },
  };

  const frPaths = collectStaticFilesToPrefetch(manifest, 'fr');
  assert.deepEqual(frPaths, [
    '/data/mass-readings/fr.json',
    '/data/liturgy-hours/fr.json',
    '/data/mass-readings/vi.json',
    '/data/liturgy-hours/vi.json',
    '/data/mass-readings/en.json',
    '/data/liturgy-hours/en.json',
    '/data/global-presence.json',
  ]);

  const viPaths = collectStaticFilesToPrefetch(manifest, 'vi');
  assert.deepEqual(viPaths, [
    '/data/mass-readings/vi.json',
    '/data/liturgy-hours/vi.json',
    '/data/mass-readings/en.json',
    '/data/liturgy-hours/en.json',
    '/data/global-presence.json',
  ]);

  const fetchedUrls: string[] = [];
  const bundle = await prefetchStaticJsonBundle(manifest, 'vi', {
    timeoutMs: 1_000,
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      fetchedUrls.push(url);
      if (url.includes('global-presence.json')) {
        return new Response('Missing', { status: 404 });
      }
      return new Response(JSON.stringify({ ok: true, url }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch,
  });

  assert.equal(bundle.fetchedCount, 4);
  assert.deepEqual(bundle.failedPaths, ['/data/global-presence.json']);
  assert.equal(Object.keys(bundle.payloads).length, 4);
  for (const url of fetchedUrls) {
    assert.match(url, /\?t=\d+$/);
  }
});

test('7. bumpStaticDataVersionManifest increments YYYY.MM.DD.<seq> and tracks public/data/version.json', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'famvin-version-manifest-'));
  try {
    const changed1 = ['public/data/mass-readings/vi.json'];
    const first = bumpStaticDataVersionManifest({
      rootDir: tempRoot,
      changedFiles: changed1,
      now: new Date('2026-12-31T01:00:00.000Z'), // 08:00 Saigon on 2026-12-31
      dryRun: false,
    });
    assert.equal(first.updated, true);
    assert.equal(first.manifest.version, '2026.12.31.1');
    assert.ok(changed1.includes('public/data/version.json'));

    // Same day bump -> increments seq to .2
    const changed2 = ['public/data/liturgy-hours/en.json'];
    const second = bumpStaticDataVersionManifest({
      rootDir: tempRoot,
      changedFiles: changed2,
      now: new Date('2026-12-31T05:30:00.000Z'),
      dryRun: false,
    });
    assert.equal(second.updated, true);
    assert.equal(second.manifest.version, '2026.12.31.2');
    assert.equal(second.manifest.files.globalPresence, '/data/global-presence.json');

    // No JSON changes when file already exists -> no-op
    const noChanges: string[] = [];
    const noop = bumpStaticDataVersionManifest({
      rootDir: tempRoot,
      changedFiles: noChanges,
      now: new Date('2026-12-31T06:00:00.000Z'),
      dryRun: false,
    });
    assert.equal(noop.updated, false);
    assert.equal(noChanges.length, 0);

    // Next day -> resets seq to .1
    const changedNextDay = ['public/data/mass-readings/vi.json'];
    const nextDay = bumpStaticDataVersionManifest({
      rootDir: tempRoot,
      changedFiles: changedNextDay,
      now: new Date('2027-01-01T01:00:00.000Z'),
      dryRun: false,
    });
    assert.equal(nextDay.updated, true);
    assert.equal(nextDay.manifest.version, '2027.01.01.1');
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('8. Public static sync messages (5 languages) & new Workbox cache prefixes', () => {
  const staticUpToDate: UserDataSyncResult = {
    status: 'up_to_date',
    previousVersion: 1,
    currentVersion: 1,
    cloudUpdatedAtIso: '2026-12-31T05:30:00.000Z',
    syncedAtIso: '2026-12-31T05:35:00.000Z',
    cachedDays: 7,
    appUpdateReady: false,
    staticVersion: '2026.12.31.1',
  };

  assert.equal(formatUserSyncMessage(staticUpToDate, 'vi'), 'Dữ liệu đã ở phiên bản mới nhất.');
  assert.equal(
    formatUserSyncMessage({ ...staticUpToDate, status: 'updated', appUpdateReady: true }, 'vi'),
    'Đã cập nhật dữ liệu mới. Có phiên bản giao diện mới sẵn sàng.'
  );
  assert.equal(formatAutoUpdateToastMessage('static_sync', 'vi'), 'Đã cập nhật dữ liệu mới');

  for (const lang of ['vi', 'en', 'fr', 'es', 'it']) {
    const upMsg = formatUserSyncMessage(staticUpToDate, lang);
    const updatedMsg = formatUserSyncMessage({ ...staticUpToDate, status: 'updated' }, lang);
    const toastMsg = formatAutoUpdateToastMessage('static_sync', lang);
    assert.ok(upMsg.length > 5);
    assert.ok(updatedMsg.length > 5);
    assert.ok(toastMsg.length > 5);
    assert.doesNotMatch(upMsg, /firestore/i);
    assert.doesNotMatch(updatedMsg, /firestore/i);
    assert.doesNotMatch(toastMsg, /firestore/i);
  }

  for (const cacheName of [
    'vincentian-version-manifest-202612310530',
    'mass-readings-json-cache-202612310530',
    'liturgy-hours-json-cache-202612310530',
    'global-presence-json-cache-202612310530',
  ]) {
    assert.equal(isRuntimeLiturgicalCacheName(cacheName), true);
  }
});

test('9. Source audit: AppDataContext public boot, foreground listener, and syncLatestData make ZERO Firestore calls while Admin pullCmsFromCloud stays gated', () => {
  const appDataSource = fs.readFileSync(
    path.resolve(ROOT_DIR, 'src/context/AppDataContext.tsx'),
    'utf8'
  );

  // Extract Boot useEffect
  const bootStart = appDataSource.indexOf('// Boot: 100% Static JSON Public Data Sync');
  const bootEnd = appDataSource.indexOf('// Consume Google redirect sign-in result', bootStart);
  assert.ok(bootStart > 0 && bootEnd > bootStart, 'Boot useEffect section must exist');
  const bootBody = appDataSource.slice(bootStart, bootEnd);

  // Extract syncLatestData + Foreground visibility listener
  const syncStart = appDataSource.indexOf('const syncLatestData = useCallback');
  const syncEnd = appDataSource.indexOf('const dismissUserSyncFeedback', syncStart);
  assert.ok(syncStart > 0 && syncEnd > syncStart, 'syncLatestData + foreground section must exist');
  const publicSyncAndForegroundBody = appDataSource.slice(syncStart, syncEnd);

  const forbiddenFirestorePublicCalls =
    /\b(fetchChunkedCmsFromServer|fetchCloudManifestMetadata|fetchChurchSaintBiosFromCloud|recordGlobalVisitorSessionToCloud|sendPresenceHeartbeatToCloud)\b/;

  assert.doesNotMatch(
    bootBody,
    forbiddenFirestorePublicCalls,
    'Public boot useEffect must contain ZERO Firestore calls'
  );
  assert.doesNotMatch(
    publicSyncAndForegroundBody,
    forbiddenFirestorePublicCalls,
    'Public syncLatestData and foreground listener must contain ZERO Firestore calls'
  );

  // Confirm static manifest fetch IS used in both boot and public sync/foreground
  assert.match(bootBody, /fetchStaticVersionManifest/);
  assert.match(publicSyncAndForegroundBody, /fetchStaticVersionManifest/);

  // Extract Admin pullCmsFromCloud and verify strict Admin gating
  const pullStart = appDataSource.indexOf('const pullCmsFromCloud = useCallback');
  const pullEnd = appDataSource.indexOf('const dismissPublishConflict', pullStart);
  assert.ok(pullStart > 0 && pullEnd > pullStart, 'pullCmsFromCloud must exist');
  const pullBody = appDataSource.slice(pullStart, pullEnd);

  assert.match(pullBody, /adminAccessRef\.current\?\.canEditCms/);
  assert.match(pullBody, /auth\.currentUser/);
  assert.match(pullBody, /fetchChunkedCmsFromServer/);
  assert.doesNotMatch(pullBody, /\bsyncLatestData\s*\(/);
});

test('10. Source audit: vite.config.ts enforces Anti-Stuck PWA Workbox rules (NetworkFirst for HTML & /data/version.json, skipWaiting, clientsClaim, cleanupOutdatedCaches, auth denylist)', () => {
  const viteConfigSource = fs.readFileSync(path.resolve(ROOT_DIR, 'vite.config.ts'), 'utf8');

  assert.match(viteConfigSource, /cleanupOutdatedCaches\s*:\s*true/);
  assert.match(viteConfigSource, /skipWaiting\s*:\s*true/);
  assert.match(viteConfigSource, /clientsClaim\s*:\s*true/);
  assert.match(viteConfigSource, /navigateFallback\s*:\s*null/);
  assert.match(viteConfigSource, /navigateFallbackDenylist\s*:\s*\[\/\^\\\/__\\\/auth\/,\s*\/\^\\\/login\/\]/);

  // NetworkFirst for navigation (index.html)
  assert.match(
    viteConfigSource,
    /urlPattern:\s*\(\{\s*request\s*\}\)\s*=>\s*request\.mode\s*===\s*'navigate'[\s\S]*?handler:\s*'NetworkFirst'/
  );
  // NetworkFirst for /data/version.json
  assert.match(
    viteConfigSource,
    /urlPattern:\s*\/\\\/data\\\/version\\\.json\/i[\s\S]*?handler:\s*'NetworkFirst'/
  );
  // NetworkFirst for static JSON datasets
  assert.match(
    viteConfigSource,
    /urlPattern:\s*\/\\\/data\\\/mass-readings\\\/\.\*\\\.json\$\/i[\s\S]*?handler:\s*'NetworkFirst'/
  );
  assert.match(
    viteConfigSource,
    /urlPattern:\s*\/\\\/data\\\/liturgy-hours\\\/\.\*\\\.json\$\/i[\s\S]*?handler:\s*'NetworkFirst'/
  );
  assert.match(
    viteConfigSource,
    /urlPattern:\s*\/\\\/data\\\/global-presence\\\.json\/i[\s\S]*?handler:\s*'NetworkFirst'/
  );
});

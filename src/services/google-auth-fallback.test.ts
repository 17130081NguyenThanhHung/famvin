import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  clearGoogleAuthRedirectPending,
  consumeGoogleRedirectResult,
  formatGoogleAuthErrorMessage,
  GOOGLE_AUTH_REDIRECT_PENDING_KEY,
  GOOGLE_AUTH_REDIRECT_PENDING_TTL_MS,
  hasPendingGoogleAuthRedirect,
  markGoogleAuthRedirectPending,
  POPUP_FALLBACK_ERROR_CODES,
  shouldFallbackToRedirectOnPopupError,
  shouldPreferRedirectAuth,
  signInWithGoogleWithFallback,
  type StorageLike,
} from './google-auth-fallback';

function createMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

function makeFirebaseError(code: string, message = `Firebase: Error (${code}).`): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

test('signInWithPopup is ALWAYS called first across desktop, mobile, and standalone PWA environments', async () => {
  const desktopEnv = {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36',
    platform: 'Win32',
    maxTouchPoints: 0,
    standalone: false,
    matchMedia: () => ({ matches: false }),
  };

  const environments = [
    { label: 'Desktop Chrome', env: desktopEnv },
    {
      label: 'iPhone Safari',
      env: {
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
        platform: 'iPhone',
        maxTouchPoints: 5,
        standalone: false,
        matchMedia: () => ({ matches: false }),
      },
    },
    {
      label: 'Android Chrome',
      env: {
        userAgent:
          'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/128.0.0.0 Mobile Safari/537.36',
        platform: 'Linux armv8l',
        maxTouchPoints: 5,
        standalone: false,
        matchMedia: () => ({ matches: false }),
      },
    },
    {
      label: 'iPadOS desktop-class UA (MacIntel + maxTouchPoints > 1)',
      env: {
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 5,
        standalone: false,
        matchMedia: () => ({ matches: false }),
      },
    },
    {
      label: 'PWA display-mode standalone',
      env: {
        userAgent: desktopEnv.userAgent,
        platform: 'MacIntel',
        maxTouchPoints: 0,
        standalone: false,
        matchMedia: (q: string) => ({ matches: q === '(display-mode: standalone)' }),
      },
    },
    {
      label: 'iOS navigator.standalone === true',
      env: {
        userAgent: desktopEnv.userAgent,
        platform: 'MacIntel',
        maxTouchPoints: 0,
        standalone: true,
        matchMedia: () => ({ matches: false }),
      },
    },
  ];

  for (const { label, env } of environments) {
    assert.equal(shouldPreferRedirectAuth(env), false, `${label} must NOT skip popup`);

    const storage = createMemoryStorage();
    const fakeCredential = { user: { uid: `admin-${label}`, email: 'admin@example.com' } };
    let popupCalls = 0;
    let redirectCalls = 0;

    const outcome = await signInWithGoogleWithFallback({
      auth: { name: 'mock-auth' },
      provider: { providerId: 'google.com' },
      storage,
      env,
      signInWithPopup: async () => {
        popupCalls += 1;
        return fakeCredential;
      },
      signInWithRedirect: async () => {
        redirectCalls += 1;
      },
    });

    assert.equal(popupCalls, 1, `${label} must call signInWithPopup first`);
    assert.equal(redirectCalls, 0, `${label} must not call signInWithRedirect when popup succeeds`);
    assert.equal(outcome.method, 'popup');
    assert.deepEqual(outcome.credential, fakeCredential);
    assert.equal(storage.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY), null);
    assert.equal(hasPendingGoogleAuthRedirect(storage), false);
  }
});

test('ONLY auth/popup-blocked falls back to signInWithRedirect and sets sessionStorage flag', async () => {
  assert.deepEqual([...POPUP_FALLBACK_ERROR_CODES], ['auth/popup-blocked']);
  assert.equal(shouldFallbackToRedirectOnPopupError('auth/popup-blocked'), true);
  assert.equal(shouldFallbackToRedirectOnPopupError(makeFirebaseError('auth/popup-blocked')), true);

  const storage = createMemoryStorage();
  const now = 1_700_000_000_000;
  let popupCalls = 0;
  let redirectCalls = 0;

  const outcome = await signInWithGoogleWithFallback({
    auth: { id: 'auth' },
    provider: { id: 'google' },
    storage,
    nowMs: now,
    signInWithPopup: async () => {
      popupCalls += 1;
      throw makeFirebaseError('auth/popup-blocked');
    },
    signInWithRedirect: async () => {
      redirectCalls += 1;
    },
  });

  assert.equal(popupCalls, 1);
  assert.equal(redirectCalls, 1);
  assert.equal(outcome.method, 'redirect');
  assert.equal(outcome.credential, null);
  assert.equal(hasPendingGoogleAuthRedirect(storage, now + 1000), true);
});

test('auth/popup-closed-by-user, auth/cancelled-popup-request, and other errors do NOT redirect and format clear friendly messages', async () => {
  const nonFallbackCases = [
    { code: 'auth/popup-closed-by-user', expectedSnippet: 'đóng cửa sổ đăng nhập Google' },
    { code: 'auth/cancelled-popup-request', expectedSnippet: 'bị hủy' },
    { code: 'auth/operation-not-supported-in-this-environment', expectedSnippet: 'không hỗ trợ' },
    { code: 'auth/network-request-failed', expectedSnippet: 'kết nối mạng' },
    { code: 'auth/unauthorized-domain', expectedSnippet: 'Authorized Domains' },
    { code: 'auth/account-exists-with-different-credential', expectedSnippet: 'phương thức đăng nhập khác' },
  ];

  assert.equal(shouldFallbackToRedirectOnPopupError(null), false);
  assert.equal(shouldFallbackToRedirectOnPopupError(undefined), false);

  for (const { code, expectedSnippet } of nonFallbackCases) {
    const err = makeFirebaseError(code);
    assert.equal(shouldFallbackToRedirectOnPopupError(code), false, `${code} must not trigger redirect`);
    assert.equal(shouldFallbackToRedirectOnPopupError(err), false, `${code} error object must not trigger redirect`);

    const storage = createMemoryStorage();
    let popupCalls = 0;
    let redirectCalls = 0;

    await assert.rejects(
      async () => {
        await signInWithGoogleWithFallback({
          auth: { id: 'auth' },
          provider: { id: 'google' },
          storage,
          signInWithPopup: async () => {
            popupCalls += 1;
            throw err;
          },
          signInWithRedirect: async () => {
            redirectCalls += 1;
          },
        });
      },
      (thrown: unknown) => thrown === err
    );

    assert.equal(popupCalls, 1, `popup should run once for ${code}`);
    assert.equal(redirectCalls, 0, `signInWithRedirect must NOT run for ${code}`);
    assert.equal(storage.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY), null);
    assert.equal(hasPendingGoogleAuthRedirect(storage), false);

    const formatted = formatGoogleAuthErrorMessage(err);
    assert.ok(
      formatted.includes(expectedSnippet),
      `Expected friendly message for ${code} to contain "${expectedSnippet}", got "${formatted}"`
    );
  }
});

test('consumeGoogleRedirectResult resolves UserCredential or null and ALWAYS clears sessionStorage flag', async () => {
  const storageSuccess = createMemoryStorage();
  const now = 1_700_000_100_000;
  markGoogleAuthRedirectPending(storageSuccess, now);
  assert.equal(hasPendingGoogleAuthRedirect(storageSuccess, now + 1000), true);

  const mockCred = { user: { uid: 'redirect-admin', email: 'nguyenthanhhungb6@gmail.com' } };
  const cred = await consumeGoogleRedirectResult({
    auth: { id: 'auth' },
    storage: storageSuccess,
    getRedirectResult: async () => mockCred,
  });

  assert.deepEqual(cred, mockCred);
  assert.equal(storageSuccess.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY), null);
  assert.equal(hasPendingGoogleAuthRedirect(storageSuccess, now + 1000), false);

  // Null result (e.g. normal visit or user cancelled Google redirect screen)
  const storageNull = createMemoryStorage();
  markGoogleAuthRedirectPending(storageNull, now);
  const emptyResult = await consumeGoogleRedirectResult({
    auth: { id: 'auth' },
    storage: storageNull,
    getRedirectResult: async () => null,
  });

  assert.equal(emptyResult, null);
  assert.equal(storageNull.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY), null);
});

test('consumeGoogleRedirectResult clears sessionStorage flag in finally even when getRedirectResult throws', async () => {
  const storage = createMemoryStorage();
  const now = 1_700_000_200_000;
  markGoogleAuthRedirectPending(storage, now);
  assert.equal(hasPendingGoogleAuthRedirect(storage, now + 1000), true);

  const authError = makeFirebaseError('auth/unauthorized-domain', 'Unauthorized domain');

  await assert.rejects(
    async () => {
      await consumeGoogleRedirectResult({
        auth: { id: 'auth' },
        storage,
        getRedirectResult: async () => {
          throw authError;
        },
      });
    },
    (err: unknown) => err === authError
  );

  assert.equal(storage.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY), null);
  assert.equal(hasPendingGoogleAuthRedirect(storage, now + 1000), false);
});

test('sessionStorage pending flag enforces short TTL (~5 min) and self-cleans stale or malformed entries', () => {
  const storage = createMemoryStorage();
  const start = 1_700_000_300_000;

  markGoogleAuthRedirectPending(storage, start);
  assert.equal(hasPendingGoogleAuthRedirect(storage, start + GOOGLE_AUTH_REDIRECT_PENDING_TTL_MS - 1), true);
  assert.equal(hasPendingGoogleAuthRedirect(storage, start + GOOGLE_AUTH_REDIRECT_PENDING_TTL_MS + 1), false);
  assert.equal(storage.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY), null);

  // Corrupted storage payload is automatically purged
  storage.setItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY, '{not-valid-json');
  assert.equal(hasPendingGoogleAuthRedirect(storage, start), false);
  assert.equal(storage.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY), null);

  // Explicit clear works cleanly
  markGoogleAuthRedirectPending(storage, start);
  clearGoogleAuthRedirectPending(storage);
  assert.equal(hasPendingGoogleAuthRedirect(storage, start), false);
});

test('if explicit preferRedirect: true fails before navigation, pending flag is cleared cleanly', async () => {
  const storage = createMemoryStorage();
  const redirectFailure = makeFirebaseError('auth/operation-not-allowed');

  await assert.rejects(
    async () => {
      await signInWithGoogleWithFallback({
        auth: { id: 'auth' },
        provider: { id: 'google' },
        storage,
        preferRedirect: true,
        signInWithPopup: async () => ({ user: { uid: 'unused' } }),
        signInWithRedirect: async () => {
          throw redirectFailure;
        },
      });
    },
    (err: unknown) => err === redirectFailure
  );

  assert.equal(storage.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY), null);
  assert.equal(hasPendingGoogleAuthRedirect(storage), false);
});

test('vite.config.ts defines workbox navigateFallbackDenylist excluding /__/auth and /login', () => {
  const viteConfigPath = path.resolve(process.cwd(), 'vite.config.ts');
  const source = fs.readFileSync(viteConfigPath, 'utf8');

  const denylistMatch = source.match(/navigateFallbackDenylist\s*:\s*\[([^\]]+)\]/);
  assert.ok(denylistMatch, 'vite.config.ts must define workbox.navigateFallbackDenylist');

  const regexLiterals = [...denylistMatch[1].matchAll(/\/((?:\\\/|[^/])+)\/([gimsuy]*)/g)].map(
    (m) => new RegExp(m[1], m[2])
  );
  assert.ok(regexLiterals.length >= 2, 'navigateFallbackDenylist must include regexes for /__/auth and /login');

  const isDenied = (pathname: string) => regexLiterals.some((re) => re.test(pathname));
  assert.equal(isDenied('/__/auth/handler'), true, '/__/auth/handler must be denied');
  assert.equal(isDenied('/__/auth/iframe'), true, '/__/auth/iframe must be denied');
  assert.equal(isDenied('/login'), true, '/login must be denied');
  assert.equal(isDenied('/login/'), true, '/login/ must be denied');
  assert.equal(isDenied('/'), false, 'root path / should not be denied');
});

test('public/sw-notifications.js bypasses /__/auth/* and /login navigation requests without calling respondWith', () => {
  const swPath = path.resolve(process.cwd(), 'public/sw-notifications.js');
  const swSource = fs.readFileSync(swPath, 'utf8');

  const listeners = new Map<string, (event: unknown) => void>();
  const mockSelf = {
    location: { origin: 'https://famvin.vercel.app' },
    skipWaiting: () => {},
    clients: { claim: () => Promise.resolve(), matchAll: () => Promise.resolve([]) },
    registration: { showNotification: () => Promise.resolve() },
    addEventListener(type: string, handler: (event: unknown) => void) {
      listeners.set(type, handler);
    },
  };

  vm.runInNewContext(swSource, {
    self: mockSelf,
    URL,
    AbortController,
    Response,
    setTimeout,
    clearTimeout,
    fetch: () => Promise.resolve(new Response('ok', { status: 200 })),
    caches: {
      open: async () => ({
        put: async () => {},
        match: async () => undefined,
      }),
      keys: async () => [],
      delete: async () => true,
      match: async () => undefined,
    },
  });

  const fetchListener = listeners.get('fetch');
  assert.ok(fetchListener, 'sw-notifications.js must register a fetch listener');

  const checkIntercepted = (urlString: string): boolean => {
    let responded = false;
    fetchListener({
      request: {
        method: 'GET',
        mode: 'navigate',
        url: urlString,
      },
      respondWith: (promise: Promise<unknown>) => {
        responded = true;
        void Promise.resolve(promise).catch(() => undefined);
      },
    });
    return responded;
  };

  assert.equal(checkIntercepted('https://famvin.vercel.app/__/auth/handler?state=abc'), false);
  assert.equal(checkIntercepted('https://famvin.vercel.app/__/auth/iframe'), false);
  assert.equal(checkIntercepted('https://famvin.vercel.app/login'), false);
  assert.equal(checkIntercepted('https://famvin.vercel.app/login/'), false);
  assert.equal(checkIntercepted('https://famvin.vercel.app/login/callback'), false);
  assert.equal(checkIntercepted('https://famvin.vercel.app/'), true);
});

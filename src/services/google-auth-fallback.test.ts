import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearGoogleAuthRedirectPending,
  consumeGoogleRedirectResult,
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

test('desktop signInWithPopup succeeds without calling signInWithRedirect or setting pending flag', async () => {
  const storage = createMemoryStorage();
  const fakeAuth = { name: 'mock-auth' };
  const fakeProvider = { providerId: 'google.com' };
  const fakeCredential = { user: { uid: 'admin-uid-1', email: 'admin@example.com' } };

  let popupCalls = 0;
  let redirectCalls = 0;

  const outcome = await signInWithGoogleWithFallback({
    auth: fakeAuth,
    provider: fakeProvider,
    storage,
    preferRedirect: false,
    signInWithPopup: async () => {
      popupCalls += 1;
      return fakeCredential;
    },
    signInWithRedirect: async () => {
      redirectCalls += 1;
    },
  });

  assert.equal(popupCalls, 1);
  assert.equal(redirectCalls, 0);
  assert.equal(outcome.method, 'popup');
  assert.deepEqual(outcome.credential, fakeCredential);
  assert.equal(storage.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY), null);
  assert.equal(hasPendingGoogleAuthRedirect(storage), false);
});

test('desktop popup-recoverable errors automatically fall back to signInWithRedirect and set sessionStorage flag', async () => {
  const expectedCodes = [
    'auth/popup-blocked',
    'auth/popup-closed-by-user',
    'auth/cancelled-popup-request',
    'auth/operation-not-supported-in-this-environment',
  ];

  assert.deepEqual([...POPUP_FALLBACK_ERROR_CODES], expectedCodes);

  for (const code of expectedCodes) {
    assert.equal(shouldFallbackToRedirectOnPopupError(code), true);
    assert.equal(shouldFallbackToRedirectOnPopupError(makeFirebaseError(code)), true);

    const storage = createMemoryStorage();
    const now = 1_700_000_000_000;
    let popupCalls = 0;
    let redirectCalls = 0;

    const outcome = await signInWithGoogleWithFallback({
      auth: { id: 'auth' },
      provider: { id: 'google' },
      storage,
      preferRedirect: false,
      nowMs: now,
      signInWithPopup: async () => {
        popupCalls += 1;
        throw makeFirebaseError(code);
      },
      signInWithRedirect: async () => {
        redirectCalls += 1;
      },
    });

    assert.equal(popupCalls, 1, `popup should run once for ${code}`);
    assert.equal(redirectCalls, 1, `redirect fallback should run once for ${code}`);
    assert.equal(outcome.method, 'redirect');
    assert.equal(outcome.credential, null);
    assert.equal(
      hasPendingGoogleAuthRedirect(storage, now + 1000),
      true,
      `sessionStorage flag should be marked pending for ${code}`
    );
  }
});

test('non-popup errors like auth/network-request-failed rethrow cleanly without redirect or pending flag', async () => {
  const storage = createMemoryStorage();
  const networkError = makeFirebaseError('auth/network-request-failed');
  let popupCalls = 0;
  let redirectCalls = 0;

  assert.equal(shouldFallbackToRedirectOnPopupError(networkError), false);
  assert.equal(shouldFallbackToRedirectOnPopupError('auth/unauthorized-domain'), false);
  assert.equal(shouldFallbackToRedirectOnPopupError(null), false);

  await assert.rejects(
    async () => {
      await signInWithGoogleWithFallback({
        auth: { id: 'auth' },
        provider: { id: 'google' },
        storage,
        preferRedirect: false,
        signInWithPopup: async () => {
          popupCalls += 1;
          throw networkError;
        },
        signInWithRedirect: async () => {
          redirectCalls += 1;
        },
      });
    },
    (err: unknown) => err === networkError
  );

  assert.equal(popupCalls, 1);
  assert.equal(redirectCalls, 0);
  assert.equal(storage.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY), null);
  assert.equal(hasPendingGoogleAuthRedirect(storage), false);
});

test('mobile browsers (iOS, Android, iPadOS) and standalone PWA prefer direct signInWithRedirect', async () => {
  const desktopEnv = {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36',
    platform: 'Win32',
    maxTouchPoints: 0,
    standalone: false,
    matchMedia: () => ({ matches: false }),
  };
  assert.equal(shouldPreferRedirectAuth(desktopEnv), false);

  const mobileAndPwaEnvs = [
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

  for (const { label, env } of mobileAndPwaEnvs) {
    assert.equal(shouldPreferRedirectAuth(env), true, `${label} should prefer redirect`);

    const storage = createMemoryStorage();
    const now = 1_700_000_050_000;
    let popupCalls = 0;
    let redirectCalls = 0;

    const outcome = await signInWithGoogleWithFallback({
      auth: { id: 'auth' },
      provider: { id: 'google' },
      storage,
      env,
      nowMs: now,
      signInWithPopup: async () => {
        popupCalls += 1;
        return { user: { uid: 'should-not-run' } };
      },
      signInWithRedirect: async () => {
        redirectCalls += 1;
      },
    });

    assert.equal(popupCalls, 0, `${label} must not call signInWithPopup`);
    assert.equal(redirectCalls, 1, `${label} must call signInWithRedirect directly`);
    assert.equal(outcome.method, 'redirect');
    assert.equal(hasPendingGoogleAuthRedirect(storage, now + 500), true);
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

test('if signInWithRedirect rejects before navigation, pending flag is cleared cleanly', async () => {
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

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  __resetPwaInstallStoreForTesting,
  detectAppleMobileDevice,
  detectStandaloneMode,
  getPwaInstallSnapshot,
  hasDeferredNativeInstallPrompt,
  initPwaInstallCapture,
  resolvePwaInstallAction,
  subscribePwaInstall,
  triggerNativePwaInstall,
  type BeforeInstallPromptEvent,
} from './pwa-install-store';

test('detectAppleMobileDevice identifies iPhone, classic iPad, iPod, and iPadOS 13+ (MacIntel + touch)', () => {
  // iPhone Safari
  assert.equal(
    detectAppleMobileDevice({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      maxTouchPoints: 5,
    }),
    true
  );

  // Classic iPad
  assert.equal(
    detectAppleMobileDevice({
      userAgent:
        'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1 Mobile/15E148 Safari/604.1',
      platform: 'iPad',
      maxTouchPoints: 5,
    }),
    true
  );

  // Modern iPadOS 13+ desktop-class Safari (MacIntel + maxTouchPoints > 1)
  assert.equal(
    detectAppleMobileDevice({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    }),
    true
  );

  // Desktop macOS Safari (MacIntel + maxTouchPoints === 0) must NOT be treated as iOS/iPadOS
  assert.equal(
    detectAppleMobileDevice({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 0,
    }),
    false
  );

  // Android Chrome
  assert.equal(
    detectAppleMobileDevice({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
      platform: 'Linux armv8l',
      maxTouchPoints: 5,
    }),
    false
  );

  // Windows Desktop Chrome
  assert.equal(
    detectAppleMobileDevice({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      platform: 'Win32',
      maxTouchPoints: 0,
    }),
    false
  );
});

test('detectStandaloneMode checks both matchMedia display-mode: standalone and navigator.standalone', () => {
  assert.equal(
    detectStandaloneMode({ matchMediaStandalone: true, navigatorStandalone: false }),
    true
  );
  assert.equal(
    detectStandaloneMode({ matchMediaStandalone: false, navigatorStandalone: true }),
    true
  );
  assert.equal(
    detectStandaloneMode({ matchMediaStandalone: false, navigatorStandalone: false }),
    false
  );
  assert.equal(
    detectStandaloneMode({ matchMediaStandalone: false, navigatorStandalone: undefined }),
    false
  );
});

test('resolvePwaInstallAction routes accurately across installed, Android/Desktop native prompt, iOS/iPadOS guide, and fallback', () => {
  assert.equal(
    resolvePwaInstallAction({
      isInstalled: true,
      hasDeferredPrompt: true,
      isAppleMobile: false,
    }),
    'already_installed'
  );

  assert.equal(
    resolvePwaInstallAction({
      isInstalled: false,
      hasDeferredPrompt: true,
      isAppleMobile: false,
    }),
    'native_prompt'
  );

  assert.equal(
    resolvePwaInstallAction({
      isInstalled: false,
      hasDeferredPrompt: false,
      isAppleMobile: true,
    }),
    'ios_guide'
  );

  assert.equal(
    resolvePwaInstallAction({
      isInstalled: false,
      hasDeferredPrompt: false,
      isAppleMobile: false,
    }),
    'fallback_hint'
  );
});

test('store adopts pre-boot window.__deferredInstallPrompt captured in index.html head and invokes prompt() on click', async () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalNavigator = (globalThis as { navigator?: unknown }).navigator;

  const eventTarget = new EventTarget();
  let promptCalls = 0;
  const mockPrompt = Object.assign(new Event('beforeinstallprompt'), {
    prompt: async () => {
      promptCalls += 1;
    },
    userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
  }) as BeforeInstallPromptEvent;

  const mockWindow = Object.assign(eventTarget, {
    __deferredInstallPrompt: mockPrompt,
    __pwaInstalled: false,
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
    }),
  });

  Object.defineProperty(globalThis, 'window', {
    value: mockWindow,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
      platform: 'Linux armv8l',
      maxTouchPoints: 5,
    },
    configurable: true,
    writable: true,
  });

  try {
    __resetPwaInstallStoreForTesting();
    initPwaInstallCapture();

    const snap = getPwaInstallSnapshot();
    assert.equal(snap.isInstallable, true);
    assert.equal(snap.isInstalled, false);
    assert.equal(snap.action, 'native_prompt');
    assert.equal(hasDeferredNativeInstallPrompt(), true);

    const res = await triggerNativePwaInstall();
    assert.equal(promptCalls, 1);
    assert.equal(res.prompted, true);
    assert.equal(res.outcome, 'accepted');
    assert.equal(mockWindow.__deferredInstallPrompt, null);
    assert.equal(mockWindow.__pwaInstalled, true);

    const afterSnap = getPwaInstallSnapshot();
    assert.equal(afterSnap.isInstalled, true);
    assert.equal(afterSnap.isInstallable, false);
    assert.equal(afterSnap.action, 'already_installed');
  } finally {
    __resetPwaInstallStoreForTesting();
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
    if (originalNavigator === undefined) {
      delete (globalThis as { navigator?: unknown }).navigator;
    } else {
      Object.defineProperty(globalThis, 'navigator', {
        value: originalNavigator,
        configurable: true,
        writable: true,
      });
    }
  }
});

test('store reacts dynamically when inline head script dispatches pwa-install-ready after mount', async () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalNavigator = (globalThis as { navigator?: unknown }).navigator;

  const eventTarget = new EventTarget();
  const mockWindow = Object.assign(eventTarget, {
    __deferredInstallPrompt: null as BeforeInstallPromptEvent | null,
    __pwaInstalled: false,
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
    }),
  });

  Object.defineProperty(globalThis, 'window', {
    value: mockWindow,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      platform: 'Win32',
      maxTouchPoints: 0,
    },
    configurable: true,
    writable: true,
  });

  try {
    __resetPwaInstallStoreForTesting();
    let notifications = 0;
    const unsub = subscribePwaInstall(() => {
      notifications += 1;
    });

    assert.equal(getPwaInstallSnapshot().isInstallable, false);

    let promptInvoked = false;
    mockWindow.__deferredInstallPrompt = Object.assign(new Event('beforeinstallprompt'), {
      prompt: async () => {
        promptInvoked = true;
      },
      userChoice: Promise.resolve({ outcome: 'dismissed' as const, platform: 'web' }),
    }) as BeforeInstallPromptEvent;
    mockWindow.dispatchEvent(new Event('pwa-install-ready'));

    assert.equal(notifications, 1);
    assert.equal(getPwaInstallSnapshot().isInstallable, true);
    assert.equal(getPwaInstallSnapshot().action, 'native_prompt');

    const res = await triggerNativePwaInstall();
    assert.equal(promptInvoked, true);
    assert.equal(res.prompted, true);
    assert.equal(res.outcome, 'dismissed');
    assert.equal(getPwaInstallSnapshot().isInstalled, false);
    assert.equal(getPwaInstallSnapshot().isInstallable, false);

    unsub();
  } finally {
    __resetPwaInstallStoreForTesting();
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
    if (originalNavigator === undefined) {
      delete (globalThis as { navigator?: unknown }).navigator;
    } else {
      Object.defineProperty(globalThis, 'navigator', {
        value: originalNavigator,
        configurable: true,
        writable: true,
      });
    }
  }
});

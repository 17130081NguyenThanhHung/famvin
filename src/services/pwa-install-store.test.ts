import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectAppleMobileDevice,
  detectStandaloneMode,
  resolvePwaInstallAction,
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

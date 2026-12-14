export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PwaInstallAction =
  | 'already_installed'
  | 'native_prompt'
  | 'ios_guide'
  | 'fallback_hint';

export interface PwaInstallSnapshot {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  action: PwaInstallAction;
}

/**
 * Accurately detects iPhone, iPod, classic iPad, and modern iPadOS 13+
 * (which reports `MacIntel` / `Macintosh` with `maxTouchPoints > 1`).
 */
export function detectAppleMobileDevice(input: {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
}): boolean {
  const ua = input.userAgent ?? '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;

  const platform = input.platform ?? '';
  const touchPoints = typeof input.maxTouchPoints === 'number' ? input.maxTouchPoints : 0;
  if (/MacIntel/i.test(platform) && touchPoints > 1) return true;
  if (/Macintosh/i.test(ua) && touchPoints > 1) return true;

  return false;
}

/**
 * Detects whether the PWA is already running in installed standalone mode.
 */
export function detectStandaloneMode(input: {
  matchMediaStandalone: boolean;
  navigatorStandalone?: boolean;
}): boolean {
  return Boolean(input.matchMediaStandalone || input.navigatorStandalone === true);
}

/**
 * Determines the exact 1-tap behavior when the user taps the Install App button.
 */
export function resolvePwaInstallAction(input: {
  isInstalled: boolean;
  hasDeferredPrompt: boolean;
  isAppleMobile: boolean;
}): PwaInstallAction {
  if (input.isInstalled) return 'already_installed';
  if (input.hasDeferredPrompt) return 'native_prompt';
  if (input.isAppleMobile) return 'ios_guide';
  return 'fallback_hint';
}

declare global {
  interface Window {
    __deferredInstallPrompt?: BeforeInstallPromptEvent | null;
    __pwaInstalled?: boolean;
  }
}

// ─── Module-Level Singleton Store (synced with early `<head>` capture) ───

let initialized = false;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let isInstalledState = false;
let isAppleMobileState = false;
let cachedSnapshot: PwaInstallSnapshot = {
  isInstallable: false,
  isInstalled: false,
  isIOS: false,
  action: 'fallback_hint',
};

const listeners = new Set<() => void>();

function readGlobalDeferredPrompt(): BeforeInstallPromptEvent | null {
  if (typeof window === 'undefined') return null;
  const candidate = window.__deferredInstallPrompt;
  if (candidate && typeof candidate.prompt === 'function') {
    return candidate;
  }
  return null;
}

function readCurrentDeviceFlags(): { standalone: boolean; appleMobile: boolean } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { standalone: false, appleMobile: false };
  }
  const matchMediaStandalone =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  const navigatorStandalone = (navigator as unknown as { standalone?: boolean }).standalone === true;

  const standalone =
    detectStandaloneMode({
      matchMediaStandalone,
      navigatorStandalone,
    }) || window.__pwaInstalled === true;

  const appleMobile = detectAppleMobileDevice({
    userAgent: navigator.userAgent || '',
    platform: navigator.platform || '',
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
  });

  return { standalone, appleMobile };
}

function syncFromGlobalWindow(): void {
  if (typeof window === 'undefined') return;
  const globalPrompt = readGlobalDeferredPrompt();
  if (globalPrompt && deferredPrompt !== globalPrompt) {
    deferredPrompt = globalPrompt;
  }
  if (window.__pwaInstalled === true) {
    isInstalledState = true;
    deferredPrompt = null;
  }
}

function rebuildSnapshot(): void {
  syncFromGlobalWindow();
  const activePrompt = deferredPrompt ?? readGlobalDeferredPrompt();
  const next: PwaInstallSnapshot = {
    isInstallable: !isInstalledState && activePrompt !== null,
    isInstalled: isInstalledState,
    isIOS: isAppleMobileState,
    action: resolvePwaInstallAction({
      isInstalled: isInstalledState,
      hasDeferredPrompt: activePrompt !== null,
      isAppleMobile: isAppleMobileState,
    }),
  };

  if (
    next.isInstallable !== cachedSnapshot.isInstallable ||
    next.isInstalled !== cachedSnapshot.isInstalled ||
    next.isIOS !== cachedSnapshot.isIOS ||
    next.action !== cachedSnapshot.action
  ) {
    cachedSnapshot = next;
    listeners.forEach((fn) => fn());
  }
}

/**
 * Registers global `beforeinstallprompt`, `pwa-install-ready`, `appinstalled`,
 * `pwa-app-installed`, and standalone `matchMedia` listeners once at app startup,
 * immediately adopting any prompt already captured by the inline `<head>` script.
 */
export function initPwaInstallCapture(): void {
  if (typeof window === 'undefined') return;

  const { standalone, appleMobile } = readCurrentDeviceFlags();
  isInstalledState = isInstalledState || standalone;
  isAppleMobileState = appleMobile;
  syncFromGlobalWindow();
  rebuildSnapshot();

  if (initialized) return;
  initialized = true;

  const handleBeforeInstallPrompt = (e: Event) => {
    e.preventDefault();
    const promptEvent = e as BeforeInstallPromptEvent;
    deferredPrompt = promptEvent;
    window.__deferredInstallPrompt = promptEvent;
    rebuildSnapshot();
  };

  const handleGlobalPromptReady = () => {
    syncFromGlobalWindow();
    rebuildSnapshot();
  };

  const handleAppInstalled = () => {
    isInstalledState = true;
    deferredPrompt = null;
    window.__deferredInstallPrompt = null;
    window.__pwaInstalled = true;
    rebuildSnapshot();
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('pwa-install-ready', handleGlobalPromptReady);
  window.addEventListener('appinstalled', handleAppInstalled);
  window.addEventListener('pwa-app-installed', handleAppInstalled);

  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        isInstalledState = true;
        deferredPrompt = null;
        window.__deferredInstallPrompt = null;
        window.__pwaInstalled = true;
        rebuildSnapshot();
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleDisplayModeChange);
    }
  }
}

export function refreshPwaDeviceDetection(): void {
  const { standalone, appleMobile } = readCurrentDeviceFlags();
  isInstalledState = isInstalledState || standalone;
  isAppleMobileState = appleMobile;
  syncFromGlobalWindow();
  rebuildSnapshot();
}

export function hasDeferredNativeInstallPrompt(): boolean {
  syncFromGlobalWindow();
  return !isInstalledState && (deferredPrompt !== null || readGlobalDeferredPrompt() !== null);
}

export function subscribePwaInstall(listener: () => void): () => void {
  initPwaInstallCapture();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPwaInstallSnapshot(): PwaInstallSnapshot {
  if (!initialized && typeof window !== 'undefined') {
    initPwaInstallCapture();
  }
  return cachedSnapshot;
}

export async function triggerNativePwaInstall(): Promise<{
  prompted: boolean;
  outcome: 'accepted' | 'dismissed' | 'unavailable';
}> {
  syncFromGlobalWindow();
  const activePrompt = deferredPrompt ?? readGlobalDeferredPrompt();
  if (!activePrompt) {
    return { prompted: false, outcome: 'unavailable' };
  }
  try {
    await activePrompt.prompt();
    const choice = await activePrompt.userChoice;
    const outcome = choice?.outcome === 'accepted' ? 'accepted' : 'dismissed';
    // A BeforeInstallPromptEvent can only be prompted once per spec
    deferredPrompt = null;
    if (typeof window !== 'undefined') {
      window.__deferredInstallPrompt = null;
      if (outcome === 'accepted') {
        window.__pwaInstalled = true;
      }
    }
    if (outcome === 'accepted') {
      isInstalledState = true;
    }
    rebuildSnapshot();
    return { prompted: true, outcome };
  } catch {
    deferredPrompt = null;
    if (typeof window !== 'undefined') {
      window.__deferredInstallPrompt = null;
    }
    rebuildSnapshot();
    return { prompted: false, outcome: 'unavailable' };
  }
}

/**
 * Resets internal store state for deterministic unit tests.
 */
export function __resetPwaInstallStoreForTesting(): void {
  initialized = false;
  deferredPrompt = null;
  isInstalledState = false;
  isAppleMobileState = false;
  listeners.clear();
  cachedSnapshot = {
    isInstallable: false,
    isInstalled: false,
    isIOS: false,
    action: 'fallback_hint',
  };
}

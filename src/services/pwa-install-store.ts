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

// ─── Module-Level Singleton Store (captures `beforeinstallprompt` immediately at boot) ───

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

function readCurrentDeviceFlags(): { standalone: boolean; appleMobile: boolean } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { standalone: false, appleMobile: false };
  }
  const matchMediaStandalone =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  const navigatorStandalone = (navigator as unknown as { standalone?: boolean }).standalone === true;

  const standalone = detectStandaloneMode({
    matchMediaStandalone,
    navigatorStandalone,
  });

  const appleMobile = detectAppleMobileDevice({
    userAgent: navigator.userAgent || '',
    platform: navigator.platform || '',
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
  });

  return { standalone, appleMobile };
}

function rebuildSnapshot(): void {
  const next: PwaInstallSnapshot = {
    isInstallable: deferredPrompt !== null,
    isInstalled: isInstalledState,
    isIOS: isAppleMobileState,
    action: resolvePwaInstallAction({
      isInstalled: isInstalledState,
      hasDeferredPrompt: deferredPrompt !== null,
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
 * Registers global `beforeinstallprompt`, `appinstalled`, and standalone `matchMedia`
 * listeners once at app startup so deferred install prompts are never lost before
 * the user opens the Customization drawer.
 */
export function initPwaInstallCapture(): void {
  if (typeof window === 'undefined') return;

  const { standalone, appleMobile } = readCurrentDeviceFlags();
  isInstalledState = isInstalledState || standalone;
  isAppleMobileState = appleMobile;
  rebuildSnapshot();

  if (initialized) return;
  initialized = true;

  const handleBeforeInstallPrompt = (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    rebuildSnapshot();
  };

  const handleAppInstalled = () => {
    isInstalledState = true;
    deferredPrompt = null;
    rebuildSnapshot();
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);

  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        isInstalledState = true;
        deferredPrompt = null;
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
  rebuildSnapshot();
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
  if (!deferredPrompt) {
    return { prompted: false, outcome: 'unavailable' };
  }
  const activePrompt = deferredPrompt;
  try {
    await activePrompt.prompt();
    const { outcome } = await activePrompt.userChoice;
    // A BeforeInstallPromptEvent can only be prompted once per spec
    deferredPrompt = null;
    if (outcome === 'accepted') {
      isInstalledState = true;
    }
    rebuildSnapshot();
    return { prompted: true, outcome };
  } catch {
    deferredPrompt = null;
    rebuildSnapshot();
    return { prompted: false, outcome: 'unavailable' };
  }
}

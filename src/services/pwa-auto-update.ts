import { emitAutoUpdateNotice, markPendingAutoUpdateNotice } from './data-schema-version';

export const SW_RELOAD_GUARD_KEY = 'vincentian_sw_reload_ts';
export const MIN_RELOAD_INTERVAL_MS = 15_000;
const MIN_UPDATE_CHECK_INTERVAL_MS = 20_000;

/**
 * Pure guard to prevent accidental reload loops when a new Service Worker activates.
 */
export function shouldTriggerControlledSwReload(
  lastReloadMs: number | null,
  nowMs: number
): boolean {
  if (lastReloadMs === null || !Number.isFinite(lastReloadMs)) return true;
  return nowMs - lastReloadMs >= MIN_RELOAD_INTERVAL_MS;
}

function readLastReloadMs(): number | null {
  try {
    const raw = window.sessionStorage.getItem(SW_RELOAD_GUARD_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeLastReloadMs(nowMs: number): void {
  try {
    window.sessionStorage.setItem(SW_RELOAD_GUARD_KEY, String(nowMs));
  } catch {
    // ignore
  }
}

/**
 * Initializes automatic Service Worker update checks (`skipWaiting` + `clientsClaim` +
 * guarded smooth single reload on `controllerchange`) for installed PWAs and returning tabs.
 */
export function initPwaAutoUpdater(): () => void {
  if (
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    import.meta.env.DEV
  ) {
    return () => {};
  }

  let disposed = false;
  let hadControllerOnBoot = Boolean(navigator.serviceWorker.controller);
  let lastCheckMs = 0;

  const activateWaitingWorker = (reg: ServiceWorkerRegistration) => {
    if (reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  };

  const watchRegistration = (reg: ServiceWorkerRegistration) => {
    activateWaitingWorker(reg);
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          activateWaitingWorker(reg);
        }
      });
    });
  };

  const checkForSwUpdates = async (force = false) => {
    if (disposed || navigator.onLine === false) return;
    const now = Date.now();
    if (!force && now - lastCheckMs < MIN_UPDATE_CHECK_INTERVAL_MS) return;
    lastCheckMs = now;

    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        watchRegistration(reg);
        try {
          await reg.update();
          activateWaitingWorker(reg);
        } catch {
          // Ignore transient network errors while checking sw.js
        }
      }
    } catch {
      // Ignore restricted SW environments
    }
  };

  const onControllerChange = () => {
    if (disposed) return;
    if (!hadControllerOnBoot) {
      hadControllerOnBoot = true;
      return;
    }
    const now = Date.now();
    if (shouldTriggerControlledSwReload(readLastReloadMs(), now)) {
      writeLastReloadMs(now);
      markPendingAutoUpdateNotice('sw_update');
      window.location.reload();
    } else {
      emitAutoUpdateNotice('sw_update');
    }
  };

  const onVisibilityOrOnline = () => {
    if (document.visibilityState === 'hidden') return;
    void checkForSwUpdates(false);
  };

  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) {
      void checkForSwUpdates(false);
    }
  };

  navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
  window.addEventListener('online', onVisibilityOrOnline);
  document.addEventListener('visibilitychange', onVisibilityOrOnline);
  window.addEventListener('focus', onVisibilityOrOnline);
  window.addEventListener('pageshow', onPageShow);

  // Initial check shortly after mount so first paint stays snappy
  const bootTimer = window.setTimeout(() => {
    void checkForSwUpdates(true);
  }, 1500);

  return () => {
    disposed = true;
    window.clearTimeout(bootTimer);
    navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    window.removeEventListener('online', onVisibilityOrOnline);
    document.removeEventListener('visibilitychange', onVisibilityOrOnline);
    window.removeEventListener('focus', onVisibilityOrOnline);
    window.removeEventListener('pageshow', onPageShow);
  };
}

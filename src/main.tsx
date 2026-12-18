import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPwaInstallCapture } from './services/pwa-install-store';
import { markPendingAutoUpdateNotice } from './services/data-schema-version';
import { MIN_RELOAD_INTERVAL_MS, SW_RELOAD_GUARD_KEY } from './services/pwa-auto-update';

// Capture `beforeinstallprompt` & standalone state immediately at boot
if (typeof window !== 'undefined') {
  initPwaInstallCapture();

  if (import.meta.env.DEV && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((reg) => {
        void reg.unregister();
      });
    });
  }

  if (!import.meta.env.DEV && 'serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swReloadTriggered = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || swReloadTriggered) return;
      swReloadTriggered = true;
      try {
        const last = Number(sessionStorage.getItem(SW_RELOAD_GUARD_KEY) || '0');
        if (Date.now() - last < MIN_RELOAD_INTERVAL_MS) return;
        sessionStorage.setItem(SW_RELOAD_GUARD_KEY, String(Date.now()));
      } catch {
        // Ignore restricted sessionStorage environments
      }
      markPendingAutoUpdateNotice('sw_update');
      window.location.reload();
    });

    const registerSw = () => {
      void navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((reg) => {
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          return reg.update().catch(() => undefined);
        })
        .catch(() => undefined);
    };

    if (document.readyState === 'complete') {
      registerSw();
    } else {
      window.addEventListener('load', registerSw, { once: true });
    }
  }

  window.addEventListener('vite:preloadError', () => {
    const key = 'vincentian_chunk_reload_once';
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      window.location.reload();
    }
  });
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPwaInstallCapture } from './services/pwa-install-store';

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

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Recover cleanly if a browser holds a stale Service Worker or outdated hashed chunk
if (typeof window !== 'undefined') {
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

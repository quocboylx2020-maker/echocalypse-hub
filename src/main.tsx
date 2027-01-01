import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import App from './App';

// Register PWA Service Worker on HTTPS hosts (GitHub Pages for Android PWA install).
// On HTTP localhost, automatically unregister any old Service Workers to prevent stale local caches.
if ('serviceWorker' in navigator) {
  if (window.location.protocol === 'https:') {
    window.addEventListener('load', () => {
      const base = import.meta.env.BASE_URL || './';
      const normalizedBase = base.endsWith('/') ? base : `${base}/`;
      navigator.serviceWorker
        .register(`${normalizedBase}sw.js`, { scope: normalizedBase })
        .catch(() => {
          // Ignore SW registration errors in restricted webviews
        });
    });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          void reg.unregister();
        }
      })
      .catch(() => {
        // Ignore cleanup errors
      });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

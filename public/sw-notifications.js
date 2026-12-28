/* Service Worker extension: Immediate Auto-Update (skipWaiting + clientsClaim),
 * Network-First HTML navigation with offline fallback, and Daily Liturgical Push Notifications */

const SW_DATA_SCHEMA_VERSION = '2026.12.28.1';
const HTML_SHELL_CACHE = 'vincentian-html-network-first-v10';
const LEGACY_UNVERSIONED_CACHES = [
  'app-bundles-network-first',
  'kpv-book-json-cache',
  'kpv-book-en-json-cache',
  'vincentian-missal-json-cache',
  'lectionary-json-cache',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(HTML_SHELL_CACHE)
      .then((cache) =>
        fetch('/', { cache: 'no-cache' })
          .then((res) => (res && res.ok ? cache.put('/', res.clone()) : undefined))
          .catch(() => undefined)
      )
      .catch(() => undefined)
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter(
                (key) =>
                  (key.startsWith('vincentian-html-') && key !== HTML_SHELL_CACHE) ||
                  LEGACY_UNVERSIONED_CACHES.includes(key)
              )
              .map((key) => caches.delete(key))
          )
        )
        .catch(() => undefined),
    ])
  );
});

/* Network-First for all HTML page navigations so installed PWAs and returning tabs always
 * receive the newest Vercel deployment when online, falling back to cached app shell offline. */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/__/auth') || url.pathname === '/login' || url.pathname.startsWith('/login/')) return;
  if (/^\/(api|assets|data|src\/assets)\//.test(url.pathname)) return;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4500);
  event.respondWith(
    fetch(req, { cache: 'no-cache', signal: controller.signal })
      .then((networkRes) => {
        clearTimeout(timeoutId);
        if (networkRes && networkRes.ok && networkRes.type === 'basic') {
          const cloneForRoute = networkRes.clone();
          const cloneForShell = networkRes.clone();
          void caches
            .open(HTML_SHELL_CACHE)
            .then((cache) => Promise.all([cache.put(req, cloneForRoute), cache.put('/', cloneForShell)]))
            .catch(() => undefined);
        }
        return networkRes;
      })
      .catch(async () => {
        clearTimeout(timeoutId);
        const cache = await caches.open(HTML_SHELL_CACHE);
        return (
          (await cache.match(req)) ||
          (await cache.match('/')) ||
          (await caches.match('/index.html')) ||
          new Response('Offline', { status: 503, statusText: 'Service Unavailable' })
        );
      })
  );
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Phụng Vụ Vinh Sơn',
    body: 'Đã đến giờ cầu nguyện hôm nay.',
    icon: '/logo-sv.png',
    badge: '/logo-sv.png',
    tag: 'vincentian-daily-liturgy',
    data: { url: '/?open=morning-prayer' },
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
        data: { ...payload.data, ...(parsed.data || {}) },
      };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      badge: payload.badge,
      tag: payload.tag,
      renotify: true,
      data: payload.data,
    })
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (msg.type === 'SHOW_LITURGICAL_NOTIFICATION' && msg.payload) {
    const p = msg.payload;
    event.waitUntil(
      self.registration.showNotification(p.title || 'Phụng Vụ Vinh Sơn', {
        body: p.body || '',
        icon: p.icon || '/logo-sv.png',
        badge: p.badge || '/logo-sv.png',
        tag: p.tag || 'vincentian-daily-liturgy',
        renotify: true,
        data: p.data || { url: '/' },
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || '/?open=morning-prayer';
  const targetKind =
    (event.notification.data && event.notification.data.target) || 'MORNING_PRAYER';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.postMessage({
              type: 'OPEN_LITURGY_TARGET',
              target: targetKind,
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});

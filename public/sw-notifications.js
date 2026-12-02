/* Service Worker extension for Daily Liturgical Push Notifications (Morning Prayer & Mass Readings) */

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Gia Đình Vinh Sơn',
    body: 'Đã đến giờ cầu nguyện hôm nay.',
    icon: '/assets/aistudio/Logo_CM_081c2e08.png',
    badge: '/assets/aistudio/Logo_CM_081c2e08.png',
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

  if (msg.type === 'SHOW_LITURGICAL_NOTIFICATION' && msg.payload) {
    const p = msg.payload;
    event.waitUntil(
      self.registration.showNotification(p.title || 'Gia Đình Vinh Sơn', {
        body: p.body || '',
        icon: p.icon || '/assets/aistudio/Logo_CM_081c2e08.png',
        badge: p.badge || '/assets/aistudio/Logo_CM_081c2e08.png',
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

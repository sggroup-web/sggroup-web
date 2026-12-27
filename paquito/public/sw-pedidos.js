// Service worker del panel de pedidos: recibe las notificaciones push y abre el panel al tocarlas.
self.addEventListener('push', (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch {
    d = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(d.title || 'Paquito · Pedidos', {
      body: d.body || '',
      icon: '/app/icon-192.png',
      badge: '/app/icon-192.png',
      tag: d.tag || undefined,
      data: { url: d.url || '/admin/pedidos' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/admin/pedidos';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if (c.url.includes('/admin')) return c.navigate(url).then((w) => w && w.focus());
      return self.clients.openWindow(url);
    }),
  );
});

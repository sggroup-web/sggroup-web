// Muestra las notificaciones del panel.
self.addEventListener('push', e => {
    const d = e.data ? e.data.json() : {};
    e.waitUntil(self.registration.showNotification(d.titulo || 'Nueva solicitud', {
        body: d.texto || 'Abre el panel para verla.',
        icon: 'icono-192.png'
    }));
});
self.addEventListener('notificationclick', e => {
    e.notification.close();
    e.waitUntil(clients.matchAll({ type: 'window' }).then(async v => {
        const panel = v.find(c => c.url.startsWith(self.registration.scope));
        if (!panel) return clients.openWindow(self.registration.scope);
        await panel.focus();
        panel.postMessage('nueva');
    }));
});

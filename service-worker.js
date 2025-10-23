const CACHE_NAME = 'todo-loist-cache-v1';
const ASSETS_TO_CACHE = [
    '/', // allow index fallback
    '/index.html',
    '/manifest.json',
    '/service-worker.js',
    // add other files you serve (CSS/JS) — core set above keeps app shell offline
];

// Emoji icon used for notifications (remote placeholder)
const EMOJI_ICON = 'https://via.placeholder.com/64/667eea/ffffff?text=%F0%9F%93%85';

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS_TO_CACHE)).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys => Promise.all(
            keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
        )).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    // Only handle GET requests
    if (event.request.method !== 'GET') return;

    event.respondWith(
        caches.match(event.request).then(cached => {
            if (cached) return cached;
            return fetch(event.request).then(resp => {
                // cache same-origin GET responses for offline use
                if (resp && resp.status === 200 && event.request.url.startsWith(self.location.origin)) {
                    const respClone = resp.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(event.request, respClone));
                }
                return resp;
            }).catch(() => {
                // fallback to cached index.html for navigation requests
                if (event.request.mode === 'navigate' || (event.request.headers.get('accept') || '').includes('text/html')) {
                    return caches.match('/index.html');
                }
                return new Response(null, { status: 503, statusText: 'Service Unavailable' });
            });
        })
    );
});

self.addEventListener('push', event => {
    const payload = event.data ? (event.data.json ? event.data.json() : {}) : {};
    const title = payload.title || 'To‑Do Reminder';
    const body = payload.body || 'You have a reminder';
    const options = {
        body,
        icon: EMOJI_ICON,
        badge: EMOJI_ICON,
        requireInteraction: true,
        data: payload.data || {}
    };
    event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
            for (const client of clientList) {
                if (client.url && 'focus' in client) return client.focus();
            }
            if (clients.openWindow) return clients.openWindow('/');
        })
    );
});
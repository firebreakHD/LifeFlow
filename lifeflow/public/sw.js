const cacheName = 'lifeflow-static-0.5.0-' + self.registration.scope;
const assets = ['./', 'app.css', 'desktop.css', 'app.js', 'api-client.js', 'categories.js', 'map-presentation.js', 'maplibre.css',
  'maplibre.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const publicUrls = new Set(assets.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== cacheName && key.startsWith('lifeflow-static-') &&
          key.endsWith('-' + self.registration.scope)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !publicUrls.has(event.request.url)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(event.request) || Response.error();
  }));
});

self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch {}
  event.waitUntil(self.registration.showNotification('LifeFlow', {
    body: typeof payload.body === 'string' ? payload.body : 'Es gibt eine neue Meldung.',
    tag: Number.isSafeInteger(payload.id) ? 'lifeflow-' + payload.id : 'lifeflow',
    icon: new URL('icon-192.png', self.registration.scope).href,
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    const root = new URL(self.registration.scope);
    const client = windows.find(window => {
      const url = new URL(window.url);
      return url.origin === root.origin && url.pathname === root.pathname;
    });
    if (client) {
      await client.focus();
      client.postMessage({type: 'lifeflow:notifications'});
    } else {
      await self.clients.openWindow(new URL('#meldungen', self.registration.scope).href);
    }
  })());
});

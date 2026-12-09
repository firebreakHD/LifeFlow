const cacheName = 'lifeflow-static-0.2.0-' + self.registration.scope;
const assets = ['./', 'app.css', 'app.js', 'api-client.js', 'categories.js', 'maplibre.css',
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

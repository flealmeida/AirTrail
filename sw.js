// Only cache the offline notice. Flight data, auth, map tiles and CDN assets
// always use the network; other GitHub Pages apps are outside this scope.
const CACHE = 'airtrail-offline-v1';
const OFFLINE = new URL('./offline.html', self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(OFFLINE)));
});
self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.mode !== 'navigate' ||
      !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(event.request).catch(async () =>
    (await caches.match(OFFLINE, { cacheName: CACHE })) || Response.error()));
});

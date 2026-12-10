// Only cache the offline notice. Flight data, auth, map tiles and CDN assets
// always use the network; other GitHub Pages apps are outside this scope.
const CACHE = 'airtrail-offline-v3';
const OFFLINE = new URL('./offline.html', self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([OFFLINE, new URL('./logo.svg', self.registration.scope).href])));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith('airtrail-')&&key!==CACHE)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.mode !== 'navigate' ||
      !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(event.request).catch(async () =>
    (await caches.match(OFFLINE, { cacheName: CACHE })) || Response.error()));
});

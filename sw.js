// Lets the online version be installed and open without a connection. Only the page itself is kept: live data goes straight to its source.
const NAME = 'eogis-zone51',
  PAGE = 'EoGIS-Zone51.html',
  FILES = [PAGE, './', 'manifest.webmanifest', 'icons/icon-192.png'];
const KEPT = new Set(FILES.map(f => new URL(f, self.registration.scope).href));
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== 'GET' || !KEPT.has(url)) return;
  const cache = caches.open(NAME),
    old = cache.then(c => c.match(url));
  // Opens the kept copy at once and looks for a newer one, shown the next time.
  const fresh = fetch(url, { cache: 'no-cache' }).then(async r => {
    const o = await old,
      tag = r.headers.get('etag');
    if (r.ok && !(o && tag && o.headers.get('etag') === tag)) await (await cache).put(url, r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(old.then(o => o || fresh));
});

// Offline support. The page itself is checked for updates on every online visit, so a new
// index.html shows up straight away. If you replace three.module.js or an icon, raise VERSION.
const VERSION = 2;
const CACHE = 'abyssal-v' + VERSION;
const CORE = ['./', 'three.module.js'];                             // the game cannot run without these
const EXTRA = ['manifest.json', 'icon-192.png', 'icon-512.png'];
const PAGE_TIMEOUT = 4000;                                          // then a weak signal counts as offline

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE), fresh = f => new Request(f, { cache: 'reload' });
  await cache.addAll(CORE.map(fresh));
  await Promise.allSettled(EXTRA.map(f => cache.add(fresh(f))));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  // only this game's old caches: other projects can share the same github.io address
  for (const key of await caches.keys()) if (key.startsWith('abyssal-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

async function page(event) {
  const cache = await caches.open(CACHE), saved = await cache.match('./');
  const network = fetch(event.request.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await cache.put('./', res.clone());
    return res;
  });
  if (!saved) return network;
  event.waitUntil(network.catch(() => {}));                         // a slow update still gets saved for next time
  const timeout = new Promise(done => setTimeout(done, PAGE_TIMEOUT, saved));
  return Promise.race([network.then(res => res.ok ? res : saved, () => saved), timeout]);
}
async function asset(request) {
  const cache = await caches.open(CACHE), saved = await cache.match(request, { ignoreSearch: true });
  if (saved) return saved;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const root = new URL('./', location).pathname;
  if (request.mode === 'navigate') { if ([root, root + 'index.html'].includes(url.pathname)) e.respondWith(page(e)); }
  else e.respondWith(asset(request));
});

// Fonts come from the phone once seen. Everything else is fetched fresh, with the saved copy as a fallback offline.
const NAME = 'stubs-2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('stubs-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const keep = r => { if (r.ok) { const c = r.clone(); caches.open(NAME).then(x => x.put(e.request, c)); } return r; };
  if (/\/(fonts)\//.test(u.pathname)) e.respondWith(caches.match(e.request).then(h => h || fetch(e.request).then(keep)));
  else e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(keep).catch(() => caches.match(e.request)));
});

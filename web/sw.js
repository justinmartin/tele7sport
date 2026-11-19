// Hors-ligne : réseau d'abord, cache en secours (le catalogue est aussi gardé dans le localStorage).
const CACHE = 't7s-v35';
const SHELL = ['/', '/app.css', '/app.js', '/manifest.webmanifest', '/icon-180.png', '/icon-512.png', '/logo.svg'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== ASSETS).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
// Logos (ESPN) et polices (Google) : cache d'abord, pour que l'app reste complète hors connexion
const ASSETS = 't7s-assets-v1';
const ASSET_HOSTS = /(^|\.)(espncdn\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && ASSET_HOSTS.test(url.hostname)) {
    e.respondWith(caches.open(ASSETS).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') c.put(e.request, r.clone());
      return r;
    }).catch(() => hit))));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/configurateur')) return;
  e.respondWith(
    fetch(e.request)
      .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

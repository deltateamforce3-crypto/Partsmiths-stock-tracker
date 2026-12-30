/* Partsmith Markets service worker: lets the site install as an app and open offline.
   Pages, scripts and styles: network first, so you always get the newest version, falling back
   to the saved copy when offline. Market data (the data branch): network first too, so offline
   visitors still see the last prices they loaded. Firebase, fonts and APIs pass straight through. */
const CACHE = 'partsmith-v1';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  const data = url.hostname === 'raw.githubusercontent.com' && url.pathname.includes('/Partsmiths-stock-tracker/');
  if (!own && !data) return;                       // Firebase, Finnhub, fonts, AI APIs: untouched
  e.respondWith(fetch(req).then(res => {
    if (res.ok && (own || data)) { const copy = res.clone(); const key = data ? new Request(url.origin + url.pathname) : req; caches.open(CACHE).then(c => c.put(key, copy)); }
    return res;
  }).catch(() => caches.match(data ? new Request(url.origin + url.pathname) : req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('/') : Response.error()))));
});

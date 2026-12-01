// Protein Tracker – Offline-Modus: Die App lädt immer die neueste Version von der Homepage.
// Ohne Internet startet sie aus dem Zwischenspeicher.
const PREFIX = "protein-tracker-";
const CACHE = PREFIX + 'v4';
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-180-v2.png", "./icon-192-v2.png", "./icon-512-v2.png"];
const CDN = [];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // nur eigene, alte Zwischenspeicher löschen (andere Apps auf derselben Seite bleiben unberührt)
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
    e.respondWith(
      fetch(req, req.mode === 'navigate' ? { cache: 'no-cache' } : undefined)
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.open(CACHE)
          .then(c => c.match(req, { ignoreSearch: true })
            .then(hit => hit || (req.mode === 'navigate' ? c.match('./index.html').then(h => h || c.match('./')) : undefined)))
          .then(hit => hit || Response.error()))
    );
    return;
  }
  if (CDN.some(p => req.url.startsWith(p))) {
    // Schriften und Bibliotheken: sofort aus dem Speicher, im Hintergrund auffrischen
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit || Response.error());
      return hit || net;
    })));
  }
});

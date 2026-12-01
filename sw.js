// MixBar Service Worker – App offline verfügbar, Updates kommen trotzdem sofort an.
//   App-Dateien (HTML, JS, CSS, Rezepte): erst Netz, offline aus dem Cache
//   Bilder & Schriften: aus dem Cache, im Hintergrund auffrischen
const VERSION = 'mixbar-v10';
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'js/app.js',
  'js/art.js',
  'js/art-spec.js',
  'js/cups.js',
  'js/bar.js',
  'js/host.js',
  'js/photos.js',
  'js/mixxer.js',
  'data/recipes.json',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];
const NET_TIMEOUT = 4000; // danach (schlechtes Netz) lieber die gespeicherte Version zeigen

self.addEventListener('install', (e) => {
  // cache: 'reload' umgeht den HTTP-Cache – sonst landen u. U. noch die alten Dateien im neuen Offline-Speicher
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== `${VERSION}-rt`).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function networkFirst(request, cacheKey = request) {
  const net = fetch(request, { cache: 'no-cache' }).then((res) => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(cacheKey, copy));
    }
    return res;
  });
  const timeout = new Promise((resolve) => { setTimeout(() => resolve(null), NET_TIMEOUT); });
  const fromCache = () => caches.match(cacheKey, { ignoreSearch: true });
  return Promise.race([net.catch(() => null), timeout]).then(async (res) => {
    if (res) return res;
    const cached = await fromCache();
    return cached || net; // nichts gespeichert → doch aufs Netz warten
  });
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const same = url.origin === location.origin;

  if (request.mode === 'navigate') {
    e.respondWith(networkFirst(request, 'index.html'));
    return;
  }
  if (same && /\.(js|mjs|css|json|webmanifest|html)$/.test(url.pathname) && !url.pathname.endsWith('/local-config.js')) {
    e.respondWith(networkFirst(request));
    return;
  }
  if (same && url.pathname.endsWith('/local-config.js')) return; // nur lokal, nie speichern

  // Bilder, Schriften: Cache zuerst, im Hintergrund auffrischen
  e.respondWith(
    caches.match(request).then((cached) => {
      const net = fetch(request)
        .then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(`${VERSION}-rt`).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || net;
    }),
  );
});

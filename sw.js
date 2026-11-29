// MixBar Service Worker – App-Shell offline, Rezepte & Bilder mit Cache.
const VERSION = 'mixbar-v7';
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'js/app.js',
  'js/art.js',
  'js/art-spec.js',
  'js/cups.js',
  'js/photos.js',
  'js/mixxer.js',
  'data/recipes.json',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== `${VERSION}-rt`).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Rezepte: erst Netz (damit neue Rezepte sofort da sind), offline aus dem Cache
  if (url.origin === location.origin && url.pathname.endsWith('/data/recipes.json')) {
    e.respondWith(
      fetch(request)
        .then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(request, copy)); return res; })
        .catch(() => caches.match(request)),
    );
    return;
  }

  // Navigation: App-Shell
  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(() => caches.match('index.html')));
    return;
  }

  // Alles andere (Shell, Fonts, Fotos): Cache zuerst, im Hintergrund auffrischen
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

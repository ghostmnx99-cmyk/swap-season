// Offline support. The version line is filled in by the build, so every release gets a fresh cache.
const V = '2026.12.23-d745d2',
  C = 'swap-season-' + V;
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches.open(C).then((c) =>
      Promise.all(
        FILES.map((f) =>
          fetch(f, { cache: 'reload' }).then((r) => {
            if (!r.ok) throw new Error(f);
            return c.put(f, r);
          }),
        ),
      ),
    ),
  ),
);
self.addEventListener('message', (e) => {
  if (e.data === 'skip') self.skipWaiting();
});
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((x) => x.startsWith('swap-season-') && x !== C).map((x) => caches.delete(x))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    caches
      .open(C)
      .then((c) => c.match(e.request.mode === 'navigate' ? './index.html' : e.request, { ignoreSearch: true }))
      .then((r) => r || fetch(e.request)),
  );
});

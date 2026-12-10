// Service Worker offline-first para Damas Españolas PWA
const CACHE_NAME = 'damas-espanolas-v19';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/rules.js',
  './js/engine.js',
  './js/analysis.js',
  './js/ai-worker.js',
  './js/icons.js',
  './js/pdn.js',
  './js/sound.js',
  './js/storage.js',
  './js/ui.js',
  './manifest.webmanifest',
  './favicon.ico',
  './icons/favicon-16x16.png',
  './icons/favicon-32x32.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './assets/themes/classic_white.png',
  './assets/themes/classic_white_king.png',
  './assets/themes/classic_black.png',
  './assets/themes/classic_black_king.png',
  './assets/themes/slate_white.png',
  './assets/themes/slate_white_king.png',
  './assets/themes/slate_black.png',
  './assets/themes/slate_black_king.png',
  './assets/themes/retro_white.png',
  './assets/themes/retro_white_king.png',
  './assets/themes/retro_black.png',
  './assets/themes/retro_black_king.png',
  './assets/themes/torneo_wp.png',
  './assets/themes/torneo_wk.png',
  './assets/themes/torneo_bp.png',
  './assets/themes/torneo_bk.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});

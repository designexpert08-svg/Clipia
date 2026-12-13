/* Clipia Stream — service worker : l'appli s'ouvre hors ligne et s'installe partout.
   Les appels au serveur de comptes (/api/) et les flux audio/vidéo ne sont jamais mis en cache. */
const VERSION = 'clipia-stream-1.0.0';
const COQUILLE = ['./', './index.html', './style.css', './config.js', './catalogue.js', './app.js', './manifest.webmanifest',
  './icones/stream-32.png', './icones/stream-180.png', './icones/stream-192.png', './icones/stream-512.png', './icones/stream-maskable-512.png'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(COQUILLE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('clipia-stream-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  // réseau d'abord (toujours la dernière version), cache en secours hors ligne
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then((x) => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))));
});

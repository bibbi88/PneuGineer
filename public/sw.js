/* global self, caches, URL, Response, location, fetch */
// PneuGineer service worker: makes the app installable and lets it start offline.
// The whole app is one self-contained index.html, so caching that page (plus the manifest and
// icons) is all it needs. The page is fetched network-first, so an online start always gets the
// latest build; the cached copy is only used when the network is not there.
// Only the app's own page and files in this folder are handled - anything else under the scope
// (the dev/ copy, the Flatpak repository) goes straight to the network.
const CACHE = 'pneugineer:' + self.registration.scope;
const FILES = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
const scopePath = new URL(self.registration.scope).pathname;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.allSettled([c.add('./'), ...FILES.map((f) => c.add(f))])).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(scopePath)) return;
  const rest = url.pathname.slice(scopePath.length);
  if (rest === '' || rest === 'index.html') {
    // the app itself: network first, the cached copy when offline
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('./', copy));
          }
          return res;
        })
        .catch(() => caches.open(CACHE).then((c) => c.match('./')).then((r) => r || Response.error())),
    );
  } else if (FILES.includes(rest)) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(rest).then((r) => r || fetch(req))));
  }
});

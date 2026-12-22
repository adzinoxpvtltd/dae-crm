/* Minimal service worker: lets the app install and shows a friendly page when offline.
   It never caches pages, API responses or any client data. */
const OFFLINE_URL = "/offline.html";

const CACHE = "dae-offline-v3";
const LOGO_URL = "/brand/dae-mark.png";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE_URL, LOGO_URL])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (new URL(req.url).pathname === LOGO_URL) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
    return;
  }
  if (req.mode !== "navigate") return; // everything else goes straight to the network
  event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
});

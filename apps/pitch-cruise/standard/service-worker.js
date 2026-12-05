// This entry now fetches from the network. Only retire its known legacy cache.
const LEGACY_CACHE_NAME = 'pitch-trainer-standard-scope-v4-apps-pitch-cruise';

self.addEventListener('install', (e) => {
    self.skipWaiting();
});

self.addEventListener('activate', (e) => {
    e.waitUntil(caches.delete(LEGACY_CACHE_NAME).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
    e.respondWith(fetch(e.request));
});

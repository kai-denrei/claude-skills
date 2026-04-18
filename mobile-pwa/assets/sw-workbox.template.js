// Custom service worker for Workbox injectManifest mode.
// Article-reader shape by default — adjust routes to fit the app.

import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { NetworkFirst, CacheFirst, StaleWhileRevalidate, NetworkOnly } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { BroadcastUpdatePlugin } from 'workbox-broadcast-update';
import { BackgroundSyncPlugin } from 'workbox-background-sync';

// Precache build artifacts injected at build time.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Enable navigation preload so the network request runs in parallel with SW boot.
self.addEventListener('activate', (event) => {
  event.waitUntil(self.registration.navigationPreload?.enable?.());
});

// HTML navigations — NetworkFirst with fallback to offline.html.
const offlineFallback = '/offline.html';
registerRoute(
  new NavigationRoute(
    new NetworkFirst({
      cacheName: 'pages',
      networkTimeoutSeconds: 3,
      plugins: [new CacheableResponsePlugin({ statuses: [0, 200] })],
    })
  )
);
self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate' && event.request.destination === 'document') {
    event.respondWith(
      (async () => {
        try {
          return (await event.preloadResponse) || (await fetch(event.request));
        } catch {
          const cache = await caches.open('pages');
          return (await cache.match(event.request)) || (await caches.match(offlineFallback));
        }
      })()
    );
  }
});

// Images — CacheFirst, 30d, 60 entries.
registerRoute(
  ({ request }) => request.destination === 'image',
  new CacheFirst({
    cacheName: 'images',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 30 * 24 * 60 * 60 }),
    ],
  })
);

// Fonts — CacheFirst, 1 year.
registerRoute(
  ({ request }) => request.destination === 'font',
  new CacheFirst({
    cacheName: 'fonts',
    plugins: [new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 })],
  })
);

// API GET — NetworkFirst, 5s.
registerRoute(
  ({ url, request }) => url.pathname.startsWith('/api/') && request.method === 'GET',
  new NetworkFirst({
    cacheName: 'api',
    networkTimeoutSeconds: 5,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 24 * 60 * 60 }),
    ],
  })
);

// API mutations — NetworkOnly + Background Sync. One registration per method so Workbox routes each.
const bgSync = new BackgroundSyncPlugin('mutation-queue', { maxRetentionTime: 24 * 60 });
for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
  registerRoute(
    ({ url, request }) => url.pathname.startsWith('/api/') && request.method === method,
    new NetworkOnly({ plugins: [bgSync] }),
    method
  );
}

// Content bodies (articles) — SWR with broadcast so the UI can refresh when the cache updates.
registerRoute(
  ({ url }) => url.pathname.startsWith('/articles/'),
  new StaleWhileRevalidate({
    cacheName: 'articles',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new BroadcastUpdatePlugin(),
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 90 * 24 * 60 * 60 }),
    ],
  })
);

// Consent-gated skipWaiting — only takes over when the main thread asks.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

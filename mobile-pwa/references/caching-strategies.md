# Caching Strategies

Five strategies cover 95% of cases. Match strategy to resource type, not to "what feels fast."

## Decision in one paragraph

Is the resource **build-versioned** (filename changes on each deploy)? Cache-first is safe. Is it **mutable at a stable URL** (HTML, API JSON)? Network-first with a timeout. Is the resource **large and read-mostly** and can tolerate a slightly stale version while a fresh one is fetched? Stale-while-revalidate. Is the request a **mutation**? NetworkOnly, with Background Sync queueing. Is the resource **non-cacheable** (analytics, auth)? NetworkOnly, no plugins.

## 1. CacheFirst

Serve from cache. If miss, fetch from network, store, serve.

**When**: hashed assets, fonts, images.

Vanilla:

```js
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.destination === 'image') {
    event.respondWith((async () => {
      const cache = await caches.open('images');
      const cached = await cache.match(request);
      if (cached) return cached;
      const fresh = await fetch(request);
      if (fresh.ok) cache.put(request, fresh.clone());
      return fresh;
    })());
  }
});
```

Workbox:

```js
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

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
```

**Trap**: cache poisoning. If a bad response sneaks into cache, CacheFirst keeps serving it. Filter aggressively with `CacheableResponsePlugin`. Never CacheFirst an unhashed asset.

## 2. NetworkFirst

Try network with a timeout. If network fails or times out, serve from cache.

**When**: HTML navigation, API GET, anything where freshness matters and offline is the fallback.

Vanilla:

```js
async function networkFirst(request, cacheName, timeoutMs = 3000) {
  const cache = await caches.open(cacheName);
  try {
    const fresh = await Promise.race([
      fetch(request),
      new Promise((_, r) => setTimeout(() => r(new Error('timeout')), timeoutMs)),
    ]);
    if (fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw new Error('No network, no cache');
  }
}
```

Workbox:

```js
import { NetworkFirst } from 'workbox-strategies';

registerRoute(
  ({ url, request }) => url.pathname.startsWith('/api/') && request.method === 'GET',
  new NetworkFirst({
    cacheName: 'api',
    networkTimeoutSeconds: 5,
    plugins: [new CacheableResponsePlugin({ statuses: [0, 200] })],
  })
);
```

`networkTimeoutSeconds` is the whole point — without it, a flaky 30-second network stalls the UI.

## 3. StaleWhileRevalidate

Serve cache immediately. Fetch fresh in background. Next request gets the fresh version.

**When**: content that is OK slightly stale and read frequently — article bodies, avatars, feed items.

Vanilla:

```js
async function swr(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request).then((res) => {
    if (res.ok) cache.put(request, res.clone());
    return res;
  });
  return cached || fetchPromise;
}
```

Workbox with broadcast updates:

```js
import { StaleWhileRevalidate } from 'workbox-strategies';
import { BroadcastUpdatePlugin } from 'workbox-broadcast-update';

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
```

On the main thread, listen for update messages:

```js
navigator.serviceWorker.addEventListener('message', (event) => {
  if (event.data?.meta === 'workbox-broadcast-update') {
    const { cacheName, updatedURL } = event.data.payload;
    // re-render the affected view or toast "New content available"
  }
});
```

## 4. NetworkOnly

Always network. Never cache.

**When**: analytics beacons, auth, anything with side effects, mutations.

Workbox:

```js
import { NetworkOnly } from 'workbox-strategies';
import { BackgroundSyncPlugin } from 'workbox-background-sync';

const bgSync = new BackgroundSyncPlugin('mutation-queue', { maxRetentionTime: 24 * 60 });

for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
  registerRoute(
    ({ url, request }) => url.pathname.startsWith('/api/') && request.method === method,
    new NetworkOnly({ plugins: [bgSync] }),
    method
  );
}
```

Background Sync: if the request fails while offline, it's queued in IndexedDB and retried when the browser detects connectivity. iOS Safari does not implement Background Sync; mutations there fail immediately and the UI must handle it (retry button, offline queue in app state).

## 5. CacheOnly

Return from cache. Never hit network.

**When**: precached assets where you've guaranteed everything is there. Rare.

```js
import { CacheOnly } from 'workbox-strategies';

registerRoute(
  ({ url }) => url.pathname === '/logo.svg',
  new CacheOnly({ cacheName: 'precache' })
);
```

Mostly used implicitly by `precacheAndRoute` from `workbox-precaching`.

## Custom strategies

When the five above don't fit. Example: CacheFirst with network update after `maxAgeSeconds`:

```js
import { Strategy } from 'workbox-strategies';

class CacheFirstWithStaleRefresh extends Strategy {
  async _handle(request, handler) {
    const cache = await self.caches.open(this.cacheName);
    const cached = await cache.match(request);
    if (cached) {
      const cachedDate = new Date(cached.headers.get('date') || 0).getTime();
      if (Date.now() - cachedDate > this.maxAgeMs) {
        handler.fetchAndCachePut(request).catch(() => {});
      }
      return cached;
    }
    return handler.fetchAndCachePut(request);
  }
}
```

Extend `Strategy`, implement `_handle`, use `handler.fetch`/`handler.fetchAndCachePut`/`handler.cacheMatch`/`handler.cachePut` rather than calling `fetch`/`caches` directly — the handler adds plugin hooks.

## Cache partitioning

For multi-user shared devices, prefix cache names by user id. On logout, delete caches matching the prefix.

```js
const cacheName = `articles-${userId}`;

// logout
const keys = await caches.keys();
await Promise.all(keys.filter((k) => k.endsWith(`-${userId}`)).map((k) => caches.delete(k)));
```

Never put another user's cached data in the shared cache. A SW running for user A can still serve a cached response that was populated for user B.

## Cache size management

`ExpirationPlugin` enforces two limits:

```js
new ExpirationPlugin({
  maxEntries: 60,                   // LRU eviction beyond this count
  maxAgeSeconds: 30 * 24 * 60 * 60, // hard TTL
  purgeOnQuotaError: true,          // drop this cache's oldest entries on QuotaExceededError
})
```

Under storage pressure, the browser can evict entire caches. `purgeOnQuotaError` lets Workbox proactively make room by evicting old entries in this cache before that happens.

## Opaque responses

Cross-origin requests without CORS (`fetch('https://cdn.example.com/foo.js')` without `crossorigin`) return opaque responses. Status is always reported as 0, body is unreadable. They can be cached, but:

- Size is unknown to the SW (reported as 0) but counts against quota
- You cannot verify they were successful — a 500 looks the same as a 200
- `CacheableResponsePlugin` needs `statuses: [0, 200]` to accept them

Prefer CORS. If you must cache opaque responses, use tight `maxEntries` limits and short TTLs.

## Range requests

Audio and video often request byte ranges. A naive `cache.match` doesn't respect the `Range` header.

```js
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { RangeRequestsPlugin } from 'workbox-range-requests';

registerRoute(
  ({ request }) => request.destination === 'video' || request.destination === 'audio',
  new CacheFirst({
    cacheName: 'media',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new RangeRequestsPlugin(),
    ],
  })
);
```

## Strategy picker

| Resource | Strategy | Why |
|---|---|---|
| HTML navigation | NetworkFirst 3s | Freshness matters; offline fallback to cache or `offline.html` |
| Hashed JS/CSS | StaleWhileRevalidate | Filename changes when content changes — cache is always correct |
| Unhashed JS/CSS | NetworkFirst | Without content hashing you cannot trust the cache |
| Images | CacheFirst | Large, immutable, cacheable indefinitely |
| Fonts | CacheFirst 1y | Fonts never change |
| API GET | NetworkFirst 5s | Data freshness beats latency most of the time |
| API mutations | NetworkOnly + bgSync | Never cache; queue on failure |
| Article/content | StaleWhileRevalidate + broadcast | Tolerable stale, faster UX, refresh UI on update |
| Analytics | NetworkOnly | Side effect; caching is wrong |
| Auth tokens | NetworkOnly | Security; caching is wrong |

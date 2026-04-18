# Testing

Three layers: offline simulation (Playwright), unit tests on Workbox strategies, and real-device verification. Lighthouse moved the goalposts in v12 — adjust expectations.

## Playwright — offline behavior

```ts
import { test, expect } from '@playwright/test';

test('offline navigation serves cached page', async ({ page, context }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Article: Foo' }).click();
  await expect(page).toHaveURL(/\/articles\/foo/);

  // Prime cache for the current URL
  await page.reload();

  // Now go offline and revisit
  await context.setOffline(true);
  await page.goto('/articles/foo');
  await expect(page.locator('h1')).toContainText('Foo');
});

test('uncached route shows offline.html', async ({ page, context }) => {
  await page.goto('/');                    // registers SW, precaches shell + offline.html
  await context.setOffline(true);
  await page.goto('/articles/never-seen');
  await expect(page.locator('h1')).toContainText('Offline');
});

test('Background Sync queues a failed POST', async ({ page, context }) => {
  await page.goto('/');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Bookmark' }).click();
  // optimistic UI shows the bookmark
  await expect(page.locator('.bookmark-indicator')).toBeVisible();

  // Come back online — SW drains the queue
  await context.setOffline(false);
  // The POST is replayed; assert server state or the UI reconciliation
});
```

Gotchas:
- `context.setOffline(true)` simulates offline at the request layer. The SW still runs.
- The SW must be registered before going offline — navigate once while online first.
- Playwright's own socket to the page may show "online" briefly; use `await page.waitForEvent('console', ...)` or explicit assertions, not timers.

### Clearing state between tests

The SW, Cache Storage, and IndexedDB persist across tests in the same context. Isolate:

```ts
test.beforeEach(async ({ context }) => {
  await context.clearCookies();
  await context.clearPermissions();
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map((n) => caches.delete(n)));
  });
});
```

For stronger isolation, use a fresh `browser.newContext()` per test.

## Unit tests on Workbox

Workbox strategies are classes with a `handle(event)` method. Test them with mocked `Request`/`Response`/`Cache`.

```ts
import { NetworkFirst } from 'workbox-strategies';

test('NetworkFirst falls back to cache on network failure', async () => {
  const cache = await caches.open('test');
  await cache.put(new Request('/foo'), new Response('cached'));

  const strat = new NetworkFirst({ cacheName: 'test', networkTimeoutSeconds: 0.1 });
  // Stub fetch to hang
  (globalThis as any).fetch = () => new Promise(() => {});

  const res = await strat.handle({ request: new Request('/foo'), event: new FetchEvent('fetch', { request: new Request('/foo') }) });
  expect(await res.text()).toBe('cached');
});
```

In Vitest/Jest + JSDOM, `Cache` and `Request`/`Response` need polyfills. `happy-dom` has better service-worker primitives. For richer SW simulation: `service-worker-mock` or `@workbox/sw-stubs`.

## Integration — service-worker-mock

For Workbox logic too deep for JSDOM stubs:

```ts
import makeServiceWorkerEnv from 'service-worker-mock';

beforeEach(() => {
  Object.assign(globalThis, makeServiceWorkerEnv());
  // Now 'self', 'addEventListener', 'caches' are available
});
```

This lets you require your SW source and trigger fake `install`/`activate`/`fetch` events.

## Lighthouse — post-v12 reality

Lighthouse 12.0 (January 2024) **removed the PWA category**. There is no longer a "PWA score." This breaks old CI assertions and outdated tutorials.

What exists now:
- **Installability audit** (boolean): does the manifest + SW meet install criteria?
- **HTTPS audit** (boolean)
- Accessibility, Performance, SEO, Best Practices scores — unchanged

For CI, use `lighthouse-ci`:

```bash
npm i -D @lhci/cli
```

```json
{
  "ci": {
    "assert": {
      "assertions": {
        "installable-manifest": ["error", { "minScore": 1 }],
        "service-worker": ["error", { "minScore": 1 }],
        "is-on-https": ["error", { "minScore": 1 }],
        "categories:performance": ["warn", { "minScore": 0.8 }]
      }
    }
  }
}
```

Do not assert on `categories:pwa` — it doesn't exist.

## Real-device matrix

Testing only on Chrome DevTools misses half the bugs. Minimum shipping matrix:

| Platform | Required | Nice |
|---|---|---|
| Chrome latest on Android | Yes | — |
| Safari on current iOS | Yes | — |
| Safari on iOS previous major | Yes | — |
| Samsung Internet | If Asia/Europe market | — |
| Firefox Android | Occasional | — |
| Chrome/Edge desktop | Yes for desktop install cases | — |

For iOS without owning a device: BrowserStack, Sauce Labs, or borrow one. Simulators miss push, install UI quirks, storage eviction, and real-network flakiness.

### What to check on device

- Install flow end-to-end (home screen icon, launch, splash, first paint)
- Offline mode: navigate through cached routes, try uncached route
- Push (if used): permission prompt, receive push, tap → open correct URL
- Kill the app, reopen — state restores cleanly
- Airplane mode → online transition — queued mutations flush
- After 14 days idle on iOS — storage eviction behavior

## Flake causes

Timing races are the main source:
- SW activation takes a variable number of ms; assertions right after registration fail randomly
- Cache writes are async; asserting `cache.match` immediately after `cache.put` without awaiting fails
- `controllerchange` may fire before listeners attach — attach before registering
- Navigation preload + SW boot races: assertions that depend on preload response need to settle

Fix by awaiting explicit state:

```ts
await page.evaluate(() => navigator.serviceWorker.ready);
```

## What to measure

Beyond Lighthouse:
- **Install rate**: `appinstalled` events / install-prompt shown
- **7-day retention of installed users vs browser users**
- **Offline success rate**: of navigations made offline, how many resolved (cache hit or offline.html shown vs browser error page)
- **Update adoption time**: how long from SW `waiting` to `activated` on average (proxy for toast-CTR)
- **Push CTR**: tap rate on delivered notifications

# Service Worker

Lifecycle, registration, update UX, and debugging. Framework-agnostic.

## Registration

Register late — after the page has done first paint. The SW is a background concern; it should not block interactive.

```js
// src/sw-register.ts
export function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/', type: 'module' });
      // trigger an update check once per session
      reg.update().catch(() => {});
    } catch (err) {
      console.warn('SW registration failed', err);
    }
  });
}
```

`type: 'module'` lets you use `import` in the SW source. Without it, SW code must be bundled to IIFE.

### Scope

A SW can only control URLs at or below its own path:

| SW URL | Controls |
|---|---|
| `/sw.js` | everything under `/` |
| `/app/sw.js` | everything under `/app/` |

You cannot register `/sub/sw.js` with `scope: '/'`. You can register `/sw.js` with a narrower scope (`/app/`), but usually leave it at root.

If serving from a CDN path, the `Service-Worker-Allowed: /` response header on the SW file lets you register with a wider scope than the SW's own path.

## Lifecycle

```
installing ──► installed/waiting ──► activating ──► activated
     │                │                                 │
     └────────────────┴────────► redundant ◄────────────┘
```

| State | Meaning |
|---|---|
| `installing` | `install` event running; `event.waitUntil(...)` keeps the worker alive |
| `installed` / `waiting` | New SW ready but not controlling; current SW still runs |
| `activating` | Old SW is gone; `activate` event running |
| `activated` | This SW controls clients |
| `redundant` | Replaced by a newer SW, or registration unregistered |

The key insight: a new SW **waits** by default. Open tabs keep using the old SW until they all close (or someone calls `skipWaiting`). This is a feature — it prevents version drift between code that was loaded with the old SW and code that would be served by the new one.

### Update detection

The browser checks for a new SW:
- On every navigation (throttled to 24h if `Cache-Control` on the SW file doesn't forbid caching)
- When you call `reg.update()`
- Every 24h regardless

Serve `sw.js` with `Cache-Control: no-cache` (not `no-store` — you want revalidation, not forbidding cache). Any byte-level diff in the SW file triggers an update.

## Update UX — the critical trap

The wrong way (breaks in-flight sessions):

```js
// ❌ DO NOT
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
```

This takes over immediately. A page that loaded with the old SW's asset hashes will start getting responses from the new SW's caches — hashes don't match, chunks fail to load, runtime errors.

### The right way

SW side — wait for consent:

```js
// sw.js
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
```

Main thread — detect, prompt, reload:

```js
// src/sw-update.ts
export function watchForUpdate(onAvailable: (sw: ServiceWorker) => void) {
  navigator.serviceWorker.getRegistration().then((reg) => {
    if (!reg) return;
    const check = () => {
      if (reg.waiting) onAvailable(reg.waiting);
    };
    check();
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing;
      if (!sw) return;
      sw.addEventListener('statechange', () => {
        if (sw.state === 'installed' && navigator.serviceWorker.controller) onAvailable(sw);
      });
    });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload());
}

// consumer
watchForUpdate((sw) => {
  showToast('New version available. Refresh?', {
    onAccept: () => sw.postMessage({ type: 'SKIP_WAITING' }),
  });
});
```

Flow:
1. `updatefound` fires → new SW is `installing`
2. Transition to `installed` while `navigator.serviceWorker.controller` is set → means old SW is controlling, new one is waiting
3. User accepts → post `SKIP_WAITING`
4. New SW activates → `controllerchange` fires → reload

React hook variant: `assets/useServiceWorkerUpdate.ts`.

### When to use `skipWaiting` automatically

Acceptable cases:
- First install ever (no prior controller) — no sessions to break
- Emergency killswitch deploy — you're overriding broken behavior
- Apps with extremely short sessions where a reload is imperceptible

For all other cases, prompt.

## Navigation Preload

SW boot takes tens to hundreds of ms. Without preload, every SW-controlled navigation waits for the SW to start before the network request even goes out.

```js
// sw.js
self.addEventListener('activate', (event) => {
  event.waitUntil(self.registration.navigationPreload?.enable?.());
});

// in your navigation fetch handler
self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      const preload = await event.preloadResponse;
      return preload || fetch(event.request);
    })());
  }
});
```

This parallelizes: browser starts the network request and boots the SW at the same time; your handler picks whichever is ready. Works in Chromium and Firefox. Safari ignores it but doesn't error.

## Emergency killswitch

If a deployed SW is broken, you need a way to unregister it on next visit.

Deploy a minimal SW at `/sw.js`:

```js
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const regs = await self.registration.unregister();
    const clients = await self.clients.matchAll();
    for (const client of clients) client.navigate(client.url);
  })());
});
```

Next page load after the old SW gives up (24h max, or when the user reloads), this SW takes over, unregisters itself, and reloads all tabs into an un-worker'd page.

Keep a killswitch SW ready as a separate deploy target.

## Debugging

### Chrome DevTools

- **Application → Service Workers**: current registration, waiting/active state, unregister button, "Update on reload" toggle, "Bypass for network"
- **Application → Manifest**: parsed manifest, warnings
- **Application → Cache Storage**: inspect every cache, delete entries
- **Network → Service Worker column**: shows which requests were served by the SW
- `chrome://serviceworker-internals`: low-level logs

### Safari Web Inspector

- **Storage → Service Workers**: registration info (limited compared to Chrome)
- **Develop → Service Workers**: inspect running workers
- Safari SW debugging is less capable; use Chrome for most diagnosis and verify in Safari on real device

### Firefox

- `about:debugging#/runtime/this-firefox`: workers, push events, unregister

## Detecting first registration vs update

```js
navigator.serviceWorker.getRegistration().then((reg) => {
  if (!reg) {
    // first install
  } else if (reg.waiting) {
    // update ready
  } else if (reg.installing) {
    // currently updating
  } else {
    // steady state
  }
});
```

First install is special — the page that triggered registration is not controlled by the SW yet (unless you `clients.claim()`). Responses come from network. Subsequent navigations are controlled.

## Common pitfalls

- **Importing non-SW code**: The SW runs in a separate global. It has no `window`, no `document`, no DOM. Import only code that's SW-safe (no `localStorage`, etc.).
- **Opaque caches growing unbounded**: Cross-origin requests without CORS return opaque responses (status 0, body unreadable). They still take up storage by their transferred size. Use `ExpirationPlugin` with `maxEntries`.
- **Dev vs prod SW drift**: Use `devOptions.enabled: false` in `vite-plugin-pwa` unless actively debugging. Stale SW state in dev burns hours.
- **Chrome Lighthouse "new service worker" warning**: Happens if Lighthouse audits while a new SW is waiting. Either run audits in Incognito or wait for activation.
- **`navigator.serviceWorker.ready` never resolves**: SW registration failed. Check console for the actual error; usually a syntax error in the SW file or a wrong MIME type.

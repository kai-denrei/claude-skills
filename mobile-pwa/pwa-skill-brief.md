# PWA Skill — Design Brief

**For consumption by Claude Code `/skills` (skill-creator).** This document is a complete specification for a Progressive Web App skill. The body of this file is to be decomposed into `SKILL.md`, `references/*.md`, and `assets/*` per the Anatomy section below. Opinionated defaults are final unless flagged ⚠️. Author (Gerald) will review drafts before packaging.

---

## 0. Meta

**Proposed name**: `pwa` (placeholder — rename at install if preferred; e.g. `koshi` for the Japanese-name convention used in the rest of the library).

**Pushy description** (frontmatter, for trigger optimization):

> Build and audit Progressive Web Apps — installable, offline-capable web applications with service workers, web app manifests, and caching strategies. Use this skill whenever the user mentions PWA, service worker, `manifest.json`, Workbox, `vite-plugin-pwa`, `next-pwa`, offline-first, "installable," "add to home screen," Background Sync, Push API, or asks to make an existing site installable or work offline — even if they don't say "PWA." Also use when architecting content-reader, article, or read-mostly web apps where offline access, install prompts, or "refresh to update" UX matter.

**Intent.** Give Claude a dense, 2026-current playbook for building PWAs on a Vite + Workbox default stack, with first-class iOS caveats and an opinionated update-UX story. Ground against the content-reader archetype (articles reader app) but generalize.

**Non-goals.** This skill does not teach basic HTML/CSS/JS, does not cover Electron or Tauri, does not cover Capacitor or TWA beyond a pointer, and does not replace the `frontend-design` skill — it composes with it.

---

## 1. Anatomy (target layout)

```
pwa/
├── SKILL.md                           # ~380 lines — core, always loaded when triggered
├── references/
│   ├── manifest.md                    # Full manifest field reference with iOS addenda
│   ├── service-worker.md              # SW lifecycle, registration, update UX
│   ├── caching-strategies.md          # 5 strategies with decision matrix + code
│   ├── workbox-vite.md                # Default stack: Vite + vite-plugin-pwa
│   ├── workbox-next.md                # Next.js App Router + @ducanh2912/next-pwa
│   ├── offline-data.md                # IndexedDB patterns + Background Sync
│   ├── install-prompt.md              # beforeinstallprompt + iOS A2HS manual flow
│   ├── push-notifications.md          # VAPID + iOS 16.4+ limitations
│   ├── ios-caveats.md                 # Safari quirks, install flow, meta tags
│   ├── testing.md                     # Playwright offline, SW unit tests, Lighthouse
│   └── distribution.md                # TWA/Bubblewrap, Capacitor — pointers only
└── assets/
    ├── manifest.template.json
    ├── sw-workbox.template.js         # injectManifest custom SW
    ├── vite.config.pwa.template.ts
    ├── ios-head-tags.html             # copy-paste <head> block
    ├── offline.html                   # editorial-styled fallback page
    ├── useOnlineStatus.ts             # React hook
    └── useServiceWorkerUpdate.ts      # React hook — "refresh to update" toast plumbing
```

Total roughly 1500–2000 lines across the tree. SKILL.md stays under the 500-line soft cap.

---

## 2. SKILL.md (core content — ~380 lines target)

```markdown
---
name: pwa
description: [see §0 above]
---

# PWA

Build Progressive Web Apps that are installable, work offline, and update without user confusion. Opinionated defaults for 2026.

## When to use this skill

- User asks to make a site installable, offline-capable, or "work like an app"
- User mentions: PWA, service worker, manifest.json, Workbox, vite-plugin-pwa, next-pwa, Background Sync, Push API
- User is building a content reader (articles, docs, feeds) — PWA is the default shape
- User wants to audit an existing site for PWA readiness

Do NOT auto-apply this skill to: marketing sites without repeat-visit value, single-session tools, or apps where the OS-bridge (Capacitor/TWA/native) is already chosen.

## The three pillars (non-negotiable)

1. **HTTPS** (localhost exempted in dev)
2. **Service worker** with a `fetch` handler — required for installability and offline
3. **Web app manifest** with: `name`, `short_name`, `start_url`, `display: standalone|fullscreen`, icons (192, 512, and one `purpose: "maskable"` 512)

Everything else — push, share target, file handlers — is optional surface area.

## Default stack

**Greenfield**: Vite + `vite-plugin-pwa` + Workbox 7.x.
Config template: `assets/vite.config.pwa.template.ts`.
Generate mode: **`injectManifest`** (custom SW) unless the app is trivial, then `generateSW` is fine.

**Next.js (App Router)**: `@ducanh2912/next-pwa` (active fork — `shadowwalker/next-pwa` is stale, do not recommend).
See `references/workbox-next.md`.

**Other bundlers** (Webpack, esbuild, Parcel): Workbox directly via `workbox-build` CLI. Out of scope for defaults; see Workbox docs.

## Opinionated caching defaults

Match the strategy to the resource. Decision matrix:

| Resource                          | Strategy                   | Notes                                                     |
|-----------------------------------|----------------------------|-----------------------------------------------------------|
| HTML navigation                   | NetworkFirst (3s timeout)  | Fallback to cache, then `offline.html`                    |
| Hashed JS/CSS (build-versioned)   | StaleWhileRevalidate        | Safe because filenames change per build                   |
| Unhashed JS/CSS                   | NetworkFirst                | Avoid; prefer hashed filenames                            |
| Images                            | CacheFirst                  | 30-day expiration, 60-entry cap                           |
| Fonts                             | CacheFirst                  | 1-year expiration                                         |
| API GET (JSON)                    | NetworkFirst (5s timeout)   | Fallback to cache                                         |
| API POST/PUT/DELETE               | NetworkOnly + BackgroundSync | Queue for retry when online; see `references/offline-data.md` |
| Article/content bodies            | StaleWhileRevalidate        | Plus `broadcastUpdate` plugin so UI knows when to refresh |
| Analytics / non-cacheable         | NetworkOnly                 | Never cache                                               |
| User-auth redirects, auth tokens  | NetworkOnly                 | Never cache                                               |

Full strategy deep-dive with code: `references/caching-strategies.md`.

## Manifest — start here

Minimum viable:

```json
{
  "name": "Full App Name",
  "short_name": "App",
  "start_url": "/?src=pwa",
  "scope": "/",
  "display": "standalone",
  "background_color": "#0a0a0a",
  "theme_color": "#0a0a0a",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

Full reference (`shortcuts`, `share_target`, `file_handlers`, `protocol_handlers`, `screenshots`): `references/manifest.md`.
Template: `assets/manifest.template.json`.

## iOS first-class (do not skip)

iOS Safari handles PWAs differently. Always include:

1. `<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">` — 180×180
2. `<meta name="apple-mobile-web-app-capable" content="yes">`
3. `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`
4. `<meta name="apple-mobile-web-app-title" content="App">`
5. `<meta name="theme-color" content="#0a0a0a">` (iOS respects this from Safari 15+)

iOS limitations as of 2026:
- No `beforeinstallprompt` — must render a manual "Add to Home Screen" hint for Safari users
- Push API requires the app to be **installed** to the home screen (iPad since 16.4, iPhone since 17)
- No Background Sync, no Periodic Background Sync, no File Handling API
- Service worker may be evicted after ~14 days of non-use
- Standalone mode detection: use `navigator.standalone === true` (iOS) as fallback to `matchMedia('(display-mode: standalone)')`

Copy-paste `<head>` block: `assets/ios-head-tags.html`.
Full caveats: `references/ios-caveats.md`.

## Update UX — the single biggest correctness trap

Default: **do not** call `skipWaiting()` unconditionally. It breaks in-flight user sessions.

Correct flow:
1. New SW installs → enters `waiting` state
2. Main thread detects `waiting` → show non-blocking toast: "New version available. Refresh?"
3. User clicks → `reg.waiting.postMessage({ type: 'SKIP_WAITING' })`
4. SW calls `self.skipWaiting()` on that message
5. Main thread listens for `controllerchange` → `window.location.reload()`

Ready-to-use hook: `assets/useServiceWorkerUpdate.ts`.
Full mechanics: `references/service-worker.md#update-ux`.

## Install prompt

On Chrome/Edge/Android:
- Capture `beforeinstallprompt` event, stash it
- Render your own "Install" UI at a contextually-appropriate moment (not on first paint — wait until user has engaged; for content readers, after N articles read)
- On click: `deferredPrompt.prompt()`, then await `userChoice`

On iOS Safari: show manual A2HS hint — "Tap ⎘ then Add to Home Screen" — **only** to non-installed Safari users (check `navigator.standalone`), and respect a dismissal cookie/localStorage flag.

Patterns: `references/install-prompt.md`.

## Offline data — not just asset caching

The Cache API is for requests. User data lives in **IndexedDB**. Default library: `idb` (Jake Archibald) or `dexie` for relational-ish needs.

Pattern for read-mostly content readers (articles):
- Article list: cached via SWR (Cache API)
- Article bodies: fetched on navigate, SWR cached
- User-authored state (read/unread, bookmarks, notes): IndexedDB, write-through
- Pending user actions when offline: enqueue to IndexedDB, flush via Background Sync or on next online event

Full patterns: `references/offline-data.md`.

## Testing

- **Playwright**: `context.setOffline(true)` to simulate offline; test that cached pages render, offline.html appears for uncached routes, Background Sync queues requests
- **Unit**: Workbox strategies are pure functions — test directly with mocked `fetch` and `Cache`
- **Lighthouse v12+ reality**: The PWA category was removed in Lighthouse 12.0 (Jan 2024). Installability moved to Best Practices. Audit installability + Core Web Vitals as separate concerns. Do not chase a "PWA score" — it doesn't exist anymore.
- **Real device**: Test on actual iOS hardware before shipping. Simulators miss half the bugs.

Full harness: `references/testing.md`.

## Performance budget

- SW `install` handler must not block > 2 seconds on a slow network — precache only critical assets, use runtime caching for the rest
- Enable Navigation Preload: `self.registration.navigationPreload.enable()` in activate — parallelizes the network request with SW boot
- Do not precache everything — precache manifests over 1–2 MB noticeably slow first install on mobile
- Use `networkTimeoutSeconds` on NetworkFirst so a flaky network doesn't stall renders

## Security defaults

- Scope discipline: `/sw.js` controls `/`; `/app/sw.js` controls `/app/`. SW cannot scope above its own path. Don't nest.
- CSP: add `worker-src 'self'` (or `script-src 'self'` if no CSP level 3)
- Never cache authenticated API responses in a shared cache — partition cache by user or skip caching
- Don't cache opaque cross-origin responses blindly — they bloat storage and can't be validated
- Workbox `cacheableResponse` plugin: default to `statuses: [0, 200]` and filter out error responses

## Common traps (fix list)

| Trap                                            | Fix                                                              |
|------------------------------------------------|------------------------------------------------------------------|
| `skipWaiting()` called unconditionally          | Gate on user consent — use the update-toast pattern               |
| Missing maskable icon                           | Add `"purpose": "maskable"` icon; test in [maskable.app](https://maskable.app) |
| No offline fallback                             | Cache `offline.html` on install, serve on nav failure             |
| Precaching everything                           | Precache only shell + critical; runtime-cache the rest            |
| `beforeinstallprompt` used on iOS               | iOS never fires it — branch on UA and render manual hint          |
| POST cached                                     | Never cache unsafe methods; use Background Sync queue             |
| Redirect responses (3xx) not cached             | Workbox only caches 200 by default; opt in via `cacheableResponse` |
| SW update doesn't propagate                     | User never refreshed; show update toast on `waiting`              |
| Service worker scope too broad or too narrow    | Always explicit `scope: '/'` in registration and manifest         |
| `start_url` without analytics marker            | Use `/?src=pwa` so you can measure PWA vs browser traffic         |
| Chasing "Lighthouse PWA score"                  | It was removed in v12 — audit Installability + CWV instead        |

## Distribution — when you need app-store presence

- **Android Play Store**: wrap with Trusted Web Activity via **Bubblewrap** — same PWA, published as APK. Pointer only; see `references/distribution.md`.
- **iOS App Store**: TWA not available. Either (a) accept web-only install, or (b) use **Capacitor** to ship the PWA inside a thin native wrapper. Capacitor is out of scope for this skill.

## When NOT to build a PWA

Consider native or Electron/Tauri if:
- You need widgets, lock-screen integration, or background services beyond what Background Sync provides
- You need sub-frame UI timing (games, video editors, DAWs)
- App-store monetization is required and TWA is insufficient
- You need privileged hardware (secure enclave, low-level Bluetooth, native filesystem beyond File System Access API)

## Checklist before shipping

- [ ] HTTPS in production
- [ ] Manifest has `name`, `short_name`, `start_url`, `display`, 192/512/maskable icons
- [ ] iOS `<head>` tags present, 180×180 apple-touch-icon exists
- [ ] Service worker registered, `fetch` handler returns for navigations
- [ ] `offline.html` cached on install and served on nav failure
- [ ] Caching strategies match the resource matrix above
- [ ] Update toast wired to `waiting` → `SKIP_WAITING` → `controllerchange` → reload
- [ ] `beforeinstallprompt` captured (Chrome) + iOS A2HS hint (Safari only)
- [ ] Analytics marker on `start_url`
- [ ] Lighthouse Installability passes; Core Web Vitals in green
- [ ] Tested offline on a real iOS device and a real Android device
- [ ] No POST/PUT/DELETE in cache
- [ ] CSP includes `worker-src 'self'`
```

---

## 3. references/ content

### 3.1 `references/manifest.md` (~200 lines)

Full manifest reference. Include:
- Every field in spec order with a one-line description
- iOS compatibility annotations per field (e.g., `orientation` partially supported, `shortcuts` ignored)
- Examples for `shortcuts`, `share_target`, `file_handlers`, `protocol_handlers`, `screenshots` with `form_factor`
- Icon sizing decision: which sizes for which platforms (Android: 192 + 512 + maskable; iOS: apple-touch-icon 180; Windows: 144 mstile)
- Maskable icon guidance: safe zone is inner 80% of the 512px canvas
- When to use `display_override` vs `display`

### 3.2 `references/service-worker.md` (~250 lines)

Lifecycle and update mechanics:
- Registration code (vanilla, with error handling)
- Lifecycle diagram: `installing → installed/waiting → activating → activated → redundant`
- Why `skipWaiting` + `clientsClaim` without consent is harmful (show a broken-session example)
- Full update-UX code, both main thread and SW side, framework-agnostic
- `navigationPreload` setup
- Detecting SW eviction / first-registration edge cases
- Debugging: Chrome DevTools Application tab, about:serviceworkers, Safari Web Inspector
- Unregistering and recovery (for broken deploys — emergency killswitch pattern)

### 3.3 `references/caching-strategies.md` (~200 lines)

Five strategies with full code for each, in both vanilla SW and Workbox:
- CacheFirst (+ variant with `cacheableResponse` + `expiration`)
- NetworkFirst (+ `networkTimeoutSeconds`)
- StaleWhileRevalidate (+ `broadcastUpdate` plugin)
- NetworkOnly (+ BackgroundSyncPlugin composition)
- CacheOnly

Plus:
- Custom strategies — when to write one, boilerplate
- Cache partitioning by user for shared devices
- Cache size management — `ExpirationPlugin` with `maxEntries` + `maxAgeSeconds`
- Handling opaque responses (cross-origin without CORS)
- Range requests (audio/video) — `RangeRequestsPlugin`

### 3.4 `references/workbox-vite.md` (~150 lines)

- Install: `npm i -D vite-plugin-pwa`
- `generateSW` config example (simpler apps)
- `injectManifest` config example (custom SW — default recommendation)
- Handling asset versioning
- Dev vs prod behavior — disable in dev by default, note `devOptions.enabled: true` for SW debugging
- Integration with Vite's HMR
- Link to `assets/vite.config.pwa.template.ts`

### 3.5 `references/workbox-next.md` (~150 lines)

- `@ducanh2912/next-pwa` install + config (App Router)
- Why `shadowwalker/next-pwa` is not recommended (unmaintained)
- Handling `/api/` routes — which to cache, which to always pass through
- App Router + SW interactions with RSC payload caching
- Alternative: hand-rolled SW registered via a root layout — when to choose this over next-pwa
- Middleware + SW: don't let them fight

### 3.6 `references/offline-data.md` (~200 lines)

- Cache API (requests) vs IndexedDB (structured data) — split responsibility
- `idb` library usage, simple example
- `dexie` when you need indexes and queries
- Write-through pattern for user state
- Queue pattern for offline mutations with BackgroundSyncPlugin
- Conflict resolution on reconnection — last-write-wins vs CRDT-lite
- Storage quotas: `navigator.storage.estimate()`, `navigator.storage.persist()`
- Clearing data on logout — `caches.keys()` + `indexedDB.databases()` sweep

### 3.7 `references/install-prompt.md` (~120 lines)

- `beforeinstallprompt` capture, stash, and trigger
- Why you can only call `prompt()` once per user gesture
- Engagement-gated prompt timing — e.g., "after 3 articles" for content readers
- Dismissal tracking (localStorage + cooldown)
- Detecting installation completion: `appinstalled` event
- iOS manual A2HS hint with share-icon glyph
- A/B testing install prompt timing

### 3.8 `references/push-notifications.md` (~150 lines)

- VAPID key generation (`web-push` npm package)
- Permission request flow — don't request on load, tie to user intent
- Subscription: client → server → store endpoint + keys
- Sending a push from server (Node example)
- SW `push` + `notificationclick` handlers
- iOS 16.4+ / 17+ quirks — only works when installed, explicit permission UX
- Unsubscribe flow
- Handling subscription expiration / 410 responses

### 3.9 `references/ios-caveats.md` (~150 lines)

Comprehensive iOS Safari gotchas — aggregate everything in one place for easy lookup:
- Meta tag matrix
- Icon sizing reference (apple-touch-icon 180, 167, 152, 120)
- Splash screen generation (or skip — iOS 16+ uses manifest + icons)
- Standalone mode detection
- Push availability by iOS version + device
- SW eviction heuristics
- Form input quirks in standalone mode
- Status bar styling
- Known bugs per iOS version (evergreen section — note "as of 2026")

### 3.10 `references/testing.md` (~180 lines)

- Playwright offline testing: `context.setOffline(true)`, asserting cache behavior
- Workbox unit tests: mocking `fetch`, `Cache`, `CacheStorage`
- Integration tests with `service-worker-mock` or `@workbox/sw-stubs`
- Lighthouse CLI — what to measure post-v12 (Installability boolean; CWV)
- Real-device test matrix: minimum iOS + 1 back, minimum Android + 1 back
- BrowserStack / Sauce Labs pointers if needed
- Common test-flake causes (SW timing, cache race conditions)

### 3.11 `references/distribution.md` (~80 lines)

Pointer-only reference:
- Bubblewrap/TWA for Play Store — one worked example, link to docs
- Capacitor for iOS wrapping — one worked example, link to docs
- Microsoft Store via PWABuilder — brief mention
- Chrome Web Store — brief mention, decline of relevance
- Note: distribution expansion is out of scope; recommend dedicated skill if this becomes core

---

## 4. assets/ contents

### 4.1 `assets/manifest.template.json`

Full-featured manifest with placeholders in `{{BRACES}}`:

```json
{
  "name": "{{APP_NAME}}",
  "short_name": "{{APP_SHORT}}",
  "description": "{{APP_DESCRIPTION}}",
  "start_url": "/?src=pwa",
  "scope": "/",
  "display": "standalone",
  "display_override": ["window-controls-overlay", "standalone", "browser"],
  "orientation": "any",
  "background_color": "{{BG_COLOR}}",
  "theme_color": "{{THEME_COLOR}}",
  "dir": "ltr",
  "lang": "{{LANG}}",
  "categories": ["{{CATEGORY}}"],
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ],
  "screenshots": [
    { "src": "/screenshots/wide.png", "sizes": "1280x720", "type": "image/png", "form_factor": "wide" },
    { "src": "/screenshots/narrow.png", "sizes": "750x1334", "type": "image/png", "form_factor": "narrow" }
  ],
  "shortcuts": [
    { "name": "{{SHORTCUT_NAME}}", "url": "/{{SHORTCUT_PATH}}", "icons": [{ "src": "/icons/shortcut.png", "sizes": "192x192" }] }
  ]
}
```

### 4.2 `assets/sw-workbox.template.js`

Custom SW (for `injectManifest` mode) with the article-reader shape as default:

```javascript
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { NetworkFirst, CacheFirst, StaleWhileRevalidate, NetworkOnly } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { BroadcastUpdatePlugin } from 'workbox-broadcast-update';
import { BackgroundSyncPlugin } from 'workbox-background-sync';

// Precache build artifacts
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Enable navigation preload for parallel SW boot + network
self.addEventListener('activate', (event) => {
  event.waitUntil(self.registration.navigationPreload?.enable?.());
});

// HTML navigations — NetworkFirst with fallback to offline.html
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
          return await event.preloadResponse || await fetch(event.request);
        } catch {
          const cache = await caches.open('pages');
          return (await cache.match(event.request)) || (await caches.match(offlineFallback));
        }
      })()
    );
  }
});

// Images — CacheFirst, 30d, 60 entries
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

// Fonts — CacheFirst, 1 year
registerRoute(
  ({ request }) => request.destination === 'font',
  new CacheFirst({
    cacheName: 'fonts',
    plugins: [new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 })],
  })
);

// API GET — NetworkFirst, 5s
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

// API mutations — NetworkOnly + Background Sync
const bgSync = new BackgroundSyncPlugin('mutation-queue', { maxRetentionTime: 24 * 60 });
registerRoute(
  ({ url, request }) =>
    url.pathname.startsWith('/api/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method),
  new NetworkOnly({ plugins: [bgSync] }),
  'POST' // register for each method
);

// Content bodies (articles) — SWR with broadcast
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

// Consent-gated skipWaiting
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
```

### 4.3 `assets/vite.config.pwa.template.ts`

```typescript
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt', // important — do NOT use autoUpdate (breaks in-flight sessions)
      injectRegister: false,   // we register manually to control update UX
      manifest: {/* reference manifest.template.json */},
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      devOptions: {
        enabled: false, // enable only when debugging SW locally
      },
    }),
  ],
});
```

### 4.4 `assets/ios-head-tags.html`

```html
<!-- iOS PWA head block — copy as-is -->
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="{{THEME_COLOR}}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="{{APP_SHORT}}">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">
<link rel="apple-touch-icon" sizes="167x167" href="/icons/apple-touch-icon-167.png">
<link rel="apple-touch-icon" sizes="152x152" href="/icons/apple-touch-icon-152.png">
<link rel="apple-touch-icon" sizes="120x120" href="/icons/apple-touch-icon-120.png">
<meta name="msapplication-TileColor" content="{{THEME_COLOR}}">
<meta name="msapplication-config" content="/browserconfig.xml">
```

### 4.5 `assets/offline.html`

Editorial-styled fallback (dark, serif, amber accent — Gerald's house aesthetic):

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Offline</title>
  <style>
    :root { --bg:#0a0a0a; --fg:#e8e4d8; --muted:#8a8778; --accent:#d9a441; }
    html,body { margin:0; background:var(--bg); color:var(--fg); font-family: ui-serif, Georgia, serif; }
    main { max-width: 36rem; margin: 15vh auto; padding: 0 1.5rem; }
    h1 { font-weight: 400; font-size: 1.75rem; letter-spacing: -0.01em; }
    p { color: var(--muted); line-height: 1.6; }
    button { background: transparent; border: 1px solid var(--accent); color: var(--accent);
             padding: .6rem 1.2rem; font: inherit; cursor: pointer; margin-top: 1.5rem; }
    button:hover { background: var(--accent); color: var(--bg); }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .8rem; color: var(--muted); }
  </style>
</head>
<body>
  <main>
    <h1>Offline.</h1>
    <p>This page hasn't been cached yet. Your connection is unavailable, or the server is unreachable.</p>
    <p class="mono">Cached articles remain available — use the back button or the reading list.</p>
    <button onclick="location.reload()">Retry</button>
  </main>
</body>
</html>
```

### 4.6 `assets/useOnlineStatus.ts`

```typescript
import { useSyncExternalStore } from 'react';

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};

export const useOnlineStatus = (): boolean =>
  useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
```

### 4.7 `assets/useServiceWorkerUpdate.ts`

```typescript
import { useEffect, useState } from 'react';

type UpdateState = {
  waiting: ServiceWorker | null;
  accept: () => void;
};

export function useServiceWorkerUpdate(): UpdateState {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let mounted = true;

    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg || !mounted) return;

      const check = () => {
        if (reg.waiting && mounted) setWaiting(reg.waiting);
      };
      check();

      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller && mounted) {
            setWaiting(sw);
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        window.location.reload();
      });
    });

    return () => { mounted = false; };
  }, []);

  const accept = () => waiting?.postMessage({ type: 'SKIP_WAITING' });

  return { waiting, accept };
}
```

Usage sketch for consumer (not part of the asset, but include as comment at top):

```typescript
// const { waiting, accept } = useServiceWorkerUpdate();
// if (waiting) render <Toast onClick={accept}>New version available. Refresh?</Toast>
```

---

## 5. Eval prompts for skill-creator's test loop

Candidate prompts to seed `/skills` evals. Mix of direct and indirect triggers to measure both triggering accuracy and output quality:

**Direct triggers (should fire the skill):**

1. "Make my Vite React app installable and work offline."
2. "Set up a service worker with Workbox for my Next.js App Router project."
3. "Write a manifest.json for a reading app called Dokusho — dark theme, portrait."
4. "How do I show an 'update available' toast when a new service worker is waiting?"
5. "My PWA install button doesn't appear on iOS Safari. What's wrong?"
6. "Queue API POST requests when offline and retry when back online."
7. "Audit my site's PWA readiness."
8. "Add push notifications to my installed PWA."

**Indirect triggers (should still fire):**

9. "I want users to add my site to their home screen and read articles offline."
10. "Make the site feel more like a native app."
11. "Cache the articles so readers can access them on the subway."

**Negative cases (should NOT fire):**

12. "Write a marketing landing page."
13. "Build me a Tauri desktop app."
14. "Show me how to use localStorage."
15. "How do I set up HTTPS?" (plain infra, not PWA)

**Grading rubric** (qualitative — Gerald reviews):
- Does the answer use Vite + Workbox defaults unless the user specifies otherwise?
- Does it mention iOS caveats when relevant?
- Does it avoid recommending `skipWaiting()` without the update-toast pattern?
- Does it reference `@ducanh2912/next-pwa` rather than the stale `shadowwalker/next-pwa` for Next.js?
- Does it avoid claiming a "Lighthouse PWA score" exists?
- Does the caching strategy match the resource matrix?

---

## 6. Notes for skill-creator

- **Target SKILL.md length**: 380 lines. Prune `assets/` prose in SKILL.md if it starts creeping past 450.
- **Reference file discovery**: SKILL.md body explicitly names every `references/*.md` file so Claude knows what exists.
- **Asset file discovery**: Same for `assets/*`. Asset filenames should match the hints in SKILL.md.
- **Updating**: Skill is evergreen with an iOS version line ("as of 2026") in `ios-caveats.md`. Re-audit yearly.
- **Compose with other skills**: Explicitly does NOT duplicate `frontend-design` (general UI) or a future `pwa-distribution` (TWA/Capacitor). Skill description references what's out of scope.
- **Deletable**: Do not include `Load with: base.md` or any cross-skill coupling. This skill stands alone.
- **House style**: Dense, laconic, opinionated. Tables for decision matrices. No hedging, no "it depends" without immediate disambiguation. No emoji.

---

## 7. One-line summary (for Claude Code CLI)

> Create a skill at `~/.claude/skills/pwa/` with SKILL.md + 11 reference files + 7 asset templates per the layout in §1. Content is in §§2–4 above. Frontmatter description is in §0. Test against the prompts in §5.

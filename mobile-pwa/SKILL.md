---
name: mobile-pwa
description: >
  Build and audit Progressive Web Apps — installable, offline-capable web applications
  with service workers, web app manifests, and caching strategies. Use this skill whenever
  the user mentions PWA, service worker, manifest.json, Workbox, vite-plugin-pwa, next-pwa,
  offline-first, "installable," "add to home screen," Background Sync, Push API, or asks
  to make an existing site installable or work offline — even if they don't say "PWA."
  Also use when architecting content-reader, article, or read-mostly web apps where
  offline access, install prompts, or "refresh to update" UX matter.
---

# Mobile PWA

Build Progressive Web Apps that are installable, work offline, and update without user confusion. Opinionated defaults for 2026.

## When to use this skill

- User asks to make a site installable, offline-capable, or "work like an app"
- User mentions: PWA, service worker, manifest.json, Workbox, vite-plugin-pwa, next-pwa, Background Sync, Push API
- User is building a content reader (articles, docs, feeds) — PWA is the default shape
- User wants to audit an existing site for PWA readiness

Do not auto-apply this skill to: marketing sites without repeat-visit value, single-session tools, or apps where the OS-bridge (Capacitor/TWA/native) is already chosen.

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

| Resource                          | Strategy                     | Notes                                                     |
|-----------------------------------|------------------------------|-----------------------------------------------------------|
| HTML navigation                   | NetworkFirst (3s timeout)    | Fallback to cache, then `offline.html`                    |
| Hashed JS/CSS (build-versioned)   | StaleWhileRevalidate         | Safe because filenames change per build                   |
| Unhashed JS/CSS                   | NetworkFirst                 | Avoid; prefer hashed filenames                            |
| Images                            | CacheFirst                   | 30-day expiration, 60-entry cap                           |
| Fonts                             | CacheFirst                   | 1-year expiration                                         |
| API GET (JSON)                    | NetworkFirst (5s timeout)    | Fallback to cache                                         |
| API POST/PUT/DELETE               | NetworkOnly + BackgroundSync | Queue for retry when online; see `references/offline-data.md` |
| Article/content bodies            | StaleWhileRevalidate         | Plus `broadcastUpdate` plugin so UI knows when to refresh |
| Analytics / non-cacheable         | NetworkOnly                  | Never cache                                               |
| User-auth redirects, auth tokens  | NetworkOnly                  | Never cache                                               |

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
Full mechanics: `references/service-worker.md` (Update UX section).

## Install prompt

On Chrome/Edge/Android:
- Capture `beforeinstallprompt` event, stash it
- Render your own "Install" UI at a contextually-appropriate moment (not on first paint — wait until user has engaged; for content readers, after N articles read)
- On click: `deferredPrompt.prompt()`, then await `userChoice`

On iOS Safari: show manual A2HS hint — "Tap the Share icon then Add to Home Screen" — **only** to non-installed Safari users (check `navigator.standalone`), and respect a dismissal cookie/localStorage flag.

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
|-------------------------------------------------|------------------------------------------------------------------|
| `skipWaiting()` called unconditionally          | Gate on user consent — use the update-toast pattern              |
| Missing maskable icon                           | Add `"purpose": "maskable"` icon; test in maskable.app           |
| No offline fallback                             | Cache `offline.html` on install, serve on nav failure            |
| Precaching everything                           | Precache only shell + critical; runtime-cache the rest           |
| `beforeinstallprompt` used on iOS               | iOS never fires it — branch on UA and render manual hint         |
| POST cached                                     | Never cache unsafe methods; use Background Sync queue            |
| Redirect responses (3xx) not cached             | Workbox only caches 200 by default; opt in via `cacheableResponse` |
| SW update doesn't propagate                     | User never refreshed; show update toast on `waiting`             |
| Service worker scope too broad or too narrow    | Always explicit `scope: '/'` in registration and manifest        |
| `start_url` without analytics marker            | Use `/?src=pwa` so you can measure PWA vs browser traffic        |
| Chasing "Lighthouse PWA score"                  | It was removed in v12 — audit Installability + CWV instead       |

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

## Reference map

- `references/manifest.md` — full manifest field reference, iOS addenda
- `references/service-worker.md` — lifecycle, registration, update UX, debugging
- `references/caching-strategies.md` — five strategies with decision matrix and code
- `references/workbox-vite.md` — default Vite + vite-plugin-pwa setup
- `references/workbox-next.md` — Next.js App Router with @ducanh2912/next-pwa
- `references/offline-data.md` — IndexedDB patterns, Background Sync, storage quotas
- `references/install-prompt.md` — beforeinstallprompt and iOS manual A2HS
- `references/push-notifications.md` — VAPID, iOS 16.4+/17+ caveats
- `references/ios-caveats.md` — Safari quirks aggregated for lookup
- `references/testing.md` — Playwright, unit, Lighthouse, real-device
- `references/distribution.md` — TWA/Bubblewrap, Capacitor pointers

## Asset map

- `assets/manifest.template.json` — full-featured manifest with placeholders
- `assets/sw-workbox.template.js` — custom SW (injectManifest) for article-reader shape
- `assets/vite.config.pwa.template.ts` — Vite + vite-plugin-pwa config
- `assets/ios-head-tags.html` — copy-paste iOS `<head>` block
- `assets/offline.html` — editorial-styled offline fallback
- `assets/useOnlineStatus.ts` — React hook for online/offline
- `assets/useServiceWorkerUpdate.ts` — React hook for update-toast plumbing

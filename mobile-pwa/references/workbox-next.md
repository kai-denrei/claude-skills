# Workbox + Next.js (App Router)

Use `@ducanh2912/next-pwa`. Do not use `shadowwalker/next-pwa` — it's unmaintained since 2023 and doesn't support the App Router properly.

## Install

```bash
npm i @ducanh2912/next-pwa
```

## Config

```js
// next.config.js
const withPWA = require('@ducanh2912/next-pwa').default;

module.exports = withPWA({
  dest: 'public',
  register: false,          // register manually for update-UX control
  skipWaiting: false,       // do not auto-take-over
  disable: process.env.NODE_ENV === 'development',
  workboxOptions: {
    mode: 'production',
    runtimeCaching: [
      // configured below
    ],
  },
})({
  // your Next config
  reactStrictMode: true,
});
```

The plugin writes `public/sw.js` at build time from your Workbox config. For arbitrary SW code, use `customWorkerSrc`:

```js
withPWA({
  dest: 'public',
  customWorkerSrc: 'worker',   // src dir, sibling to pages/app
  // ...
})
```

Then `worker/index.ts` is concatenated into the generated SW — useful for extra event listeners (push, periodicsync, message).

## Registration

Default `register: true` does it automatically. For update-UX control:

```tsx
// app/pwa-register.tsx
'use client';

import { useEffect } from 'react';

export function PWARegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).then((reg) => {
      // watch for updates, show toast on reg.waiting, etc.
    });
  }, []);
  return null;
}
```

Render `<PWARegister />` in `app/layout.tsx`.

## `/api/` routes

Next.js API routes are server-side. The SW intercepts the client's HTTP call to `/api/*`, not the server execution.

Rule of thumb:
- GET endpoints serving cacheable data (e.g. `/api/articles`) — NetworkFirst with short TTL
- Mutations (POST/PUT/DELETE) — NetworkOnly + BackgroundSync
- Auth/session endpoints (`/api/auth/*`) — NetworkOnly, never cache

```js
runtimeCaching: [
  {
    urlPattern: /\/api\/auth\//,
    handler: 'NetworkOnly',
  },
  {
    urlPattern: ({ url, request }) => url.pathname.startsWith('/api/') && request.method === 'GET',
    handler: 'NetworkFirst',
    method: 'GET',
    options: {
      cacheName: 'api-get',
      networkTimeoutSeconds: 5,
      expiration: { maxAgeSeconds: 300 },
    },
  },
]
```

## App Router and RSC

Server Components serve a wire-format RSC payload at `/path?_rsc=…`. These are technically API responses in disguise.

Cache RSC payloads only if you understand what you're caching:
- They include server-rendered HTML and data
- Stale payloads show stale content on hard navigation
- Client-side navigations re-fetch anyway, so the cache saves only the first paint on return visits

Default: let Next's own data cache handle server-side staleness, and don't runtime-cache RSC responses in the SW. If you do, treat them like API GETs (NetworkFirst, short TTL).

```js
{
  urlPattern: ({ url }) => url.searchParams.has('_rsc'),
  handler: 'NetworkFirst',
  options: { cacheName: 'rsc', networkTimeoutSeconds: 3, expiration: { maxAgeSeconds: 60 } },
}
```

## Middleware and the SW

Next middleware runs before your request hits a route handler. It can:
- Rewrite URLs
- Redirect
- Return early with a response

The SW sees the original client request. If middleware rewrites `/foo` → `/bar` server-side, the SW can still cache `/foo` — the client doesn't know about the rewrite.

If middleware sets cookies that are required for auth, make sure those requests are not cached in the SW. Match by URL or header and send to NetworkOnly.

## Hand-rolled SW (no plugin)

When you want full control:

1. Write `app/sw.ts` using `workbox-*` packages directly
2. Build it separately (e.g., with a small esbuild script) to `public/sw.js`
3. Run the build as a `postbuild` step in `package.json`

```json
{
  "scripts": {
    "build": "next build",
    "postbuild": "node scripts/build-sw.mjs"
  }
}
```

```js
// scripts/build-sw.mjs
import { injectManifest } from 'workbox-build';

await injectManifest({
  swSrc: 'app/sw.ts',
  swDest: 'public/sw.js',
  globDirectory: '.next',
  globPatterns: ['**/*.{js,css,woff2}'],
});
```

This is more work but avoids all plugin quirks. Choose this path if `@ducanh2912/next-pwa` fights your deployment setup or you have exotic requirements.

## Deployment notes

- Vercel: works fine. `public/sw.js` is served statically.
- Static export (`output: 'export'`): `@ducanh2912/next-pwa` supports it; the SW is emitted to the export directory.
- Edge runtime routes: the SW runs on the client; server runtime choice is independent.

## Common traps

- **SW stale across deploys**: Next fingerprinting only applies to `_next/static/` assets. If your SW caches HTML at stable URLs without revalidation, users see an old shell. Use NetworkFirst for navigations.
- **`register: true` + custom update UX**: the plugin registers on page load and then your `navigator.serviceWorker.register()` call does nothing (registration is idempotent, but you miss the events). Set `register: false` and do it yourself.
- **Dev mode SW**: always set `disable: process.env.NODE_ENV === 'development'`. Leaving the SW enabled in dev breaks HMR and caches `/_next/webpack-hmr` responses.
- **Manifest not served**: check `public/manifest.webmanifest` exists and is linked in `app/layout.tsx` with the right `Content-Type`. Next serves `public/` statically; the `.webmanifest` extension is recognized by most servers.

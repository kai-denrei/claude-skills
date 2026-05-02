# Workbox + Vite

Default stack for greenfield PWAs. `vite-plugin-pwa` wraps Workbox with a Vite-native config surface.

## Install

```bash
npm i -D vite-plugin-pwa
# or
pnpm add -D vite-plugin-pwa
```

Vite 5+ and Workbox 7+ are the current versions. `vite-plugin-pwa` bundles `workbox-build`, `workbox-window`, and the Workbox runtime — you do not install them separately.

## Two modes

`vite-plugin-pwa` supports `generateSW` and `injectManifest`. Choose by complexity:

| Mode | When | Tradeoff |
|---|---|---|
| `generateSW` | Precaching + a small number of runtime caching rules expressible in plugin config | Zero custom SW code, but limited — cannot easily add a custom `fetch` handler, Background Sync composition, or a custom strategy |
| `injectManifest` | Custom SW with arbitrary logic | Write your own `sw.ts`; plugin only injects the precache manifest. Recommended default for anything non-trivial |

## `generateSW` example

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'prompt',
      manifest: { /* … */ },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: '/offline.html',
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'image',
            handler: 'CacheFirst',
            options: {
              cacheName: 'images',
              expiration: { maxEntries: 60, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api',
              networkTimeoutSeconds: 5,
              expiration: { maxAgeSeconds: 24 * 60 * 60 },
            },
          },
        ],
      },
    }),
  ],
});
```

## `injectManifest` example

```ts
// vite.config.ts
VitePWA({
  strategies: 'injectManifest',
  srcDir: 'src',
  filename: 'sw.ts',
  registerType: 'prompt',
  injectRegister: false,     // register manually for full control over update UX
  manifest: { /* … */ },
  injectManifest: {
    globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
    maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
  },
  devOptions: {
    enabled: false,           // true only when debugging SW in dev
    type: 'module',
    navigateFallback: '/',
  },
})
```

`src/sw.ts` is the SW source. See `assets/sw-workbox.template.js` for a full article-reader shape. The plugin replaces `self.__WB_MANIFEST` with the precache manifest at build time.

## Asset versioning

Vite hashes build artifacts (`main-a3f9c1.js`, `style-b2e4d0.css`). `vite-plugin-pwa` hashes the SW file itself by appending a query string derived from the precache manifest, so browsers revalidate on every deploy.

Do not hand-hash `sw.js` — the plugin manages this.

## Dev vs prod behavior

By default the plugin disables the SW in dev. Good: you don't spend half your debugging time realizing a cached response is stale.

When you need to debug the SW in dev:

```ts
devOptions: {
  enabled: true,
  type: 'module',
  navigateFallback: '/',
  suppressWarnings: true,
}
```

Dev build uses `esbuild` for SW transpile, which is fast but lacks full tree-shaking. Prod goes through Rollup.

## Registration

With `injectRegister: false`, register manually:

```ts
// src/main.ts
import { registerSW } from 'virtual:pwa-register';

const updateSW = registerSW({
  onNeedRefresh() {
    // your update-toast UI
    showUpdateToast(() => updateSW(true));
  },
  onOfflineReady() {
    console.log('App is ready to work offline');
  },
});
```

`virtual:pwa-register` is injected by the plugin. `updateSW(true)` triggers skipWaiting + reload on the user's command.

For React, there's a convenience wrapper:

```ts
import { useRegisterSW } from 'virtual:pwa-register/react';

function UpdatePrompt() {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  if (!needRefresh) return null;
  return <Toast onAccept={() => updateServiceWorker(true)}>New version available.</Toast>;
}
```

Similar hooks exist for Vue, Svelte, Solid, Preact.

## HMR and the SW

Vite's HMR works independently of the SW. When the SW is disabled in dev (the default), module updates flow normally. When the SW is enabled in dev, sometimes HMR websocket requests get intercepted — set `navigateFallbackDenylist` or `denyUrls` to exclude `/__vite_ping` and websocket paths.

## Precache manifest size

Vite's default build can easily produce 3–10 MB of assets. Precaching all of them makes first install slow on mobile. Two options:

1. Tighten `globPatterns` — only shell + critical CSS + fonts
2. Rely on runtime caching for the rest (images, videos, secondary pages)

```ts
injectManifest: {
  globPatterns: ['**/*.{js,css,html,woff2}'],
  globIgnores: ['**/screenshots/**', '**/videos/**'],
  maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
}
```

If a single file exceeds `maximumFileSizeToCacheInBytes`, the plugin warns; either split the file or exclude it.

## Common problems

- **SW not updating in dev**: you probably left a stale SW registered from a previous session with `devOptions.enabled: true`. Unregister in DevTools → Application → Service Workers, then reload.
- **`virtual:pwa-register` not found in types**: add `vite-plugin-pwa/client` to `types` in `tsconfig.json`.
- **SW source imports fail in prod**: `injectManifest` bundles the SW with Rollup; make sure the SW's imports are SW-safe (no `window`, no DOM, no `document`).
- **"glob pattern did not match anything"**: your `globDirectory` or `globPatterns` is off. Vite's output is in `dist/` by default — the plugin handles this automatically unless you override `srcDir` or `outDir`.

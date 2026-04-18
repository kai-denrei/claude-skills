# iOS Caveats

Aggregated reference for Safari-on-iOS PWA quirks. As of 2026 (iOS 17/18 era). Re-audit yearly.

## Meta tag matrix

```html
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#0a0a0a">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="App">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">
```

| Tag | Purpose | Notes |
|---|---|---|
| `apple-mobile-web-app-capable` | Declares standalone-capable | Without this, A2HS installs a Safari shortcut, not a standalone app |
| `apple-mobile-web-app-status-bar-style` | Status bar appearance | `default`, `black`, `black-translucent`. `black-translucent` lets your theme color show through |
| `apple-mobile-web-app-title` | Home-screen label | Overrides `manifest.short_name` on iOS |
| `apple-touch-icon` | Home-screen icon | 180×180 required; additional sizes for specific devices |
| `theme-color` | Status bar color | Safari 15+. Combine with `media="(prefers-color-scheme: dark)"` for dark-aware |

## Icon sizes

iOS ignores manifest icons at install time (used by Safari rendering elsewhere, not A2HS). Provide `<link rel="apple-touch-icon">`:

| Size | Target |
|---|---|
| 180×180 | iPhone @3x (primary) |
| 167×167 | iPad Pro |
| 152×152 | iPad, iPad mini, iPad Air |
| 120×120 | iPhone @2x legacy |

Ship 180×180 at minimum. The larger sizes are nice-to-have.

```html
<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">
<link rel="apple-touch-icon" sizes="167x167" href="/icons/apple-touch-icon-167.png">
<link rel="apple-touch-icon" sizes="152x152" href="/icons/apple-touch-icon-152.png">
<link rel="apple-touch-icon" sizes="120x120" href="/icons/apple-touch-icon-120.png">
```

Do not use transparent backgrounds — iOS fills transparent pixels black. Use a solid background color.

## Splash screens

Modern iOS (16+) generates splash automatically from manifest `background_color` and icons. The old pattern of providing dozens of `apple-touch-startup-image` PNGs for every screen size is **no longer required**. Skip it unless you need pixel-perfect control.

If you still want explicit splash:

```html
<link rel="apple-touch-startup-image"
  media="(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)"
  href="/splash/iPhone_15_Pro_Max_portrait.png">
<!-- ... many more lines for each device ... -->
```

Use a generator like https://progressier.com/pwa-icons-and-ios-splash-screen-generator or `pwa-asset-generator` to produce the full set. Most apps do not need this.

## Standalone detection

```ts
const isStandalone =
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as any).standalone === true;
```

- `matchMedia('(display-mode: standalone)')` works on all modern browsers including iOS Safari 17+
- `navigator.standalone` is an iOS-specific legacy property, still returns `true` in installed PWAs
- Cover both for safety

## Push availability

| Device | iOS | Push |
|---|---|---|
| iPad | 16.4+ | Yes, installed PWA only |
| iPhone | 17+ | Yes, installed PWA only |
| Any | < 16.4 | No |

Installed-only means: user must add the app to home screen, then open from home screen, then request permission. In-Safari web push on iOS does not exist.

## Service worker eviction

iOS evicts service workers and their caches after **~14 days of no use**. The user's next launch will find no cached data. Rehydrate gracefully; do not assume cached data is always available.

Also relevant: Intelligent Tracking Prevention (ITP) aggressively clears storage for sites classified as tracking. Keep engagement genuine.

## Background Sync

**Not implemented.** `SyncManager` is undefined. Apps relying on Background Sync for offline mutation queueing must fall back to explicit retry logic (drain queue on `online` event or on next app launch). See `offline-data.md` for the manual queue pattern.

Periodic Background Sync: also not implemented.

## File handlers, protocol handlers

Neither is implemented on iOS. PWAs cannot register as handlers for file types or custom URL schemes.

## Form input quirks in standalone

- `<input type="date">` pickers behave like native iOS pickers — good
- `<input type="file">` opens the iOS photo/file picker — good, but only images and cloud-provider files (no arbitrary disk access)
- Autofocus on load sometimes fails in standalone — focus after a user gesture
- iOS auto-dismisses the keyboard when you call `element.blur()` — this can be used to close the keyboard programmatically
- Viewport zooming on input focus: set `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` plus `font-size: 16px` on inputs to prevent zoom

## Status bar

With `apple-mobile-web-app-status-bar-style="black-translucent"`:
- Status bar is transparent
- Your content renders full-bleed under it
- You must reserve space using `env(safe-area-inset-top)`

```css
body {
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
  padding-left: env(safe-area-inset-left);
  padding-right: env(safe-area-inset-right);
}
```

Set `viewport-fit=cover` on the viewport meta or safe-area insets return 0.

## External link behavior

Tapping a link to an external origin inside a standalone PWA: by default iOS opens it inside the PWA chrome-less window — which can trap the user (no back button, no browser chrome). To force external links to open in Safari:

```ts
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest('a');
  if (!a) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin && (navigator as any).standalone) {
    e.preventDefault();
    window.open(url.href, '_blank', 'noopener,noreferrer');
  }
});
```

## Known bugs (as of 2026)

- Installed PWAs sometimes lose cookies after OS updates; users must re-login
- Date/time inputs with `value` bound to state can desync on rapid user input
- Audio playback from service-worker-cached Response objects can stutter; use a `Blob` URL
- Push notifications occasionally silent despite permission; rebooting fixes
- `window.open(url, '_blank')` inside a standalone PWA may not open Safari reliably on older iOS 17 minor versions
- `beforeunload` does not fire reliably in standalone mode

Track iOS release notes each cycle — Apple fixes some, adds others.

# Manifest Reference

Complete field reference for the Web App Manifest, with iOS compatibility annotations. Serve as `/manifest.webmanifest` with `Content-Type: application/manifest+json`.

## Core identity

| Field | Purpose | iOS |
|---|---|---|
| `name` | Full name shown in install UI and splash screen | Yes |
| `short_name` | Home-screen label (~12 chars fits uncropped) | Yes |
| `description` | Shown in install dialogs and stores | Partial |
| `id` | Stable app identity across `start_url` changes. Use a short path like `"/"` and never change it | Ignored |
| `lang` | BCP 47 language tag (`en`, `ja`) | Ignored |
| `dir` | `ltr`, `rtl`, `auto` | Ignored |
| `categories` | Array of category hints for app stores | Ignored |

**Why `id` matters**: Chrome uses `(origin, id)` to identify an installed app. If you later change `start_url`, a missing `id` can create a duplicate install. Set it early, leave it alone.

## Launch and scope

| Field | Purpose | iOS |
|---|---|---|
| `start_url` | URL opened on launch. Use `?src=pwa` for analytics | Yes |
| `scope` | Prefix of URLs the PWA controls. Explicit `/` avoids ambiguity | Partial |
| `display` | `fullscreen` \| `standalone` \| `minimal-ui` \| `browser` | `standalone` only |
| `display_override` | Ordered list of preferred display modes. `window-controls-overlay` unlocks custom title-bar UI on desktop | Ignored |
| `orientation` | `any`, `portrait`, `landscape`, `natural`, … | Partial; respected in standalone |

`display_override` was introduced to give progressive opt-in to new modes without breaking fallback behavior. Put the most ambitious mode first:

```json
"display_override": ["window-controls-overlay", "standalone", "browser"],
"display": "standalone"
```

## Theming

| Field | Purpose | iOS |
|---|---|---|
| `theme_color` | Status-bar / title-bar color | Yes (Safari 15+) |
| `background_color` | Splash-screen background before first paint | Yes |

Use a dark `background_color` to avoid a bright flash on first launch even in dark-mode apps. Use the `<meta name="theme-color">` tag with `media` queries for light/dark-aware status bar coloring — manifest can't do that.

## Icons

```json
"icons": [
  { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
  { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
  { "src": "/icons/icon-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
]
```

### Required sizes

| Platform | Required | Notes |
|---|---|---|
| Android / Chrome | 192 + 512 + maskable 512 | 192 for home screen, 512 for splash |
| iOS Safari | `apple-touch-icon` 180×180 via `<link>` in HTML, not manifest | Manifest icons ignored on install |
| Windows | 144 mstile via `browserconfig.xml` | Edge respects manifest icons in addition |

### Maskable icons

Android applies a shape mask (circle, squircle, rounded rect) to adaptive icons. The safe zone is the **inner 80% of the canvas** — 410×410 inside a 512×512 image. Anything outside may be cropped.

Don't use the same PNG for `any` and `maskable` purposes — the maskable version needs padding. Generate two. Verify at https://maskable.app/.

```json
{ "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
{ "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
```

### Monochrome icons

`"purpose": "monochrome"` is for notification badges and themed icons on Android. Use a solid-color PNG on transparent background — the OS tints it.

## Rich features

### `shortcuts`

Home-screen long-press menu items. Chrome/Android only; iOS ignores.

```json
"shortcuts": [
  {
    "name": "New article",
    "short_name": "New",
    "description": "Create a new article",
    "url": "/new?src=shortcut",
    "icons": [{ "src": "/icons/shortcut-new.png", "sizes": "192x192" }]
  },
  {
    "name": "Reading list",
    "url": "/reading?src=shortcut"
  }
]
```

Limit to 4 — most platforms truncate beyond that.

### `share_target`

Receive content shared from other apps (Web Share Target API). Chrome/Android.

```json
"share_target": {
  "action": "/share",
  "method": "POST",
  "enctype": "multipart/form-data",
  "params": {
    "title": "title",
    "text": "text",
    "url": "url",
    "files": [{ "name": "file", "accept": ["image/*", "application/pdf"] }]
  }
}
```

Handle on the server or in the SW's `fetch` handler. For POST with files, use `FormData.get()` inside the handler.

### `file_handlers`

Register the PWA as a handler for file types. Chrome/Edge desktop only.

```json
"file_handlers": [
  { "action": "/open", "accept": { "application/pdf": [".pdf"], "text/markdown": [".md"] } }
]
```

When a user double-clicks a `.pdf` with the PWA installed, the browser launches the PWA with the file available via `window.launchQueue`.

### `protocol_handlers`

Register the PWA for custom protocol URLs (`web+foo://…`).

```json
"protocol_handlers": [
  { "protocol": "web+reader", "url": "/open?url=%s" }
]
```

Only `web+` custom protocols and a fixed allowlist of standard ones (`mailto`, `tel`, `sms`) are permitted for security reasons.

### `screenshots`

Shown in Chrome's richer install dialog and PWA stores.

```json
"screenshots": [
  {
    "src": "/screenshots/wide.png",
    "sizes": "1280x720",
    "type": "image/png",
    "form_factor": "wide",
    "label": "Desktop"
  },
  {
    "src": "/screenshots/narrow.png",
    "sizes": "750x1334",
    "type": "image/png",
    "form_factor": "narrow",
    "label": "Mobile"
  }
]
```

Provide both `wide` and `narrow` — Chrome upgrades the install prompt to show richer UI when both are present.

## iOS compatibility matrix

| Field | Supported | Notes |
|---|---|---|
| `name`, `short_name` | Yes | `short_name` is the home-screen label |
| `start_url` | Yes | Must be same-origin |
| `scope` | Partial | Navigations outside scope open in Safari, not the PWA |
| `display` | Only `standalone` | Other values silently fall back |
| `display_override` | Ignored | Use `display: standalone` |
| `orientation` | Partial | Respected but spotty across iOS versions |
| `theme_color` | Yes | Safari 15+ |
| `background_color` | Yes | Used for splash |
| `icons` | Largely ignored | Use `<link rel="apple-touch-icon">` instead |
| `shortcuts` | Ignored | No long-press shortcuts |
| `share_target` | Ignored | Not implemented |
| `file_handlers` | Ignored | Not implemented |
| `protocol_handlers` | Ignored | Not implemented |
| `screenshots` | Ignored | Safari has no rich install dialog |

## Validation

- **Chrome DevTools → Application → Manifest**: shows parsed fields, warnings, icons, and install eligibility
- **https://manifest-validator.appspot.com/**: structural linter
- **Lighthouse → Installability audit**: single boolean on whether the site is installable

Common failure modes:
- `start_url` returns 404 or non-200
- Icons missing 192 or 512 at the correct resolution
- Manifest not served with correct MIME (`application/manifest+json` or `application/json`)
- `display: standalone` missing
- HTTPS missing (or mixed content on the start URL)

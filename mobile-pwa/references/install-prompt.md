# Install Prompt

Getting a PWA onto the home screen is the whole payoff. Botched install UX is why most PWAs are one-shot visits.

## The mental model

Two worlds:
- **Chromium + Firefox Android**: browser fires `beforeinstallprompt` when it judges the app is installable. You stash it, trigger later on user gesture.
- **iOS Safari**: no programmatic prompt. You must teach the user to tap Share → Add to Home Screen, and only when they're actually in Safari (not WKWebView, not Chrome on iOS, etc.).

## Chromium flow

```ts
// src/install.ts
let deferredPrompt: BeforeInstallPromptEvent | null = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();          // stop the browser's own mini-infobar
  deferredPrompt = e as BeforeInstallPromptEvent;
  // Now show your own Install button somewhere appropriate.
  setInstallAvailable(true);
});

export async function triggerInstall() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  setInstallAvailable(false);
  analytics.track('pwa_install_prompt', { outcome });
}

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  analytics.track('pwa_installed');
});
```

`BeforeInstallPromptEvent` is not yet in all TS lib files; declare it:

```ts
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
```

### The once-per-gesture rule

You can only call `deferredPrompt.prompt()` **once per user gesture**. After `userChoice` resolves, the event is spent — call again, nothing happens. Browsers sometimes fire `beforeinstallprompt` again later (cooldown), sometimes don't. Never assume a second chance within the same session.

### Timing

Never show install on first paint. The user hasn't committed yet. Gate on engagement signals that correlate with intent to return:

| App type | Signal |
|---|---|
| Article reader | Read N articles (e.g., 3) |
| Task app | Added M items |
| Shop | Viewed product detail twice |
| Docs | Returned to the same page a second time |

Also respect a dismissal cooldown — if the user dismissed the prompt, don't show it again for 14 days.

```ts
const DISMISS_KEY = 'pwa-install-dismissed-at';
const DISMISS_COOLDOWN_DAYS = 14;

function canShowPrompt(): boolean {
  const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
  return Date.now() - dismissedAt > DISMISS_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
}

function recordDismissal() {
  localStorage.setItem(DISMISS_KEY, String(Date.now()));
}
```

## iOS Safari flow

iOS never fires `beforeinstallprompt`. Detect it and render a manual hint.

```ts
// Safari on iOS, not already installed
const isIOSSafari = /iPad|iPhone|iPod/.test(navigator.userAgent)
                  && !('MSStream' in window)
                  && /Safari/.test(navigator.userAgent)
                  && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent);

const isStandalone = window.matchMedia('(display-mode: standalone)').matches
                   || (navigator as any).standalone === true;

function shouldShowIOSHint() {
  return isIOSSafari && !isStandalone && canShowPrompt();
}
```

Render a non-modal sheet — bottom of the screen, dismissible:

> Install Dokusho — Tap the Share icon (⎘) then Add to Home Screen.

Use the actual Share icon glyph (SVG). A text-only instruction misses users who don't know what "Share" means.

## `appinstalled` event

Fires after the user completes install. Use it to:
- Track conversion in analytics
- Hide the install UI
- Offer an onboarding tour for the installed-app context

```ts
window.addEventListener('appinstalled', (event) => {
  setInstallAvailable(false);
  // deferredPrompt is consumed — don't hold a stale reference
});
```

## Detecting already-installed

```ts
function isInstalled(): boolean {
  // display-mode query is the most reliable across Chromium, Firefox, Safari
  if (window.matchMedia('(display-mode: standalone)').matches) return true;
  // iOS Safari legacy
  if ((navigator as any).standalone) return true;
  return false;
}
```

On first install completion, you often still load once inside Safari (the newly-installed app launches with `isStandalone === true` next time). Don't rely on this synchronously in the `appinstalled` handler.

## Related: `getInstalledRelatedApps`

Chromium exposes a way to check if a related native app is already installed:

```ts
if ('getInstalledRelatedApps' in navigator) {
  const apps = await (navigator as any).getInstalledRelatedApps();
  if (apps.length > 0) {
    // they have the native app; don't promote PWA install
  }
}
```

Requires `related_applications` in the manifest. Useful for apps that ship both PWA and a native/TWA variant.

## A/B testing the prompt

Variables worth testing:
- Trigger timing (after N page views vs time-on-site)
- Placement (fixed bottom bar, inline after content, modal)
- Copy (value-first "Read offline" vs action-first "Install app")
- Visual treatment (discreet vs prominent)

Bucket users deterministically (hash of anon id) and keep the bucket across sessions. Measure: install-accept rate, 7-day retention of installed users, organic reinstall rate.

## Anti-patterns

- Prompting on first paint
- Modal that blocks the content
- No dismissal cooldown — users get re-prompted every visit
- Ignoring UA detection for iOS (showing a Chrome-only Install button that does nothing)
- Blocking the page waiting for `userChoice` to resolve in a modal
- Using the install prompt as a paywall

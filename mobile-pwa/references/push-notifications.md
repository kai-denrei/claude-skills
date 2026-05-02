# Push Notifications

Web Push works across Chromium, Firefox, and Safari 16.4+ (iPad) / 17+ (iPhone). The protocol is standardized; iOS has hard constraints layered on top.

## The architecture

1. Client asks permission
2. Client subscribes to push via the browser's push service, using your **VAPID public key**
3. Client sends the subscription to your server
4. Server stores `{ endpoint, keys.p256dh, keys.auth }`
5. Server later sends a push via the `web-push` npm package, signed with your **VAPID private key**
6. Browser wakes the SW, which fires a `push` event
7. SW calls `registration.showNotification(...)`
8. User taps → SW fires `notificationclick` → opens/focuses the app

## VAPID keys

Generate once per app. Keep the private key on the server only.

```bash
npx web-push generate-vapid-keys
# Public Key:  BE...  (base64url, 65 bytes → 87 chars)
# Private Key: 4e...  (base64url)
```

Store private key in server secret manager. Public key ships to the client.

## Permission flow

Don't request on load. Tie to user intent: "Get notified when new issues drop" with a button.

```ts
async function subscribeToPush(vapidPublicKey: string) {
  // Feature check
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  if (!('Notification' in window)) return;

  // Permission
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return;

  // Subscribe
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
  });

  // Send to server
  await fetch('/api/push/subscribe', {
    method: 'POST',
    body: JSON.stringify(sub),
    headers: { 'Content-Type': 'application/json' },
  });
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
```

`userVisibleOnly: true` is required — silent push (no visible notification) is not allowed on the open web.

## Server — sending a push

```ts
// Node, using the 'web-push' package
import webpush from 'web-push';

webpush.setVapidDetails(
  'mailto:ops@example.com',
  process.env.VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!,
);

async function sendPush(subscription: PushSubscription, payload: unknown) {
  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
  } catch (err: any) {
    if (err.statusCode === 404 || err.statusCode === 410) {
      // Subscription is gone — delete from DB
      await db.subscriptions.delete(subscription.endpoint);
    } else {
      throw err;
    }
  }
}
```

Always handle 404/410 — users uninstall, subscriptions expire, endpoints rotate.

## SW side

```js
// sw.js
self.addEventListener('push', (event) => {
  const data = event.data?.json() || {};
  const title = data.title || 'New';
  const options = {
    body: data.body,
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-monochrome.png',
    data: { url: data.url },
    tag: data.tag,                 // replaces notifications with same tag
    renotify: false,
    requireInteraction: false,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || '/';
  event.waitUntil((async () => {
    const allClients = await self.clients.matchAll({ type: 'window' });
    const existing = allClients.find((c) => c.url.includes(new URL(target, self.location.origin).pathname));
    if (existing) {
      await existing.focus();
      existing.postMessage({ type: 'NAVIGATE', url: target });
    } else {
      await self.clients.openWindow(target);
    }
  })());
});
```

## iOS caveats (2026 state)

| Version | Push |
|---|---|
| iOS 16.4+ (iPad) | Push enabled, **requires app installed to home screen** |
| iOS 17+ (iPhone) | Push enabled, requires home-screen install |
| iOS < 16.4 | No web push |

Specifics:
- Safari returns `Notification.permission === 'denied'` for non-installed PWAs — don't prompt
- Entitlement is scoped to the origin; different subdomains are separate
- No `badge` support for numeric app-icon badges via Web Push on iOS — use the Badging API in-app
- `requireInteraction: true` is ignored on iOS
- Push payload size limit: 4 KB

Your flow for iOS users:
1. User installs PWA to home screen
2. User opens PWA from home screen
3. Inside the standalone app, offer "Enable notifications"
4. Only then `Notification.requestPermission()` works

## Badging API

Separate from Web Push. Updates the app icon's numeric badge on the OS.

```ts
if ('setAppBadge' in navigator) {
  (navigator as any).setAppBadge(unreadCount);
}
```

Supported on Chromium (desktop + Android) and iOS 16.4+ for installed PWAs. Firefox: not supported.

## Unsubscribe

```ts
async function unsubscribe() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await sub.unsubscribe();
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ endpoint: sub.endpoint }),
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
```

Server unsubscribe should also happen reactively when pushes fail with 410.

## Common traps

- Requesting permission on load — browsers penalize this with longer cooldowns on subsequent prompts
- Not handling 404/410 — subscription DB fills up with dead endpoints
- Missing `userVisibleOnly: true` — subscription silently fails
- VAPID keys rotated without invalidating existing subscriptions — users get errors until they re-subscribe
- Sending more than 4 KB of payload on iOS — push is dropped silently
- Assuming `requireInteraction` works the same across platforms
- Treating push as reliable delivery — it's best-effort; schedule-critical notifications need server-side retries and in-app fallbacks

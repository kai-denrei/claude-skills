# Offline Data

The Cache API stores **requests**. IndexedDB stores **structured data**. They are not interchangeable and confusing them is the #1 source of offline bugs.

## Split of responsibility

| Need | Use |
|---|---|
| Cache an HTTP response (HTML, JSON, image, font) | Cache API |
| Store user-authored state (bookmarks, notes, read flags) | IndexedDB |
| Queue a failed mutation for retry | Background Sync + IndexedDB |
| Large binary blobs (downloaded audio, offline video) | IndexedDB (as Blob) or Cache API (as Response) |
| Small key/value config | `localStorage` is fine for < 1 KB; beyond that use IndexedDB |

Rule: if the data didn't arrive via `fetch`, it doesn't belong in the Cache API.

## IndexedDB via `idb`

`idb` (Jake Archibald) is a thin promise wrapper over the raw IndexedDB API, which is callback-heavy and ugly.

```bash
npm i idb
```

```ts
// src/db.ts
import { openDB, DBSchema } from 'idb';

interface ReaderDB extends DBSchema {
  bookmarks: {
    key: string;           // article id
    value: { id: string; title: string; savedAt: number; };
    indexes: { 'by-saved': number };
  };
  mutations: {
    key: number;           // auto-increment
    value: { url: string; method: string; body: string; createdAt: number };
  };
}

export const db = openDB<ReaderDB>('reader', 1, {
  upgrade(db) {
    const bookmarks = db.createObjectStore('bookmarks', { keyPath: 'id' });
    bookmarks.createIndex('by-saved', 'savedAt');
    db.createObjectStore('mutations', { autoIncrement: true });
  },
});

// usage
async function saveBookmark(article: { id: string; title: string }) {
  const database = await db;
  await database.put('bookmarks', { ...article, savedAt: Date.now() });
}

async function listBookmarks() {
  const database = await db;
  return database.getAllFromIndex('bookmarks', 'by-saved');
}
```

## When to reach for `dexie`

Dexie adds:
- Chainable queries (`db.bookmarks.where('savedAt').above(cutoff).toArray()`)
- Compound indexes
- Cloud sync (Dexie Cloud, if you want managed sync)
- Typed hooks for React/Svelte/Vue

Use Dexie when:
- You have many object stores with relationships between them
- You need complex queries (range, compound)
- You want a reactive hook (`useLiveQuery`)

Stay on `idb` when:
- You have ≤ 3 stores and simple get/put/iterate patterns
- You want minimum bundle cost (`idb` is ~2 KB, Dexie is ~25 KB)

## Write-through pattern

For user-authored state, write to local first, then sync to server. The UI is always responsive and offline-robust.

```ts
async function markRead(articleId: string) {
  // 1. Local write, immediate
  const database = await db;
  await database.put('read-flags', { id: articleId, readAt: Date.now() });

  // 2. Server write — if it fails, queue
  try {
    await fetch('/api/read', {
      method: 'POST',
      body: JSON.stringify({ articleId }),
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    // SW's BackgroundSyncPlugin already queued this request.
    // Or manually queue:
    await database.add('mutations', {
      url: '/api/read',
      method: 'POST',
      body: JSON.stringify({ articleId }),
      createdAt: Date.now(),
    });
  }
}
```

If you let Workbox's `BackgroundSyncPlugin` handle queueing, you don't need the manual `mutations` store — the plugin owns that. If you want visibility into the queue, manage it yourself.

## Manual queue pattern

When you need cross-browser queue behavior (iOS doesn't implement Background Sync):

```ts
// drain the queue on 'online' or on next load
window.addEventListener('online', flushMutations);
window.addEventListener('load', flushMutations);

async function flushMutations() {
  const database = await db;
  const tx = database.transaction('mutations', 'readwrite');
  const store = tx.objectStore('mutations');
  let cursor = await store.openCursor();
  while (cursor) {
    try {
      await fetch(cursor.value.url, {
        method: cursor.value.method,
        body: cursor.value.body,
        headers: { 'Content-Type': 'application/json' },
      });
      await cursor.delete();
    } catch {
      break; // still offline; stop and try again later
    }
    cursor = await cursor.continue();
  }
  await tx.done;
}
```

Retry with exponential backoff if needed. Cap retention — entries older than 24h or 7d should either retry aggressively or get surfaced to the user as "these actions could not be saved."

## Conflict resolution on reconnection

When the same record is edited locally and on the server while offline:

**Last-write-wins (LWW)**: simplest. The side with the later timestamp wins. Acceptable for read-flags, bookmarks, UI prefs. Not acceptable for anything with value (balance, collaborative edits).

**Server-wins**: overwrite local with server state on reconnect. Acceptable if local state is a cache of server state and the user's offline edits were advisory.

**Client-wins**: push local, overwrite server. Useful for dictation/capture apps where offline is the primary mode.

**CRDT-lite**: for collaborative edits (shared lists, notes), use vector clocks or operational log merging. Libraries: Yjs, Automerge. Out of scope for simple apps.

Pick the simplest model the app can tolerate. Default to LWW; upgrade only when you've seen the failure mode.

## Storage quotas

The browser allocates a **quota** per origin. It varies: Chrome ~60% of available disk, Safari 1 GB before asking, Firefox ~50% of disk.

```ts
const { usage, quota } = await navigator.storage.estimate();
console.log(`${(usage / quota * 100).toFixed(1)}% used`);
```

Under pressure, the browser can evict data. Request persistence to reduce eviction risk:

```ts
if (navigator.storage?.persist) {
  const granted = await navigator.storage.persist();
  console.log('Persistent storage:', granted);
}
```

Safari requires user gesture (install prompt accept) before granting. Chrome grants based on heuristics (bookmarks, high engagement, notifications).

Do not request persistence on first visit — the browser will deny and remember the denial. Gate on meaningful engagement.

## Logout / "wipe my data"

```ts
async function wipeEverything() {
  // 1. Unregister SW
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.map((r) => r.unregister()));

  // 2. Delete all caches
  const cacheNames = await caches.keys();
  await Promise.all(cacheNames.map((n) => caches.delete(n)));

  // 3. Delete all IndexedDB databases
  const dbs = (await indexedDB.databases?.()) || [];
  await Promise.all(dbs.map((d) => d.name && indexedDB.deleteDatabase(d.name)));

  // 4. Clear localStorage / sessionStorage
  localStorage.clear();
  sessionStorage.clear();

  // 5. Reload into a clean state
  location.replace('/');
}
```

`indexedDB.databases()` is not available on Safari before 17. Keep a manual list of known DB names as a fallback.

## Common pitfalls

- **Storing Response objects in IndexedDB**: they're not structured-clonable directly; convert to `.blob()` or `.text()` first.
- **Not cleaning up on version upgrades**: old object stores with old schemas linger forever unless you delete them in `upgrade`.
- **Forgetting `keyPath` / `autoIncrement`**: IndexedDB refuses stores with no primary key.
- **Transaction holds**: an `await` between `objectStore()` calls within the same `tx` can let the transaction auto-commit before you're done. Do all writes before any long-running `await`.
- **iOS Safari evicting data**: aggressive when storage is low or the site isn't installed. Check `navigator.storage.estimate()` and prompt the user to install for persistence.

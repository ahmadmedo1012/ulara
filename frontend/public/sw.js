/*
 * sw.js — r323 B6 — the honest pilot service worker.
 *
 * Scope (deliberately small):
 *  - PRECACHE: the offline shell + the brand marks (small, stable).
 *  - Hashed build assets (/assets/*): cache-first — Vite emits
 *    CONTENT-HASHED immutable filenames, so a hit is always correct
 *    and a miss fetches once.
 *  - Stable static files (/fonts/*.woff2, /brand/*, /favicon.svg):
 *    cache-first too (r327 E2 · P5) — self-hosted fonts and brand
 *    marks carry STABLE filenames that only move with a deploy, so
 *    a cached copy is the right copy. Without this belt an offline
 *    navigation rendered the cached shell in system fonts — the
 *    paper/ink voice needs the real Plex faces. These ride the same
 *    versioned STATIC_CACHE as the precache: a VERSION bump flushes
 *    them together.
 *  - Navigations: network-first with the offline shell as the honest
 *    fallback («لا يوجد اتصال»).
 *  - Everything else (API calls!): the network, untouched — student
 *    data is never served stale from here.
 *  - Periodic purge (r327 E2 · P5): the ASSET_CACHE is capped — on
 *    every activate, entries beyond ASSET_CACHE_CAP are evicted
 *    oldest-first (Cache.keys() returns insertion order in Chromium;
 *    best-effort FIFO, honest enough for build-asset litter).
 * Updates: a new SW activates immediately (skipWaiting) + tells the
 * clients (CONTENTS_UPDATED) so the app can toast «نسخة جديدة».
 */
const VERSION = 'ulara-3';
const STATIC_CACHE = `ulara-static-${VERSION}`;
const ASSET_CACHE = `ulara-assets-${VERSION}`;
/* r371 — the app SHELL, one entry, refreshed on every online navigation.
 * offline.html promises «الصفحات التي زرتها للتوّ قد تعمل من الذاكرة»; the
 * pilot only ever served the dead-end offline card, so the promise was
 * unkept. The shell is the SPA's index.html — no student data in it (that
 * is /api/**, still never touched) — so an offline boot gets the real app,
 * whose own error/empty states render per screen. */
const SHELL_CACHE = `ulara-shell-${VERSION}`;
const SHELL_KEY = '/__ulara_shell__';

function isOfflineDocument(url) {
  return url !== '' && new URL(url).pathname === '/offline.html';
}

/** Cap for the hashed-build-assets cache. A full build emits ~120
 *  chunk files; a visitor touches a fraction of them. 120 keeps a
 *  whole session's working set while bounding long-lived litter. */
const ASSET_CACHE_CAP = 120;

const PRECACHE = [
  '/offline.html',
  '/brand/ulara-mark.svg',
  '/brand/icon-192.png',
  '/brand/icon-512.png',
  '/manifest.webmanifest',
];

/** Stable, non-hashed static files: cache-first at runtime. */
const STATIC_PREFIXES = ['/fonts/', '/brand/'];
const STATIC_FILES = ['/favicon.svg'];

const SCRIPT_TYPES = new Set(['text/javascript', 'application/javascript', 'text/ecmascript', 'application/ecmascript']);

function isBuildAssetResponse(res, pathname) {
  if (!res.ok) return false;
  const type = (res.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase();
  if (pathname.endsWith('.css')) return type === 'text/css';
  if (/\.(?:js|mjs)$/.test(pathname)) return SCRIPT_TYPES.has(type);
  return type !== 'text/html';
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((c) => c.addAll(PRECACHE))
      // r371 — seed the shell from the install-time document so the very
      // first offline navigation already boots the app (the first load
      // itself is not SW-controlled, so there is no navigation to learn
      // it from). Best-effort: a failure here must not block the install.
      .then(() =>
        caches
          .open(SHELL_CACHE)
          .then((shell) => shell.add('/'))
          .catch(() => undefined),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, ASSET_CACHE, SHELL_CACHE]);
      for (const name of await caches.keys()) {
        if (!keep.has(name)) await caches.delete(name);
      }
      // Periodic purge — evict the oldest cached build assets beyond
      // the cap so a long-lived install doesn't hoard every chunk it
      // ever fetched (hashes are unique per build; litter only grows).
      const assets = await caches.open(ASSET_CACHE);
      const keys = await assets.keys();
      if (keys.length > ASSET_CACHE_CAP) {
        for (const key of keys.slice(0, keys.length - ASSET_CACHE_CAP)) {
          await assets.delete(key);
        }
      }
      // Old workers could store the standalone fallback under the shell
      // key. Drop only that copy; keep a valid warmed shell and its assets.
      const shell = await caches.open(SHELL_CACHE);
      const cachedShell = await shell.match(SHELL_KEY);
      if (cachedShell && isOfflineDocument(cachedShell.url)) await shell.delete(SHELL_KEY);
      await self.clients.claim();
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const client of clients) client.postMessage({ type: 'CONTENTS_UPDATED', version: VERSION });
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // API responses are NEVER cached here — the app's React Query layer
  // owns freshness; a stale grade list would be a lie.
  if (url.pathname.startsWith('/api/')) return;

  const isStatic =
    STATIC_PREFIXES.some((p) => url.pathname.startsWith(p)) ||
    STATIC_FILES.includes(url.pathname);

  // Hashed build assets + stable static files: cache-first.
  // (/assets/* → ASSET_CACHE, capped+purged; /fonts, /brand, favicon →
  //  STATIC_CACHE, flushed wholesale on the next VERSION bump.)
  const isBuildAsset = url.pathname.startsWith('/assets/');
  if (isBuildAsset || isStatic) {
    const cacheName = isBuildAsset ? ASSET_CACHE : STATIC_CACHE;
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName);
        const hit = await cache.match(req);
        if (hit && (!isBuildAsset || isBuildAssetResponse(hit, url.pathname))) return hit;
        // Older workers stored the SPA fallback (200 HTML) at retired
        // chunk URLs. Evict just that entry, preserving valid offline assets.
        if (hit) await cache.delete(req);
        let res = hit ? await fetch(req, { cache: 'reload' }) : await fetch(req);
        if (isBuildAsset && res.ok && !isBuildAssetResponse(res, url.pathname)) {
          // The HTTP cache may also have the old immutable HTML. Bypass it
          // once; a real 404 or a second bad response must not be cached.
          if (!hit) res = await fetch(req, { cache: 'reload' });
          if (res.ok && !isBuildAssetResponse(res, url.pathname)) {
            return new Response(null, { status: 502 });
          }
        }
        if (res.ok) await cache.put(req, res.clone()).catch(() => undefined);
        return res;
      })(),
    );
    return;
  }

  // Navigations: network-first; an online app document refreshes the one
  // shell entry. The standalone offline card must not replace that shell.
  // Offline order: the cached app shell, then the standalone offline card.
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (res.ok && !isOfflineDocument(req.url) && !isOfflineDocument(res.url) &&
              (res.headers.get('content-type') ?? '').includes('text/html')) {
            const shell = await caches.open(SHELL_CACHE);
            await shell.put(SHELL_KEY, res.clone());
          }
          return res;
        } catch {
          const shell = await caches.open(SHELL_CACHE);
          const cached = await shell.match(SHELL_KEY);
          if (cached && !isOfflineDocument(cached.url)) return cached;
          const cache = await caches.open(STATIC_CACHE);
          return (await cache.match('/offline.html')) ?? new Response('offline', { status: 503 });
        }
      })(),
    );
  }
});

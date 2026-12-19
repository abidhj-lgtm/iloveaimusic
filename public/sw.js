// I Love AI Music — Service Worker
// v2: navigations are NETWORK-FIRST. HTML is never served stale while online.
const CACHE_VERSION = 'v2';
const SHELL_CACHE = `shell-${CACHE_VERSION}`;   // offline fallback only
const DATA_CACHE  = `data-${CACHE_VERSION}`;
const IMAGE_CACHE = `images-${CACHE_VERSION}`;
const KEEP = new Set([SHELL_CACHE, DATA_CACHE, IMAGE_CACHE]);

const MAX_DATA_ENTRIES = 40;
const MAX_IMAGE_ENTRIES = 80;

// Never intercept these — let the browser HTTP cache / network own them.
const BYPASS_PREFIXES = [
  '/_next/',            // immutable hashed build assets + RSC payloads
  '/api/auth/',         // session-specific, must never be cached
  '/api/notifications', // per-user, polled
  '/api/media/',        // 302 → cross-origin signed URL
  '/api/admin',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(['/offline']).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (BYPASS_PREFIXES.some((p) => url.pathname.startsWith(p))) return;
  if (url.searchParams.has('_rsc')) return;

  // HTML navigations: network first, cache only as an offline fallback.
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  // Public API reads: network first, cache fallback when offline.
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirst(request, DATA_CACHE, MAX_DATA_ENTRIES));
    return;
  }

  // Static images: cache first.
  if (/\.(png|jpe?g|webp|avif|gif|svg|ico)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE, MAX_IMAGE_ENTRIES));
    return;
  }

  // Everything else: straight to network.
});

async function networkFirstNavigation(request) {
  try {
    const fresh = await fetch(request);
    if (fresh.ok) {
      const cache = await caches.open(SHELL_CACHE);
      cache.put(request, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    const offline = await caches.match('/offline');
    return offline ?? new Response('Offline', { status: 503 });
  }
}

async function networkFirst(request, cacheName, maxEntries) {
  try {
    const fresh = await fetch(request);
    if (fresh.ok) {
      const cache = await caches.open(cacheName);
      await cache.put(request, fresh.clone());
      await trimCache(cacheName, maxEntries);
    }
    return fresh;
  } catch {
    const cached = await caches.match(request);
    return cached ?? new Response('Offline', { status: 503 });
  }
}

async function cacheFirst(request, cacheName, maxEntries) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const fresh = await fetch(request);
    if (fresh.ok) {
      const cache = await caches.open(cacheName);
      await cache.put(request, fresh.clone());
      await trimCache(cacheName, maxEntries);
    }
    return fresh;
  } catch {
    return new Response('', { status: 404 });
  }
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const excess = keys.length - maxEntries;
  for (let i = 0; i < excess; i++) await cache.delete(keys[i]);
}

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-queue') {
    event.waitUntil(
      self.clients.matchAll().then((clients) =>
        clients.forEach((c) => c.postMessage({ type: 'REPLAY_QUEUE' }))
      )
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
/* Puck Service Worker — hardened PWA shell only
 *
 * - Caches shell/static assets on install (no Hermes API caching)
 * - Network-first for navigations, cache-first for hashed static
 * - Cleans old caches on activate, claims clients
 * - Handles Web Push (approval / completion) with deep links
 * - Does NOT cache /api/* (Hermes is source of truth, stale chat is a bug)
 */

const SHELL_CACHE = 'puck-shell-v2';
const SHELL_URLS = [
  '/',
  '/manifest.webmanifest',
  '/favicon.png',
  '/icons/puck-192.png',
  '/icons/puck-512.png',
];

// Install — cache shell, then skipWaiting when requested via message
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(cache => cache.addAll(SHELL_URLS).catch(() => undefined)),
  );
  // Don't force skipWaiting on install; wait for explicit message from page
  // so we can prompt the user. Pre-cache is still done.
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== SHELL_CACHE)
          .map(k => caches.delete(k)),
      ),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Fetch — hardened strategy
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);

  // Never cache Hermes API / WebSocket upgrades or non-GET
  if (req.method !== 'GET' || url.pathname.startsWith('/api/')) {
    return;
  }

  // Navigation: network-first, fallback to cached shell (offline shell only)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          // Optionally cache the navigated shell (stale while revalidate for shell)
          const copy = res.clone();
          caches.open(SHELL_CACHE).then(c => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('/') || caches.match('/index.html')),
    );
    return;
  }

  // Hashed static assets: cache-first, network fallback
  if (url.pathname.startsWith('/_expo/') || url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(req).then(cached => {
        if (cached) return cached;
        return fetch(req).then(res => {
          // Only cache successful, same-origin, static
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        });
      }),
    );
    return;
  }

  // Default for other GET (images, fonts): stale-while-revalidate
  event.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req)
        .then(res => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => undefined);
      return cached || network;
    }),
  );
});

// Push — Web Push for Hermes approvals / completions
self.addEventListener('push', event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = typeof data.title === 'string' && data.title ? data.title : 'Puck';
  const body =
    typeof data.body === 'string' && data.body ? data.body : 'Hermes needs attention.';
  const url = typeof data.url === 'string' && data.url ? data.url : '/';
  const tag = typeof data.tag === 'string' ? data.tag : undefined;

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      data: { url },
      icon: '/icons/puck-512.png',
      badge: '/icons/puck-192.png',
      requireInteraction: false,
    }),
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      for (const client of clients) {
        const clientUrl = new URL(client.url);
        if (clientUrl.pathname === new URL(url, self.location.origin).pathname) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    }),
  );
});

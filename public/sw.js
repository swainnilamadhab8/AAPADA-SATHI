const CACHE_NAME = 'odc-citizen-shell-v3';
const PRECACHE_URLS = [];

async function cacheAppShell() {
  const cache = await caches.open(CACHE_NAME);
  const response = await fetch('/index.html', { cache: 'reload' });
  if (!response.ok) throw new Error('Could not download the app shell');

  const html = await response.clone().text();
  await cache.put('/index.html', response.clone());
  await cache.put('/', response.clone());

  // Include every built feature chunk so lazy-loaded screens can open offline.
  await Promise.all(
    PRECACHE_URLS.map((path) => cache.add(path).catch(() => {}))
  );

  // Vite puts the app's starting JavaScript and CSS in /assets. Save them
  // during installation, before the browser goes offline.
  const assetUrls = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
    .map((match) => match[1])
    .filter((path) => path.startsWith('/assets/'));

  await Promise.all(
    [...new Set(assetUrls)].map((path) =>
      cache.add(path).catch(() => {})
    )
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    cacheAppShell().catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put('/index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});

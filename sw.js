// Caches the app shell and your figure pictures so the app opens fast and works offline.
// App files are network-first, so a new version shows up as soon as you open the app online.
const SHELL = 'mbcollect-shell-v2';
const IMAGES = 'mbcollect-images-v1';
const FILES = ['./', './index.html', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => ![SHELL, IMAGES].includes(k)).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // Pictures from your own storage: cache first.
  if (url.pathname.includes('/storage/v1/object/public/')) {
    e.respondWith(caches.open(IMAGES).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }

  // Database and sign-in calls: always live, the app has its own fallback copy.
  if (url.pathname.includes('/rest/v1/') || url.pathname.includes('/auth/v1/')) return;

  // Only handle this app's own files.
  if (url.origin !== self.location.origin) return;

  // App files: network first (skipping the browser's own HTTP cache) so updates show up right away.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(SHELL).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request)));
});

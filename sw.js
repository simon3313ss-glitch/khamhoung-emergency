// Bump VERSION whenever a file changes, or phones keep the old copy (cache-first).
const VERSION = 'v15';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'Khamhoung-emergency.vcf'];

self.addEventListener('install', e => {
  // cache: 'reload' skips the HTTP cache, or an update stores the old files
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))
    .then(() => cacheFonts(c))).then(() => self.skipWaiting()));
});

// The page asks for the font before this worker runs, so store it here too.
// Best effort: without it the phone's own Lao font is used, so it must never stop the install.
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Lao:wght@400;700&display=swap';
async function cacheFonts(c) {
  try {
    const res = await fetch(FONT_CSS);
    if (!res.ok) return;
    const css = await res.clone().text();
    await c.put(FONT_CSS, res);
    const urls = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]);
    await Promise.all(urls.map(u => fetch(u).then(r => r.ok && c.put(u, r))));
  } catch {}
}

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Cache-first for everything, Google Fonts included (stored on first fetch).
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});

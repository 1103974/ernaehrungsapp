// Service Worker: speichert die App-Dateien, damit die App ohne Internet startet.
// Antwortet sofort aus dem Cache und aktualisiert im Hintergrund.
// Bei JEDER Änderung: VERSION erhöhen, dieselbe Nummer bei ?v= in index.html setzen, neue Dateien in FILES eintragen.
// Alle Apps unter 1103974.github.io teilen sich die Caches: nur Caches mit eigenem Präfix löschen.
const VERSION = 'v1';
const PREFIX = 'ernaehrungsapp-';
const CACHE = PREFIX + VERSION;
const SCOPE = self.registration.scope;
const FILES = [
  './', 'index.html', 'styles.css', 'data.js', 'db.js', 'backup.js', 'kraft.js', 'app.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' umgeht den HTTP-Cache, damit wirklich die neuen Dateien gespeichert werden
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n))))
    .catch(() => {})
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(SCOPE)) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const update = fetch(e.request)
      .then((res) => { if (res.ok) return cache.put(e.request, res.clone()).then(() => res); return res; })
      .catch(() => hit || Response.error());
    if (hit) { e.waitUntil(update); return hit; }
    return update;
  }));
});

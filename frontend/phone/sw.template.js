// In plain words: the offline helper of the iPhone app. It keeps a copy of the app's own files on the phone and
// answers from that copy, so Waypoint opens with no internet. It never sees or stores your data.
// VERSION and FILES are filled in by vite.phone.config.ts.
const VERSION = __VERSION__;
const FILES = __FILES__;
const SHELF = `waypoint-app-${VERSION}`;

self.addEventListener('install', (event) => {
  // "reload" skips the browser's own cache, so a new version is never mixed with old files
  event.waitUntil(caches.open(SHELF)
    .then((shelf) => shelf.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith('waypoint-app-') && n !== SHELF).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const wanted = request.mode === 'navigate' ? './' : request;
  event.respondWith(caches.open(SHELF).then((shelf) => shelf.match(wanted)).then((kept) => kept ?? fetch(request)));
});

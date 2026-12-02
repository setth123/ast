const CACHE = 'skymap-v14';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'data/constellations.json',
  'data/messier.json',
  'data/meteors.json',
  'data/milkyway.bin',
  'data/stars.json',
  'data/starinfo.json',
  'src/main.js',
  'src/astro/astro.js',
  'src/astro/declination.js',
  'src/astro/events.js',
  'src/astro/meteors.js',
  'src/astro/night.js',
  'src/astro/sky-events.js',
  'src/astro/planets.js',
  'src/data/catalog.js',
  'src/location/location.js',
  'src/search/describe.js',
  'src/search/search.js',
  'src/sensors/orientation.js',
  'src/ui/labels.js',
  'src/ui/milkyway.js',
  'src/ui/projection.js',
  'src/ui/aim.js',
  'src/ui/cards.js',
  'src/ui/events-list.js',
  'src/ui/pick.js',
  'src/ui/align.js',
  'src/ui/prefs.js',
  'src/ui/skyview.js',
  'src/ui/timeshift.js',
  'src/ui/target.js',
  'src/ui/tonight.js',
  'src/ui/style.css',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first so updates show up as soon as you are online; the cache makes
// the app work offline. ignoreSearch: '/?lat=..&t=..' must match the cached page.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

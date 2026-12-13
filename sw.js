const CACHE = 'skymap-v22';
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
  'src/net/cached-fetch.js',
  'src/astro/astro.js',
  'src/astro/declination.js',
  'src/astro/events.js',
  'src/astro/meteors.js',
  'src/astro/night.js',
  'src/astro/sky-events.js',
  'src/astro/planets.js',
  'src/data/bortle.js',
  'src/data/catalog.js',
  'src/location/location.js',
  'src/sat/elements.js',
  'src/sat/observe.js',
  'src/sat/passes.js',
  'src/sat/sgp4.js',
  'src/sat/tracked.js',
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
  'src/ui/cloud-section.js',
  'src/ui/prefs.js',
  'src/ui/sat-list.js',
  'src/ui/sat-text.js',
  'src/ui/skyview.js',
  'src/ui/timeshift.js',
  'src/ui/target.js',
  'src/ui/tonight.js',
  'src/weather/forecast.js',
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
  // Requests to other sites (weather, satellite orbits) are not ours to cache: their URLs can hold the
  // location, and an old answer must never be served as if it were fresh. The page keeps its own copy.
  if (new URL(e.request.url).origin !== self.location.origin) return;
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

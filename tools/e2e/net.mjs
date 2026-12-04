// The network layer in a real browser: what leaves the page, what the service worker keeps, how failures and timeouts look.
// Requests to other sites are answered by the test (CDP), so nothing real is contacted.
import { suite } from './lib.mjs';

const URLQ = '/?lat=21.03&lon=105.85&t=2026-11-26T14:00:00Z&az=180&alt=35&fov=70';
const OUTSIDE = 'https://data.example.test/forecast?latitude=21.0&longitude=105.8';

suite('net', async (t) => {
  const { check, ev, sleep } = t;
  let mode = 'ok';
  const seen = await t.intercept((url) => {
    if (!url.startsWith('https://data.example.test/')) return null;
    if (mode === 'ok') return { body: { value: 42 } };
    if (mode === 'http') return { status: 503, body: { error: 'busy' } };
    if (mode === 'hang') return { hang: true };
    return null; // mode 'down': the connection fails
  }, { only: 'https://data.example.test/' });

  await t.go(URLQ);
  // Make sure the service worker is installed and controls the page, then use the app's own module in the page.
  await ev(`navigator.serviceWorker.ready.then(() => true)`);
  await t.go(URLQ);
  check('the page is controlled by the service worker', await ev(`!!navigator.serviceWorker.controller`));
  await ev(`document.cookie = 'probe=secret; path=/'`);
  await ev(`(async () => { const m = await import('/src/net/cached-fetch.js'); window.__load = m.createCachedFetch({ storage: localStorage, timeoutMs: 600 }); window.__m = m; })()`);
  const load = (key, opts = {}) => ev(`window.__load('${key}', '${OUTSIDE}', ${JSON.stringify({ maxAgeMs: 3600000, minIntervalMs: 0, backoffMs: 0, ...opts })}).then((r) => JSON.stringify(r))`).then(JSON.parse);

  // 1. one polite request
  let r = await load('a');
  check('first load: the answer arrives from the network', r.source === 'network' && r.error === null && r.data.value === 42, JSON.stringify(r));
  check('exactly one request left the page', seen.length === 1, String(seen.length));
  const h = Object.fromEntries(Object.entries(seen[0].headers).map(([k, v]) => [k.toLowerCase(), v]));
  check('no cookie and no referrer were sent', !('cookie' in h) && !('referer' in h), JSON.stringify(Object.keys(h)));
  check('no custom headers: only what a plain GET carries', Object.keys(h).every((k) => /^(accept|accept-language|accept-encoding|user-agent|origin|sec-[a-z-]+|connection|cache-control|pragma)$/.test(k)), JSON.stringify(Object.keys(h)));
  check('the request is a GET to exactly the URL asked for', seen[0].method === 'GET' && seen[0].url === OUTSIDE, seen[0].url);

  // 2. a fresh copy needs no request
  r = await load('a');
  check('a second load within the freshness limit makes no request', r.source === 'cache' && seen.length === 1, `${r.source}, ${seen.length} request(s)`);

  // 3. the service worker kept nothing from the other site
  const cached = await ev(`(async () => { const out = []; for (const k of await caches.keys()) { const c = await caches.open(k); for (const q of await c.keys()) out.push(q.url); } return JSON.stringify(out); })()`).then(JSON.parse);
  check('CacheStorage holds our own files and nothing from the other site', cached.length > 30 && cached.every((u) => u.startsWith(t.origin)) && !cached.some((u) => /example\.test|latitude|longitude/.test(u)), `${cached.length} entries`);

  // 4. failures: the old copy comes back with its age and the reason
  mode = 'down'; r = await load('a', { maxAgeMs: 0 });
  check('network down: the old copy is returned with the reason', r.source === 'cache' && r.error === 'network' && r.data.value === 42 && r.fetchedAt > 0, JSON.stringify(r));
  mode = 'http'; r = await load('a', { maxAgeMs: 0 });
  check('HTTP 503: the old copy and "http-503"', r.source === 'cache' && r.error === 'http-503' && r.data.value === 42, JSON.stringify(r));
  mode = 'hang'; const t0 = Date.now(); r = await load('a', { maxAgeMs: 0 });
  check('a request that never answers is cut off by the timeout (600 ms here)', r.error === 'timeout' && r.data.value === 42 && Date.now() - t0 < 5000, `${r.error} after ${Date.now() - t0} ms`);
  mode = 'down'; r = await load('never-fetched');
  check('no copy and no network: no data, said plainly', r.source === 'none' && r.data === null && r.error === 'network', JSON.stringify(r));

  // 5. the minimum interval is respected in the browser too
  mode = 'ok'; const before = seen.length;
  await ev(`localStorage.removeItem('cf:b')`);
  await load('b', { minIntervalMs: 7200000, maxAgeMs: 0 });
  r = await load('b', { minIntervalMs: 7200000, maxAgeMs: 0 });
  check('two loads inside the minimum interval send one request', seen.length === before + 1 && r.error === 'too-soon', `${seen.length - before} request(s), ${r.error}`);

  // 6. the app itself still works offline (the rule in sw.js only skips other sites)
  await t.offline(); await t.go(URLQ, 1500);
  check('offline: the app still loads from the service worker cache', await ev(`document.querySelector('canvas').width > 300`));
  await sleep(100);
});

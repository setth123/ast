import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import vm from 'node:vm';

const root = new URL('../', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');

// ---- Service worker precache list ----
const swSource = read('sw.js');
const shell = [...swSource.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

function filesUnder(dir) {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const p = join(dir, name);
    return statSync(join(root, p)).isDirectory() ? filesUnder(p) : [p];
  });
}

test('service worker: every precached file exists (a 404 would break install)', () => {
  for (const f of shell) {
    if (f === './') continue;
    assert.ok(existsSync(join(root, f)), `${f} is listed in sw.js but missing`);
  }
});

// data/bortle.bin is built from licensed data and is not in the repository (.gitignore). It must stay out of SHELL:
// cache.addAll fails the whole install when one file is missing, which would break offline for everyone without it.
// The fetch handler still caches it the first time it is loaded.
const NOT_PRECACHED = ['data/bortle.bin'];

test('service worker: every app file is precached (needed for offline)', () => {
  const needed = ['index.html', 'manifest.webmanifest', ...filesUnder('src'), ...filesUnder('data'), ...filesUnder('icons')]
    .filter((f) => !NOT_PRECACHED.includes(f));
  for (const f of needed) assert.ok(shell.includes(f), `${f} is not in the sw.js SHELL list`);
});

test('service worker: the optional light pollution file is not in the precache list', () => {
  for (const f of NOT_PRECACHED) assert.ok(!shell.includes(f), `${f} must not be precached`);
});

test('manifest: icons exist and include 192, 512 and a maskable one', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  for (const i of m.icons) assert.ok(existsSync(join(root, i.src)), `${i.src} missing`);
  assert.ok(m.icons.some((i) => i.sizes === '192x192'));
  assert.ok(m.icons.some((i) => i.sizes === '512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.orientation, 'portrait');
});

// ---- Colour contrast (docs/ui-style.md: text >= 4.5:1 in both modes) ----
const css = read('src/ui/style.css');
const vars = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
const night = vars(css.match(/:root\s*\{([^}]*)\}/)[1]);
const red = vars(css.match(/:root\[data-theme="red"\]\s*\{([^}]*)\}/)[1]);

const channel = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const [mode, p] of [['night', night], ['red', red]]) {
  for (const text of ['star', 'label', 'accent']) {
    test(`contrast ${mode}: --${text} on --sky-bg >= 4.5`, () => {
      const c = contrast(p[text], p['sky-bg']);
      assert.ok(c >= 4.5, `${p[text]} on ${p['sky-bg']} is ${c.toFixed(2)}:1`);
    });
  }
}

test('red mode palette stays in the red family (no blue/green)', () => {
  for (const [name, hex] of Object.entries(red)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    assert.ok(g <= r * 0.5 && b <= r * 0.5, `--${name} ${hex} is not red enough`);
  }
});

test('every colour the CSS uses comes from the palette variables (no hard-coded hex outside :root)', () => {
  const outside = css.replace(/:root[^{]*\{[^}]*\}/g, '');
  assert.equal([...outside.matchAll(/#[0-9A-Fa-f]{3,8}\b/g)].length, 0, 'hard-coded hex colour found');
});

// ---- Service worker: only our own files go through it ----
function swHandlers() {
  const handlers = {};
  const log = { opened: 0, matched: 0 };
  const sandbox = {
    URL,
    self: { location: { origin: 'http://localhost:8000' }, addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => { log.opened++; return { put: async () => {}, addAll: async () => {} }; }, keys: async () => [], match: async () => { log.matched++; return undefined; } },
    fetch: async () => ({ ok: true, clone() { return this; } }),
  };
  vm.runInNewContext(swSource, sandbox);
  return { handlers, log };
}
function dispatchFetch(handlers, url, method = 'GET') {
  const result = { responded: false };
  handlers.fetch({ request: { url, method }, respondWith: (p) => { result.responded = true; result.promise = p; } });
  return result;
}

test('service worker: requests to other sites are left alone (nothing cached, nothing served)', async () => {
  const { handlers, log } = swHandlers();
  for (const url of [
    'https://api.open-meteo.com/v1/forecast?latitude=21.0&longitude=105.8',
    'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=JSON',
    'http://localhost:8001/data/stars.json', // another port is another origin
  ]) {
    assert.equal(dispatchFetch(handlers, url).responded, false, url);
  }
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(log, { opened: 0, matched: 0 });
});

test('service worker: our own GET requests still go through it, other methods do not', async () => {
  const { handlers, log } = swHandlers();
  const own = dispatchFetch(handlers, 'http://localhost:8000/data/stars.json');
  assert.equal(own.responded, true);
  await own.promise;
  await new Promise((r) => setImmediate(r));
  assert.equal(log.opened, 1, 'the answer is cached for offline use');
  assert.equal(dispatchFetch(handlers, 'http://localhost:8000/data/stars.json', 'POST').responded, false);
  assert.equal(dispatchFetch(handlers, 'http://localhost:8000/?lat=21.03&lon=105.85').responded, true);
});

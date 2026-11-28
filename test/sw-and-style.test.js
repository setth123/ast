import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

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

test('service worker: every app file is precached (needed for offline)', () => {
  const needed = ['index.html', 'manifest.webmanifest', ...filesUnder('src'), ...filesUnder('data'), ...filesUnder('icons')];
  for (const f of needed) assert.ok(shell.includes(f), `${f} is not in the sw.js SHELL list`);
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

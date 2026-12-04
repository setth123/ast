// Shared helpers for the headless-Chrome end-to-end suites in this folder.
// No dependencies: a static file server, Chrome started with a throwaway profile, and a small DevTools Protocol client.
// Everything is cleaned up even when a suite fails (a stray Chrome used to leak state into the next run).

import { spawn } from 'node:child_process';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeCamera } from '../../src/ui/projection.js';

export const ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream',
};

// Serves the repository over http://localhost:<random port>. close() also drops open connections (used for "offline").
export function startServer() {
  const server = http.createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const file = resolve(ROOT, '.' + (path === sep || path === '/' ? '/index.html' : path));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end('not found'); }
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({
    origin: `http://localhost:${server.address().port}`,
    close: () => { server.closeAllConnections(); return new Promise((r) => server.close(r)); },
  })));
}

// Quaternion of a phone looking at (az, alt) with the horizon level, in the frame Chrome's sensor override expects.
function quaternionFor(az, alt) {
  const { f, r, u } = makeCamera(az, alt);
  const x = r, y = u, z = f.map((v) => -v);
  const m = [[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]];
  const tr = m[0][0] + m[1][1] + m[2][2];
  if (tr > 0) { const k = Math.sqrt(tr + 1) * 2; return { w: k / 4, x: (m[2][1] - m[1][2]) / k, y: (m[0][2] - m[2][0]) / k, z: (m[1][0] - m[0][1]) / k }; }
  if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const k = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; return { w: (m[2][1] - m[1][2]) / k, x: k / 4, y: (m[0][1] + m[1][0]) / k, z: (m[0][2] + m[2][0]) / k }; }
  if (m[1][1] > m[2][2]) { const k = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; return { w: (m[0][2] - m[2][0]) / k, x: (m[0][1] + m[1][0]) / k, y: k / 4, z: (m[1][2] + m[2][1]) / k }; }
  const k = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2;
  return { w: (m[1][0] - m[0][1]) / k, x: (m[0][2] + m[2][0]) / k, y: (m[1][2] + m[2][1]) / k, z: k / 4 };
}

async function launchChrome(profile) {
  const bin = process.env.CHROME || 'google-chrome';
  const chrome = spawn(bin, ['--headless=new', '--no-sandbox', '--disable-gpu', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 80 && !existsSync(portFile); i++) await sleep(250);
  if (!existsSync(portFile)) { chrome.kill('SIGKILL'); throw new Error(`Chrome (${bin}) did not start`); }
  const port = Number(readFileSync(portFile, 'utf8').split('\n')[0]);
  let page;
  for (let i = 0; i < 40 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* retry */ }
    if (!page) await sleep(250);
  }
  if (!page) { chrome.kill('SIGKILL'); throw new Error('no Chrome page'); }
  return { chrome, wsUrl: page.webSocketDebuggerUrl };
}

// suite(name, async (t) => {...}); width from the W environment variable (default 390), height 800.
// t has: W, H, origin, go, ev, send, shot, nonRed, click, type, key, mouse, tapAt, touch, settle, check, sleep, logs, offline, intercept.
export async function suite(name, body) {
  const W = Number(process.env.W || 390), H = 800;
  const out = join(tmpdir(), 'skymap-e2e');
  mkdirSync(out, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), 'skymap-chrome-'));
  let server, chrome, ws, failures = 0;
  const cleanup = async () => {
    try { ws?.close(); } catch { /* already closed */ }
    if (chrome) { // wait for it to be gone: it keeps writing to the profile until it exits
      const exited = new Promise((r) => chrome.once('exit', r));
      chrome.kill('SIGKILL');
      await Promise.race([exited, sleep(5000)]);
    }
    try { await server?.close(); } catch { /* already closed */ }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* a temp folder left behind is harmless */ }
  };
  process.on('SIGINT', async () => { await cleanup(); process.exit(130); });
  try {
    server = await startServer();
    const launched = await launchChrome(profile);
    chrome = launched.chrome;
    ws = new WebSocket(launched.wsUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });

    let id = 0;
    const pending = new Map(), listeners = [], logs = [];
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
      if (msg.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + JSON.stringify(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
      for (const l of listeners) l(msg);
    };
    const send = (method, params = {}) => new Promise((resolveSend) => { const i = ++id; pending.set(i, resolveSend); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
      return r.result.result.value;
    };
    const check = (() => { const f = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  ' + detail : ''}`); }; return f; })();

    const t = {
      W, H, logs, check, sleep, send, ev, get origin() { return server.origin; },
      go: async (path, wait = 800) => {
        const loaded = new Promise((r) => { const l = (m) => { if (m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(l), 1); r(); } }; listeners.push(l); setTimeout(r, 10000); });
        await send('Page.navigate', { url: server.origin + path });
        await loaded;
        // The page is ready once the app has sized its canvas (it loads the catalog first, after the load event).
        for (let i = 0; i < 100; i++) { if ((await ev(`(document.querySelector('canvas') || {}).width > 300`).catch(() => false))) break; await sleep(100); }
        await sleep(wait);
      },
      shot: async (label) => {
        const b64 = (await send('Page.captureScreenshot', { format: 'png' })).result.data;
        const file = join(out, `${name}-${label}-${W}.png`);
        writeFileSync(file, Buffer.from(b64, 'base64'));
        return { b64, file };
      },
      // Pixels in a screenshot whose green or blue exceeds what the red-mode palette allows (decoded inside the page).
      nonRed: (b64) => ev(`(async () => { const img = new Image(); img.src = 'data:image/png;base64,${b64}'; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i + 1], d[i + 2]) > 0.45 * d[i] + 3) n++; return n; })()`),
      click: (elementId) => ev(`document.getElementById('${elementId}').click()`),
      type: (text) => send('Input.insertText', { text }),
      key: async (k, code, vk, text) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); },
      mouse: (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }),
      tapAt: async (x, y) => { await t.mouse('mousePressed', x, y); await t.mouse('mouseReleased', x, y); await sleep(250); },
      touch: (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) }),
      // Phone orientation override: bursts of readings so the app's smoothing reaches the target.
      settle: async (az, alt) => { for (let k = 0; k < 100; k++) { await send('Emulation.setSensorOverrideReadings', { type: 'absolute-orientation', reading: { quaternion: quaternionFor(az + (k % 2) * 0.002, alt) } }); await sleep(20); } await sleep(300); }, // the app smooths 25% per reading: 100 readings reach the target even if Chrome drops some
      // Shut the local server: from now on only the service-worker cache can answer (the "offline" check).
      offline: async () => { await server.close(); await sleep(500); },
      // Requests to other sites never leave the test: by default they are refused, and a suite may answer them itself.
      // handler(url) -> {status?, body, headers?, hang?} to answer, or null to refuse (a failed connection).
      // Returns the list of requests made to those addresses; with { only: 'https://host/' } only that host is listed
      // (the others are still answered or refused, but not counted: the app contacts other sites on its own, too).
      intercept: async (handler, { only = null } = {}) => {
        external.handler = handler;
        external.only = only;
        external.seen = [];
        return external.seen;
      },
      get blocked() { return external.all; }, // every request to another site made so far, whoever answered it
    };
    // One listener for the whole run, so that nothing can reach the real network by accident.
    const external = { handler: () => null, only: null, seen: [], all: [] };
    await send('Fetch.enable', { patterns: [{ urlPattern: 'http*://*', requestStage: 'Request' }] });
    listeners.push(async (m) => {
      if (m.method !== 'Fetch.requestPaused') return;
      const { requestId, request } = m.params;
      if (request.url.startsWith(server.origin)) { await send('Fetch.continueRequest', { requestId }); return; }
      external.all.push(request.url);
      if (!external.only || request.url.startsWith(external.only)) external.seen.push({ url: request.url, headers: request.headers, method: request.method });
      const answer = await external.handler(request.url);
      if (!answer) { await send('Fetch.failRequest', { requestId, errorReason: 'ConnectionRefused' }); return; }
      if (answer.hang) return; // never answered: the page must give up by itself
      await send('Fetch.fulfillRequest', {
        requestId, responseCode: answer.status ?? 200,
        responseHeaders: Object.entries({ 'content-type': 'application/json', 'access-control-allow-origin': '*', ...(answer.headers || {}) }).map(([name_, value]) => ({ name: name_, value })),
        body: Buffer.from(typeof answer.body === 'string' ? answer.body : JSON.stringify(answer.body)).toString('base64'),
      });
    });

    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    console.log(`== ${name} at ${W}px`);
    await body(t);
    console.log(logs.length ? logs.join('\n') : 'no JS exceptions');
    if (logs.length) failures++;
  } catch (e) {
    failures++;
    console.log(`ERROR  ${e.stack || e}`);
  } finally {
    await cleanup();
  }
  console.log(failures ? `FAILURES: ${failures}` : 'ALL CHECKS PASSED');
  process.exitCode = failures ? 1 : 0;
}

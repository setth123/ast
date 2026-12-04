import test from 'node:test';
import assert from 'node:assert/strict';
import { createCachedFetch, formatAge } from '../src/net/cached-fetch.js';

const MIN = 60000, HOUR = 3600000;
const URL1 = 'https://example.test/data?x=1';

function setup({ responses = [], timeoutMs = 8000 } = {}) {
  const store = new Map();
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
  const clock = { t: 1_000_000_000_000 };
  const calls = [];
  const queue = [...responses];
  const fetchFn = async (url, options) => {
    calls.push({ url, options });
    const next = queue.length > 1 ? queue.shift() : queue[0];
    return typeof next === 'function' ? next(options) : next;
  };
  const load = createCachedFetch({ storage, fetchFn, now: () => clock.t, timeoutMs });
  return { load, store, storage, clock, calls };
}
const ok = (data) => ({ ok: true, status: 200, json: async () => data });
const http = (status) => ({ ok: false, status, json: async () => ({}) });
const bad = { ok: true, status: 200, json: async () => { throw new SyntaxError('bad json'); } };
const down = () => { throw new TypeError('Failed to fetch'); };

test('first load: one polite GET (no cookies, no referrer, no headers), answer stored', async () => {
  const s = setup({ responses: [ok({ a: 1 })] });
  const r = await s.load('k', URL1);
  assert.deepEqual(r, { data: { a: 1 }, fetchedAt: s.clock.t, source: 'network', error: null });
  assert.equal(s.calls.length, 1);
  const { options } = s.calls[0];
  assert.equal(options.method, 'GET');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.referrerPolicy, 'no-referrer');
  assert.ok(options.signal);
  assert.deepEqual(Object.keys(options).sort(), ['credentials', 'method', 'referrerPolicy', 'signal']); // nothing else goes out
  assert.ok(s.store.get('cf:k').includes('"a":1'));
});

test('a copy that is fresh enough is used with no request', async () => {
  const s = setup({ responses: [ok({ a: 1 })] });
  await s.load('k', URL1, { maxAgeMs: HOUR });
  s.clock.t += 30 * MIN;
  const r = await s.load('k', URL1, { maxAgeMs: HOUR });
  assert.equal(r.source, 'cache');
  assert.equal(r.error, null);
  assert.equal(s.calls.length, 1);
});

test('an old copy is fetched again once the minimum interval has passed', async () => {
  const s = setup({ responses: [ok({ v: 1 }), ok({ v: 2 })] });
  await s.load('k', URL1, { maxAgeMs: HOUR, minIntervalMs: 2 * HOUR });
  s.clock.t += 2 * HOUR + 1;
  const r = await s.load('k', URL1, { maxAgeMs: HOUR, minIntervalMs: 2 * HOUR });
  assert.deepEqual([r.source, r.data.v, s.calls.length], ['network', 2, 2]);
});

test('two requests are never closer than the minimum interval, even when the copy is too old', async () => {
  const s = setup({ responses: [ok({ v: 1 }), ok({ v: 2 })] });
  await s.load('k', URL1, { maxAgeMs: HOUR, minIntervalMs: 2 * HOUR });
  s.clock.t += 90 * MIN; // older than maxAge but within the interval
  const r = await s.load('k', URL1, { maxAgeMs: HOUR, minIntervalMs: 2 * HOUR });
  assert.deepEqual([r.source, r.error, r.data.v, s.calls.length], ['cache', 'too-soon', 1, 1]);
  s.clock.t += 31 * MIN;
  assert.equal((await s.load('k', URL1, { maxAgeMs: HOUR, minIntervalMs: 2 * HOUR })).data.v, 2);
});

test('force skips the freshness check but still respects the interval', async () => {
  const s = setup({ responses: [ok({ v: 1 }), ok({ v: 2 })] });
  await s.load('k', URL1, { maxAgeMs: 10 * HOUR, minIntervalMs: HOUR });
  assert.equal((await s.load('k', URL1, { maxAgeMs: 10 * HOUR, minIntervalMs: HOUR, force: true })).error, 'too-soon');
  s.clock.t += HOUR + 1;
  assert.equal((await s.load('k', URL1, { maxAgeMs: 10 * HOUR, minIntervalMs: HOUR, force: true })).data.v, 2);
});

test('network failure with an old copy: the old copy, its age, and the reason', async () => {
  const s = setup({ responses: [ok({ v: 1 }), down] });
  const first = await s.load('k', URL1, { maxAgeMs: HOUR, minIntervalMs: 10 * MIN });
  s.clock.t += 2 * HOUR;
  const r = await s.load('k', URL1, { maxAgeMs: HOUR, minIntervalMs: 10 * MIN });
  assert.deepEqual([r.data.v, r.source, r.error, r.fetchedAt], [1, 'cache', 'network', first.fetchedAt]);
});

test('failures back off: the wait doubles, and is capped at 6 hours', async () => {
  const s = setup({ responses: [down] });
  const opts = { maxAgeMs: HOUR, minIntervalMs: 10 * MIN, backoffMs: 5 * MIN };
  assert.equal((await s.load('k', URL1, opts)).error, 'network'); // failure 1: next attempt allowed after 10 min
  s.clock.t += 9 * MIN;
  assert.equal((await s.load('k', URL1, opts)).error, 'too-soon');
  s.clock.t += 2 * MIN;
  assert.equal((await s.load('k', URL1, opts)).error, 'network'); // failure 2: wait max(10, 10) = 10 min
  s.clock.t += 11 * MIN;
  assert.equal((await s.load('k', URL1, opts)).error, 'network'); // failure 3: wait max(10, 20) = 20 min
  s.clock.t += 19 * MIN;
  assert.equal((await s.load('k', URL1, opts)).error, 'too-soon');
  s.clock.t += 2 * MIN;
  assert.equal((await s.load('k', URL1, opts)).error, 'network');
  const n = s.calls.length;
  for (let i = 0; i < 20; i++) { s.clock.t += 7 * HOUR; await s.load('k', URL1, opts); } // always past the 6 h cap
  assert.equal(s.calls.length, n + 20);
  const wait = (await s.load('k', URL1, opts));
  assert.equal(wait.error, 'too-soon'); // right after an attempt, even at the cap
});

test('a success clears the failure count', async () => {
  const s = setup({ responses: [down, down, ok({ v: 3 }), down] });
  const opts = { maxAgeMs: HOUR, minIntervalMs: 10 * MIN, backoffMs: 5 * MIN };
  await s.load('k', URL1, opts); s.clock.t += 11 * MIN;
  await s.load('k', URL1, opts); s.clock.t += 21 * MIN;
  assert.equal((await s.load('k', URL1, opts)).data.v, 3);
  s.clock.t += HOUR + 1;
  await s.load('k', URL1, opts); // failure after a success counts as the first again
  s.clock.t += 11 * MIN;
  assert.notEqual((await s.load('k', URL1, opts)).error, 'too-soon');
});

test('HTTP errors, bad JSON and invalid data are reported and never stored over a good copy', async () => {
  const validate = (d) => { if (typeof d?.n !== 'number') throw new Error('nope'); return d; };
  const s = setup({ responses: [ok({ n: 1 }), http(503), bad, ok({ n: 'x' }), ok({ n: 2 })] });
  const opts = { validate, maxAgeMs: HOUR, minIntervalMs: MIN, backoffMs: MIN };
  assert.equal((await s.load('k', URL1, opts)).data.n, 1);
  const seen = [];
  for (let i = 0; i < 3; i++) {
    s.clock.t += 3 * HOUR;
    const r = await s.load('k', URL1, opts);
    seen.push([r.error, r.data.n, r.source]);
  }
  assert.deepEqual(seen, [['http-503', 1, 'cache'], ['invalid', 1, 'cache'], ['invalid', 1, 'cache']]);
  s.clock.t += 3 * HOUR;
  assert.equal((await s.load('k', URL1, opts)).data.n, 2);
});

test('validate may reshape the data, and the reshaped data is what is stored and returned later', async () => {
  const s = setup({ responses: [ok([{ id: 1, junk: 'x' }, { id: 2 }])] });
  const validate = (a) => a.map((o) => o.id);
  assert.deepEqual((await s.load('k', URL1, { validate })).data, [1, 2]);
  assert.deepEqual((await s.load('k', URL1, { validate })).data, [1, 2]);
  assert.equal(s.calls.length, 1);
});

test('no copy and no network: nothing, said plainly', async () => {
  const s = setup({ responses: [down] });
  assert.deepEqual(await s.load('k', URL1), { data: null, fetchedAt: null, source: 'none', error: 'network' });
});

test('a request that never answers is cut off after the timeout', async () => {
  const hang = (options) => new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))));
  const s = setup({ responses: [hang], timeoutMs: 30 });
  const t0 = Date.now();
  const r = await s.load('k', URL1);
  assert.equal(r.error, 'timeout');
  assert.ok(Date.now() - t0 < 1000);
});

test('storage that fails or holds garbage does not break anything', async () => {
  const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } };
  const load = createCachedFetch({ storage: broken, fetchFn: async () => ok({ a: 1 }), now: () => 5 });
  assert.equal((await load('k', URL1)).data.a, 1);
  const s = setup({ responses: [ok({ a: 2 })] });
  s.store.set('cf:k', '{not json');
  assert.equal((await s.load('k', URL1)).data.a, 2);
  s.store.set('cf:j', 'null');
  assert.equal((await s.load('j', URL1)).source, 'network');
});

test('the same request made twice at once is sent once', async () => {
  const s = setup({ responses: [async () => { await new Promise((r) => setTimeout(r, 20)); return ok({ a: 1 }); }] });
  const [a, b] = await Promise.all([s.load('k', URL1), s.load('k', URL1)]);
  assert.equal(s.calls.length, 1);
  assert.deepEqual(a, b);
  const c = await Promise.all([s.load('x', 'https://example.test/a'), s.load('y', 'https://example.test/b')]);
  assert.equal(s.calls.length, 3, 'different keys are separate requests');
  assert.equal(c.length, 2);
});

test('different keys keep separate copies', async () => {
  const s = setup({ responses: [ok(1), ok(2)] });
  assert.equal((await s.load('a', URL1)).data, 1);
  assert.equal((await s.load('b', URL1)).data, 2);
  assert.equal((await s.load('a', URL1)).data, 1);
});

test('formatAge', () => {
  assert.equal(formatAge(0), 'vừa xong');
  assert.equal(formatAge(59999), 'vừa xong');
  assert.equal(formatAge(60000), '1 phút trước');
  assert.equal(formatAge(59 * MIN), '59 phút trước');
  assert.equal(formatAge(HOUR), '1 giờ trước');
  assert.equal(formatAge(47 * HOUR + 59 * MIN), '47 giờ trước');
  assert.equal(formatAge(48 * HOUR), '2 ngày trước');
  assert.equal(formatAge(10 * 24 * HOUR), '10 ngày trước');
  assert.equal(formatAge(-5), 'vừa xong');
});

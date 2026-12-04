// Fetching JSON from another site, politely and safely. Pure apart from the fetch, storage and clock passed in.
//
// - Nothing personal goes out: GET only, no cookies, no referrer, no custom headers.
// - The last good answer is kept (with when it was fetched) and used when the network fails, so the caller can
//   say how old the data is instead of showing nothing.
// - A fresh enough copy is used without any request, and two requests are never closer than `minIntervalMs`
//   (CelesTrak blocks addresses that ask more often than every 2 hours). After failures the wait grows, so a
//   phone with no signal does not retry in a loop.
// - Every answer must pass `validate` before it is used or stored.

const HOUR = 3600000;
const MAX_BACKOFF_MS = 6 * HOUR;

// load(key, url, {validate, maxAgeMs, minIntervalMs, backoffMs, force}) resolves to
//   {data, fetchedAt, source: 'cache' | 'network' | 'none', error}
// where error is null, 'too-soon', 'timeout', 'network', 'http-NNN' or 'invalid' (data may still be an older copy).
export function createCachedFetch({ storage, fetchFn = (...a) => globalThis.fetch(...a), now = Date.now, timeoutMs = 8000, prefix = 'cf:' }) {
  const inFlight = new Map();

  const read = (key) => {
    try { return JSON.parse(storage.getItem(prefix + key)) || null; } catch { return null; }
  };
  const write = (key, record) => {
    try { storage.setItem(prefix + key, JSON.stringify(record)); } catch { /* storage full or blocked: carry on without it */ }
  };

  async function request(key, url, { validate, minIntervalMs, backoffMs }, old) {
    const t = now();
    const failures = old?.failures ?? 0;
    const wait = failures ? Math.max(minIntervalMs, Math.min(backoffMs * 2 ** (failures - 1), MAX_BACKOFF_MS)) : minIntervalMs;
    const result = (error) => ({ data: old?.data ?? null, fetchedAt: old?.fetchedAt ?? null, source: old?.data == null ? 'none' : 'cache', error });
    if (old?.attemptedAt != null && t - old.attemptedAt < wait) return result('too-soon');

    const fail = (error) => {
      write(key, { ...(old || {}), attemptedAt: t, failures: failures + 1 });
      return result(error);
    };
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    try {
      const res = await fetchFn(url, { method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal });
      if (!res.ok) return fail(`http-${res.status}`);
      let data;
      try { data = validate(await res.json()); } catch { return fail(timedOut ? 'timeout' : 'invalid'); }
      write(key, { data, fetchedAt: t, attemptedAt: t, failures: 0 });
      return { data, fetchedAt: t, source: 'network', error: null };
    } catch {
      return fail(timedOut ? 'timeout' : 'network');
    } finally {
      clearTimeout(timer);
    }
  }

  return function load(key, url, { validate = (x) => x, maxAgeMs = HOUR, minIntervalMs = 2 * HOUR, backoffMs = 5 * 60000, force = false } = {}) {
    const old = read(key);
    if (old?.data != null && !force && now() - old.fetchedAt < maxAgeMs) {
      return Promise.resolve({ data: old.data, fetchedAt: old.fetchedAt, source: 'cache', error: null });
    }
    const id = `${key}\n${url}`;
    if (!inFlight.has(id)) {
      inFlight.set(id, request(key, url, { validate, minIntervalMs, backoffMs }, old).finally(() => inFlight.delete(id)));
    }
    return inFlight.get(id);
  };
}

// "vừa xong", "5 phút trước", "3 giờ trước", "2 ngày trước".
export function formatAge(ms) {
  const m = Math.floor(Math.max(0, ms) / 60000);
  if (m < 1) return 'vừa xong';
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} giờ trước`;
  return `${Math.floor(h / 24)} ngày trước`;
}

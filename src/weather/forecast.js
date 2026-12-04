// Cloud forecast from Open-Meteo: the request, a strict reader for the answer, and the numbers for one night.
// Pure functions: no network, no DOM. The network part is src/net/cached-fetch.js.
//
// Open-Meteo gives hourly values; an hour stamped T covers T to T + 1 h. We ask for UTC so the stamps need no
// time-zone arithmetic.

const HOUR = 3600000;

export const API = 'https://api.open-meteo.com/v1/forecast';
export const HOURLY = ['cloud_cover', 'cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high', 'precipitation_probability'];
export const PAST_DAYS = 1;
export const FORECAST_DAYS = 3;

// A night counts only if at least this much of it has data; otherwise we say there is no forecast rather than guess.
export const MIN_COVERAGE = 0.75;
// Mean total cloud (%) at which the wording changes: below 20 clear, 20 to 50 few, 50 to 80 many, from 80 overcast.
export const LEVEL_LIMITS = [20, 50, 80];
// Mean low cloud (%) from which low cloud is called out (it blocks everything, unlike thin high cloud).
export const THICK_LOW = 60;
// Chance of rain (%) from which the rain chance is mentioned.
export const RAIN_NOTE = 50;

// The place goes out rounded to 0.1 degree (about 11 km): enough for a forecast grid, not enough to find where you stand.
export function roundCoord(x) {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new TypeError('coordinate must be a finite number');
  const r = Math.round(x * 10) / 10;
  return r === 0 ? 0 : r; // never "-0.0"
}

export function forecastUrl(lat, lon) {
  if (typeof lat !== 'number' || typeof lon !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) throw new RangeError('latitude/longitude out of range');
  const params = [
    ['latitude', roundCoord(lat).toFixed(1)], ['longitude', roundCoord(lon).toFixed(1)],
    ['hourly', HOURLY.join(',')], ['past_days', PAST_DAYS], ['forecast_days', FORECAST_DAYS], ['timezone', 'UTC'],
  ];
  return `${API}?${params.map(([k, v]) => `${k}=${v}`).join('&')}`;
}

const STAMP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const percent = (v) => v === null || (typeof v === 'number' && v >= 0 && v <= 100);

// Reads and checks the answer. Returns {hours: [{t, cloud, low, mid, high, pop}]} (t in ms; a value is null when the
// service had none for that hour). Throws on anything that is not the shape we asked for, so a changed service shows up
// as an error instead of as wrong numbers.
export function parseForecast(json) {
  const h = json?.hourly;
  if (!h || typeof h !== 'object') throw new Error('no hourly data');
  if (json.utc_offset_seconds !== undefined && json.utc_offset_seconds !== 0) throw new Error('not in UTC');
  if (!Array.isArray(h.time) || !h.time.length) throw new Error('no hours');
  const n = h.time.length;
  for (const key of HOURLY) {
    if (!Array.isArray(h[key]) || h[key].length !== n) throw new Error(`${key}: wrong length`);
    if (!h[key].every(percent)) throw new Error(`${key}: value is not a percentage`);
  }
  let prev = -Infinity;
  const hours = h.time.map((stamp, i) => {
    const m = typeof stamp === 'string' && STAMP.exec(stamp);
    if (!m) throw new Error(`bad time ${stamp}`);
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 16) !== stamp) throw new Error(`impossible time ${stamp}`);
    if (t <= prev) throw new Error('times are not increasing');
    prev = t;
    return { t, cloud: h.cloud_cover[i], low: h.cloud_cover_low[i], mid: h.cloud_cover_mid[i], high: h.cloud_cover_high[i], pop: h.precipitation_probability[i] };
  });
  return { hours };
}

// The hours that overlap [startMs, endMs), each with how many ms of it fall inside the window.
export function hoursIn(hours, startMs, endMs) {
  if (!(endMs > startMs)) return [];
  const out = [];
  for (const hour of hours) {
    const overlap = Math.min(endMs, hour.t + HOUR) - Math.max(startMs, hour.t);
    if (overlap > 0) out.push({ ...hour, overlap });
  }
  return out;
}

const level = (mean) => (mean < LEVEL_LIMITS[0] ? 'clear' : mean < LEVEL_LIMITS[1] ? 'few' : mean < LEVEL_LIMITS[2] ? 'many' : 'overcast');

// Numbers for the night [startMs, endMs): null when too little of it is covered by data.
//   mean      total cloud, weighted by how much of each hour is inside the window
//   min, minAt  the clearest hour and its start (the earliest if several tie)
//   lowMean   mean low cloud, thick = lowMean >= THICK_LOW
//   popMax    highest chance of rain, or null if unknown
//   level     'clear' | 'few' | 'many' | 'overcast'
//   coverage  share of the window that has cloud data (0..1)
export function windowStats(hours, startMs, endMs) {
  const inside = hoursIn(hours, startMs, endMs);
  const withCloud = inside.filter((x) => x.cloud !== null);
  const covered = withCloud.reduce((s, x) => s + x.overlap, 0);
  const coverage = covered / (endMs - startMs);
  if (!(endMs > startMs) || !withCloud.length || coverage < MIN_COVERAGE) return null;
  const mean = withCloud.reduce((s, x) => s + x.cloud * x.overlap, 0) / covered;
  const clearest = withCloud.reduce((best, x) => (x.cloud < best.cloud ? x : best), withCloud[0]);
  const withLow = inside.filter((x) => x.low !== null);
  const lowMean = withLow.length ? withLow.reduce((s, x) => s + x.low * x.overlap, 0) / withLow.reduce((s, x) => s + x.overlap, 0) : null;
  const pops = inside.filter((x) => x.pop !== null).map((x) => x.pop);
  return {
    mean, min: clearest.cloud, minAt: clearest.t, lowMean, thick: lowMean !== null && lowMean >= THICK_LOW,
    popMax: pops.length ? Math.max(...pops) : null, level: level(mean), coverage,
  };
}

export const LEVEL_TEXT = { clear: 'Trời quang', few: 'Ít mây', many: 'Nhiều mây', overcast: 'Gần như kín mây' };

// "Ít mây: trung bình 35%, ít nhất 10% lúc 23:00 · mây thấp dày · khả năng mưa tới 60%". fmt(ms) -> "23:00".
export function describeCloud(stats, fmt) {
  const parts = [`${LEVEL_TEXT[stats.level]}: trung bình ${Math.round(stats.mean)}%, ít nhất ${Math.round(stats.min)}% lúc ${fmt(stats.minAt)}`];
  if (stats.thick) parts.push('mây thấp dày');
  if (stats.popMax !== null && stats.popMax >= RAIN_NOTE) parts.push(`khả năng mưa tới ${Math.round(stats.popMax)}%`);
  return parts.join(' · ');
}

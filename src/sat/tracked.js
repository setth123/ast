// Which satellites the app follows, how their orbit file is read, and how old an orbit may be. Pure functions: no network.

import { fromOmm, ageDays } from './elements.js';
import { sgp4Init } from './sgp4.js';

// ISS, Tiangong and Hubble. The order is fixed: an entry's place in this list is the satellite's index everywhere (search,
// target, drawing), whether or not its orbit has been loaded yet. stdMag is the brightness at 1000 km, half illuminated,
// fitted to Heavens-Above's published brightness (see src/sat/observe.js and test/passes.test.js).
export const SATELLITES = [
  { id: 25544, name: 'ISS', aliases: ['International Space Station', 'Zarya'], stdMag: -1.97 },
  { id: 48274, name: 'Tiangong', aliases: ['CSS', 'Chinese Space Station', 'Tianhe'], stdMag: 0.01 },
  { id: 20580, name: 'Hubble', aliases: ['HST', 'Hubble Space Telescope'], stdMag: 2.19 },
];

// One request returns the 156 brightest satellites (65 KB); we keep three records. CelesTrak only refreshes every 2 hours.
export const ORBITS_URL = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=JSON';

// How far from the epoch of the orbit the prediction is trusted: fine up to 2 days, "may be off" up to 7 days, no further.
// These are not measured limits (the real drift depends on drag and on boosts of the station): they are cautious choices.
export const OK_DAYS = 2;
export const MAX_DAYS = 7;

// The validator for cached-fetch: the records of the wanted satellites that are valid, as the plain JSON records (so that
// what is stored is small and can be read again). Throws when the file is not a list or has none of them.
export function parseOrbitFile(json) {
  if (!Array.isArray(json)) throw new Error('not a list of element sets');
  const records = [];
  for (const s of SATELLITES) {
    const record = json.find((o) => o && o.NORAD_CAT_ID === s.id);
    if (!record) continue;
    try { fromOmm(record); records.push(record); } catch { /* a damaged record is left out */ }
  }
  if (!records.length) throw new Error('none of the satellites is in the file');
  return records;
}

// The satellites ready to be followed, in the order of SATELLITES (null where there is no usable orbit):
// [{...SATELLITES[i], el, sat}].
export function buildTracked(records) {
  return SATELLITES.map((s) => {
    const record = (records || []).find((o) => o && o.NORAD_CAT_ID === s.id);
    if (!record) return null;
    try {
      const el = fromOmm(record);
      return { ...s, satnum: String(s.id), el, sat: sgp4Init(el) };
    } catch { return null; }
  });
}

// How far the moment ms is from the epoch of the orbit: {days (signed: negative before the epoch), state}.
// state: 'ok' (up to 2 days either side), 'old' (up to 7), 'stale' (beyond: no position is given).
export function ageState(el, ms) {
  const days = ageDays(el, ms), d = Math.abs(days);
  return { days, state: d <= OK_DAYS ? 'ok' : d <= MAX_DAYS ? 'old' : 'stale' };
}

// When a satellite flies over: the passes above a minimum altitude, and the stretches of them you can see.
// Pure functions: no DOM, no network.
//
// Seen with the naked eye means all of: the satellite is at least MIN_ALT above the horizon, the Sun still lights it,
// and the Sun is at least 6 degrees below the observer's horizon (the end of civil twilight). A pass is listed only if
// part of it can be seen, and each seen stretch is one entry (so is one row of Heavens-Above's table).

import { observe, altitudeAt } from './observe.js';
import { bisect, refineExtremum } from '../astro/events.js';

export const MIN_ALT = 10; // degrees
export const SUN_MAX = -6; // degrees: the Sun must be below this
const COARSE_MS = 20000; // altitude is sampled every 20 s to find the passes
const FINE_MS = 2000; // inside a pass, visibility is sampled every 2 s, then the edges are found to 0.5 s
const LEAD_MS = 25 * 60000; // look this far before and after the window, so a pass that straddles an edge is whole

// tracked: {name, satnum, sat (sgp4Init result), el (elements), stdMag (number or null)}.
// Returns, in time order, entries {name, satnum, start, end, startAlt, startAz, endAlt, endAz, peak, peakAlt, peakAz,
//   mag (brightest, or null), rise, set (the whole pass above MIN_ALT)} for every seen stretch that overlaps [fromMs, toMs].
// With all: true, passes with no seen stretch are listed too (visible: false, no start/end of a stretch: the whole pass).
export function findPasses(tracked, latDeg, lonDeg, fromMs, toMs, { minAlt = MIN_ALT, sunMax = SUN_MAX, all = false } = {}) {
  const { sat, el, stdMag = null } = tracked;
  const state = (ms) => observe(sat, el, ms, latDeg, lonDeg, stdMag);
  const altAt = (ms) => altitudeAt(sat, el, ms, latDeg, lonDeg); // the scan only needs the altitude

  const t0 = fromMs - LEAD_MS, t1 = toMs + LEAD_MS;
  const times = [], alts = [];
  for (let t = t0; t <= t1; t += COARSE_MS) { times.push(t); alts.push(altAt(t)); }

  const peaks = [];
  for (let i = 1; i < times.length - 1; i++) {
    if (alts[i] >= alts[i - 1] && alts[i] > alts[i + 1] && alts[i] > minAlt - 3) { // a little slack: the refined peak decides
      const p = refineExtremum(altAt, times[i - 1], times[i + 1], true);
      if (p.alt >= minAlt) peaks.push(p);
    }
  }

  const out = [];
  for (const peak of peaks) {
    // the pass: walk back and forward from the peak to where the altitude drops below minAlt, then find the crossing
    const edge = (dir) => {
      let inside = peak.t, outside = null;
      for (let k = 1; k <= 80 && outside === null; k++) {
        const t = peak.t + dir * k * COARSE_MS;
        if (altAt(t) < minAlt) outside = t; else inside = t;
      }
      return outside === null ? inside : bisect(altAt, dir < 0 ? outside : inside, dir < 0 ? inside : outside, minAlt);
    };
    const rise = edge(-1), set = edge(1);
    if (set <= fromMs || rise >= toMs) continue;

    // the stretches of the pass that can be seen
    const seen = (ms) => { const s = state(ms); return s !== null && s.alt >= minAlt && s.lit && s.sunAlt <= sunMax; };
    const stretches = [];
    let startT = null;
    for (let t = rise; t <= set + FINE_MS; t += FINE_MS) {
      const tc = Math.min(t, set), ok = seen(tc);
      if (ok && startT === null) startT = tc === rise ? rise : bisect((x) => (seen(x) ? 1 : 0), tc - FINE_MS, tc, 0.5);
      if (!ok && startT !== null) { stretches.push([startT, bisect((x) => (seen(x) ? 1 : 0), tc - FINE_MS, tc, 0.5)]); startT = null; }
      if (tc >= set) break;
    }
    if (startT !== null) stretches.push([startT, set]);

    const describe = (a, b, visible) => {
      const sA = state(a), sB = state(b);
      // highest point and brightest point inside [a, b], sampled every 2 s
      let pk = { t: a, alt: sA.alt, az: sA.az }, mag = null;
      for (let t = a; t <= b + 1; t += FINE_MS) {
        const s = state(Math.min(t, b));
        if (s.alt > pk.alt) pk = { t: Math.min(t, b), alt: s.alt, az: s.az };
        if (visible && s.mag !== null && (mag === null || s.mag < mag)) mag = s.mag;
      }
      if (sB.alt > pk.alt) pk = { t: b, alt: sB.alt, az: sB.az }; // the sampling can step over the very end
      if (peak.t >= a && peak.t <= b) { const s = state(peak.t); if (s.alt >= pk.alt) pk = { t: peak.t, alt: s.alt, az: s.az }; }
      return { name: tracked.name, satnum: tracked.satnum, visible, start: a, end: b, startAlt: sA.alt, startAz: sA.az, endAlt: sB.alt, endAz: sB.az, peak: pk.t, peakAlt: pk.alt, peakAz: pk.az, mag, rise, set };
    };
    for (const [a, b] of stretches) if (b > a && b > fromMs && a < toMs) out.push(describe(a, b, true));
    if (all && !stretches.length) out.push(describe(rise, set, false));
  }
  return out.sort((a, b) => a.start - b.start);
}

// Several satellites at once, merged in time order. tracked is a list of the objects findPasses wants.
export function findAllPasses(trackedList, latDeg, lonDeg, fromMs, toMs, options) {
  return trackedList.flatMap((t) => findPasses(t, latDeg, lonDeg, fromMs, toMs, options)).sort((a, b) => a.start - b.start);
}

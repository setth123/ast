// Summary of one night for an observer: when it gets dark, whether the Moon is in the way, and
// which planets are worth looking for. Pure functions: no DOM. All times are ms since the epoch;
// formatting them (time zone, wording) is the user interface's job.

import { findEvents, altitudeFn, bodyPosition, thresholdFor } from './events.js';

const HOUR = 3600000;

// Sun altitude below which it is "civil", "nautical" or "astronomical" twilight, i.e. completely dark.
export const TWILIGHT_DEPTH = { civil: -6, nautical: -12, astronomical: -18 };
// A planet must climb at least this high during the night to count as visible.
export const MIN_PLANET_ALTITUDE = 10;

const SUN = { body: 'sun' };
const MOON = { body: 'moon' };
const PLANETS = [['mercury', 'Mercury'], ['venus', 'Venus'], ['mars', 'Mars'], ['jupiter', 'Jupiter'], ['saturn', 'Saturn']];

// Vietnamese name of the Moon's phase from the lit fraction (0..1) and whether it is growing.
export function moonPhaseName(illum, waxing) {
  if (illum < 0.03) return 'Trăng non';
  if (illum >= 0.97) return 'Trăng tròn';
  if (waxing) {
    if (illum < 0.35) return 'Trăng lưỡi liềm đầu tháng';
    if (illum < 0.65) return 'Trăng thượng huyền';
    return 'Trăng khuyết đầu tháng';
  }
  if (illum < 0.35) return 'Trăng lưỡi liềm cuối tháng';
  if (illum < 0.65) return 'Trăng hạ huyền';
  return 'Trăng khuyết cuối tháng';
}

// The stretches [start, end] inside [a, b] during which altAt is below `depth`.
function intervalsBelow(altAt, a, b, depth) {
  const r = findEvents(altAt, a, b, depth);
  if (r.alwaysUp) return [];
  if (r.neverUp) return [[a, b]];
  const changes = [...r.sets.map((t) => ({ t, down: true })), ...r.rises.map((t) => ({ t, down: false }))].sort((x, y) => x.t - y.t);
  const out = [];
  let start = altAt(a) < depth ? a : null;
  for (const c of changes) {
    if (c.down) start = c.t;
    else { if (start !== null) out.push([start, c.t]); start = null; }
  }
  if (start !== null) out.push([start, b]);
  return out;
}

// The night that goes with `refMs`: if the Sun is down, the one in progress (last sunset to next
// sunrise); if it is up, the coming one. kind: 'normal' | 'midnight-sun' | 'polar-night'.
function findNight(refMs, lat, lon) {
  const sunAlt = altitudeFn(SUN, lat, lon), h0 = thresholdFor(SUN);
  const r = findEvents(sunAlt, refMs - 36 * HOUR, refMs + 60 * HOUR, h0);
  if (sunAlt(refMs) < h0) {
    const start = r.sets.filter((t) => t <= refMs).pop();
    const end = r.rises.find((t) => t > refMs);
    if (start !== undefined && end !== undefined) return { kind: 'normal', start, end };
    return { kind: 'polar-night' };
  }
  const start = r.sets.find((t) => t > refMs);
  const end = start === undefined ? undefined : r.rises.find((t) => t > start);
  if (start !== undefined && end !== undefined) return { kind: 'normal', start, end };
  return { kind: 'midnight-sun' };
}

// Is the Moon growing (new -> full) at this moment? The lit fraction is the same for every observer.
export function moonIsWaxing(ms) {
  const lit = (t) => bodyPosition(MOON, 0, 0, t).illum;
  return lit(ms + 3 * HOUR) > lit(ms - 3 * HOUR);
}

function moonSummary(lat, lon, night) {
  // The phase is taken in the middle of the night, so the same night always gives the same answer.
  const middle = (night.start + night.end) / 2;
  const illum = bodyPosition(MOON, lat, lon, middle).illum;
  const waxing = moonIsWaxing(middle);
  const altAt = altitudeFn(MOON, lat, lon), h0 = thresholdFor(MOON);
  const ev = findEvents(altAt, night.start, night.end, h0);
  return {
    illum, waxing, phaseName: moonPhaseName(illum, waxing),
    upAtStart: altAt(night.start) >= h0,
    rise: ev.rises[0] ?? null,
    set: ev.sets[0] ?? null,
  };
}

function planetSummary(id, name, lat, lon, win) {
  const spec = { body: id };
  const altAt = altitudeFn(spec, lat, lon), h0 = thresholdFor(spec);
  const ev = findEvents(altAt, win.start, win.end, h0);
  // Highest point during the window: an interior highest point, or one of the two ends.
  const candidates = [win.start, win.end, ...ev.maxima.map((m) => m.t)];
  const bestTime = candidates.reduce((best, t) => (altAt(t) > altAt(best) ? t : best), candidates[0]);
  const at = bodyPosition(spec, lat, lon, bestTime);
  return {
    id, name, mag: at.mag,
    visible: at.alt >= MIN_PLANET_ALTITUDE,
    bestTime, bestAlt: at.alt, bestAz: at.az,
    upAtStart: altAt(win.start) >= h0,
    rise: ev.rises[0] ?? null,
    set: ev.sets[0] ?? null,
  };
}

// refMs: any moment of the day or night you are interested in.
// Returns {kind, ...}. For 'midnight-sun' (the Sun never sets) there is nothing else to report.
// Otherwise:
//   night       {start, end}                 sunset to next sunrise ('polar-night': the next 24 hours)
//   twilight    {civil, nautical, astronomical}  each {start, end} while the Sun is below -6/-12/-18, or null
//   darkLevel   deepest of those reached ('astronomical' | 'nautical' | 'civil'), or null (a white night)
//   dark        {start, end}                 the time it is as dark as it gets, or null
//   moon        {illum, waxing, phaseName, upAtStart, rise, set}   (rise/set: first one during the night)
//   moonFree    [[start, end], ...]          parts of `dark` with the Moon below the horizon
//   planets     the five planets: visible ones first, brightest first
export function nightSummary(refMs, lat, lon) {
  const found = findNight(refMs, lat, lon);
  if (found.kind === 'midnight-sun') return { kind: 'midnight-sun' };

  const night = found.kind === 'normal' ? { start: found.start, end: found.end } : { start: refMs, end: refMs + 24 * HOUR };
  const sunAlt = altitudeFn(SUN, lat, lon);

  const twilight = {};
  for (const [name, depth] of Object.entries(TWILIGHT_DEPTH)) {
    const stretches = intervalsBelow(sunAlt, night.start, night.end, depth);
    const longest = stretches.reduce((best, s) => (!best || s[1] - s[0] > best[1] - best[0] ? s : best), null);
    twilight[name] = longest ? { start: longest[0], end: longest[1] } : null;
  }
  const darkLevel = ['astronomical', 'nautical', 'civil'].find((n) => twilight[n]) ?? null;
  const dark = darkLevel ? twilight[darkLevel] : null;

  const moonAlt = altitudeFn(MOON, lat, lon);
  const moonFree = dark ? intervalsBelow(moonAlt, dark.start, dark.end, thresholdFor(MOON)) : [];

  // Planets are watched from the end of civil twilight to its return (all 24 hours in polar night).
  const win = found.kind === 'normal' ? twilight.civil : night;
  const planets = PLANETS.map(([id, name]) => (win ? planetSummary(id, name, lat, lon, win)
    : { id, name, mag: bodyPosition({ body: id }, lat, lon, night.start).mag, visible: false, bestTime: null, bestAlt: null, bestAz: null, upAtStart: false, rise: null, set: null }));
  planets.sort((a, b) => (b.visible - a.visible) || (a.mag - b.mag));

  return { kind: found.kind, night, twilight, darkLevel, dark, moon: moonSummary(lat, lon, night), moonFree, planets };
}

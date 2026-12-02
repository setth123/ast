// Meteor showers: when they peak and whether the Moon spoils them. Pure functions: no DOM.
//
// data/meteors.json (tools/build-meteors.py) gives each shower's peak as a solar longitude (J2000.0)
// rather than a date: the date wanders by a day or so between years, the longitude does not. We find the
// moment the Sun reaches that longitude. IMO only knows the peak to about 0.5 to 1 degree of solar longitude,
// i.e. about a day, so the UI shows the date, not the hour.

import { julianDate, equatorialToHorizontal } from './astro.js';
import { solarSystemBodies, sunEclipticLongitude, topocentricMoonAltitude } from './planets.js';

const DAY = 86400000;
const PRECESSION_DEG_PER_YEAR = 50.29 / 3600; // general precession in longitude

// How far the equinox has moved since J2000.0, in degrees of ecliptic longitude.
export const precessionDeg = (jd) => (PRECESSION_DEG_PER_YEAR * (jd - 2451545)) / 365.25;

const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180;

// Solar longitude on the J2000.0 equinox (the frame the IMO table uses).
export function solarLongitudeJ2000(jd) {
  return (sunEclipticLongitude(jd) - precessionDeg(jd) + 360) % 360;
}

// The moment (ms since epoch) the Sun reaches the peak longitude of `shower` near its usual date in `year`.
export function peakTime(shower, year) {
  const [m, d] = shower.peakRef;
  let t = Date.UTC(year, m - 1, d, 12);
  for (let i = 0; i < 8; i++) {
    const jd = julianDate(new Date(t));
    t += (wrap180(shower.peakLambda - solarLongitudeJ2000(jd)) / 0.9856) * DAY; // the Sun moves 0.9856 deg a day
  }
  return t;
}

// Peaks inside [fromMs, toMs], in time order: [{shower, t}].
export function peaksBetween(showers, fromMs, toMs) {
  const y0 = new Date(fromMs).getUTCFullYear(), y1 = new Date(toMs).getUTCFullYear();
  const out = [];
  for (let y = y0; y <= y1; y++) {
    for (const shower of showers) {
      const t = peakTime(shower, y);
      if (t >= fromMs && t <= toMs) out.push({ shower, t });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

// Is the shower in its active period (IMO's dates) on the UTC day of ms? Periods may run over New Year.
export function isActive(shower, ms) {
  const d = new Date(ms);
  const day = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  const from = shower.from[0] * 100 + shower.from[1], to = shower.to[0] * 100 + shower.to[1];
  return from <= to ? day >= from && day <= to : day >= from || day <= to;
}

export const activeShowers = (showers, ms) => showers.filter((s) => isActive(s, ms));

// How the Moon affects watching at `ms` from (lat, lon): its lit fraction, whether it is up there, and
// the radiant's altitude. verdict: 'dark' when the Moon is under 25% lit or below the horizon, else 'bright'.
export function moonAtPeak(shower, ms, latDeg, lonDeg) {
  const jd = julianDate(new Date(ms));
  const moon = solarSystemBodies(jd)[1];
  const h = equatorialToHorizontal(moon.ra, moon.dec, latDeg, lonDeg, jd);
  const moonAlt = topocentricMoonAltitude(h.alt, moon.dist);
  const radiantAlt = equatorialToHorizontal(shower.ra, shower.dec, latDeg, lonDeg, jd).alt;
  return { illum: moon.illum, moonAlt, radiantAlt, verdict: moon.illum < 0.25 || moonAlt < 0 ? 'dark' : 'bright' };
}

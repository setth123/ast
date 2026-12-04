// Where a satellite is in the sky of an observer, whether the Sun lights it, and how bright it looks.
// Pure functions: no DOM, no network.
//
// Chain: SGP4 gives a position in TEME (an inertial frame). Turning it by the sidereal angle gives the Earth-fixed
// position (polar motion and the equation of the equinoxes are ignored: a few metres). Subtracting the observer's
// Earth-fixed position and rotating into east-north-up gives altitude, azimuth and range. The altitude is geometric
// (no refraction), like the rest of the app.

import { gmstDeg, equatorialToHorizontal } from '../astro/astro.js';
import { solarSystemBodies } from '../astro/planets.js';
import { propagate, EARTH_RADIUS_KM } from './sgp4.js';

const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const AU_KM = 149597870.7;
// WGS-84 ellipsoid for the observer's position
const A = 6378.137, F = 1 / 298.257223563, E2 = F * (2 - F);

export const jdOf = (ms) => ms / 86400000 + 2440587.5;

// Earth-fixed position (km) of a point at geodetic latitude/longitude (degrees) and height (km).
export function observerEcef(latDeg, lonDeg, heightKm = 0) {
  const lat = latDeg * RAD, lon = lonDeg * RAD;
  const n = A / Math.sqrt(1 - E2 * Math.sin(lat) ** 2);
  return [(n + heightKm) * Math.cos(lat) * Math.cos(lon), (n + heightKm) * Math.cos(lat) * Math.sin(lon), (n * (1 - E2) + heightKm) * Math.sin(lat)];
}

// Latitude and longitude (degrees) and height above the ellipsoid (km) of an Earth-fixed position (Bowring's iteration).
export function subpoint(ecef) {
  const [x, y, z] = ecef;
  const lon = Math.atan2(y, x) * DEG, p = Math.hypot(x, y);
  let lat = Math.atan2(z, p * (1 - E2)), n = A;
  for (let i = 0; i < 8; i++) { n = A / Math.sqrt(1 - E2 * Math.sin(lat) ** 2); lat = Math.atan2(z + E2 * n * Math.sin(lat), p); }
  n = A / Math.sqrt(1 - E2 * Math.sin(lat) ** 2);
  const height = Math.abs(lat) < 1.2 ? p / Math.cos(lat) - n : z / Math.sin(lat) - n * (1 - E2); // the second form near the poles
  return { lat: lat * DEG, lon, height };
}

// TEME to Earth-fixed: a turn about the polar axis by the sidereal angle.
export function temeToEcef(r, jd) {
  const th = gmstDeg(jd) * RAD, c = Math.cos(th), s = Math.sin(th);
  return [c * r[0] + s * r[1], -s * r[0] + c * r[1], r[2]];
}

// The inverse turn, used to place test satellites.
export function ecefToTeme(r, jd) {
  const th = gmstDeg(jd) * RAD, c = Math.cos(th), s = Math.sin(th);
  return [c * r[0] - s * r[1], s * r[0] + c * r[1], r[2]];
}

// Altitude, azimuth (0 = north, 90 = east) in degrees and range in km of an Earth-fixed position, seen from the observer.
export function lookAngles(satEcef, latDeg, lonDeg, heightKm = 0) {
  const o = observerEcef(latDeg, lonDeg, heightKm);
  const dx = satEcef[0] - o[0], dy = satEcef[1] - o[1], dz = satEcef[2] - o[2];
  const lat = latDeg * RAD, lon = lonDeg * RAD;
  const e = -Math.sin(lon) * dx + Math.cos(lon) * dy;
  const n = -Math.sin(lat) * Math.cos(lon) * dx - Math.sin(lat) * Math.sin(lon) * dy + Math.cos(lat) * dz;
  const u = Math.cos(lat) * Math.cos(lon) * dx + Math.cos(lat) * Math.sin(lon) * dy + Math.sin(lat) * dz;
  const range = Math.hypot(dx, dy, dz);
  return { alt: Math.asin(Math.max(-1, Math.min(1, u / range))) * DEG, az: (Math.atan2(e, n) * DEG + 360) % 360, range };
}

// The Sun in TEME (km), from the same Sun the rest of the app uses (equator and equinox of date).
const sunCache = new Map();
export function sunTeme(ms) {
  const key = Math.round(ms / 10000); // the Sun moves 0.0017 degrees in 10 s
  let s = sunCache.get(key);
  if (!s) {
    const sun = solarSystemBodies(jdOf(key * 10000))[0];
    const d = sun.distAU * AU_KM, ra = sun.ra * RAD, dec = sun.dec * RAD;
    s = { v: [d * Math.cos(dec) * Math.cos(ra), d * Math.cos(dec) * Math.sin(ra), d * Math.sin(dec)], ra: sun.ra, dec: sun.dec };
    if (sunCache.size > 5000) sunCache.clear();
    sunCache.set(key, s);
  }
  return s;
}

// Is the satellite in the Earth's shadow? Cylindrical model: behind the Earth (away from the Sun) and closer to the
// Earth-Sun line than one Earth radius.
export function inEarthShadow(rTeme, sunVec) {
  const d = Math.hypot(...sunVec);
  const u = [sunVec[0] / d, sunVec[1] / d, sunVec[2] / d];
  const along = rTeme[0] * u[0] + rTeme[1] * u[1] + rTeme[2] * u[2];
  if (along >= 0) return false;
  const px = rTeme[0] - along * u[0], py = rTeme[1] - along * u[1], pz = rTeme[2] - along * u[2];
  return Math.hypot(px, py, pz) < EARTH_RADIUS_KM;
}

// Brightness of a satellite as a flat reflector: the light returned is proportional to the lit fraction, (1 + cos phase) / 2,
// and falls with the square of the range. stdMag is its magnitude at 1000 km and half illuminated (phase angle 90
// degrees); the phase angle is the Sun-satellite-observer angle, in radians. The shape was chosen by fitting the 29
// brightness values Heavens-Above published for the three satellites over Hanoi, 3 to 12 December 2026: this form agrees
// with them to 0.22 magnitude (rms) with one constant per satellite, a diffuse sphere only to 0.54 (see test/passes.test.js).
export function magnitude(stdMag, rangeKm, phaseRad) {
  return stdMag + 5 * Math.log10(rangeKm / 1000) - 2.5 * Math.log10(1 + Math.cos(phaseRad));
}

// Altitude, azimuth and range of a satellite, without the Sun, shadow and phase: cheap enough to draw a path of dozens of
// points on every frame. null when SGP4 cannot give a position.
export function lookAt(sat, el, ms, latDeg, lonDeg) {
  const out = propagate(sat, (ms - el.epochMs) / 60000);
  return out.r ? lookAngles(temeToEcef(out.r, jdOf(ms)), latDeg, lonDeg) : null;
}

// Just the altitude (degrees) of a satellite, cheap enough to scan days of time: no Sun, no shadow, no phase.
// -90 when SGP4 cannot give a position.
export function altitudeAt(sat, el, ms, latDeg, lonDeg) {
  const out = propagate(sat, (ms - el.epochMs) / 60000);
  return out.r ? lookAngles(temeToEcef(out.r, jdOf(ms)), latDeg, lonDeg).alt : -90;
}

// Everything about one satellite at one moment, for an observer (null when SGP4 cannot give a position).
// sat: sgp4Init() result; el: its elements (epochMs); stdMag: optional, for the brightness.
export function observe(sat, el, ms, latDeg, lonDeg, stdMag = null) {
  const out = propagate(sat, (ms - el.epochMs) / 60000);
  if (!out.r) return null;
  const jd = jdOf(ms);
  const sat3 = temeToEcef(out.r, jd);
  const look = lookAngles(sat3, latDeg, lonDeg);
  const sun = sunTeme(ms);
  const lit = !inEarthShadow(out.r, sun.v);
  const sunAlt = equatorialToHorizontal(sun.ra, sun.dec, latDeg, lonDeg, jd).alt;
  // phase angle at the satellite, in the Earth-fixed frame
  const sunE = temeToEcef(sun.v, jd), obs = observerEcef(latDeg, lonDeg);
  const toSun = sunE.map((x, i) => x - sat3[i]), toObs = obs.map((x, i) => x - sat3[i]);
  const cosPhase = (toSun[0] * toObs[0] + toSun[1] * toObs[1] + toSun[2] * toObs[2]) / (Math.hypot(...toSun) * Math.hypot(...toObs));
  const phase = Math.acos(Math.max(-1, Math.min(1, cosPhase)));
  return { ...look, lit, sunAlt, phase, mag: stdMag === null || !lit ? null : magnitude(stdMag, look.range, phase), r: out.r, v: out.v };
}

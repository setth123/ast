// Positions of the Sun, Moon and the five naked-eye planets, using the simple
// method of Paul Schlyter ("How to compute planetary positions",
// stjarnhimlen.se/comp/ppcomp.html), good to a few arcminutes for the planets and
// ~0.3 deg for the Moon. Results are geocentric RA/Dec in degrees, equinox OF DATE
// (what you get after applying precession), without light-time or aberration.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const sind = (x) => Math.sin(x * RAD);
const cosd = (x) => Math.cos(x * RAD);
const rev = (x) => ((x % 360) + 360) % 360;

// Orbital elements as [value at d = 0, change per day]; d = days since 1999 Dec 31.0 UT.
const ELEMENTS = {
  sun: { w: [282.9404, 4.70935e-5], a: [1, 0], e: [0.016709, -1.151e-9], M: [356.047, 0.9856002585] },
  moon: { N: [125.1228, -0.0529538083], i: [5.1454, 0], w: [318.0634, 0.1643573223], a: [60.2666, 0], e: [0.0549, 0], M: [115.3654, 13.0649929509] },
  mercury: { N: [48.3313, 3.24587e-5], i: [7.0047, 5e-8], w: [29.1241, 1.01444e-5], a: [0.387098, 0], e: [0.205635, 5.59e-10], M: [168.6562, 4.0923344368] },
  venus: { N: [76.6799, 2.4659e-5], i: [3.3946, 2.75e-8], w: [54.891, 1.38374e-5], a: [0.72333, 0], e: [0.006773, -1.302e-9], M: [48.0052, 1.6021302244] },
  mars: { N: [49.5574, 2.11081e-5], i: [1.8497, -1.78e-8], w: [286.5016, 2.92961e-5], a: [1.523688, 0], e: [0.093405, 2.516e-9], M: [18.6021, 0.5240207766] },
  jupiter: { N: [100.4542, 2.76854e-5], i: [1.303, -1.557e-7], w: [273.8777, 1.64505e-5], a: [5.20256, 0], e: [0.048498, 4.469e-9], M: [19.895, 0.0830853001] },
  saturn: { N: [113.6634, 2.3898e-5], i: [2.4886, -1.081e-7], w: [339.3939, 2.97661e-5], a: [9.55475, 0], e: [0.055546, -9.499e-9], M: [316.967, 0.0334442282] },
};

function elementsAt(body, d) {
  const out = {};
  for (const [k, [base, rate]] of Object.entries(ELEMENTS[body])) out[k] = base + rate * d;
  out.M = rev(out.M);
  return out;
}

// Solve Kepler's equation; returns true anomaly v (deg) and distance r.
function orbit({ M, e, a }) {
  let E = M + e * DEG * sind(M) * (1 + e * cosd(M));
  for (let n = 0; n < 20; n++) {
    const next = E - (E - e * DEG * sind(E) - M) / (1 - e * cosd(E));
    const done = Math.abs(next - E) < 1e-7;
    E = next;
    if (done) break;
  }
  const xv = a * (cosd(E) - e);
  const yv = a * Math.sqrt(1 - e * e) * sind(E);
  return { v: Math.atan2(yv, xv) * DEG, r: Math.hypot(xv, yv) };
}

// Position from orbital elements in the ecliptic frame (heliocentric for planets,
// geocentric for the Moon).
function eclipticXYZ(el) {
  const { v, r } = orbit(el);
  const vw = v + el.w;
  return [
    r * (cosd(el.N) * cosd(vw) - sind(el.N) * sind(vw) * cosd(el.i)),
    r * (sind(el.N) * cosd(vw) + cosd(el.N) * sind(vw) * cosd(el.i)),
    r * (sind(vw) * sind(el.i)),
  ];
}

const toLonLatR = ([x, y, z]) => ({ lon: Math.atan2(y, x) * DEG, lat: Math.atan2(z, Math.hypot(x, y)) * DEG, r: Math.hypot(x, y, z) });
const fromLonLatR = ({ lon, lat, r }) => [r * cosd(lon) * cosd(lat), r * sind(lon) * cosd(lat), r * sind(lat)];

function moonPerturbed(d, sunEl, moonEl) {
  const { lon, lat, r } = toLonLatR(eclipticXYZ(moonEl));
  const Ms = sunEl.M, Mm = moonEl.M;
  const Ls = Ms + sunEl.w;
  const Lm = Mm + moonEl.w + moonEl.N;
  const D = Lm - Ls;
  const F = Lm - moonEl.N;
  const dLon =
    -1.274 * sind(Mm - 2 * D) + 0.658 * sind(2 * D) - 0.186 * sind(Ms) - 0.059 * sind(2 * Mm - 2 * D) -
    0.057 * sind(Mm - 2 * D + Ms) + 0.053 * sind(Mm + 2 * D) + 0.046 * sind(2 * D - Ms) + 0.041 * sind(Mm - Ms) -
    0.035 * sind(D) - 0.031 * sind(Mm + Ms) - 0.015 * sind(2 * F - 2 * D) + 0.011 * sind(Mm - 4 * D);
  const dLat =
    -0.173 * sind(F - 2 * D) - 0.055 * sind(Mm - F - 2 * D) - 0.046 * sind(Mm + F - 2 * D) +
    0.033 * sind(F + 2 * D) + 0.017 * sind(2 * Mm + F);
  const dR = -0.58 * cosd(Mm - 2 * D) - 0.46 * cosd(2 * D);
  return fromLonLatR({ lon: lon + dLon, lat: lat + dLat, r: r + dR });
}

// Mutual perturbations of Jupiter and Saturn (degrees).
function giantPerturbation(body, Mj, Ms) {
  if (body === 'jupiter') {
    return {
      lon: -0.332 * sind(2 * Mj - 5 * Ms - 67.6) - 0.056 * sind(2 * Mj - 2 * Ms + 21) + 0.042 * sind(3 * Mj - 5 * Ms + 21) -
        0.036 * sind(Mj - 2 * Ms) + 0.022 * cosd(Mj - Ms) + 0.023 * sind(2 * Mj - 3 * Ms + 52) - 0.016 * sind(Mj - 5 * Ms - 69),
      lat: 0,
    };
  }
  return {
    lon: 0.812 * sind(2 * Mj - 5 * Ms - 67.6) - 0.229 * cosd(2 * Mj - 4 * Ms - 2) + 0.119 * sind(Mj - 2 * Ms - 3) +
      0.046 * sind(2 * Mj - 6 * Ms - 69) + 0.014 * sind(Mj - 3 * Ms + 32),
    lat: -0.02 * cosd(2 * Mj - 4 * Ms - 2) + 0.018 * sind(2 * Mj - 6 * Ms - 49),
  };
}

function toEquatorial([xg, yg, zg], d) {
  const ecl = 23.4393 - 3.563e-7 * d;
  const x = xg, y = yg * cosd(ecl) - zg * sind(ecl), z = yg * sind(ecl) + zg * cosd(ecl);
  return { ra: rev(Math.atan2(y, x) * DEG), dec: Math.atan2(z, Math.hypot(x, y)) * DEG };
}

// Ecliptic longitude of the Sun (degrees, 0..360, equinox of date): the geometric position, without aberration.
export function sunEclipticLongitude(jd) {
  const el = elementsAt('sun', jd - 2451543.5);
  return (((orbit(el).v + el.w) % 360) + 360) % 360;
}

// Angle between two directions given as RA/Dec (degrees).
function separation(a, b) {
  const c = sind(a.dec) * sind(b.dec) + cosd(a.dec) * cosd(b.dec) * cosd(a.ra - b.ra);
  return Math.acos(Math.max(-1, Math.min(1, c))) * DEG;
}

const MAG = {
  mercury: (rR, fv) => -0.36 + 5 * Math.log10(rR) + 0.027 * fv + 2.2e-13 * fv ** 6,
  venus: (rR, fv) => -4.34 + 5 * Math.log10(rR) + 0.013 * fv + 4.2e-7 * fv ** 3,
  mars: (rR, fv) => -1.51 + 5 * Math.log10(rR) + 0.016 * fv,
  jupiter: (rR, fv) => -9.25 + 5 * Math.log10(rR) + 0.014 * fv,
  saturn: (rR, fv, ring) => -9.0 + 5 * Math.log10(rR) + 0.044 * fv + ring,
};

const EARTH_RADIUS_KM = 6378.137; // equatorial; the Moon's dist is in these
const AU_KM = 149597870.7;

// jd: Julian Date (UT). Returns [{id, name, ra, dec, mag, ...}] for the Sun, the
// Moon (also dist in Earth radii and illum = lit fraction 0..1) and the planets.
// All but the Sun also carry elong (angle from the Sun, 0..180 deg) and, for the planets, illum;
// distAU is the distance from Earth in astronomical units.
export function solarSystemBodies(jd) {
  const d = jd - 2451543.5;
  const sunEl = elementsAt('sun', d);
  const { v: vSun, r: rSun } = orbit(sunEl);
  const sunLon = vSun + sunEl.w;
  const sunXYZ = [rSun * cosd(sunLon), rSun * sind(sunLon), 0];

  const sun = { id: 'sun', name: 'Sun', mag: -26.7, distAU: rSun, ...toEquatorial(sunXYZ, d) };

  const moonEl = elementsAt('moon', d);
  const moonXYZ = moonPerturbed(d, sunEl, moonEl);
  const moon = { id: 'moon', name: 'Moon', mag: null, dist: Math.hypot(...moonXYZ), ...toEquatorial(moonXYZ, d) };
  moon.elong = separation(sun, moon);
  moon.illum = (1 - cosd(moon.elong)) / 2;
  moon.distAU = moon.dist * EARTH_RADIUS_KM / AU_KM;

  const Mj = elementsAt('jupiter', d).M, Ms = elementsAt('saturn', d).M;
  const planets = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'].map((id) => {
    const el = elementsAt(id, d);
    let helio = eclipticXYZ(el);
    if (id === 'jupiter' || id === 'saturn') {
      const p = giantPerturbation(id, Mj, Ms);
      const s = toLonLatR(helio);
      helio = fromLonLatR({ lon: s.lon + p.lon, lat: s.lat + p.lat, r: s.r });
    }
    const geo = [helio[0] + sunXYZ[0], helio[1] + sunXYZ[1], helio[2] + sunXYZ[2]];
    const r = Math.hypot(...helio), R = Math.hypot(...geo);
    const fv = Math.acos(Math.max(-1, Math.min(1, (r * r + R * R - rSun * rSun) / (2 * r * R)))) * DEG;
    let ring = 0;
    if (id === 'saturn') {
      const g = toLonLatR(geo);
      const B = Math.asin(sind(g.lat) * cosd(28.06) - cosd(g.lat) * sind(28.06) * sind(g.lon - (169.51 + 3.82e-5 * d)));
      ring = -2.6 * Math.abs(Math.sin(B)) + 1.2 * Math.sin(B) ** 2;
    }
    const planet = { id, name: id[0].toUpperCase() + id.slice(1), mag: MAG[id](r * R, fv, ring), distAU: R, illum: (1 + cosd(fv)) / 2, ...toEquatorial(geo, d) };
    planet.elong = separation(sun, planet);
    return planet;
  });

  return [sun, moon, ...planets];
}

// The Moon is close enough that your position on Earth shifts it by up to ~1 deg
// (parallax, always downwards). distEarthRadii comes from solarSystemBodies().
export function topocentricMoonAltitude(altDeg, distEarthRadii) {
  const parallax = Math.asin(1 / distEarthRadii) * DEG;
  return altDeg - parallax * cosd(altDeg);
}

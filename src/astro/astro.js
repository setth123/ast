// Core astronomy math. All angles are in degrees.
// Longitude is positive EAST. Azimuth is measured from North, clockwise (East = 90).

const RAD = Math.PI / 180;

function mod360(x) {
  return ((x % 360) + 360) % 360;
}

// Julian Date from a JS Date (UTC).
export function julianDate(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

// Mean Greenwich sidereal time, in degrees [0, 360).
export function gmstDeg(jd) {
  const d = jd - 2451545.0;
  const t = d / 36525;
  return mod360(
    280.46061837 + 360.98564736629 * d + 0.000387933 * t * t - (t * t * t) / 38710000
  );
}

// Local sidereal time, in degrees [0, 360).
export function lstDeg(jd, lonDeg) {
  return mod360(gmstDeg(jd) + lonDeg);
}

// Convert equatorial (RA/Dec, J2000 catalog values) to horizontal (alt/az).
// Precession since J2000 is NOT applied (about 0.36 deg in 2026).
export function equatorialToHorizontal(raDeg, decDeg, latDeg, lonDeg, jd) {
  const ha = (lstDeg(jd, lonDeg) - raDeg) * RAD;
  const dec = decDeg * RAD;
  const lat = latDeg * RAD;

  const sinAlt =
    Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

  const y = -Math.cos(dec) * Math.sin(ha);
  const x = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(ha);
  const az = mod360(Math.atan2(y, x) / RAD);

  return { alt: alt / RAD, az };
}

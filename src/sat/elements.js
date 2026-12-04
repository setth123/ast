// Orbital elements as CelesTrak publishes them: JSON (OMM) or the classic two-line text (TLE).
// Pure functions: no network. Both readers give the same shape, ready for sgp4Init():
//   {name, satnum, epochMs, inclo, nodeo, argpo, mo (radians), ecco, noKozai (radians per minute), bstar,
//    inclinationDeg, revPerDay}
// and refuse anything that is not plausible, so a changed or damaged file is an error and not a wrong position.

const DEG = Math.PI / 180;
const REV_PER_DAY_TO_RAD_PER_MIN = (2 * Math.PI) / 1440;
const DAY = 86400000;

function build({ name, satnum, epochMs, inclinationDeg, nodeDeg, argpDeg, moDeg, ecco, revPerDay, bstar }) {
  const nums = { epochMs, inclinationDeg, nodeDeg, argpDeg, moDeg, ecco, revPerDay, bstar };
  for (const [k, v] of Object.entries(nums)) if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${k} is not a number`);
  if (inclinationDeg < 0 || inclinationDeg > 180) throw new Error('inclination out of range');
  for (const [k, v] of [['node', nodeDeg], ['argument of perigee', argpDeg], ['mean anomaly', moDeg]]) if (v < 0 || v >= 360.0000001) throw new Error(`${k} out of range`);
  if (ecco < 0 || ecco >= 1) throw new Error('eccentricity out of range');
  if (revPerDay <= 0 || revPerDay > 20) throw new Error('mean motion out of range');
  if (Math.abs(bstar) > 1) throw new Error('drag term out of range');
  return {
    name: String(name ?? '').trim(), satnum: String(satnum), epochMs,
    inclo: inclinationDeg * DEG, nodeo: nodeDeg * DEG, argpo: argpDeg * DEG, mo: moDeg * DEG, ecco,
    noKozai: revPerDay * REV_PER_DAY_TO_RAD_PER_MIN, bstar, inclinationDeg, revPerDay,
  };
}

const OMM_EPOCH = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)$/;

// One CelesTrak JSON record, e.g. {OBJECT_NAME: "ISS (ZARYA)", EPOCH: "2026-12-02T00:55:31.426752", MEAN_MOTION: 15.49, ...}.
export function fromOmm(o) {
  if (!o || typeof o !== 'object') throw new Error('not an element record');
  const m = OMM_EPOCH.exec(o.EPOCH);
  if (!m) throw new Error(`bad epoch ${o.EPOCH}`);
  const epochMs = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], 0) + parseFloat(m[6]) * 1000; // the epoch is UTC
  if (!Number.isFinite(epochMs) || new Date(epochMs).getUTCFullYear() !== +m[1]) throw new Error(`impossible epoch ${o.EPOCH}`);
  if (o.EPHEMERIS_TYPE !== undefined && o.EPHEMERIS_TYPE !== 0) throw new Error('not an SGP4 element set');
  if (!Number.isInteger(o.NORAD_CAT_ID) || o.NORAD_CAT_ID <= 0) throw new Error('bad catalogue number');
  return build({
    name: o.OBJECT_NAME, satnum: o.NORAD_CAT_ID, epochMs, inclinationDeg: o.INCLINATION, nodeDeg: o.RA_OF_ASC_NODE,
    argpDeg: o.ARG_OF_PERICENTER, moDeg: o.MEAN_ANOMALY, ecco: o.ECCENTRICITY, revPerDay: o.MEAN_MOTION, bstar: o.BSTAR,
  });
}

// The check digit of a TLE line: the digits of the first 68 characters added up, each "-" counting 1, modulo 10.
export function tleChecksum(line) {
  let sum = 0;
  for (const ch of line.slice(0, 68)) sum += ch >= '0' && ch <= '9' ? +ch : ch === '-' ? 1 : 0;
  return sum % 10;
}

// "28098-4" -> 0.28098e-4; "-13525-3" -> -0.13525e-3; "00000+0" -> 0 (a decimal point is implied before the digits).
function assumedDecimal(text) {
  const m = /^([+-]?)(\d+)([+-]\d+)$/.exec(text.trim());
  if (!m) throw new Error(`bad number "${text}"`);
  return (m[1] === '-' ? -1 : 1) * parseFloat(`0.${m[2]}`) * 10 ** parseInt(m[3], 10);
}

// Two TLE lines (and optionally the name line). checksum: false skips the check digit (only for the odd test file).
export function fromTle(line1, line2, { name = '', checksum = true } = {}) {
  const a = line1.padEnd(69), b = line2.padEnd(69);
  if (a[0] !== '1' || b[0] !== '2') throw new Error('not a two-line element set');
  if (checksum) {
    if (tleChecksum(a) !== +a[68] || tleChecksum(b) !== +b[68]) throw new Error('checksum does not match');
  }
  const satnum = a.slice(2, 7).trim();
  if (satnum !== b.slice(2, 7).trim()) throw new Error('the two lines are for different satellites');
  const yy = parseInt(a.slice(18, 20), 10), day = parseFloat(a.slice(20, 32));
  if (!Number.isFinite(yy) || !Number.isFinite(day) || day < 1 || day >= 367) throw new Error('bad epoch');
  const year = yy < 57 ? 2000 + yy : 1900 + yy;
  const digits = b.slice(26, 33).trim();
  if (!/^\d{7}$/.test(digits)) throw new Error('bad eccentricity');
  return build({
    name, satnum, epochMs: Date.UTC(year, 0, 1) + (day - 1) * DAY, inclinationDeg: parseFloat(b.slice(8, 16)), nodeDeg: parseFloat(b.slice(17, 25)),
    argpDeg: parseFloat(b.slice(34, 42)), moDeg: parseFloat(b.slice(43, 51)), ecco: parseFloat(`0.${digits}`),
    revPerDay: parseFloat(b.slice(52, 63)), bstar: assumedDecimal(a.slice(53, 61)),
  });
}

// Minutes from the epoch of the elements to ms (negative before it): what propagate() wants.
export const minutesSinceEpoch = (el, ms) => (ms - el.epochMs) / 60000;

// How old the elements are at ms, in days (negative if ms is before the epoch).
export const ageDays = (el, ms) => (ms - el.epochMs) / DAY;

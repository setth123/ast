// Aligning the compass on a bright object. Pure functions: no DOM.
//
// The phone's compass (azimuth) is the unreliable part: it drifts with nearby metal. The tilt
// (altitude, from gravity) is reliable. So when someone says "I am pointing at the Moon", a
// matching tilt is expected; the azimuth difference is the compass error to correct.

export const ALIGN_MIN_ALT = 3;        // lower than this the object is lost in haze: refuse
export const ALIGN_MAX_ALT = 70;       // higher than this the azimuth is too unstable to align on
export const ALIGN_ALT_TOLERANCE = 15; // phone tilt and object altitude must agree this closely
export const CANDIDATE_MIN_ALT = 8;    // suggestions must be at least this high
export const DAYLIGHT_SUN_ALT = -4;    // with the Sun higher than this only the Moon is suggested
export const MAX_CANDIDATES = 8;

const DEG = 180 / Math.PI;
const altOf = (v) => Math.asin(Math.max(-1, Math.min(1, v[2]))) * DEG;
const azOf = (v) => Math.atan2(v[0], v[1]) * DEG;
const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180;

// cameraForward, targetVector: unit vectors in the horizontal frame (x = East, y = North, z = Up),
// both in TRUE-north terms. Returns {delta, camAlt, targetAlt}: delta is how many degrees of azimuth
// to add to the compass offset; or {error: 'below-horizon' | 'too-high' | 'altitude-mismatch', ...}.
export function checkAlignment(cameraForward, targetVector) {
  const camAlt = altOf(cameraForward), targetAlt = altOf(targetVector);
  if (targetAlt < ALIGN_MIN_ALT) return { error: 'below-horizon', camAlt, targetAlt };
  if (targetAlt > ALIGN_MAX_ALT || camAlt > ALIGN_MAX_ALT) return { error: 'too-high', camAlt, targetAlt };
  if (Math.abs(camAlt - targetAlt) > ALIGN_ALT_TOLERANCE) return { error: 'altitude-mismatch', camAlt, targetAlt };
  return { delta: wrap180(azOf(targetVector) - azOf(cameraForward)), camAlt, targetAlt };
}

// Should the chip show its "Căn" button? Only in sensor mode, at the real time, for a target high enough
// to see but not so high that its azimuth is unstable.
export function alignButtonVisible({ sensorOn, timeOffsetMs, targetAlt }) {
  return Boolean(sensorOn) && timeOffsetMs === 0 && typeof targetAlt === 'number'
    && targetAlt >= ALIGN_MIN_ALT && targetAlt <= ALIGN_MAX_ALT;
}

// items: [{ref, label, mag, alt, az, isMoon?, isSun?, isPolaris?}]. The best objects to align on: the Moon
// first, then by brightness; only those between CANDIDATE_MIN_ALT and ALIGN_MAX_ALT; never the Sun (never
// point a phone, or eyes, at it); in daylight (Sun above DAYLIGHT_SUN_ALT) only the Moon, as stars and
// planets cannot be seen. Polaris, dim but fixed in the north, always gets a place while it is in range:
// it takes the last one when the brightest objects would fill the list.
export function rankAlignCandidates(items, sunAlt) {
  const day = sunAlt > DAYLIGHT_SUN_ALT;
  const eligible = items
    .filter((it) => !it.isSun && it.alt >= CANDIDATE_MIN_ALT && it.alt <= ALIGN_MAX_ALT && (!day || it.isMoon))
    .sort((a, b) => (Number(Boolean(b.isMoon)) - Number(Boolean(a.isMoon))) || (a.mag - b.mag) || a.label.localeCompare(b.label));
  const top = eligible.slice(0, MAX_CANDIDATES);
  const polaris = eligible.find((it) => it.isPolaris);
  if (polaris && !top.includes(polaris)) top[MAX_CANDIDATES - 1] = polaris;
  return top;
}

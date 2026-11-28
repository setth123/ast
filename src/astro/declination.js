// Magnetic declination: angle (degrees, positive EAST) from true North to
// magnetic North. true azimuth = magnetic azimuth + declination.
//
// Everything in the app gets the value through getDeclination(). Today it is a
// number the user sets by hand; to upgrade later (e.g. a WMM model), change only
// the body of getDeclination() and keep its signature.

let manual = 0;
try {
  manual = parseFloat(localStorage.getItem('declination')) || 0;
} catch { /* no storage (tests, private mode): start at 0 */ }

export function setManualDeclination(deg) {
  manual = deg;
  try { localStorage.setItem('declination', String(deg)); } catch { /* ignore */ }
}

// eslint-disable-next-line no-unused-vars
export function getDeclination(latDeg, lonDeg, date) {
  return manual;
}

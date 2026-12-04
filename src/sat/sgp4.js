// SGP4: where a satellite in low Earth orbit is, from its orbital elements. Near-Earth branch only.
//
// Written for this app from the published method: Hoots and Roehrich, "Spacetrack Report No. 3" (1980), and the
// revised code of Vallado, Crawford, Hujsak and Kelso, "Revisiting Spacetrack Report #3" (AIAA 2006-6753), which is
// what the test data in test/fixtures/vallado comes from. Satellites with an orbital period of 225 minutes or more
// need the "deep space" terms (SDP4) and are refused; the stations and Hubble have periods of about 93 to 95 minutes.
//
// Units: angles in radians, mean motion in radians per minute, time in minutes since the epoch of the elements,
// positions in km and velocities in km/s in the TEME frame (true equator, mean equinox of date).

const TWO_PI = 2 * Math.PI;
const X2O3 = 2 / 3;

// The constants the NORAD element sets are fitted with (WGS-72). Using the newer WGS-84 would shift positions.
const MU = 398600.8; // km^3/s^2
export const EARTH_RADIUS_KM = 6378.135;
const XKE = 60 / Math.sqrt((EARTH_RADIUS_KM ** 3) / MU);
const J2 = 0.001082616;
const J3 = -0.00000253881;
const J4 = -0.00000165597;
const J3OJ2 = J3 / J2;

export const DEEP_SPACE_PERIOD_MIN = 225;

// Why a propagation failed (the numbers are those of the reference code).
export const ERRORS = {
  1: 'eccentricity out of range',
  2: 'mean motion is not positive',
  4: 'semi-latus rectum is negative',
  6: 'the satellite has decayed (below the Earth surface)',
};

export class SatelliteError extends Error {
  constructor(code, message) { super(message); this.name = 'SatelliteError'; this.code = code; }
}

// e: {ecco, inclo, nodeo, argpo, mo, noKozai, bstar}: eccentricity, inclination, ascending node, argument of
// perigee, mean anomaly (radians), mean motion (radians per minute) and the drag term. Returns what propagate() needs.
export function sgp4Init(e) {
  for (const k of ['ecco', 'inclo', 'nodeo', 'argpo', 'mo', 'noKozai', 'bstar']) {
    if (typeof e[k] !== 'number' || !Number.isFinite(e[k])) throw new SatelliteError('input', `${k} is not a number`);
  }
  if (e.ecco < 0 || e.ecco >= 1) throw new SatelliteError('input', 'eccentricity must be from 0 up to (not including) 1');
  if (e.noKozai <= 0) throw new SatelliteError('input', 'mean motion must be positive');

  const eccsq = e.ecco * e.ecco, omeosq = 1 - eccsq, rteosq = Math.sqrt(omeosq);
  const cosio = Math.cos(e.inclo), cosio2 = cosio * cosio, sinio = Math.sin(e.inclo);

  // The element sets give the "Kozai" mean motion; SGP4 works with the "un-Kozai'd" one.
  const ak = Math.pow(XKE / e.noKozai, X2O3);
  const d1 = (0.75 * J2 * (3 * cosio2 - 1)) / (rteosq * omeosq);
  let del = d1 / (ak * ak);
  const adel = ak * (1 - del * del - del * (1 / 3 + (134 * del * del) / 81));
  del = d1 / (adel * adel);
  const noUnkozai = e.noKozai / (1 + del);
  if (TWO_PI / noUnkozai >= DEEP_SPACE_PERIOD_MIN) {
    throw new SatelliteError('deep-space', `period ${(TWO_PI / noUnkozai).toFixed(0)} min: deep-space orbits are not supported`);
  }
  const ao = Math.pow(XKE / noUnkozai, X2O3);
  const po = ao * omeosq;
  const con42 = 1 - 5 * cosio2;
  const con41 = -con42 - cosio2 - cosio2;
  const posq = po * po;
  const rp = ao * (1 - e.ecco);

  // Close to the Earth the drag model is simplified (isimp); for low perigees the atmosphere parameter changes.
  const isimp = rp < 220 / EARTH_RADIUS_KM + 1 ? 1 : 0;
  let sfour = 78 / EARTH_RADIUS_KM + 1;
  let qzms24 = ((120 - 78) / EARTH_RADIUS_KM) ** 4;
  const perige = (rp - 1) * EARTH_RADIUS_KM;
  if (perige < 156) {
    sfour = perige - 78;
    if (perige < 98) sfour = 20;
    qzms24 = ((120 - sfour) / EARTH_RADIUS_KM) ** 4;
    sfour = sfour / EARTH_RADIUS_KM + 1;
  }
  const pinvsq = 1 / posq;
  const tsi = 1 / (ao - sfour);
  const eta = ao * e.ecco * tsi;
  const etasq = eta * eta, eeta = e.ecco * eta;
  const psisq = Math.abs(1 - etasq);
  const coef = qzms24 * Math.pow(tsi, 4);
  const coef1 = coef / Math.pow(psisq, 3.5);
  const cc2 = coef1 * noUnkozai * (ao * (1 + 1.5 * etasq + eeta * (4 + etasq)) + ((0.375 * J2 * tsi) / psisq) * con41 * (8 + 3 * etasq * (8 + etasq)));
  const cc1 = e.bstar * cc2;
  let cc3 = 0;
  if (e.ecco > 1e-4) cc3 = (-2 * coef * tsi * J3OJ2 * noUnkozai * sinio) / e.ecco;
  const x1mth2 = 1 - cosio2;
  const cc4 = 2 * noUnkozai * coef1 * ao * omeosq * (eta * (2 + 0.5 * etasq) + e.ecco * (0.5 + 2 * etasq)
    - ((J2 * tsi) / (ao * psisq)) * (-3 * con41 * (1 - 2 * eeta + etasq * (1.5 - 0.5 * eeta))
      + 0.75 * x1mth2 * (2 * etasq - eeta * (1 + etasq)) * Math.cos(2 * e.argpo)));
  const cc5 = 2 * coef1 * ao * omeosq * (1 + 2.75 * (etasq + eeta) + eeta * etasq);
  const cosio4 = cosio2 * cosio2;
  const temp1 = 1.5 * J2 * pinvsq * noUnkozai;
  const temp2 = 0.5 * temp1 * J2 * pinvsq;
  const temp3 = -0.46875 * J4 * pinvsq * pinvsq * noUnkozai;
  const mdot = noUnkozai + 0.5 * temp1 * rteosq * con41 + 0.0625 * temp2 * rteosq * (13 - 78 * cosio2 + 137 * cosio4);
  const argpdot = -0.5 * temp1 * con42 + 0.0625 * temp2 * (7 - 114 * cosio2 + 395 * cosio4) + temp3 * (3 - 36 * cosio2 + 49 * cosio4);
  const xhdot1 = -temp1 * cosio;
  const nodedot = xhdot1 + (0.5 * temp2 * (4 - 19 * cosio2) + 2 * temp3 * (3 - 7 * cosio2)) * cosio;
  const omgcof = e.bstar * cc3 * Math.cos(e.argpo);
  let xmcof = 0;
  if (e.ecco > 1e-4) xmcof = (-X2O3 * coef * e.bstar) / eeta;
  const nodecf = 3.5 * omeosq * xhdot1 * cc1;
  const t2cof = 1.5 * cc1;
  const xlcof = Math.abs(cosio + 1) > 1.5e-12
    ? (-0.25 * J3OJ2 * sinio * (3 + 5 * cosio)) / (1 + cosio)
    : (-0.25 * J3OJ2 * sinio * (3 + 5 * cosio)) / 1.5e-12;
  const aycof = -0.5 * J3OJ2 * sinio;
  const delmo = (1 + eta * Math.cos(e.mo)) ** 3;
  const sinmao = Math.sin(e.mo);
  const x7thm1 = 7 * cosio2 - 1;

  let d2 = 0, d3 = 0, d4 = 0, t3cof = 0, t4cof = 0, t5cof = 0;
  if (isimp !== 1) {
    const cc1sq = cc1 * cc1;
    d2 = 4 * ao * tsi * cc1sq;
    const temp = (d2 * tsi * cc1) / 3;
    d3 = (17 * ao + sfour) * temp;
    d4 = 0.5 * temp * ao * tsi * (221 * ao + 31 * sfour) * cc1;
    t3cof = d2 + 2 * cc1sq;
    t4cof = 0.25 * (3 * d3 + cc1 * (12 * d2 + 10 * cc1sq));
    t5cof = 0.2 * (3 * d4 + 12 * cc1 * d3 + 6 * d2 * d2 + 15 * cc1sq * (2 * d2 + cc1sq));
  }
  return {
    ecco: e.ecco, argpo: e.argpo, inclo: e.inclo, mo: e.mo, nodeo: e.nodeo, bstar: e.bstar, noUnkozai,
    isimp, con41, cc1, cc4, cc5, d2, d3, d4, delmo, eta, argpdot, omgcof, sinmao, t2cof, t3cof, t4cof, t5cof,
    x1mth2, x7thm1, mdot, nodedot, xlcof, xmcof, nodecf, aycof, periodMin: TWO_PI / noUnkozai,
  };
}

// Position and velocity `tsince` minutes after the epoch (negative = before). Returns {r: [x, y, z] km, v: [vx, vy, vz] km/s},
// or {error: code} (see ERRORS) when the orbit has decayed or the elements no longer make sense at that time.
export function propagate(s, tsince) {
  const vkmpersec = (EARTH_RADIUS_KM * XKE) / 60;
  const t = tsince;

  // Secular gravity and atmospheric drag
  const xmdf = s.mo + s.mdot * t;
  const argpdf = s.argpo + s.argpdot * t;
  const nodedf = s.nodeo + s.nodedot * t;
  let argpm = argpdf, mm = xmdf;
  const t2 = t * t;
  let nodem = nodedf + s.nodecf * t2;
  let tempa = 1 - s.cc1 * t;
  let tempe = s.bstar * s.cc4 * t;
  let templ = s.t2cof * t2;
  if (s.isimp !== 1) {
    const delomg = s.omgcof * t;
    const delm = s.xmcof * ((1 + s.eta * Math.cos(xmdf)) ** 3 - s.delmo);
    const temp = delomg + delm;
    mm = xmdf + temp;
    argpm = argpdf - temp;
    const t3 = t2 * t, t4 = t3 * t;
    tempa = tempa - s.d2 * t2 - s.d3 * t3 - s.d4 * t4;
    tempe += s.bstar * s.cc5 * (Math.sin(mm) - s.sinmao);
    templ = templ + s.t3cof * t3 + t4 * (s.t4cof + t * s.t5cof);
  }
  let nm = s.noUnkozai;
  let em = s.ecco;
  const inclm = s.inclo;
  if (nm <= 0) return { error: 2 };
  const am = Math.pow(XKE / nm, X2O3) * tempa * tempa;
  nm = XKE / Math.pow(am, 1.5);
  em -= tempe;
  if (em >= 1 || em < -0.001) return { error: 1 };
  if (em < 1e-6) em = 1e-6;
  mm += s.noUnkozai * templ;
  let xlm = mm + argpm + nodem;
  nodem %= TWO_PI;
  argpm %= TWO_PI;
  xlm %= TWO_PI;
  mm = (xlm - argpm - nodem) % TWO_PI;

  const sinim = Math.sin(inclm), cosim = Math.cos(inclm);

  // Long-period periodics
  const ep = em, xincp = inclm, argpp = argpm, nodep = nodem, mp = mm;
  const sinip = sinim, cosip = cosim;
  const axnl = ep * Math.cos(argpp);
  let temp = 1 / (am * (1 - ep * ep));
  const aynl = ep * Math.sin(argpp) + temp * s.aycof;
  const xl = mp + argpp + nodep + temp * s.xlcof * axnl;

  // Kepler's equation
  const u = (xl - nodep) % TWO_PI;
  let eo1 = u, tem5 = 9999.9, sineo1 = 0, coseo1 = 0;
  for (let ktr = 1; Math.abs(tem5) >= 1e-12 && ktr <= 10; ktr++) {
    sineo1 = Math.sin(eo1);
    coseo1 = Math.cos(eo1);
    tem5 = 1 - coseo1 * axnl - sineo1 * aynl;
    tem5 = (u - aynl * coseo1 + axnl * sineo1 - eo1) / tem5;
    if (Math.abs(tem5) >= 0.95) tem5 = tem5 > 0 ? 0.95 : -0.95;
    eo1 += tem5;
  }

  // Short-period preliminary quantities
  const ecose = axnl * coseo1 + aynl * sineo1;
  const esine = axnl * sineo1 - aynl * coseo1;
  const el2 = axnl * axnl + aynl * aynl;
  const pl = am * (1 - el2);
  if (pl < 0) return { error: 4 };
  const rl = am * (1 - ecose);
  const rdotl = (Math.sqrt(am) * esine) / rl;
  const rvdotl = Math.sqrt(pl) / rl;
  const betal = Math.sqrt(1 - el2);
  temp = esine / (1 + betal);
  const sinu = (am / rl) * (sineo1 - aynl - axnl * temp);
  const cosu = (am / rl) * (coseo1 - axnl + aynl * temp);
  let su = Math.atan2(sinu, cosu);
  const sin2u = (cosu + cosu) * sinu;
  const cos2u = 1 - 2 * sinu * sinu;
  temp = 1 / pl;
  const temp1 = 0.5 * J2 * temp;
  const temp2 = temp1 * temp;

  // Short-period periodics
  const mrt = rl * (1 - 1.5 * temp2 * betal * s.con41) + 0.5 * temp1 * s.x1mth2 * cos2u;
  su -= 0.25 * temp2 * s.x7thm1 * sin2u;
  const xnode = nodep + 1.5 * temp2 * cosip * sin2u;
  const xinc = xincp + 1.5 * temp2 * cosip * sinip * cos2u;
  const mvt = rdotl - (nm * temp1 * s.x1mth2 * sin2u) / XKE;
  const rvdot = rvdotl + (nm * temp1 * (s.x1mth2 * cos2u + 1.5 * s.con41)) / XKE;

  // Orientation vectors
  const sinsu = Math.sin(su), cossu = Math.cos(su);
  const snod = Math.sin(xnode), cnod = Math.cos(xnode);
  const sini = Math.sin(xinc), cosi = Math.cos(xinc);
  const xmx = -snod * cosi, xmy = cnod * cosi;
  const ux = xmx * sinsu + cnod * cossu, uy = xmy * sinsu + snod * cossu, uz = sini * sinsu;
  const vx = xmx * cossu - cnod * sinsu, vy = xmy * cossu - snod * sinsu, vz = sini * cossu;
  if (mrt < 1) return { error: 6 };
  return {
    r: [mrt * ux * EARTH_RADIUS_KM, mrt * uy * EARTH_RADIUS_KM, mrt * uz * EARTH_RADIUS_KM],
    v: [(mvt * ux + rvdot * vx) * vkmpersec, (mvt * uy + rvdot * vy) * vkmpersec, (mvt * uz + rvdot * vz) * vkmpersec],
  };
}

// Bayer / Flamsteed designations: "Alp" + "CMa" -> "α CMa", "Alp-1" -> "α¹ Cen", flam "9" -> "9 CMa".
// Used by build-data.mjs when it writes data/starinfo.json.

const GREEK = {
  Alp: 'α', Bet: 'β', Gam: 'γ', Del: 'δ', Eps: 'ε', Zet: 'ζ', Eta: 'η', The: 'θ', Iot: 'ι', Kap: 'κ', Lam: 'λ', Mu: 'μ',
  Nu: 'ν', Xi: 'ξ', Omi: 'ο', Pi: 'π', Rho: 'ρ', Sig: 'σ', Tau: 'τ', Ups: 'υ', Phi: 'φ', Chi: 'χ', Psi: 'ψ', Ome: 'ω',
};
const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';

export function designation(bayer, flamsteed, constellation) {
  if (bayer) {
    const m = /^([A-Za-z]+)(?:-(\d+))?$/.exec(bayer);
    const letter = m && GREEK[m[1]] ? GREEK[m[1]] : bayer.split('-')[0]; // unknown code: keep it as written
    const sup = m && m[2] ? [...m[2]].map((d) => SUPERSCRIPT[Number(d)]).join('') : '';
    return `${letter}${sup} ${constellation}`;
  }
  if (flamsteed) return `${flamsteed} ${constellation}`;
  return '';
}

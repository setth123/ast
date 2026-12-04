// Text for the information card of a star, a body of the solar system or a Messier object.
// Pure functions: no DOM. A card is {title, kind, rows: [[label, value], ...], note}.

import { formatMag, kindLabel } from '../search/describe.js';
import { moonPhaseName } from '../astro/night.js';

const LY_PER_PARSEC = 3.26156;
const AU_KM = 149597870.7;
const LIGHT_MINUTES_PER_AU = 8.3167; // 499.005 s

// 1234.5 -> "1.234,5" (Vietnamese: dot between thousands, comma for decimals).
export function viNumber(x, decimals = 0) {
  const [int, frac] = Math.abs(x).toFixed(decimals).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (x < 0 ? '−' : '') + grouped + (frac ? ',' + frac : '');
}

// Light-years from parsecs, or null when the catalogue does not know the distance.
export function lightYears(pc) {
  return typeof pc === 'number' ? pc * LY_PER_PARSEC : null;
}

// 8.6 -> "8,6 năm ánh sáng"; 498.4 -> "498 năm ánh sáng"; 1234 -> "1.230 năm ánh sáng" (three significant figures).
export function formatLightYears(ly) {
  if (ly < 99.95) return `${viNumber(ly, 1)} năm ánh sáng`;
  const rounded = ly < 1000 ? Math.round(ly) : Number(ly.toPrecision(3));
  return `${viNumber(rounded)} năm ánh sáng`;
}

// Luminosity in Suns: 22.82 -> "23 lần Mặt Trời"; 13420 -> "13.400 lần"; 0.0424 -> "0,042 lần".
export function formatLuminosity(lum) {
  if (lum >= 100) return `${viNumber(Number(lum.toPrecision(3)))} lần Mặt Trời`;
  if (lum >= 10) return `${viNumber(lum, 0)} lần Mặt Trời`;
  if (lum >= 1) return `${viNumber(lum, 1)} lần Mặt Trời`;
  return `${viNumber(Number(lum.toPrecision(2)), 4).replace(/0+$/, '').replace(/,$/, '')} lần Mặt Trời`;
}

const CLASSES = {
  O: 'xanh lam, rất nóng (trên 30.000 K)',
  B: 'xanh trắng (10.000 đến 30.000 K)',
  A: 'trắng (7.500 đến 10.000 K)',
  F: 'trắng vàng (6.000 đến 7.500 K)',
  G: 'vàng (5.200 đến 6.000 K), cùng loại với Mặt Trời',
  K: 'cam (3.700 đến 5.200 K)',
  M: 'đỏ, mát nhất (dưới 3.700 K)',
};
const LUMINOSITY = {
  Ia: 'siêu khổng lồ', Iab: 'siêu khổng lồ', Ib: 'siêu khổng lồ', I: 'siêu khổng lồ',
  II: 'khổng lồ sáng', III: 'khổng lồ', IV: 'cận khổng lồ', V: 'sao dãy chính',
};

// "K0III" -> {code: 'K0 III', colour: 'cam ...', size: 'khổng lồ'}; Sirius' odd "A0m..." gives no size.
// null when the type is not one of the common O B A F G K M ones (carbon stars, Wolf-Rayet...).
export function describeSpectrum(spect) {
  const first = String(spect || '').trim().split(/[\s+]/)[0]; // "WC8 + O9I" -> "WC8"
  const m = /^([OBAFGKM])(\d+(?:\.\d+)?)?(.*)$/.exec(first);
  if (!m) return null;
  const lum = /(Iab|Ia|Ib|III|II|IV|V|I)(?![A-Z])/.exec(m[3].replace(/^[:/]+/, ''));
  const base = `${m[1]}${m[2] ?? ''}`;
  return {
    code: lum ? `${base} ${lum[1]}` : base,
    colour: CLASSES[m[1]],
    size: lum ? LUMINOSITY[lum[1]] : null,
  };
}

// "Canis Major" for "CMa". The list is data/constellations.json; Serpens is split in two there.
export function constellationName(abbrev, constellations) {
  const c = constellations.find((x) => x.id === abbrev);
  return c ? c.name.replace(/ (Caput|Cauda)$/, '') : abbrev;
}

// star: {name, mag}; info: [dist(pc), spect, lum, con, designation] from data/starinfo.json.
export function starCard(star, info, constellations) {
  const [dist, spect, lum, con, designation] = info;
  const title = star.name || designation || 'Sao không tên';
  const rows = [];
  if (star.name && designation) rows.push(['Ký hiệu', designation]);
  rows.push(['Chòm sao', constellationName(con, constellations)]);
  rows.push(['Độ sáng', formatMag(star.mag)]);
  const ly = lightYears(dist);
  rows.push(['Khoảng cách', ly === null ? 'chưa rõ' : formatLightYears(ly)]);
  const sp = describeSpectrum(spect);
  if (sp) rows.push(['Loại sao', [sp.code, sp.colour, sp.size].filter(Boolean).join(' · ')]);
  else if (spect) rows.push(['Loại sao', spect]);
  if (typeof lum === 'number') rows.push(['Độ trưng', formatLuminosity(lum)]);
  const note = ly === null ? '' : `Ánh sáng bạn đang thấy đã rời sao này cách đây khoảng ${formatLightYears(ly).replace(' ánh sáng', '')}.`;
  return { title, kind: 'Sao', rows, note };
}

// 0.9946 AU -> "149 triệu km (0,995 AU)"; the Moon in plain km.
function formatDistance(distAU, body) {
  const km = distAU * AU_KM;
  if (body.id === 'moon') return `${viNumber(Math.round(km / 100) * 100)} km`;
  return `${viNumber(Math.round(km / 1e6))} triệu km (${viNumber(distAU, distAU < 5 ? 2 : 1)} AU)`;
}

// body: an entry of SkyView.bodies. waxing: only needed for the Moon's phase name.
export function bodyCard(body, { waxing = true } = {}) {
  const rows = [];
  if (body.id === 'moon') rows.push(['Pha', `${moonPhaseName(body.illum, waxing)}, sáng ${Math.round(body.illum * 100)}%`]);
  rows.push(['Khoảng cách', formatDistance(body.distAU, body)]);
  if (body.id !== 'moon') {
    const min = body.distAU * LIGHT_MINUTES_PER_AU;
    rows.push(['Ánh sáng đi tới đây', min < 1.5 ? `${viNumber(min * 60, 1)} giây` : `${viNumber(min, 1)} phút`]);
  }
  if (typeof body.mag === 'number' && body.id !== 'moon') rows.push(['Độ sáng', formatMag(body.mag)]);
  if (typeof body.elong === 'number') rows.push(['Cách Mặt Trời trên trời', `${Math.round(body.elong)}°`]);
  if (body.id !== 'moon' && body.id !== 'sun' && typeof body.illum === 'number') rows.push(['Phần được chiếu sáng', `${Math.round(body.illum * 100)}%`]);
  const note = body.id === 'sun' ? 'Không nhìn thẳng vào Mặt Trời bằng mắt, ống nhòm hay kính thiên văn nếu không có kính lọc.' : '';
  return { title: body.name, kind: kindLabel({ kind: 'body' }, body), rows, note };
}

// "190x60" -> "190′ × 60′"; "7" -> "7′"; "" -> null. The size is in arcminutes (the Moon is about 31′ wide).
export function formatSize(dim) {
  const m = /^(\d+(?:\.\d+)?)(?:x(\d+(?:\.\d+)?))?$/.exec(dim || '');
  if (!m) return null;
  return m[2] ? `${m[1]}′ × ${m[2]}′` : `${m[1]}′`;
}

// m: {id, desig, name, type, mag, dim}.
export function messierCard(m) {
  const rows = [['Mã', m.desig && m.desig !== m.id ? `${m.id} · ${m.desig}` : m.id]];
  rows.push(['Độ sáng', formatMag(m.mag)]);
  const size = formatSize(m.dim);
  if (size) rows.push(['Kích thước trên trời', size]);
  rows.push(['Quan sát', m.mag > 6 ? 'cần ống nhòm hoặc kính thiên văn' : 'thấy được bằng mắt thường ở nơi tối']);
  return { title: m.name || m.id, kind: kindLabel({ kind: 'messier' }, m), rows, note: '' };
}

// "07h 28m" for 112 degrees of right ascension.
function formatRa(raDeg) {
  const minutes = Math.round((raDeg / 15) * 60) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}h ${String(minutes % 60).padStart(2, '0')}m`;
}
const formatDec = (dec) => `${dec < 0 ? '−' : '+'}${Math.abs(dec)}°`;
const dayMonth = ([m, d]) => `${d}/${m}`;

// How the Moon affects a shower's peak, from meteors.js's moonAtPeak(): {illum, moonAlt, verdict}.
export function moonNote(moon) {
  const pct = Math.round(moon.illum * 100);
  if (moon.illum < 0.25) return `Trăng sáng ${pct}%, gần như không ảnh hưởng`;
  if (moon.moonAlt < 0) return `Trăng sáng ${pct}% nhưng đã lặn lúc đỉnh`;
  return `Trăng sáng ${pct}%, sẽ át các sao băng mờ`;
}

// shower: an entry of data/meteors.json. peakMs: its peak this year. moon: moonAtPeak(). date(ms) -> "14/12".
export function meteorCard(shower, peakMs, moon, date) {
  const rows = [
    ['Hoạt động', `${dayMonth(shower.from)} đến ${dayMonth(shower.to)}`],
    ['Đỉnh', `${date(peakMs)} (có thể lệch khoảng 1 ngày)`],
    ['Số sao băng', `${shower.zhr} mỗi giờ (ZHR)`],
    ['Tốc độ', `${shower.v} km/s`],
    ['Điểm phóng', `${formatRa(shower.ra)}, ${formatDec(shower.dec)}`],
    ['Trăng lúc đỉnh', moonNote(moon)],
  ];
  const note = 'ZHR là số sao băng thấy mỗi giờ khi trời rất tối và điểm phóng ở thiên đỉnh; thực tế thường ít hơn nhiều. Nhìn rộng cả bầu trời, không cần nhìn thẳng vào điểm phóng.';
  return { title: shower.name, kind: 'Mưa sao băng', rows, note };
}

// The card of a satellite. Everything is passed in, so this stays pure:
//   name, inclinationDeg, periodMin, epochMs (of the orbit), age {days, state}  for the orbit,
//   now: {heightKm, speedKmS, rangeKm, alt, lit, mag} for the moment shown (null when the orbit is too old for a position),
//   date(ms) -> "03/12".
export function satCard({ name, inclinationDeg, periodMin, epochMs, age, now, date }) {
  const rows = [];
  if (now) {
    rows.push(['Độ cao so với mặt đất', `${viNumber(now.heightKm, 0)} km`]);
    rows.push(['Tốc độ', `${viNumber(now.speedKmS, 1)} km/s`]);
  }
  rows.push(['Một vòng quanh Trái Đất', `${viNumber(periodMin, 1)} phút`]);
  rows.push(['Độ nghiêng quỹ đạo', `${viNumber(inclinationDeg, 1)}°`]);
  if (now) {
    rows.push(['Cách bạn', `${viNumber(now.rangeKm, 0)} km`]);
    rows.push(['Độ sáng', now.alt < 0 ? 'đang dưới đường chân trời' : !now.lit ? 'đang trong bóng Trái Đất: không thấy' : now.mag === null ? 'không rõ' : `khoảng ${formatMag(now.mag)} (ước tính, sai khoảng 1 cấp)`]);
  }
  const days = Math.floor(Math.abs(age.days));
  const when = age.days >= 0 ? `${days} ngày trước` : `${days} ngày sau`;
  const orbitNote = age.state === 'stale' ? 'quá cũ: không đoán vị trí' : age.state === 'old' ? 'cũ: vị trí có thể lệch' : '';
  rows.push(['Quỹ đạo đo lúc', `${date(epochMs)} (${when}${orbitNote ? `, ${orbitNote}` : ''})`]);
  const note = 'Độ sáng thật đổi theo hướng của vệ tinh và các tấm pin. Vị trí tính từ quỹ đạo CelesTrak; càng xa lúc đo, giờ bay qua càng có thể lệch.';
  return { title: name, kind: 'Vệ tinh', rows, note };
}

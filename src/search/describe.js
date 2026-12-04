// Text shown for search results and for the target chip. Pure functions: no DOM.

// Messier object types as used in data/messier.json.
const MESSIER_TYPES = {
  gc: 'Cụm sao cầu',
  oc: 'Cụm sao mở',
  s: 'Thiên hà',
  e: 'Thiên hà elip',
  i: 'Thiên hà bất quy tắc',
  pn: 'Tinh vân hành tinh',
  sfr: 'Vùng tạo sao',
  snr: 'Tàn dư siêu tân tinh',
  rn: 'Tinh vân phản xạ',
  pos: 'Nhóm sao',
};

// Faintest magnitude the naked eye can see under a dark sky.
export const NAKED_EYE_LIMIT = 6;

// "Sao", "Chòm sao", "Mặt Trăng", "Hành tinh", "Thiên hà", ...
export function kindLabel(entry, item) {
  if (entry.kind === 'star') return 'Sao';
  if (entry.kind === 'constellation') return 'Chòm sao';
  if (entry.kind === 'meteor') return 'Điểm phóng mưa sao băng';
  if (entry.kind === 'sat') return 'Vệ tinh';
  if (entry.kind === 'body') {
    if (item && item.id === 'sun') return 'Mặt Trời';
    if (item && item.id === 'moon') return 'Mặt Trăng';
    return 'Hành tinh';
  }
  return (item && MESSIER_TYPES[item.type]) || 'Vật thể Messier';
}

// -1.44 -> "−1,4"; 0.45 -> "0,5"; 6 -> "6,0" (Vietnamese decimal comma, real minus sign).
export function formatMag(mag) {
  return mag.toFixed(1).replace('.', ',').replace('-', '−');
}

// "trên trời, cao 40°" or "dưới đường chân trời".
export function describeAltitude(altDeg) {
  return altDeg >= 0 ? `trên trời, cao ${Math.round(altDeg)}°` : 'dưới đường chân trời';
}

// The second line of a search result, e.g. "Sao · độ sáng −1,4 · trên trời, cao 3°".
// item: the star / constellation / body / Messier record the entry was built from.
export function describeEntry(entry, item, altDeg) {
  const parts = [kindLabel(entry, item)];
  const showMag = typeof item?.mag === 'number' && !(entry.kind === 'body' && (item.id === 'sun' || item.id === 'moon'));
  if (showMag) parts.push(`độ sáng ${formatMag(item.mag)}`);
  if (entry.kind === 'messier' && item.mag > NAKED_EYE_LIMIT) parts.push('cần ống nhòm hoặc kính');
  if (typeof altDeg === 'number') parts.push(describeAltitude(altDeg));
  return parts.join(' · ');
}

// The target chip, from SkyView.targetInfo():
// "Sirius · cao 3° · hướng 109°" or "Sirius · dưới đường chân trời (−56°)".
export function describeTarget(info) {
  if (info.belowHorizon) return `${info.label} · dưới đường chân trời (${Math.round(info.altitude).toString().replace('-', '−')}°)`;
  return `${info.label} · cao ${Math.round(info.altitude)}° · hướng ${Math.round(info.azimuth) % 360}°`;
}

// The line of rise / highest point / set times shown on the target chip.
// ev: result of bodyEvents() over the next 24 hours ({h0, rises, sets, maxima, alwaysUp, neverUp}).
// fmt(ms) -> "22:14"; dayNote(ms) -> "" for the same day as the displayed moment, else "mai", "hôm qua", "28/11"
// (appended after the time: "lặn 09:05 mai").
export function describeEvents(ev, fmt, dayNote = () => '') {
  if (ev.neverUp) return 'không mọc trong 24 giờ tới';
  const note = (t) => { const n = dayNote(t); return n ? ` ${n}` : ''; };
  const items = [];
  for (const t of ev.rises) items.push({ t, text: `mọc ${fmt(t)}${note(t)}` });
  for (const t of ev.sets) items.push({ t, text: `lặn ${fmt(t)}${note(t)}` });
  for (const m of ev.maxima) {
    if (m.alt >= (ev.h0 ?? -1)) items.push({ t: m.t, text: `cao nhất ${fmt(m.t)}${note(m.t)} (${Math.round(m.alt)}°)` });
  }
  items.sort((a, b) => a.t - b.t);
  const parts = items.map((i) => i.text);
  if (ev.alwaysUp) parts.unshift('luôn trên đường chân trời trong 24 giờ tới');
  return parts.join(' · ');
}

// The text of the "Vệ tinh bay qua" list. Pure functions: no DOM.
// A pass is an entry of findPasses(): {name, satnum, start, end, startAlt, startAz, endAlt, endAz, peak, peakAlt, peakAz, mag}.

import { MIN_ALT } from '../sat/passes.js';

const COMPASS = ['Bắc', 'Bắc Đông Bắc', 'Đông Bắc', 'Đông Đông Bắc', 'Đông', 'Đông Đông Nam', 'Đông Nam', 'Nam Đông Nam',
  'Nam', 'Nam Tây Nam', 'Tây Nam', 'Tây Tây Nam', 'Tây', 'Tây Tây Bắc', 'Tây Bắc', 'Bắc Tây Bắc'];

// 0 -> "Bắc", 90 -> "Đông", 250 -> "Tây Tây Nam" (16 points).
export function compassVi(azimuthDeg) {
  return COMPASS[Math.round((((azimuthDeg % 360) + 360) % 360) / 22.5) % 16];
}

// −2.6 -> "−3", 0.4 -> "0", 2.7 -> "3": whole magnitudes only, as the estimate is good to about one.
export function roundMagnitude(mag) {
  const n = Math.round(mag);
  return n < 0 ? `−${-n}` : `${n}`;
}

export function durationText(ms) {
  const s = Math.round(ms / 1000);
  return s < 90 ? `${s} giây` : `${Math.round(s / 60)} phút`;
}

// {title, sub}: "ISS · 22:36" and "cao nhất 23° · từ Nam sang Đông Nam · sáng khoảng −1 · thấy 3 phút".
// fmt(ms) -> "22:36". ageState: the orbit's state at the time of the pass ('ok' | 'old').
export function describePass(p, fmt, ageState = 'ok') {
  const parts = [`cao nhất ${Math.round(p.peakAlt)}°`, `từ ${compassVi(p.startAz)} sang ${compassVi(p.endAz)}`];
  if (p.mag !== null && p.mag !== undefined) parts.push(`sáng khoảng ${roundMagnitude(p.mag)}`);
  parts.push(`thấy ${durationText(p.end - p.start)}`);
  // A pass can begin or end mid-sky when the satellite comes out of, or goes into, the Earth's shadow.
  if (p.startAlt > MIN_ALT + 2) parts.push('hiện ra giữa trời, khi ra khỏi bóng Trái Đất');
  if (p.endAlt > MIN_ALT + 2) parts.push('tắt giữa trời, khi vào bóng Trái Đất');
  if (ageState === 'old') parts.push('giờ có thể lệch');
  return { title: `${p.name} · ${fmt(p.start)}`, sub: parts.join(' · ') };
}

// Rows grouped by day: [{day: "Hôm nay · 04/12", t, title, sub, pass}]. dayOf(ms) -> {key, label}.
export function passRows(passes, { fmt, dayLabel, ageStateAt }) {
  return passes.map((p) => ({ day: dayLabel(p.start), t: p.start, pass: p, ...describePass(p, fmt, ageStateAt ? ageStateAt(p) : 'ok') }));
}

// What to say instead of a list. state: 'off' | 'none' (no orbit loaded) | 'stale' (every orbit is too old) | 'empty'.
export function emptyMessage(state, days = 7) {
  switch (state) {
    case 'off': return 'Vệ tinh đang tắt: bật lại trong hộp thoại Lớp.';
    case 'none': return 'Chưa có dữ liệu quỹ đạo vệ tinh (cần mạng ít nhất một lần).';
    case 'stale': return 'Quỹ đạo đã quá cũ để dự đoán lần bay qua. Mở app khi có mạng để cập nhật.';
    default: return `Không có lần nào thấy được trong ${days} ngày tới.`;
  }
}

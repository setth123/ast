// What the target chip says about a satellite. Pure functions: no DOM.

import { describeTarget } from '../search/describe.js';

const whole = (days) => Math.floor(Math.abs(days));

// "ISS · cao 40° · hướng 250°", or, when the orbit is too far from its epoch for a position to mean anything,
// "ISS · ngoài thời hạn dữ liệu quỹ đạo (9 ngày)".
export function describeSatChip(info, age) {
  if (age.state === 'stale') return `${info.label} · ngoài thời hạn dữ liệu quỹ đạo (${whole(age.days)} ngày)`;
  return describeTarget(info);
}

// The second line of the chip. passes: findPasses() results for the next days (start/end/peakAlt); now in ms;
// fmt(ms) -> "19:42"; dayNote(ms) -> "" | "mai" | "hôm qua" | "05/12"; days: how far ahead passes were searched.
export function describeSatEvents({ passes, now, age, fmt, dayNote, days = 3 }) {
  if (age.state === 'stale') return 'Cần cập nhật quỹ đạo (cần mạng) để dự đoán';
  const note = (t) => { const n = dayNote(t); return n ? ` ${n}` : ''; };
  const current = passes.find((p) => p.start <= now && now <= p.end);
  const next = passes.find((p) => p.start > now);
  const parts = [];
  if (current) parts.push(`đang thấy được, hết lúc ${fmt(current.end)}${note(current.end)}`);
  else if (next) parts.push(`lần thấy được tiếp theo: ${fmt(next.start)}${note(next.start)}, cao nhất ${Math.round(next.peakAlt)}°`);
  else parts.push(`không có lần nào thấy được trong ${days} ngày tới`);
  if (age.state === 'old') parts.push(`quỹ đạo cũ ${whole(age.days)} ngày, giờ có thể lệch`);
  return parts.join(' · ');
}

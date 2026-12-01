// The text of the "Tối nay có gì?" dialog, built from astro/night.js's nightSummary().
// Pure functions: no DOM. fmt(ms) -> "17:13" and dateText(ms) -> "26/11" are supplied by the caller
// (they decide the time zone), so the same code is tested with a fixed zone.

import { formatMag } from '../search/describe.js';
import { MIN_PLANET_ALTITUDE } from '../astro/night.js';

const range = (w, fmt) => `${fmt(w.start)} đến ${fmt(w.end)}`;

function darkLines(s, fmt) {
  const { twilight, darkLevel, dark } = s;
  if (darkLevel === 'astronomical') return [`Trời tối hẳn: ${range(dark, fmt)}`];
  if (darkLevel === 'nautical') return [`Không có đêm thiên văn (trời không tối quá −18°). Tối nhất, ở mức hoàng hôn hàng hải: ${range(twilight.nautical, fmt)}`];
  if (darkLevel === 'civil') return [`Chỉ tối tới mức hoàng hôn dân sự: ${range(twilight.civil, fmt)}`];
  return ['Đêm trắng: trời không tối quá mức hoàng hôn dân sự.'];
}

function moonLines(s, fmt) {
  const m = s.moon;
  const lines = [`${m.phaseName}, sáng ${Math.round(m.illum * 100)}%`];
  const when = [];
  // upAtStart is about the start of the window: sunset, or (polar night, no sunset) the moment asked about.
  if (m.upAtStart) when.push(s.kind === 'polar-night' ? 'đã lên sẵn từ đầu khoảng này' : 'đã lên lúc Mặt Trời lặn');
  if (m.rise !== null) when.push(`mọc ${fmt(m.rise)}`);
  if (m.set !== null) when.push(`lặn ${fmt(m.set)}`);
  lines.push(when.length ? when.join(' · ') : (m.upAtStart ? 'ở trên trời suốt đêm' : 'không lên trong đêm'));
  if (s.dark) {
    if (s.moonFree.length) lines.push(`Khoảng không Trăng: ${s.moonFree.map((w) => range({ start: w[0], end: w[1] }, fmt)).join('; ')}`);
    else if (m.illum < 0.1) lines.push('Trăng rất mảnh nên gần như không ảnh hưởng.');
    else lines.push('Trăng sáng suốt lúc trời tối, sao mờ sẽ khó thấy.');
  }
  return lines;
}

function planetRow(p, fmt) {
  if (!p.visible) {
    let sub;
    if (p.bestAlt === null) sub = 'không thấy (đêm không đủ tối)';
    else if (p.bestAlt < 0) sub = 'dưới đường chân trời cả đêm';
    else sub = `chỉ lên cao tối đa ${Math.round(p.bestAlt)}° (thấp hơn ${MIN_PLANET_ALTITUDE}°, khó thấy)`;
    return { id: p.id, name: p.name, visible: false, sub };
  }
  const parts = [`độ sáng ${formatMag(p.mag)}`, `đẹp nhất ${fmt(p.bestTime)}, cao ${Math.round(p.bestAlt)}°, hướng ${Math.round(p.bestAz) % 360}°`];
  if (p.rise !== null) parts.push(`mọc ${fmt(p.rise)}`);
  if (p.set !== null) parts.push(`lặn ${fmt(p.set)}`);
  return { id: p.id, name: p.name, visible: true, sub: parts.join(' · ') };
}

// Returns {title, intro, sections: [{heading, lines}], planets: [{id, name, visible, sub}]}.
export function tonightModel(s, fmt, dateText) {
  if (s.kind === 'midnight-sun') {
    return {
      title: 'Tối nay',
      intro: 'Mặt Trời không lặn trong ngày này ở vị trí này, nên không có đêm để quan sát. Thử một ngày khác bằng nút giờ.',
      sections: [], planets: [],
    };
  }
  const polar = s.kind === 'polar-night';
  return {
    title: polar ? `24 giờ từ ${dateText(s.night.start)}` : `Đêm ${dateText(s.night.start)}`,
    intro: polar
      ? `Đêm địa cực: Mặt Trời không mọc. Hiện 24 giờ từ ${fmt(s.night.start)}.`
      : `Mặt Trời lặn lúc ${fmt(s.night.start)}, mọc lúc ${fmt(s.night.end)}.`,
    sections: [
      { heading: 'Độ tối', lines: darkLines(s, fmt) },
      { heading: 'Mặt Trăng', lines: moonLines(s, fmt) },
    ],
    planets: s.planets.map((p) => planetRow(p, fmt)),
  };
}

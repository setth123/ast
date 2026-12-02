// Wording for the upcoming-events list and the meteor shower rows of "Tối nay". Pure functions: no DOM.
// ctx = { time(ms) -> "21:46", date(ms) -> "21/12", moon(shower, ms) -> moonAtPeak() result }.

import { moonNote, viNumber } from './cards.js';
import { peakTime } from '../astro/meteors.js';

const cap = (id) => id[0].toUpperCase() + id.slice(1);
const when = (e, ctx) => `${ctx.date(e.t)} ${ctx.time(e.t)}`;

const PHASES = { new: 'Trăng non', 'first-quarter': 'Trăng thượng huyền', full: 'Trăng tròn', 'last-quarter': 'Trăng hạ huyền' };
const SEASONS = {
  'march-equinox': ['Xuân phân', 'ngày và đêm dài bằng nhau'],
  'june-solstice': ['Hạ chí', 'ngày dài nhất ở Bắc bán cầu'],
  'september-equinox': ['Thu phân', 'ngày và đêm dài bằng nhau'],
  'december-solstice': ['Đông chí', 'ngày ngắn nhất ở Bắc bán cầu'],
};

// {title, sub} of one event from sky-events.js, or a meteor peak {kind: 'meteor', t, shower}.
export function describeEvent(e, ctx) {
  switch (e.kind) {
    case 'moon-phase': return { title: PHASES[e.phase], sub: when(e, ctx) };
    case 'season': return { title: SEASONS[e.season][0], sub: `${when(e, ctx)} · ${SEASONS[e.season][1]}` };
    case 'opposition': return { title: `${cap(e.body)} xung đối`, sub: `${when(e, ctx)} · đối diện Mặt Trời: mọc lúc hoàng hôn, thấy cả đêm` };
    case 'elongation': return {
      title: `${cap(e.body)} giãn cực đại phía ${e.side === 'east' ? 'đông' : 'tây'} (${Math.round(e.degrees)}°)`,
      sub: `${when(e, ctx)} · ${e.side === 'east' ? 'thấy buổi tối sau hoàng hôn' : 'thấy buổi sáng trước bình minh'}`,
    };
    case 'conjunction': return {
      title: `${cap(e.a)} gần ${cap(e.b)}`,
      sub: `${when(e, ctx)} · cách nhau ${viNumber(e.separation, 1)}°`,
    };
    case 'meteor': return {
      title: `${e.shower.name} đạt đỉnh`,
      sub: `${ctx.date(e.t)} (có thể lệch khoảng 1 ngày) · ${e.shower.zhr} sao băng mỗi giờ · ${moonNote(ctx.moon(e.shower, e.t))}`,
    };
    default: return { title: String(e.kind), sub: '' };
  }
}

// Rows for the dialog, in time order and grouped by month: [{t, title, sub, month: "Tháng 12/2026", shower?}].
export function eventRows(events, peaks, ctx) {
  const all = [...events, ...peaks.map((p) => ({ kind: 'meteor', t: p.t, shower: p.shower }))].sort((a, b) => a.t - b.t);
  return all.map((e) => {
    const d = new Date(e.t);
    return { t: e.t, ...describeEvent(e, ctx), month: `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`, ...(e.shower ? { shower: e.shower } : {}) };
  });
}

// The peak of `shower` closest to ms (the one this year's active period belongs to).
export function nearestPeak(shower, ms) {
  const y = new Date(ms).getUTCFullYear();
  return [y - 1, y, y + 1].map((yy) => peakTime(shower, yy)).reduce((best, t) => (Math.abs(t - ms) < Math.abs(best - ms) ? t : best));
}

// A row for a shower that is active now: {name, sub}.
export function describeActiveShower(shower, peakMs, moon, ctx) {
  return { name: shower.name, sub: `${shower.zhr} sao băng mỗi giờ · đỉnh ${ctx.date(peakMs)} · ${moonNote(moon)}` };
}

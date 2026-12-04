// The "Mây" part of the Tonight dialog: what to say, and the bars. Pure functions: no DOM.
// result is what src/net/cached-fetch.js returns ({data: {hours} | null, fetchedAt, source, error}).

import { hoursIn, windowStats, describeCloud } from '../weather/forecast.js';
import { formatAge } from '../net/cached-fetch.js';

export const NOTE = 'Dự báo theo lưới cỡ vài chục km, không chắc cho từng chỗ; dự báo xa hơn một ngày kém tin cậy.';
// CC BY 4.0 asks for credit, a pointer to the licence, and a note that the data was changed (here: averaged per night).
export const CREDIT = 'Dữ liệu thời tiết: Open-Meteo.com (CC BY 4.0), đã tính trung bình theo đêm.';
export const STALE_MS = 12 * 3600000; // a stored forecast older than this is called old
export const AXIS_EVERY = 3; // hours between the labels under the bars

const REASONS = {
  network: 'không có mạng hoặc không kết nối được',
  timeout: 'dịch vụ không trả lời kịp',
  invalid: 'dữ liệu nhận về không đúng dạng',
};
export function reasonText(error) {
  if (REASONS[error]) return REASONS[error];
  const http = /^http-(\d+)$/.exec(error || '');
  return http ? `dịch vụ báo lỗi ${http[1]}` : 'lỗi không rõ';
}

// window: {start, end} (ms), the dark part of the night. now: the real clock. fmt(ms) -> "23:00".
// hourOf(ms) -> the hour 0..23 shown under a bar (the caller decides the time zone).
// Returns {status, summary, bars, ariaLabel, lines}:
//   status 'ok'      summary = the sentence, bars = [{t, cloud, low, label}], lines = age / problem / note / credit
//   status 'none'    there is a forecast but not for this night: summary says so
//   status 'failed'  nothing to show: summary says why
export function cloudSectionModel({ result, window, now, fmt, hourOf }) {
  const problem = result.error && result.error !== 'too-soon' ? result.error : null;
  if (!result.data) {
    const why = problem ? ` (${reasonText(problem)}). Thử lại khi có mạng.` : '; sẽ thử lại sau ít phút.';
    return { status: 'failed', summary: `Chưa tải được dự báo mây${why}`, bars: [], ariaLabel: '', lines: [CREDIT] };
  }
  const age = now - result.fetchedAt;
  const lines = [`Cập nhật ${formatAge(age)}${age >= STALE_MS ? ' (đã cũ)' : ''}`];
  if (problem) lines.push(`Không tải được dự báo mới (${reasonText(problem)}); đang dùng bản đã lưu.`);
  lines.push(NOTE, CREDIT);

  const stats = windowStats(result.data.hours, window.start, window.end);
  if (!stats) return { status: 'none', summary: 'Chưa có dự báo cho đêm này.', bars: [], ariaLabel: '', lines };

  const bars = hoursIn(result.data.hours, window.start, window.end).map((h) => {
    const hour = hourOf(h.t);
    return { t: h.t, cloud: h.cloud, low: h.low, label: hour % AXIS_EVERY === 0 ? `${hour}h` : '' };
  });
  const ariaLabel = `Mây theo giờ: ${bars.map((b) => `${hourOf(b.t)}h ${b.cloud === null ? 'không có số liệu' : `${Math.round(b.cloud)}%`}`).join(', ')}`;
  return { status: 'ok', summary: describeCloud(stats, fmt), bars, ariaLabel, lines };
}

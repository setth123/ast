// Time-travel helpers. Pure functions: no DOM.
//
// The time panel holds a whole number of days (the day buttons) plus a slider of -24h..+24h;
// the sum, in minutes, is how far the displayed sky is from "now".

export const DAY_MIN = 1440;
export const SLIDER_MAX_MIN = DAY_MIN; // the slider runs from -24h to +24h
export const MAX_OFFSET_MIN = 366 * DAY_MIN; // about a year either way

export function clampOffset(minutes) {
  return Math.max(-MAX_OFFSET_MIN, Math.min(MAX_OFFSET_MIN, Math.round(minutes)));
}

export function composeOffset(days, sliderMin) {
  return clampOffset(days * DAY_MIN + sliderMin);
}

// How many whole days the day buttons may add so that day shift plus a full slider stays in range.
export function clampDays(days) {
  const limit = Math.floor((MAX_OFFSET_MIN - SLIDER_MAX_MIN) / DAY_MIN);
  return Math.max(-limit, Math.min(limit, Math.round(days)));
}

// The inverse of composeOffset: a total shift in minutes -> the day buttons' whole days and the slider's remainder
// (-12h..+12h), so jumping to an event up to a year away leaves the slider free to move either way.
export function splitOffset(minutes) {
  const total = clampOffset(minutes);
  const days = clampDays(Math.round(total / DAY_MIN));
  return { days, sliderMin: total - days * DAY_MIN };
}

// 180 -> "+3 giờ", 1620 -> "+1 ngày 3 giờ", -30 -> "−30 phút", 0 -> "" (not shifted).
export function formatOffset(minutes) {
  const m = Math.round(minutes);
  if (m === 0) return '';
  const abs = Math.abs(m);
  const days = Math.floor(abs / DAY_MIN), hours = Math.floor((abs % DAY_MIN) / 60), mins = abs % 60;
  const parts = [];
  if (days) parts.push(`${days} ngày`);
  if (hours) parts.push(`${hours} giờ`);
  if (mins) parts.push(`${mins} phút`);
  return (m < 0 ? '−' : '+') + parts.join(' ');
}

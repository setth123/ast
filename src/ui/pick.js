// Which object did a tap on the sky mean? Pure functions: no DOM.

// A fingertip is far wider than a star, but the sky is crowded (about one star in every 22 px at
// 70 degrees across), so a fixed radius would make every tap on "empty" sky pick some faint star.
// Bright objects are what people aim at and get a generous radius; faint ones must be tapped closely.
export const TAP_RADIUS_MAX = 30; // px, for magnitude 0 and brighter
export const TAP_RADIUS_MIN = 12; // px, for magnitude 4.5 and fainter
export function hitRadius(mag) {
  return Math.max(TAP_RADIUS_MIN, Math.min(TAP_RADIUS_MAX, 30 - 4 * (mag ?? 0)));
}
export const TAP_BRIGHTNESS_WINDOW = 8; // px: among taps this close to the nearest, the brighter object wins

// candidates: [{ref, label, x, y, mag}] already projected to screen pixels (mag: smaller = brighter,
// null for things with no magnitude). Returns the chosen candidate or null.
// The nearest object wins, except that anything within TAP_BRIGHTNESS_WINDOW of that distance competes
// on brightness: a finger cannot tell two stars apart that are a few pixels from each other, and the
// bright one is the one people mean.
export function pickCandidate(candidates, x, y) {
  const near = [];
  let nearest = Infinity;
  for (const c of candidates) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (d > hitRadius(c.mag)) continue;
    near.push({ c, d });
    if (d < nearest) nearest = d;
  }
  if (!near.length) return null;
  const contenders = near.filter((n) => n.d <= nearest + TAP_BRIGHTNESS_WINDOW);
  contenders.sort((a, b) => (a.c.mag ?? 99) - (b.c.mag ?? 99) || a.d - b.d);
  return contenders[0].c;
}

// A tap, not a drag or a pinch: one finger, short, hardly moved.
export const TAP_MAX_MOVE = 10; // px
export const TAP_MAX_MS = 500;
export function isTap({ moved, ms, pointers }) {
  return pointers === 1 && moved <= TAP_MAX_MOVE && ms <= TAP_MAX_MS;
}

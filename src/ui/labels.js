// Pure helpers for placing text labels on the sky.

// Faintest star magnitude that gets a name label. Zoomed out, only the
// brightest stars are named; zoomed in, fainter ones appear too.
//   fov 120 -> 1.0, fov 90 -> 2.0, fov 50 -> 3.6, fov 10 -> 5.0
export function labelMagLimit(fovDeg) {
  return Math.max(1, Math.min(5, 2 + (90 - fovDeg) * 0.04));
}

// Axis-aligned rectangles {x, y, w, h}.
export function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

// Returns true and records the rectangle if it does not collide with any
// already placed one; otherwise returns false.
export function tryPlace(placed, rect) {
  if (placed.some((p) => overlaps(p, rect))) return false;
  placed.push(rect);
  return true;
}

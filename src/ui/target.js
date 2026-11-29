// Geometry for the "find this object" marker. Pure functions: no DOM.
//
// If the target is inside the usable screen area we want a ring on it; otherwise an
// arrow on the edge of that area pointing the way to turn. The direction comes from the
// target's components along the camera's right/up axes, so it is right even when the
// target is behind the camera and when the camera is rolled (sensor mode).

import { project } from './projection.js';

const DEG = 180 / Math.PI;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Margins (px) kept clear on each side: room for the arrow, and the top/bottom control bars.
export const DEFAULT_INSETS = { left: 28, right: 28, top: 64, bottom: 80 };

// Angle (degrees, 0..180) between where the camera points and the target direction.
export function separationDeg(cam, v) {
  return Math.acos(Math.max(-1, Math.min(1, dot(cam.f, v)))) * DEG;
}

// v: unit vector of the target in the horizontal frame. scale: from pixelScale().
// Returns {visible, x, y, angle, separation}: x, y in canvas pixels; angle is the screen
// direction towards the target (radians, 0 = right, +pi/2 = down); when visible is false,
// (x, y) is where to draw the arrow, on the edge of the usable area.
export function targetIndicator(cam, v, scale, w, h, insets = DEFAULT_INSETS) {
  const cx = w / 2, cy = h / 2;
  const separation = separationDeg(cam, v);

  const p = project(cam, v, scale);
  if (p) {
    const x = cx + p.x, y = cy + p.y;
    if (x >= insets.left && x <= w - insets.right && y >= insets.top && y <= h - insets.bottom) {
      return { visible: true, x, y, angle: Math.atan2(p.y, p.x), separation };
    }
  }

  let dx = dot(v, cam.r), dy = -dot(v, cam.u); // screen direction (y grows downwards)
  const n = Math.hypot(dx, dy);
  if (n < 1e-9) { dx = 1; dy = 0; } // dead ahead or dead behind: any direction will do
  else { dx /= n; dy /= n; }

  // Longest step from the centre that stays inside the usable rectangle.
  const tx = dx > 0 ? (w - insets.right - cx) / dx : dx < 0 ? (insets.left - cx) / dx : Infinity;
  const ty = dy > 0 ? (h - insets.bottom - cy) / dy : dy < 0 ? (insets.top - cy) / dy : Infinity;
  const t = Math.max(0, Math.min(tx, ty));
  return { visible: false, x: cx + t * dx, y: cy + t * dy, angle: Math.atan2(dy, dx), separation };
}

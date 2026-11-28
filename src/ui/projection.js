// Sky projection. Horizontal frame: x = East, y = North, z = Up (right-handed).
// A camera is a plain orthonormal basis {f, r, u} (forward, right, up), so a
// sensor-driven orientation can be supplied later without changing project().

const RAD = Math.PI / 180;

export function altAzToVector(altDeg, azDeg) {
  const alt = altDeg * RAD, az = azDeg * RAD;
  return [Math.cos(alt) * Math.sin(az), Math.cos(alt) * Math.cos(az), Math.sin(alt)];
}

// Camera looking at (az, alt) with the horizon level (no roll).
export function makeCamera(azDeg, altDeg) {
  const az = azDeg * RAD, alt = altDeg * RAD;
  return {
    f: altAzToVector(altDeg, azDeg),
    r: [Math.cos(az), -Math.sin(az), 0],
    u: [-Math.sin(az) * Math.sin(alt), -Math.cos(az) * Math.sin(alt), Math.cos(alt)],
  };
}

// Pixels per unit of stereographic radius, so that `fovDeg` spans `sizePx`.
// Stereographic radius at angle t from the centre is 2*tan(t/2).
export function pixelScale(sizePx, fovDeg) {
  return sizePx / 2 / (2 * Math.tan((fovDeg * RAD) / 4));
}

// Stereographic projection of unit vector v. Returns {x, y} in pixels relative
// to the screen centre (y grows downwards), or null if the point is behind us.
export function project(cam, v, scale) {
  const cz = v[0] * cam.f[0] + v[1] * cam.f[1] + v[2] * cam.f[2];
  if (cz < -0.5) return null; // too far behind; stereographic blows up at -1
  const cx = v[0] * cam.r[0] + v[1] * cam.r[1] + v[2] * cam.r[2];
  const cy = v[0] * cam.u[0] + v[1] * cam.u[1] + v[2] * cam.u[2];
  const k = (2 / (1 + cz)) * scale;
  return { x: cx * k, y: -cy * k };
}

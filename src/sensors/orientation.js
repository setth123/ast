// Device orientation -> camera basis {f, r, u} in the horizontal frame
// (x = East, y = North, z = Up), the same basis used by ui/projection.js.
// Sensors report heading relative to MAGNETIC north; apply applyDeclination()
// to get true azimuth.
//
// Device axes: x = right of the screen, y = top of the screen, z = out of the
// screen towards the user. The back of the phone points along -z.

const RAD = Math.PI / 180;

const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (a) => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const combine = (a, ka, b, kb) => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];

// Screen "right" and "up" expressed in device axes, for screen.orientation.angle.
// Angle 90 = phone rotated 90 deg counter-clockwise (landscape, top to the left).
const SCREEN_AXES = {
  0: [[1, 0, 0], [0, 1, 0]],
  90: [[0, -1, 0], [1, 0, 0]],
  180: [[-1, 0, 0], [0, -1, 0]],
  270: [[0, 1, 0], [-1, 0, 0]],
};

// xAxis/yAxis/zAxis: where the device axes point in the world frame.
export function cameraFromAxes(xAxis, yAxis, zAxis, screenAngle = 0) {
  const [r, u] = (SCREEN_AXES[screenAngle] || SCREEN_AXES[0]).map(
    (d) => normalize(combine(combine(xAxis, d[0], yAxis, d[1]), 1, zAxis, d[2]))
  );
  return { f: cross(u, r), r, u };
}

// m: the 16-number array filled by AbsoluteOrientationSensor.populateMatrix
// with referenceFrame 'screen' (which already accounts for screen rotation).
// Chrome lays it out ROW-major (verified in Chrome 147): rows are m[0..3],
// m[4..7], m[8..11]; the device axes in world coordinates are the columns.
export function cameraFromMatrix(m) {
  return cameraFromAxes([m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]], 0);
}

// deviceorientationabsolute angles (degrees): R = Rz(alpha) * Rx(beta) * Ry(gamma).
export function cameraFromEuler(alpha, beta, gamma, screenAngle = 0) {
  const cA = Math.cos(alpha * RAD), sA = Math.sin(alpha * RAD);
  const cB = Math.cos(beta * RAD), sB = Math.sin(beta * RAD);
  const cG = Math.cos(gamma * RAD), sG = Math.sin(gamma * RAD);
  return cameraFromAxes(
    [cA * cG - sA * sB * sG, cG * sA + cA * sB * sG, -cB * sG],
    [-cB * sA, cA * cB, sB],
    [cG * sA * sB + cA * sG, sA * sG - cA * cG * sB, cB * cG],
    screenAngle
  );
}

// Rotate a camera about the vertical axis so azimuth increases by `deg`.
export function applyDeclination(cam, deg) {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
  const rot = (v) => [v[0] * c + v[1] * s, -v[0] * s + v[1] * c, v[2]];
  return { f: rot(cam.f), r: rot(cam.r), u: rot(cam.u) };
}

// Blend toward `next` by factor a in (0, 1], keeping the basis orthonormal.
export function smoothCamera(prev, next, a) {
  const f = normalize(combine(prev.f, 1 - a, next.f, a));
  const uRaw = combine(prev.u, 1 - a, next.u, a);
  const u = normalize(combine(uRaw, 1, f, -dot(uRaw, f)));
  return { f, r: cross(f, u), u };
}

// Start listening. onCamera(cam) gets a camera per reading; onFail(message) is
// called if no data arrives. Returns a stop() function.
export function startOrientation(onCamera, onFail) {
  let stopSensor = () => {};
  let finished = false;
  const stop = () => { finished = true; clearTimeout(timer); stopSensor(); };

  const deliver = (cam) => { clearTimeout(timer); onCamera(cam); };
  const timer = setTimeout(() => {
    if (finished) return;
    stop();
    onFail('Không nhận được dữ liệu cảm biến. Cần Chrome trên điện thoại, kết nối HTTPS.');
  }, 3000);

  function viaEvent() {
    const handler = (e) => {
      if (e.alpha == null) return;
      const angle = screen.orientation ? screen.orientation.angle : 0;
      deliver(cameraFromEuler(e.alpha, e.beta, e.gamma, angle));
    };
    window.addEventListener('deviceorientationabsolute', handler);
    stopSensor = () => window.removeEventListener('deviceorientationabsolute', handler);
  }

  if ('AbsoluteOrientationSensor' in window) {
    try {
      const sensor = new AbsoluteOrientationSensor({ frequency: 60, referenceFrame: 'screen' });
      const m = new Float32Array(16);
      sensor.addEventListener('reading', () => {
        sensor.populateMatrix(m);
        deliver(cameraFromMatrix(m));
      });
      sensor.addEventListener('error', () => {
        sensor.stop();
        if (!finished) viaEvent();
      });
      sensor.start();
      stopSensor = () => sensor.stop();
    } catch {
      viaEvent();
    }
  } else {
    viaEvent();
  }
  return stop;
}

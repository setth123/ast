import { julianDate, equatorialToHorizontal } from '../astro/astro.js';
import { getDeclination, setManualDeclination } from '../astro/declination.js';
import { applyDeclination, smoothCamera } from '../sensors/orientation.js';
import { altAzToVector, makeCamera, pixelScale, project } from './projection.js';

const FOV_MIN = 10;
const FOV_MAX = 120;
const MAG_FAINTEST = 6;
const RECOMPUTE_MS = 10000; // the sky turns 15 deg/hour; 10 s is ~0.04 deg
const SENSOR_SMOOTHING = 0.25; // 0..1, higher = follows the sensor faster
const ALIGN_MAX_ALT = 70; // above this, azimuth is too unstable to align on

const DEG = 180 / Math.PI;
const azimuthOf = (v) => Math.atan2(v[0], v[1]) * DEG;
const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180;

export class SkyView {
  constructor(canvas, catalog, { lat, lon, date, az = 180, alt = 35, fov = 90 }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = catalog.stars;
    this.lat = lat;
    this.lon = lon;
    this.fixedDate = date || null; // null = follow the clock
    this.az = az;
    this.alt = alt;
    this.fov = fov; // degrees across the smaller screen dimension
    this.vectors = new Float32Array(this.stars.length * 3);
    this.pointers = new Map();
    this.mode = 'touch'; // 'touch' = drag to look around, 'sensor' = follow the phone
    this.sensorCam = null; // smoothed camera in the sensor's (magnetic-north) frame
    this.renderQueued = false;

    this.refreshColors();
    this.recompute();
    this.bindEvents();
    if (!this.fixedDate) {
      setInterval(() => { this.recompute(); this.render(); }, RECOMPUTE_MS);
    }
  }

  refreshColors() {
    const s = getComputedStyle(document.documentElement);
    const get = (n) => s.getPropertyValue(n).trim();
    this.colors = { bg: get('--sky-bg'), star: get('--star'), label: get('--label'), accent: get('--accent') };
  }

  // Star positions in the horizontal frame; only changes with time/location.
  recompute() {
    const jd = julianDate(this.fixedDate || new Date());
    this.stars.forEach((s, i) => {
      const { alt, az } = equatorialToHorizontal(s.ra, s.dec, this.lat, this.lon, jd);
      this.vectors.set(altAzToVector(alt, az), i * 3);
    });
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.render();
  }

  now() {
    return this.fixedDate || new Date();
  }

  // The camera in the TRUE-north frame that the stars are computed in.
  camera() {
    if (this.mode === 'sensor' && this.sensorCam) {
      return applyDeclination(this.sensorCam, getDeclination(this.lat, this.lon, this.now()));
    }
    return makeCamera(this.az, this.alt);
  }

  render() {
    const { ctx, canvas, colors } = this;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const scale = pixelScale(Math.min(w, h), this.fov);
    const cam = this.camera();
    const cx = w / 2, cy = h / 2;

    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, w, h);

    this.drawStars(cam, scale, cx, cy, w, h);
    this.drawHorizon(cam, scale, cx, cy);
    if (this.mode === 'sensor') this.drawCrosshair(cx, cy);
  }

  drawCrosshair(cx, cy) {
    const { ctx } = this;
    ctx.strokeStyle = this.colors.accent;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Sensors fire ~60 times a second; draw at most once per animation frame.
  requestRender() {
    if (this.renderQueued) return;
    this.renderQueued = true;
    requestAnimationFrame(() => { this.renderQueued = false; this.render(); });
  }

  // --- Sensor mode ---
  useSensor(on) {
    if (on === (this.mode === 'sensor')) return;
    if (!on && this.sensorCam) {
      // Continue from where the phone was pointing when switching to drag mode.
      const f = this.camera().f;
      this.az = (azimuthOf(f) + 360) % 360;
      this.alt = Math.asin(f[2]) * DEG;
    }
    this.mode = on ? 'sensor' : 'touch';
    this.sensorCam = null;
    this.render();
  }

  setSensorCamera(cam) {
    this.sensorCam = this.sensorCam ? smoothCamera(this.sensorCam, cam, SENSOR_SMOOTHING) : cam;
    this.requestRender();
  }

  // The user points the phone at a known star; make the view agree with it by
  // adjusting the declination (azimuth offset) setting.
  // Returns {declination, delta}, {error}, or null if not in sensor mode yet.
  alignToStar(name) {
    if (this.mode !== 'sensor' || !this.sensorCam) return null;
    const i = this.stars.findIndex((s) => s.name === name);
    if (i < 0) return { error: 'unknown' };
    const star = [this.vectors[i * 3], this.vectors[i * 3 + 1], this.vectors[i * 3 + 2]];
    if (star[2] < 0.05) return { error: 'below-horizon' };
    const f = this.camera().f;
    if (Math.abs(f[2]) > Math.sin(ALIGN_MAX_ALT / DEG)) return { error: 'too-high' };

    const delta = wrap180(azimuthOf(star) - azimuthOf(f));
    const declination = wrap180(getDeclination(this.lat, this.lon, this.now()) + delta);
    setManualDeclination(declination);
    this.render();
    return { declination, delta };
  }

  drawStars(cam, scale, cx, cy, w, h) {
    const { ctx, vectors, stars } = this;
    ctx.fillStyle = this.colors.star;
    for (let i = 0; i < stars.length; i++) {
      const v = [vectors[i * 3], vectors[i * 3 + 1], vectors[i * 3 + 2]];
      const p = project(cam, v, scale);
      if (!p) continue;
      const x = cx + p.x, y = cy + p.y;
      if (x < -10 || x > w + 10 || y < -10 || y > h + 10) continue;

      const mag = stars[i].mag;
      const radius = Math.max(0.6, 0.5 + (MAG_FAINTEST - mag) * 0.45);
      const brightness = Math.min(1, 0.35 + (MAG_FAINTEST - mag) * 0.12);
      ctx.globalAlpha = v[2] < 0 ? brightness * 0.35 : brightness; // dim below the horizon
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawHorizon(cam, scale, cx, cy) {
    const { ctx, colors } = this;
    ctx.strokeStyle = colors.label;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    let pen = false;
    for (let az = 0; az <= 360; az += 2) {
      const p = project(cam, altAzToVector(0, az), scale);
      if (!p) { pen = false; continue; }
      if (pen) ctx.lineTo(cx + p.x, cy + p.y); else ctx.moveTo(cx + p.x, cy + p.y);
      pen = true;
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = colors.accent;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([label, az]) => {
      const p = project(cam, altAzToVector(0, az), scale);
      if (p) ctx.fillText(label, cx + p.x, cy + p.y - 12);
    });
  }

  // --- Touch / mouse: drag to look around, pinch or wheel to zoom ---
  bindEvents() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    c.addEventListener('pointermove', (e) => {
      const prev = this.pointers.get(e.pointerId);
      if (!prev) return;
      const oldDist = this.pinchDistance();
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) {
        if (this.mode === 'touch') this.drag(e.clientX - prev.x, e.clientY - prev.y);
      } else if (this.pointers.size === 2) {
        this.zoomBy(oldDist / this.pinchDistance());
      }
    });
    const end = (e) => this.pointers.delete(e.pointerId);
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(Math.exp(e.deltaY * 0.001));
    }, { passive: false });
  }

  pinchDistance() {
    const [a, b] = [...this.pointers.values()];
    return b ? Math.hypot(a.x - b.x, a.y - b.y) || 1 : 1;
  }

  // Dragging moves the sky with the finger. Near the centre one pixel is
  // about 1/scale radians (stereographic).
  drag(dx, dy) {
    const scale = pixelScale(Math.min(this.canvas.clientWidth, this.canvas.clientHeight), this.fov);
    const degPerPx = 180 / Math.PI / scale;
    this.az = (((this.az - dx * degPerPx) % 360) + 360) % 360;
    this.alt = Math.max(-90, Math.min(90, this.alt + dy * degPerPx));
    this.render();
  }

  zoomBy(factor) {
    this.fov = Math.max(FOV_MIN, Math.min(FOV_MAX, this.fov * factor));
    this.render();
  }
}

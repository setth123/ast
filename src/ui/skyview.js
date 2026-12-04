import { julianDate, equatorialToHorizontal } from '../astro/astro.js';
import { getDeclination, setManualDeclination } from '../astro/declination.js';
import { solarSystemBodies, topocentricMoonAltitude } from '../astro/planets.js';
import { applyDeclination, smoothCamera } from '../sensors/orientation.js';
import { labelMagLimit, tryPlace } from './labels.js';
import { altAzToVector, makeCamera, pixelScale, project } from './projection.js';
import { DEFAULT_INSETS, separationDeg, targetIndicator } from './target.js';
import { createAimDetector } from './aim.js';
import { isActive } from '../astro/meteors.js';
import { lookAt, observe } from '../sat/observe.js';
import { ageState } from '../sat/tracked.js';
import { MW_CELL, fillMilkyWay, horizontalToEquatorial, parseColor } from './milkyway.js';
import { TAP_RADIUS_MAX, isTap, pickCandidate } from './pick.js';
import { alignButtonVisible, checkAlignment, rankAlignCandidates } from './align.js';

const FOV_MIN = 10;
const FOV_MAX = 120;
const MAG_FAINTEST = 6;
const RADIANT_R = 9; // radius of the six-spoked radiant mark, px
const SAT_R = 7; // half the diagonal of the diamond that marks a satellite, px
const SAT_PATH_S = 300; // the path drawn for a satellite that is the target runs this many seconds either side of now
const SAT_PATH_STEP_S = 10;
const RECOMPUTE_MS = 10000; // the sky turns 15 deg/hour; 10 s is ~0.04 deg
const SENSOR_SMOOTHING = 0.25; // 0..1, higher = follows the sensor faster

const DEG = 180 / Math.PI;
const azimuthOf = (v) => Math.atan2(v[0], v[1]) * DEG;
const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180;

export class SkyView {
  constructor(canvas, catalog, { lat, lon, date, az = 180, alt = 35, fov = 90, insets }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = catalog.stars;
    this.constellations = catalog.constellations;
    this.messier = catalog.messier || [];
    this.meteors = catalog.meteors || []; // meteor showers: their radiants are targets, and are drawn while the shower is active
    this.target = null; // {ref: {kind, index}, label}: the object being searched for
    // Screen margins to keep clear of buttons; asked for at every draw as the UI can change.
    this.insets = insets || (() => DEFAULT_INSETS);
    this.showLabels = true;
    this.showLines = true;
    this.showMilkyWay = true;
    this.satellites = []; // [{name, id, el, sat, stdMag} | null], in the order of SATELLITES (src/sat/tracked.js)
    this.showSatellites = true;
    this.satFrame = null; // the satellites' positions, remembered for a few milliseconds
    this.milkyWay = null; // the baked grid once loaded (see milkyway.js); nothing is drawn until then
    this.mwCanvas = null; // small off-screen canvas the glow is drawn on, then scaled up
    this.aim = createAimDetector(); // fires once when the phone swings onto the target
    this.onAimed = null; // callback for that moment (the haptic tick)
    this.onTap = null; // callback(pick | null) for a tap on the map: pick is {ref, label, mag}
    this.tap = null; // the touch that might turn out to be a tap
    this.lat = lat;
    this.lon = lon;
    this.fixedDate = date || null; // null = follow the clock
    this.timeOffsetMs = 0; // time travel: how far the displayed sky is from "now"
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
    // A satellite crosses the sky in minutes: while one is up, redraw every second even if nothing else moves.
    setInterval(() => { if (this.satellitesUp()) this.render(); }, 1000);
  }

  refreshColors() {
    const s = getComputedStyle(document.documentElement);
    const get = (n) => s.getPropertyValue(n).trim();
    this.colors = {
      bg: get('--sky-bg'), star: get('--star'), label: get('--label'), accent: get('--accent'),
      line: get('--constellation-line'),
    };
    this.labelRgb = parseColor(this.colors.label); // the glow is drawn in the label colour, so red mode keeps it red
  }

  setLabels(on) {
    this.showLabels = on;
    this.render();
  }

  // The orbits (or null/[] for none). Drawn, searched and targeted only while the switch is on.
  setSatellites(list) {
    this.satellites = list || [];
    this.satFrame = null;
    this.render();
  }

  setShowSatellites(on) {
    this.showSatellites = on;
    this.satFrame = null;
    this.render();
  }

  satelliteTracked(index) {
    return this.showSatellites ? this.satellites[index] ?? null : null;
  }

  // Where every satellite is at the displayed moment: [{alt, az, range, lit, mag, days, state} | {stale: true, days} | null].
  // Remembered for 50 ms: one frame asks several times.
  satStates() {
    const ms = this.now().getTime(), key = `${Math.floor(ms / 50)}:${this.lat}:${this.lon}`;
    if (this.satFrame && this.satFrame.key === key) return this.satFrame.states;
    const states = this.satellites.map((t) => {
      if (!t || !this.showSatellites) return null;
      const age = ageState(t.el, ms);
      if (age.state === 'stale') return { stale: true, days: age.days, state: 'stale' };
      const s = observe(t.sat, t.el, ms, this.lat, this.lon, t.stdMag);
      return s ? { alt: s.alt, az: s.az, range: s.range, lit: s.lit, mag: s.mag, days: age.days, state: age.state } : null;
    });
    this.satFrame = { key, states };
    return states;
  }

  satelliteState(index) {
    return this.satStates()[index] ?? null;
  }

  satellitesUp() {
    return this.satStates().some((s) => s && !s.stale && s.alt >= 0);
  }

  setMilkyWay(on) {
    this.showMilkyWay = on;
    this.render();
  }

  setMilkyWayGrid(grid) {
    this.milkyWay = grid;
    this.render();
  }

  setLines(on) {
    this.showLines = on;
    this.render();
  }

  // Star and constellation positions in the horizontal frame; only changes
  // with time/location.
  recompute() {
    const jd = julianDate(this.now());
    const toVector = (ra, dec) => {
      const { alt, az } = equatorialToHorizontal(ra, dec, this.lat, this.lon, jd);
      return altAzToVector(alt, az);
    };
    this.stars.forEach((s, i) => this.vectors.set(toVector(s.ra, s.dec), i * 3));
    // Sun, Moon, planets (positions of date). The Moon is nudged down by parallax.
    this.bodies = solarSystemBodies(jd).map((b) => {
      const h = equatorialToHorizontal(b.ra, b.dec, this.lat, this.lon, jd);
      const alt = b.id === 'moon' ? topocentricMoonAltitude(h.alt, b.dist) : h.alt;
      return { ...b, vector: altAzToVector(alt, h.az) };
    });
    this.messierVectors = this.messier.map((m) => toVector(m.ra, m.dec));
    this.meteorVectors = this.meteors.map((m) => toVector(m.ra, m.dec));
    this.mwMatrix = horizontalToEquatorial(this.lat, this.lon, jd);
    this.conData = this.constellations.map((c) => ({
      name: c.name,
      center: toVector(c.center[0], c.center[1]),
      segments: c.lines.map((line) => line.map(([ra, dec]) => toVector(ra, dec))),
    }));
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.render();
  }

  // The moment being displayed: the clock (or the fixed URL time) plus any time-travel offset.
  now() {
    return new Date((this.fixedDate ? this.fixedDate.getTime() : Date.now()) + this.timeOffsetMs);
  }

  // Show the sky `ms` milliseconds after (or before) now. 0 = the real sky.
  setTimeOffset(ms) {
    this.timeOffsetMs = ms;
    this.aim.reset();
    this.recompute();
    this.render();
  }

  setLocation(lat, lon) {
    this.lat = lat;
    this.lon = lon;
    this.recompute();
    this.render();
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

    if (this.showMilkyWay && this.milkyWay) this.drawMilkyWay(cam, scale, w, h);
    if (this.showLines) this.drawConstellationLines(cam, scale, cx, cy);
    this.drawStars(cam, scale, cx, cy, w, h);
    this.drawBodies(cam, scale, cx, cy);
    this.drawRadiants(cam, scale, cx, cy, w, h);
    this.drawSatellites(cam, scale, cx, cy, w, h);
    this.drawHorizon(cam, scale, cx, cy);
    if (this.showLabels) this.drawLabels(cam, scale, cx, cy, w, h);
    this.drawTarget(cam, scale, w, h);
    if (this.mode === 'sensor') this.drawCrosshair(cx, cy);
  }

  // Radiants of the showers that are active at the displayed moment: a six-spoked mark and the name.
  // (The radiant of the shower being searched for is also circled by drawTarget, which writes its name.)
  drawRadiants(cam, scale, cx, cy, w, h) {
    const { ctx, colors } = this;
    const ms = this.now().getTime();
    ctx.strokeStyle = colors.accent;
    ctx.fillStyle = colors.accent;
    ctx.lineWidth = 1.5;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    this.meteors.forEach((m, i) => {
      if (!isActive(m, ms)) return;
      const v = this.meteorVectors[i];
      const p = project(cam, v, scale);
      if (!p) return;
      const x = cx + p.x, y = cy + p.y;
      if (x < -20 || x > w + 20 || y < -20 || y > h + 20) return;
      ctx.globalAlpha = v[2] < 0 ? 0.35 : 1; // dim below the horizon, like the stars
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        ctx.moveTo(x - Math.cos(a) * RADIANT_R, y - Math.sin(a) * RADIANT_R);
        ctx.lineTo(x + Math.cos(a) * RADIANT_R, y + Math.sin(a) * RADIANT_R);
      }
      ctx.stroke();
      if (!(this.target && this.target.ref.kind === 'meteor' && this.target.ref.index === i)) ctx.fillText(m.name, x + RADIANT_R + 5, y);
    });
    ctx.globalAlpha = 1;
  }

  // Satellites above the horizon: a diamond and the name (dim while in the Earth's shadow). The one that is the target also gets
  // its path for the next and the last few minutes, dashed, drawn under the diamond.
  drawSatellites(cam, scale, cx, cy, w, h) {
    const { ctx, colors } = this;
    const states = this.satStates();
    const target = this.target && this.target.ref.kind === 'sat' ? this.target.ref.index : -1;
    const ms = this.now().getTime();
    if (target >= 0 && states[target] && !states[target].stale) {
      const t = this.satellites[target];
      ctx.strokeStyle = colors.label;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      let pen = false;
      for (let s = -SAT_PATH_S; s <= SAT_PATH_S; s += SAT_PATH_STEP_S) {
        const look = lookAt(t.sat, t.el, ms + s * 1000, this.lat, this.lon);
        const p = look && look.alt >= 0 ? project(cam, altAzToVector(look.alt, look.az), scale) : null;
        if (!p) { pen = false; continue; }
        if (pen) ctx.lineTo(cx + p.x, cy + p.y); else ctx.moveTo(cx + p.x, cy + p.y);
        pen = true;
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = colors.accent;
    ctx.fillStyle = colors.accent;
    ctx.lineWidth = 1.5;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    states.forEach((s, i) => {
      if (!s || s.stale || s.alt < 0) return;
      const p = project(cam, altAzToVector(s.alt, s.az), scale);
      if (!p) return;
      const x = cx + p.x, y = cy + p.y;
      if (x < -20 || x > w + 20 || y < -20 || y > h + 20) return;
      ctx.globalAlpha = s.lit ? 1 : 0.35;
      ctx.beginPath();
      ctx.moveTo(x, y - SAT_R); ctx.lineTo(x + SAT_R, y); ctx.lineTo(x, y + SAT_R); ctx.lineTo(x - SAT_R, y); ctx.closePath();
      ctx.stroke();
      if (i !== target) ctx.fillText(this.satellites[i].name, x + SAT_R + 5, y);
    });
    ctx.globalAlpha = 1;
  }

  // The Milky Way: sampled on a coarse grid of cells, drawn small and scaled up (smoothing hides the cells).
  drawMilkyWay(cam, scale, w, h) {
    const gw = Math.ceil(w / MW_CELL), gh = Math.ceil(h / MW_CELL);
    if (!this.mwCanvas) this.mwCanvas = document.createElement('canvas');
    const c = this.mwCanvas;
    if (c.width !== gw || c.height !== gh) { c.width = gw; c.height = gh; this.mwImage = this.mwCanvas.getContext('2d').createImageData(gw, gh); }
    fillMilkyWay(this.mwImage.data, gw, gh, MW_CELL, this.milkyWay, cam, scale, w, h, this.mwMatrix, this.labelRgb);
    c.getContext('2d').putImageData(this.mwImage, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
    this.ctx.drawImage(c, 0, 0, gw * MW_CELL, gh * MW_CELL);
  }

  // --- Search target: a ring on the object when it is on screen, otherwise an arrow
  // on the edge pointing the way to turn, with the angle still to go. ---
  // center: false keeps the view where it is (a tap on the map must not move the sky under the finger).
  setTarget(ref, label, { center = true } = {}) {
    this.target = { ref, label };
    this.aim.reset();
    if (this.mode === 'touch' && center) this.lookAt(this.targetVector()); // sensor mode: the arrow guides you
    else this.render();
  }

  clearTarget() {
    this.target = null;
    this.aim.reset();
    this.render();
  }

  // Current direction (unit vector) of anything the search can find, by its ref. It moves
  // for the Moon and planets, and for everything with time.
  vectorOf({ kind, index }) {
    if (kind === 'star') return [this.vectors[index * 3], this.vectors[index * 3 + 1], this.vectors[index * 3 + 2]];
    if (kind === 'constellation') return this.conData[index].center;
    if (kind === 'body') return this.bodies[index].vector;
    if (kind === 'messier') return this.messierVectors[index];
    if (kind === 'meteor') return this.meteorVectors[index];
    if (kind === 'sat') { const s = this.satStates()[index]; return s && !s.stale ? altAzToVector(s.alt, s.az) : null; }
    return null;
  }

  // Altitude in degrees (negative = below the horizon), or null if the ref is unknown.
  altitudeOf(ref) {
    const v = this.vectorOf(ref);
    return v ? Math.asin(Math.max(-1, Math.min(1, v[2]))) * DEG : null;
  }

  targetVector() {
    return this.target ? this.vectorOf(this.target.ref) : null;
  }

  // For the UI: where the target is right now, or null if there is none.
  targetInfo() {
    const v = this.targetVector();
    if (!v && this.target && this.target.ref.kind === 'sat') {
      // an orbit too far from its epoch has no position, but the target stays: the chip says why
      const s = this.satelliteState(this.target.ref.index);
      return s && s.stale ? { label: this.target.label, stale: true, altitude: null, azimuth: null, belowHorizon: false } : null;
    }
    if (!v) return null;
    const altitude = Math.asin(Math.max(-1, Math.min(1, v[2]))) * DEG;
    return { label: this.target.label, altitude, azimuth: (azimuthOf(v) + 360) % 360, belowHorizon: altitude < 0 };
  }

  // Drag mode only: turn the view to face a direction.
  lookAt(v) {
    this.az = (azimuthOf(v) + 360) % 360;
    this.alt = Math.asin(Math.max(-1, Math.min(1, v[2]))) * DEG;
    this.render();
  }

  // Where the target's ring and name go. {ind} only (no ring) when it is off screen and
  // an arrow is used instead; null when there is no target.
  targetMarker(cam, scale, w, h) {
    const v = this.targetVector();
    if (!v) return null;
    const ind = targetIndicator(cam, v, scale, w, h, this.insets());
    if (!ind.visible) return { ind };
    const { ctx } = this;
    const body = this.target.ref.kind === 'body' ? this.bodies[this.target.ref.index] : null;
    const r = body ? this.bodyRadius(body, scale) + 8 : 14;
    ctx.font = '600 12px system-ui, sans-serif';
    const width = ctx.measureText(this.target.label).width;
    // Name to the right of the ring; else to the left; else (a long name near the middle of a
    // narrow screen) centred under it, kept on screen.
    let textX = ind.x + r + 6, textY = ind.y;
    if (textX + width > w - 8) {
      textX = ind.x - r - 6 - width;
      if (textX < 8) {
        textX = Math.max(8, Math.min(w - 8 - width, ind.x - width / 2));
        textY = ind.y + r + 14;
      }
    }
    return { ind, r, width, textX, textY };
  }

  drawTarget(cam, scale, w, h) {
    const marker = this.targetMarker(cam, scale, w, h);
    if (!marker) return;
    const { ctx, colors } = this;
    const { ind } = marker;
    ctx.strokeStyle = colors.accent;
    ctx.fillStyle = colors.accent;
    ctx.lineWidth = 1.5;
    ctx.textBaseline = 'middle';
    ctx.font = '600 12px system-ui, sans-serif';

    if (ind.visible) {
      ctx.beginPath();
      ctx.arc(ind.x, ind.y, marker.r, 0, Math.PI * 2);
      ctx.stroke();

      // Name beside the ring, on a dark backing so it stays readable over stars.
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = colors.bg;
      ctx.fillRect(marker.textX - 3, marker.textY - 9, marker.width + 6, 18);
      ctx.globalAlpha = 1;
      ctx.fillStyle = colors.accent;
      ctx.textAlign = 'left';
      ctx.fillText(this.target.label, marker.textX, marker.textY);
      return;
    }

    // Arrow: tip forward, base behind, then the angle left to turn just inside it.
    const c = Math.cos(ind.angle), s = Math.sin(ind.angle);
    const bx = ind.x - c * 7, by = ind.y - s * 7;
    ctx.beginPath();
    ctx.moveTo(ind.x + c * 9, ind.y + s * 9);
    ctx.lineTo(bx - s * 7, by + c * 7);
    ctx.lineTo(bx + s * 7, by - c * 7);
    ctx.closePath();
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(ind.separation)}°`, ind.x - c * 24, ind.y - s * 24);
  }

  // Lines below the horizon are dimmed, like the stars.
  drawConstellationLines(cam, scale, cx, cy) {
    const { ctx } = this;
    const above = new Path2D(), below = new Path2D();
    for (const c of this.conData) {
      for (const line of c.segments) {
        let prev = null, prevV = null;
        for (const v of line) {
          const p = project(cam, v, scale);
          if (p && prev) {
            const path = (v[2] + prevV[2]) / 2 < 0 ? below : above;
            path.moveTo(cx + prev.x, cy + prev.y);
            path.lineTo(cx + p.x, cy + p.y);
          }
          prev = p; prevV = v;
        }
      }
    }
    ctx.strokeStyle = this.colors.line;
    ctx.lineWidth = 1;
    ctx.stroke(above);
    ctx.globalAlpha = 0.35;
    ctx.stroke(below);
    ctx.globalAlpha = 1;
  }

  // Star names first (brightest win collisions), then constellation names.
  drawLabels(cam, scale, cx, cy, w, h) {
    const { ctx, colors, stars, vectors } = this;
    const placed = [];
    const inside = (x, y) => x > 8 && x < w - 8 && y > 8 && y < h - 8;
    // The search target gets its own highlighted label (see drawTarget); skip the plain one.
    const t = this.target && this.target.ref;
    const isTarget = (kind, index) => Boolean(t) && t.kind === kind && t.index === index;
    const marker = this.targetMarker(cam, scale, w, h); // keep other labels off the ring and its name
    if (marker && marker.ind.visible) {
      tryPlace(placed, { x: marker.ind.x - marker.r, y: marker.ind.y - marker.r, w: 2 * marker.r, h: 2 * marker.r });
      tryPlace(placed, { x: marker.textX - 3, y: marker.textY - 9, w: marker.width + 6, h: 18 });
    }
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colors.label;

    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    for (let bi = 0; bi < this.bodies.length; bi++) { // Sun, Moon and planets first: they win collisions
      const b = this.bodies[bi];
      if (b.vector[2] < 0 || isTarget('body', bi)) continue;
      const p = project(cam, b.vector, scale);
      if (!p) continue;
      const x = cx + p.x + this.bodyRadius(b, scale) + 6, y = cy + p.y;
      if (!inside(x, y)) continue;
      const text = b.id === 'moon' ? `${b.name} ${Math.round(b.illum * 100)}%` : b.name;
      if (tryPlace(placed, { x, y: y - 7, w: ctx.measureText(text).width, h: 14 })) ctx.fillText(text, x, y);
    }
    const limit = labelMagLimit(this.fov);
    for (let i = 0; i < stars.length && stars[i].mag <= limit; i++) {
      if (!stars[i].name || vectors[i * 3 + 2] < 0 || isTarget('star', i)) continue;
      const p = project(cam, [vectors[i * 3], vectors[i * 3 + 1], vectors[i * 3 + 2]], scale);
      if (!p) continue;
      const x = cx + p.x + 8, y = cy + p.y;
      if (!inside(x, y)) continue;
      const width = ctx.measureText(stars[i].name).width;
      if (tryPlace(placed, { x, y: y - 7, w: width, h: 14 })) ctx.fillText(stars[i].name, x, y);
    }

    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    for (let ci = 0; ci < this.conData.length; ci++) {
      const c = this.conData[ci];
      if (c.center[2] < 0.02 || isTarget('constellation', ci)) continue;
      const p = project(cam, c.center, scale);
      if (!p) continue;
      const x = cx + p.x, y = cy + p.y;
      if (!inside(x, y)) continue;
      const text = c.name.toUpperCase();
      const width = ctx.measureText(text).width;
      if (tryPlace(placed, { x: x - width / 2, y: y - 8, w: width, h: 16 })) ctx.fillText(text, x, y);
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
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
    this.aim.reset();
    this.render();
  }

  setSensorCamera(cam) {
    this.sensorCam = this.sensorCam ? smoothCamera(this.sensorCam, cam, SENSOR_SMOOTHING) : cam;
    this.requestRender();
    this.checkAim();
  }

  // Tell the aim detector how far the phone is from the target (only when that means something: sensor
  // mode, real time, a target above the horizon); it calls onAimed() on the moment of arrival.
  checkAim() {
    const v = this.targetVector();
    if (!v || this.mode !== 'sensor' || !this.sensorCam || this.timeOffsetMs !== 0 || v[2] < 0) {
      this.aim.reset();
      return;
    }
    if (this.aim.update(separationDeg(this.camera(), v)) && this.onAimed) this.onAimed();
  }

  // The user points the phone at the current target; make the view agree with it by adjusting the
  // declination (azimuth offset) setting. Returns {declination, delta, label} or {error}:
  // 'no-target' | 'no-sensor' | 'time-shifted' | 'below-horizon' | 'too-high' | 'altitude-mismatch'.
  alignToTarget() {
    if (!this.target || this.target.ref.kind === 'meteor' || this.target.ref.kind === 'sat') return { error: 'no-target' }; // a radiant is a point in the sky, a satellite too fast: nothing to aim at
    if (this.mode !== 'sensor' || !this.sensorCam) return { error: 'no-sensor' };
    // The sky on screen is not the real one while time-travelling: aligning now would skew the compass.
    if (this.timeOffsetMs !== 0) return { error: 'time-shifted' };
    const check = checkAlignment(this.camera().f, this.targetVector());
    if (check.error) return check;
    const declination = wrap180(getDeclination(this.lat, this.lon, this.now()) + check.delta);
    setManualDeclination(declination);
    this.render();
    return { declination, delta: check.delta, label: this.target.label };
  }

  // Should the chip offer its "Căn" button right now?
  alignAvailable() {
    const info = this.targetInfo();
    return alignButtonVisible({ sensorOn: this.mode === 'sensor', timeOffsetMs: this.timeOffsetMs, targetAlt: info ? info.altitude : null });
  }

  // Named stars bright enough to align on, plus Polaris (dimmer, but fixed in the north).
  alignStarIndexes() {
    this.alignStars ??= this.stars.flatMap((s, i) => (s.name && (s.mag <= 1.6 || s.name === 'Polaris') ? [i] : []));
    return this.alignStars;
  }

  // Good things to point the phone at right now: [{ref, label, mag, alt, az, isMoon?}].
  alignmentCandidates() {
    const sunIndex = this.bodies.findIndex((b) => b.id === 'sun');
    const items = [];
    const add = (ref, label, mag, extra) => {
      const v = this.vectorOf(ref);
      items.push({ ref, label, mag, alt: Math.asin(Math.max(-1, Math.min(1, v[2]))) * DEG, az: (azimuthOf(v) + 360) % 360, ...extra });
    };
    this.bodies.forEach((b, index) => {
      if (b.id === 'sun') return; // never point at the Sun
      add({ kind: 'body', index }, b.name, b.id === 'moon' ? -12.7 : b.mag, { isMoon: b.id === 'moon', isPlanet: b.id !== 'moon' });
    });
    for (const index of this.alignStarIndexes()) add({ kind: 'star', index }, this.stars[index].name, this.stars[index].mag, { isPolaris: this.stars[index].name === 'Polaris' });
    return rankAlignCandidates(items, this.altitudeOf({ kind: 'body', index: sunIndex }));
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

  // On-screen radius of a Sun/Moon/planet marker. The Sun and Moon are about
  // half a degree wide, but never drawn smaller than a tappable-looking dot.
  bodyRadius(b, scale) {
    const pxPerDeg = (scale * Math.PI) / 180;
    if (b.id === 'sun') return Math.max(6, 0.27 * pxPerDeg);
    if (b.id === 'moon') return Math.max(7, 0.26 * pxPerDeg);
    return Math.min(6, Math.max(1.5, 0.5 + (MAG_FAINTEST - b.mag) * 0.45));
  }

  drawBodies(cam, scale, cx, cy) {
    const { ctx, colors } = this;
    for (const b of this.bodies) {
      const p = project(cam, b.vector, scale);
      if (!p) continue;
      const x = cx + p.x, y = cy + p.y;
      const r = this.bodyRadius(b, scale);
      ctx.globalAlpha = b.vector[2] < 0 ? 0.35 : 1; // dim below the horizon
      if (b.id === 'moon') {
        this.drawMoon(cam, scale, p, x, y, r, b);
      } else {
        ctx.fillStyle = colors.accent;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        if (b.id === 'sun') {
          ctx.strokeStyle = colors.accent;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, r + 3, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // Moon disc with its phase. The lit side faces the Sun, found by stepping a
  // little way from the Moon towards the Sun along the sky and projecting that.
  drawMoon(cam, scale, p, x, y, r, moon) {
    const { ctx, colors } = this;
    const m = moon.vector, s = this.bodies[0].vector;
    const along = m[0] * s[0] + m[1] * s[1] + m[2] * s[2];
    const t = [s[0] - along * m[0], s[1] - along * m[1], s[2] - along * m[2]];
    const tn = Math.hypot(...t) || 1;
    const q = [m[0] + (0.02 * t[0]) / tn, m[1] + (0.02 * t[1]) / tn, m[2] + (0.02 * t[2]) / tn];
    const pq = project(cam, q, scale);
    const angle = pq ? Math.atan2(pq.y - p.y, pq.x - p.x) : 0;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle); // local +x now points towards the Sun
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = colors.bg; // hides stars behind the dark side
    ctx.fill();
    ctx.strokeStyle = colors.label;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Lit part: right half-disc plus (gibbous) or minus (crescent) a half-ellipse.
    const k = moon.illum;
    const rx = r * Math.abs(2 * k - 1);
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    if (k > 0.5) ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, (3 * Math.PI) / 2, false);
    else ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, -Math.PI / 2, true);
    ctx.closePath();
    ctx.fillStyle = colors.star;
    ctx.fill();
    ctx.restore();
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

  // The star or planet under a tap at (x, y) canvas pixels, or null. Messier objects are not drawn, so they
  // cannot be tapped; they are reached by search.
  pickAt(x, y) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const scale = pixelScale(Math.min(w, h), this.fov);
    const cam = this.camera();
    const cx = w / 2, cy = h / 2;
    const candidates = [];
    const add = (ref, label, v, mag) => {
      const p = project(cam, v, scale);
      if (!p) return;
      const sx = cx + p.x, sy = cy + p.y;
      if (Math.abs(sx - x) > TAP_RADIUS_MAX || Math.abs(sy - y) > TAP_RADIUS_MAX) return;
      candidates.push({ ref, label, x: sx, y: sy, mag });
    };
    this.stars.forEach((s, i) => add({ kind: 'star', index: i }, s.name, this.vectorOf({ kind: 'star', index: i }), s.mag));
    this.bodies.forEach((b, i) => add({ kind: 'body', index: i }, b.name, b.vector, b.mag ?? -12.7)); // the Moon has no magnitude here
    return pickCandidate(candidates, x, y);
  }

  // --- Touch / mouse: drag to look around, pinch or wheel to zoom, tap to pick ---
  bindEvents() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      // A second finger means a pinch: this touch is no longer a tap.
      this.tap = this.pointers.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: 0 } : null;
    });
    c.addEventListener('pointermove', (e) => {
      const prev = this.pointers.get(e.pointerId);
      if (!prev) return;
      if (this.tap && this.tap.id === e.pointerId) this.tap.moved = Math.max(this.tap.moved, Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y));
      const oldDist = this.pinchDistance();
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) {
        if (this.mode === 'touch') this.drag(e.clientX - prev.x, e.clientY - prev.y);
      } else if (this.pointers.size === 2) {
        this.zoomBy(oldDist / this.pinchDistance());
      }
    });
    const end = (e) => this.pointers.delete(e.pointerId);
    c.addEventListener('pointerup', (e) => {
      const tap = this.tap;
      const wasTap = tap && tap.id === e.pointerId && isTap({ moved: tap.moved, ms: e.timeStamp - tap.t, pointers: this.pointers.size });
      this.tap = null;
      end(e);
      if (wasTap && this.onTap) {
        const rect = c.getBoundingClientRect();
        this.onTap(this.pickAt(e.clientX - rect.left, e.clientY - rect.top));
      }
    });
    c.addEventListener('pointercancel', (e) => { this.tap = null; end(e); });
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

import { loadCatalog } from './data/catalog.js';
import { getDeclination, setManualDeclination } from './astro/declination.js';
import { startOrientation } from './sensors/orientation.js';
import { SkyView } from './ui/skyview.js';

// Temporary until Step 6 (geolocation): Hanoi. Optional URL overrides, handy
// for comparing against Stellarium: ?lat=..&lon=..&t=2026-11-26T14:00:00Z&az=..&alt=..&fov=..
const q = new URLSearchParams(location.search);
const num = (key, fallback) => (q.has(key) ? parseFloat(q.get(key)) : fallback);
const lat = num('lat', 21.03);
const lon = num('lon', 105.85);

const canvas = document.getElementById('sky');
const catalog = await loadCatalog();
const view = new SkyView(canvas, catalog, {
  lat,
  lon,
  date: q.has('t') ? new Date(q.get('t')) : null,
  az: num('az', 180),
  alt: num('alt', 35),
  fov: num('fov', 90),
});

window.addEventListener('resize', () => view.resize());
view.resize();

// --- Controls ---
const statusEl = document.getElementById('status');
const modeBtn = document.getElementById('btn-mode');
const alignBtn = document.getElementById('btn-align');
const declInput = document.getElementById('decl');

let statusTimer;
function say(message, ms = 5000) {
  statusEl.textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { statusEl.textContent = ''; }, ms);
}

const showDeclination = () => {
  declInput.value = +getDeclination(lat, lon, view.now()).toFixed(1);
};
showDeclination();
declInput.addEventListener('change', () => {
  setManualDeclination(parseFloat(declInput.value) || 0);
  view.render();
});

let stopSensor = null;
function setSensor(on) {
  if (on === Boolean(stopSensor)) return;
  if (on) {
    view.useSensor(true);
    stopSensor = startOrientation(
      (cam) => view.setSensorCamera(cam),
      (message) => { setSensor(false); say(message, 8000); }
    );
    say('Vẽ số 8 bằng điện thoại để hiệu chuẩn la bàn', 6000);
  } else {
    stopSensor();
    stopSensor = null;
    view.useSensor(false);
  }
  modeBtn.setAttribute('aria-pressed', String(on));
}
modeBtn.addEventListener('click', () => setSensor(!stopSensor));
setSensor(true); // sensor first; falls back to drag mode if no data arrives

alignBtn.addEventListener('click', () => {
  const result = view.alignToStar('Polaris');
  if (!result) return say('Bật chế độ cảm biến trước khi căn chỉnh.');
  if (result.error === 'below-horizon') return say('Sao Bắc Đẩu đang dưới đường chân trời ở vị trí này.');
  if (result.error === 'too-high') return say('Hạ điện thoại xuống gần phương ngang rồi căn lại.');
  showDeclination();
  say(`Đã căn theo Polaris: lệch ${result.declination.toFixed(1)}° (đổi ${result.delta.toFixed(1)}°)`);
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}

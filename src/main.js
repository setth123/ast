import { loadCatalog } from './data/catalog.js';
import { getDeclination, setManualDeclination } from './astro/declination.js';
import { startOrientation } from './sensors/orientation.js';
import {
  DEFAULT_LOCATION, validateLatLon, formatLocation, loadSavedLocation, saveLocation, getGpsPosition,
} from './location/location.js';
import { buildIndex, search } from './search/search.js';
import { describeEntry, describeEvents, describeTarget } from './search/describe.js';
import { bodyEvents } from './astro/events.js';
import { moonIsWaxing, nightSummary } from './astro/night.js';
import { bodyCard, messierCard, meteorCard, starCard } from './ui/cards.js';
import { tonightModel } from './ui/tonight.js';
import { MAX_OFFSET_MIN, clampDays, composeOffset, formatOffset, splitOffset } from './ui/timeshift.js';
import { activeShowers, moonAtPeak, peaksBetween } from './astro/meteors.js';
import { skyEvents } from './astro/sky-events.js';
import { describeActiveShower, eventRows, nearestPeak } from './ui/events-list.js';
import { loadFlag, saveFlag } from './ui/prefs.js';
import { formatMag } from './search/describe.js';
import { SkyView } from './ui/skyview.js';
import { loadMilkyWay } from './ui/milkyway.js';

// Optional URL overrides, handy for comparing against Stellarium:
// ?lat=..&lon=..&t=2026-11-26T14:00:00Z&az=..&alt=..&fov=..
const q = new URLSearchParams(location.search);
const num = (key, fallback) => (q.has(key) ? parseFloat(q.get(key)) : fallback);

// Start location: URL override > saved location (GPS or manual) > default (Hanoi).
const urlOverride = q.has('lat') && q.has('lon') && validateLatLon(num('lat'), num('lon'));
const saved = loadSavedLocation();
const start = urlOverride ? { lat: num('lat'), lon: num('lon') } : saved || DEFAULT_LOCATION;

// Margins the target arrow must stay inside, measured from where the buttons really are
// (the left column of corner buttons, and the bottom area, which grows when the chip shows).
// The arrow's tip reaches 9px past its anchor, so keep 18px clear of the controls.
const ARROW_CLEARANCE = 18;
function uiInsets() {
  const searchBox = document.getElementById('btn-search').getBoundingClientRect();
  const tonightBox = document.getElementById('btn-tonight').getBoundingClientRect();
  const bottomBox = document.getElementById('bottom').getBoundingClientRect();
  return {
    left: 28,
    right: 28,
    top: Math.ceil(Math.max(searchBox.bottom, tonightBox.bottom)) + ARROW_CLEARANCE,
    bottom: Math.ceil(window.innerHeight - bottomBox.top) + ARROW_CLEARANCE,
  };
}

const canvas = document.getElementById('sky');
const catalog = await loadCatalog();
const view = new SkyView(canvas, catalog, {
  insets: uiInsets,
  lat: start.lat,
  lon: start.lon,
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
  declInput.value = +getDeclination(view.lat, view.lon, view.now()).toFixed(1);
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
  if (view.target) updateChip(); // the chip's "Căn" button only exists in sensor mode
}
modeBtn.addEventListener('click', () => setSensor(!stopSensor));
setSensor(true); // sensor first; falls back to drag mode if no data arrives

// (The align button and the chip's "Căn" button are wired below, with the search target they work on.)

// Layers: on/off switches, remembered between visits. (The key 'labels' was already used by the old
// "Nhãn" button, so people keep their choice.)
let hapticsOn = true;
const hapticsSupported = 'vibrate' in navigator;
view.onAimed = () => { if (hapticsOn && hapticsSupported) navigator.vibrate(40); };
const layerSwitches = [
  { key: 'labels', id: 'sw-labels', apply: (on) => view.setLabels(on) },
  { key: 'lines', id: 'sw-lines', apply: (on) => view.setLines(on) },
  { key: 'milkyway', id: 'sw-milkyway', apply: (on) => view.setMilkyWay(on) },
  { key: 'haptics', id: 'sw-haptics', apply: (on) => { hapticsOn = on; } },
];
for (const sw of layerSwitches) {
  const el = document.getElementById(sw.id);
  const set = (on) => { el.setAttribute('aria-checked', String(on)); sw.apply(on); };
  set(loadFlag(sw.key, true));
  el.addEventListener('click', () => { const next = el.getAttribute('aria-checked') !== 'true'; set(next); saveFlag(sw.key, next); });
}
if (!hapticsSupported) {
  const el = document.getElementById('sw-haptics');
  el.disabled = true;
  document.getElementById('haptics-note').textContent = 'Trình duyệt này không hỗ trợ rung.';
}
// The glow needs its data file and DecompressionStream; without either the switch says so and stays off.
loadMilkyWay().then((grid) => view.setMilkyWayGrid(grid)).catch(() => {
  const el = document.getElementById('sw-milkyway');
  el.disabled = true;
  document.getElementById('milkyway-note').textContent = 'Không tải được dữ liệu Dải Ngân Hà trên trình duyệt này.';
});
const layersDialog = document.getElementById('layers-dialog');
document.getElementById('btn-layers').addEventListener('click', () => layersDialog.showModal());
document.getElementById('layers-close').addEventListener('click', () => layersDialog.close());

// Red mode keeps the eyes dark-adapted. The saved choice is applied in index.html
// before first paint; this keeps the canvas, button and browser bar in sync.
const redBtn = document.getElementById('btn-red');
function setRed(on) {
  if (on) document.documentElement.dataset.theme = 'red';
  else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]').content = on ? '#000000' : '#05070D';
  redBtn.setAttribute('aria-pressed', String(on));
  view.refreshColors();
  view.render();
  try { localStorage.setItem('red', on ? '1' : '0'); } catch { /* ignore */ }
}
setRed(document.documentElement.dataset.theme === 'red');
redBtn.addEventListener('click', () => setRed(redBtn.getAttribute('aria-pressed') !== 'true'));

// Keep the screen on while observing. The lock is released when the tab is hidden.
async function keepAwake() {
  try { await navigator.wakeLock.request('screen'); } catch { /* unsupported or refused: ignore */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
keepAwake();

const aboutDialog = document.getElementById('about-dialog');
document.getElementById('btn-about').addEventListener('click', () => aboutDialog.showModal());
document.getElementById('about-close').addEventListener('click', () => aboutDialog.close());

// --- Location and time ---
const infoBtn = document.getElementById('info');
const dialog = document.getElementById('loc-dialog');
const latInput = document.getElementById('loc-lat');
const lonInput = document.getElementById('loc-lon');
const locError = document.getElementById('loc-error');

function updateInfo() {
  infoBtn.textContent = formatLocation(view.lat, view.lon);
}
updateInfo();

// --- Clock and time travel ---
const clockBtn = document.getElementById('clock');
const clockTime = document.getElementById('clock-time');
const clockShift = document.getElementById('clock-shift');
const timePanel = document.getElementById('time-panel');
const timeLabel = document.getElementById('time-label');
const timeSlider = document.getElementById('time-slider');
let dayShift = 0; // whole days added by the day buttons; the slider adds -24h..+24h on top

function updateClock() {
  const offsetMin = Math.round(view.timeOffsetMs / 60000);
  const d = view.now();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const date = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  clockTime.textContent = offsetMin === 0 ? time : `${time} ${date}`;
  clockShift.textContent = formatOffset(offsetMin);
  clockBtn.classList.toggle('shifted', offsetMin !== 0);
  timeLabel.textContent = offsetMin === 0 ? 'Đang xem giờ hiện tại' : `Đang xem: ${time} ngày ${date} (${formatOffset(offsetMin)} so với bây giờ)`;
}
updateClock();
setInterval(updateClock, 20000);

function applyTimeOffset() {
  view.setTimeOffset(composeOffset(dayShift, Number(timeSlider.value)) * 60000);
  updateClock();
  if (view.target) updateChip(); // the target's altitude depends on the time
}

// Dragging the slider fires many events a second: redo the sky at most once per frame.
let timeFrame = 0;
timeSlider.addEventListener('input', () => {
  if (timeFrame) return;
  timeFrame = requestAnimationFrame(() => { timeFrame = 0; applyTimeOffset(); });
});
const shiftDays = (n) => () => { dayShift = clampDays(dayShift + n); applyTimeOffset(); };
document.getElementById('time-day-back').addEventListener('click', shiftDays(-1));
document.getElementById('time-day-fwd').addEventListener('click', shiftDays(1));
document.getElementById('time-week-fwd').addEventListener('click', shiftDays(7));
document.getElementById('time-reset').addEventListener('click', () => {
  dayShift = 0;
  timeSlider.value = 0;
  applyTimeOffset();
});
clockBtn.addEventListener('click', () => {
  timePanel.hidden = !timePanel.hidden;
  clockBtn.setAttribute('aria-expanded', String(!timePanel.hidden));
  view.render(); // the bottom area changed size: keep the target arrow clear of it
});

function applyLocation(lat, lon, source) {
  view.setLocation(lat, lon);
  saveLocation(lat, lon, source);
  showDeclination();
  updateInfo();
  if (view.target) updateChip(); // the target's altitude depends on where you stand
}

const GPS_ERRORS = {
  denied: 'Bị từ chối quyền vị trí.',
  timeout: 'Hết thời gian chờ GPS.',
  unavailable: 'Không lấy được vị trí.',
  unsupported: 'Trình duyệt không hỗ trợ định vị.',
};

async function useGps() {
  try {
    const { lat, lon } = await getGpsPosition();
    applyLocation(lat, lon, 'gps');
    say(`Vị trí GPS: ${formatLocation(lat, lon)}`);
    return true;
  } catch (e) {
    const where = saved ? 'vị trí đã lưu' : 'Hà Nội';
    say(`${GPS_ERRORS[e.message] || GPS_ERRORS.unavailable} Đang dùng ${where}. Chạm vào tọa độ ở trên để nhập tay.`, 9000);
    return false;
  }
}

// Manual entry is respected as-is; otherwise refresh from GPS at startup.
if (!urlOverride && !(saved && saved.source === 'manual')) useGps();

infoBtn.addEventListener('click', () => {
  latInput.value = +view.lat.toFixed(4);
  lonInput.value = +view.lon.toFixed(4);
  locError.textContent = '';
  dialog.showModal();
});
document.getElementById('loc-cancel').addEventListener('click', () => dialog.close());
document.getElementById('loc-gps').addEventListener('click', async () => {
  locError.textContent = 'Đang lấy vị trí…';
  if (await useGps()) dialog.close();
  else locError.textContent = 'Không lấy được GPS. Hãy nhập tay.';
});
document.getElementById('loc-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const lat = parseFloat(latInput.value), lon = parseFloat(lonInput.value);
  if (!validateLatLon(lat, lon)) {
    locError.textContent = 'Vĩ độ từ −90 đến 90, kinh độ từ −180 đến 180.';
    return;
  }
  applyLocation(lat, lon, 'manual');
  dialog.close();
});

// --- Search for an object ---
const searchDialog = document.getElementById('search-dialog');
const searchInput = document.getElementById('search-input');
const resultsEl = document.getElementById('search-results');
const emptyEl = document.getElementById('search-empty');
const chip = document.getElementById('target-chip');
const chipText = document.getElementById('target-text');
const chipEvents = document.getElementById('target-events');
const chipAlign = document.getElementById('target-align');
const chipInfo = document.getElementById('target-info');

// view.bodies is rebuilt every few seconds but keeps its order and names, so one index will do.
const searchIndex = buildIndex({ ...catalog, bodies: view.bodies });
const records = { star: catalog.stars, constellation: catalog.constellations, messier: catalog.messier, meteor: catalog.meteors };
const recordOf = (entry) => (entry.kind === 'body' ? view.bodies : records[entry.kind])[entry.ref.index];

// Only textContent is used for anything derived from the query or the data.
function renderResults() {
  const query = searchInput.value.trim();
  resultsEl.replaceChildren();
  emptyEl.textContent = '';
  if (!query) {
    emptyEl.textContent = 'Gõ tên một sao, chòm sao, hành tinh hoặc vật thể Messier, ví dụ Sirius, Orion, Jupiter, M31.';
    return;
  }
  const entries = search(searchIndex, query);
  if (!entries.length) {
    emptyEl.textContent = `Không tìm thấy "${query}". Gõ tên quốc tế. Tìm được: sao có tên riêng, chòm sao, Mặt Trời, Mặt Trăng, 5 hành tinh và Messier.`;
    return;
  }
  for (const entry of entries) {
    const button = document.createElement('button');
    button.type = 'button';
    const name = document.createElement('span');
    name.className = 'result-name';
    name.textContent = entry.label;
    const sub = document.createElement('span');
    sub.className = 'result-sub';
    sub.textContent = describeEntry(entry, recordOf(entry), view.altitudeOf(entry.ref));
    button.append(name, sub);
    button.addEventListener('click', () => chooseTarget(entry));
    const item = document.createElement('li');
    item.append(button);
    resultsEl.append(item);
  }
}

// Shows or hides the chip, then redraws: the arrow keeps clear of the chip.
// Times in the device's time zone, like the clock. Day note: "" same day as the displayed moment, else mai / hôm qua / dd/mm.
const clockText = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const dateText = (ms) => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
const localDay = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
function dayNote(ms) {
  const diff = Math.round((localDay(ms) - localDay(view.now().getTime())) / 86400000);
  return diff === 0 ? '' : diff === 1 ? 'mai' : diff === -1 ? 'hôm qua' : dateText(ms);
}

// Rise / highest point / set of the target over the next 24 hours. The search is the slow part, so
// it is remembered per target, place and half-hour; the wording is rebuilt every time.
let eventsCache = { key: null, events: null };
function targetEvents() {
  const { kind, index } = view.target.ref;
  const bucket = Math.floor(view.now().getTime() / (30 * 60000));
  const key = `${kind}:${index}:${view.lat}:${view.lon}:${bucket}`;
  if (eventsCache.key !== key) {
    const spec = kind === 'body' ? { body: view.bodies[index].id }
      : kind === 'star' ? { ra: catalog.stars[index].ra, dec: catalog.stars[index].dec }
      : kind === 'messier' ? { ra: catalog.messier[index].ra, dec: catalog.messier[index].dec }
      : kind === 'meteor' ? { ra: catalog.meteors[index].ra, dec: catalog.meteors[index].dec }
      : { ra: catalog.constellations[index].center[0], dec: catalog.constellations[index].center[1] };
    const start = bucket * 30 * 60000;
    eventsCache = { key, events: bodyEvents(spec, view.lat, view.lon, start, start + 24 * 3600000) };
  }
  return eventsCache.events;
}

function updateChip() {
  const info = view.targetInfo();
  chip.hidden = !info;
  chipAlign.hidden = !(info && view.alignAvailable() && view.target.ref.kind !== 'meteor'); // nothing to point the phone at in a radiant
  chipInfo.hidden = !(info && view.target.ref.kind !== 'constellation'); // a constellation has no card
  if (info) {
    chipText.textContent = describeTarget(info);
    // Leave out events that already happened a while ago (the cached search starts up to 30 minutes back).
    const ev = targetEvents(), floor = view.now().getTime() - 10 * 60000;
    chipEvents.textContent = describeEvents({
      ...ev, rises: ev.rises.filter((t) => t >= floor), sets: ev.sets.filter((t) => t >= floor), maxima: ev.maxima.filter((m) => m.t >= floor),
    }, clockText, dayNote);
  }
  view.render();
}

function chooseTarget(entry) {
  view.setTarget(entry.ref, entry.label);
  searchDialog.close();
  updateChip();
}

// --- Information card (star, Sun/Moon/planet, Messier object) ---
const cardDialog = document.getElementById('card-dialog');
const cardRows = document.getElementById('card-rows');
let starInfoPromise = null; // data/starinfo.json is fetched the first time a star card opens
function loadStarInfo() {
  starInfoPromise ??= fetch('data/starinfo.json')
    .then((r) => { if (!r.ok) throw new Error(`starinfo ${r.status}`); return r.json(); })
    .then((d) => d.info)
    .catch((e) => { starInfoPromise = null; throw e; });
  return starInfoPromise;
}

async function cardFor({ kind, index }) {
  if (kind === 'star') return starCard(catalog.stars[index], (await loadStarInfo())[index], catalog.constellations);
  if (kind === 'body') return bodyCard(view.bodies[index], { waxing: moonIsWaxing(view.now().getTime()) });
  if (kind === 'meteor') {
    const shower = catalog.meteors[index], peak = nearestPeak(shower, view.now().getTime());
    return meteorCard(shower, peak, moonAtPeak(shower, peak, view.lat, view.lon), dateText);
  }
  return messierCard(catalog.messier[index]);
}

chipInfo.addEventListener('click', async () => {
  if (!view.target) return;
  let card;
  try { card = await cardFor(view.target.ref); } catch { return say('Chưa tải được dữ liệu của sao này. Thử lại khi có mạng.', 6000); }
  document.getElementById('card-title').textContent = card.title;
  document.getElementById('card-kind').textContent = card.kind;
  document.getElementById('card-note').textContent = card.note;
  cardRows.replaceChildren(...card.rows.flatMap(([label, value]) => [
    Object.assign(document.createElement('dt'), { textContent: label }),
    Object.assign(document.createElement('dd'), { textContent: value }),
  ]));
  cardDialog.showModal();
});
document.getElementById('card-close').addEventListener('click', () => cardDialog.close());

// A tap on a star or planet makes it the target without moving the sky; the chip's (i) opens its card.
view.onTap = (pick) => {
  if (!pick) return;
  const label = pick.label || `Sao độ sáng ${formatMag(pick.mag)}`;
  view.setTarget(pick.ref, label, { center: false });
  updateChip();
};

// Wording helpers shared by "Tối nay" and the events list: device time zone, like the clock.
const eventCtx = { time: clockText, date: dateText, moon: (shower, ms) => moonAtPeak(shower, ms, view.lat, view.lon) };

// --- Tonight ---
const tonightDialog = document.getElementById('tonight-dialog');
const tonightTitle = document.getElementById('tonight-title');
const tonightBody = document.getElementById('tonight-body');

function renderTonight() {
  if (!tonightDialog.open) return;
  const model = tonightModel(nightSummary(view.now().getTime(), view.lat, view.lon), clockText, dateText);
  tonightTitle.textContent = model.title;
  const nodes = [];
  const text = (tag, content, className) => { const el = document.createElement(tag); el.textContent = content; if (className) el.className = className; return el; };
  nodes.push(text('p', model.intro, 'tonight-intro'));
  for (const section of model.sections) {
    nodes.push(text('h3', section.heading));
    for (const line of section.lines) nodes.push(text('p', line));
  }
  if (model.planets.length) {
    nodes.push(text('h3', 'Hành tinh'));
    const list = document.createElement('ul');
    list.id = 'tonight-planets';
    for (const p of model.planets) {
      const button = document.createElement('button');
      button.type = 'button';
      button.append(text('span', p.name, 'result-name'), text('span', p.sub, 'result-sub'));
      const index = view.bodies.findIndex((b) => b.id === p.id);
      button.addEventListener('click', () => { tonightDialog.close(); chooseTarget({ ref: { kind: 'body', index }, label: p.name }); });
      const item = document.createElement('li');
      if (!p.visible) item.className = 'dim';
      item.append(button);
      list.append(item);
    }
    nodes.push(list);
  }
  const active = activeShowers(catalog.meteors, view.now().getTime()).sort((a, b) => b.zhr - a.zhr);
  if (active.length) {
    nodes.push(text('h3', 'Mưa sao băng đang hoạt động'));
    const list = document.createElement('ul');
    list.id = 'tonight-meteors';
    for (const shower of active) {
      const peak = nearestPeak(shower, view.now().getTime());
      const row = describeActiveShower(shower, peak, moonAtPeak(shower, peak, view.lat, view.lon), eventCtx);
      const button = document.createElement('button');
      button.type = 'button';
      button.append(text('span', row.name, 'result-name'), text('span', row.sub, 'result-sub'));
      button.addEventListener('click', () => { tonightDialog.close(); chooseTarget({ ref: { kind: 'meteor', index: catalog.meteors.indexOf(shower) }, label: shower.name }); });
      const item = document.createElement('li');
      item.append(button);
      list.append(item);
    }
    nodes.push(list);
  }
  tonightBody.replaceChildren(...nodes);
}

document.getElementById('btn-tonight').addEventListener('click', () => {
  tonightBody.replaceChildren(Object.assign(document.createElement('p'), { textContent: 'Đang tính…' }));
  tonightDialog.showModal();
  setTimeout(renderTonight, 30); // let the dialog appear first: the summary takes a moment on a phone
});
document.getElementById('tonight-close').addEventListener('click', () => tonightDialog.close());

// --- Upcoming events: Moon phases, equinoxes and solstices, oppositions, greatest elongations, conjunctions, meteor peaks ---
const eventsDialog = document.getElementById('events-dialog');
const eventsList = document.getElementById('events-list');

// Shows the sky at an absolute moment by setting the time-travel offset; false when it is more than a year away.
function jumpToTime(ms) {
  const real = view.now().getTime() - view.timeOffsetMs; // the real moment (or the fixed URL time)
  const minutes = Math.round((ms - real) / 60000);
  if (Math.abs(minutes) > MAX_OFFSET_MIN) return false;
  const { days, sliderMin } = splitOffset(minutes);
  dayShift = days;
  timeSlider.value = sliderMin;
  timePanel.hidden = false;
  clockBtn.setAttribute('aria-expanded', 'true');
  applyTimeOffset();
  return true;
}

function renderEvents() {
  const from = view.now().getTime() - view.timeOffsetMs, to = from + 365 * 86400000;
  const rows = eventRows(skyEvents(from, to), peaksBetween(catalog.meteors, from, to), eventCtx);
  const items = [];
  let month = null;
  for (const row of rows) {
    if (row.month !== month) {
      month = row.month;
      const head = document.createElement('li');
      head.className = 'group';
      head.textContent = month;
      items.push(head);
    }
    const button = document.createElement('button');
    button.type = 'button';
    for (const [cls, content] of [['result-name', row.title], ['result-sub', row.sub]]) {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = content;
      button.append(span);
    }
    button.addEventListener('click', () => {
      if (!jumpToTime(row.t)) return say('Sự kiện này xa hơn một năm, không dịch giờ tới được.', 6000);
      eventsDialog.close();
      if (row.shower) chooseTarget({ ref: { kind: 'meteor', index: catalog.meteors.indexOf(row.shower) }, label: row.shower.name });
      say(`Đang xem bầu trời lúc: ${row.title}`, 6000);
    });
    const item = document.createElement('li');
    item.append(button);
    items.push(item);
  }
  eventsList.replaceChildren(...items);
}

document.getElementById('tonight-events').addEventListener('click', () => {
  tonightDialog.close();
  eventsList.replaceChildren(Object.assign(document.createElement('li'), { className: 'group', textContent: 'Đang tính…' }));
  eventsDialog.showModal();
  setTimeout(renderEvents, 30); // let the dialog appear first: a year of events takes a moment on a phone
});
document.getElementById('events-close').addEventListener('click', () => eventsDialog.close());

// --- Align the compass on a bright object ---
const alignDialog = document.getElementById('align-dialog');
const alignList = document.getElementById('align-list');
const alignMessage = document.getElementById('align-message');

function alignSub(c) {
  const where = `cao ${Math.round(c.alt)}°, hướng ${Math.round(c.az) % 360}°`;
  if (c.isMoon) return `Mặt Trăng · ${where}`;
  return `${c.isPlanet ? 'Hành tinh' : 'Sao'} · độ sáng ${formatMag(c.mag)} · ${where}`;
}

function renderAlign() {
  alignList.replaceChildren();
  alignMessage.textContent = '';
  if (view.mode !== 'sensor') { alignMessage.textContent = 'Bật chế độ cảm biến trước khi căn chỉnh.'; return; }
  if (view.timeOffsetMs !== 0) { alignMessage.textContent = 'Về giờ hiện tại trước khi căn chỉnh (đang xem bầu trời giờ khác).'; return; }
  const candidates = view.alignmentCandidates();
  if (!candidates.length) {
    alignMessage.textContent = 'Chưa có vật thể sáng nào ở độ cao phù hợp (từ 8° đến 70°). Thử khi trời tối hơn, hoặc nhập độ lệch bằng tay ở ô "Lệch".';
    return;
  }
  for (const c of candidates) {
    const button = document.createElement('button');
    button.type = 'button';
    const name = document.createElement('span'); name.className = 'result-name'; name.textContent = c.label;
    const sub = document.createElement('span'); sub.className = 'result-sub'; sub.textContent = alignSub(c);
    button.append(name, sub);
    button.addEventListener('click', () => {
      alignDialog.close();
      chooseTarget({ ref: c.ref, label: c.label });
      say(`Hướng mặt sau điện thoại vào ${c.label}, xoay theo mũi tên, rồi bấm "Căn" ở khung dưới.`, 9000);
    });
    const item = document.createElement('li');
    item.append(button);
    alignList.append(item);
  }
}

alignBtn.addEventListener('click', () => { renderAlign(); alignDialog.showModal(); });
document.getElementById('align-close').addEventListener('click', () => alignDialog.close());

function alignError(r) {
  switch (r.error) {
    case 'no-sensor': return 'Chưa có dữ liệu cảm biến. Bật chế độ cảm biến và đợi giây lát.';
    case 'time-shifted': return 'Về giờ hiện tại trước khi căn chỉnh (đang xem bầu trời giờ khác).';
    case 'below-horizon': return 'Vật thể đang quá thấp hoặc dưới đường chân trời. Chọn vật thể khác.';
    case 'too-high': return 'Quá cao để căn (trên 70°). Hạ điện thoại xuống hoặc chọn vật thể thấp hơn.';
    case 'altitude-mismatch': return `Độ cao chưa khớp: điện thoại ở ${Math.round(r.camAlt)}°, vật thể ở ${Math.round(r.targetAlt)}°. Nâng hoặc hạ điện thoại tới vật thể rồi bấm "Căn".`;
    default: return 'Chọn một vật thể để căn chỉnh.';
  }
}

chipAlign.addEventListener('click', () => {
  const result = view.alignToTarget();
  if (result.error) return say(alignError(result), 8000);
  showDeclination();
  say(`Đã căn theo ${result.label}: lệch ${result.declination.toFixed(1)}° (đổi ${result.delta.toFixed(1)}°)`);
});

document.getElementById('btn-search').addEventListener('click', () => {
  searchInput.value = '';
  renderResults();
  searchDialog.showModal();
  searchInput.focus();
});
searchInput.addEventListener('input', renderResults);
searchInput.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const first = search(searchIndex, searchInput.value.trim(), 1)[0];
  if (first) chooseTarget(first);
});
document.getElementById('search-close').addEventListener('click', () => searchDialog.close());
document.getElementById('target-clear').addEventListener('click', () => {
  view.clearTarget();
  updateChip();
});
setInterval(() => { if (view.target) updateChip(); }, 5000); // altitude changes as the sky turns

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}

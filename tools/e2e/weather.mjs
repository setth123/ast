// Cloud forecast in "Tối nay": off by default and silent, one rounded request when on, every kind of failure, red mode, layout, offline.
// Open-Meteo is played by the test (CDP) with a real saved answer, so nothing real is contacted.
import { readFileSync } from 'node:fs';
import { suite, ROOT } from './lib.mjs';
import { clockText } from './common.mjs';
import { nightSummary } from '../../src/astro/night.js';
import { forecastUrl, parseForecast } from '../../src/weather/forecast.js';
import { cloudSectionModel } from '../../src/ui/cloud-section.js';

const FIXTURE = readFileSync(`${ROOT}/test/fixtures/open-meteo-sample.json`, 'utf8');
const T0 = Date.UTC(2026, 11, 2, 14), [LAT, LON] = [21.03, 105.85];
const url = (lat, lon, iso = '2026-12-02T14:00:00Z') => `/?lat=${lat}&lon=${lon}&t=${iso}&az=180&alt=35&fov=70`;
const HOST = 'https://api.open-meteo.com/';
const hourOf = (ms) => new Date(ms).getHours();

suite('weather', async (t) => {
  const { check, click, ev, key, sleep, W, H } = t;
  let mode = 'ok';
  const seen = await t.intercept(async (u) => {
    if (!u.startsWith(HOST)) return null;
    if (mode === 'ok') return { body: FIXTURE };
    if (mode === 'http') return { status: 503, body: { error: 'busy' } };
    if (mode === 'bad') return { body: { hourly: { time: ['x'] } } };
    if (mode === 'hang') return { hang: true };
    if (mode === 'late') { await sleep(1800); return { body: FIXTURE }; }
    return null; // 'down'
  }, { only: HOST });
  const openTonight = async (wait = 800) => { await click('btn-tonight'); await sleep(wait); };
  const section = () => ev(`JSON.stringify((() => { const s = document.getElementById('cloud-section'); if (!s) return null; const strip = s.querySelector('.cloud-strip'); const axis = s.querySelector('.cloud-axis');
    return { text: [...s.querySelectorAll('p')].map((p) => p.textContent), aria: strip && strip.getAttribute('aria-label'), n: strip && strip.style.getPropertyValue('--n'),
      bars: strip ? [...strip.children].map((b) => [b.style.getPropertyValue('--cloud'), b.style.getPropertyValue('--low'), b.className]) : [], axis: axis ? [...axis.children].map((x) => x.textContent) : [],
      heading: [...document.querySelectorAll('#tonight-body h3')].map((h) => h.textContent) }; })())`).then(JSON.parse);
  const headings = () => ev(`JSON.stringify([...document.querySelectorAll('#tonight-body h3')].map((h) => h.textContent))`).then(JSON.parse);
  const closeTonight = () => click('tonight-close');
  const setSwitch = async (on) => {
    await click('btn-layers'); await sleep(200);
    if ((await ev(`document.getElementById('sw-weather').getAttribute('aria-checked')`)) !== String(on)) await click('sw-weather');
    await click('layers-close'); await sleep(150);
  };

  // 1. off by default and silent
  await t.go(url(LAT, LON));
  await click('btn-layers'); await sleep(200);
  const sw = await ev(`JSON.stringify({ checked: document.getElementById('sw-weather').getAttribute('aria-checked'), note: document.getElementById('weather-note').textContent, rect: (() => { const r = document.getElementById('layers-dialog').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })() })`).then(JSON.parse);
  check('the switch is off on a first visit, and its note says what goes where', sw.checked === 'false' && /open-meteo\.com/.test(sw.note) && /làm tròn/.test(sw.note) && /Tắt thì không gửi gì/.test(sw.note), JSON.stringify(sw));
  check(`layers dialog fits ${W}x${H}`, sw.rect[0] >= 0 && sw.rect[2] <= W && sw.rect[1] >= 0 && sw.rect[3] <= H, JSON.stringify(sw.rect));
  await t.shot('layers');
  await click('layers-close');
  await openTonight();
  check('switch off: Tonight has no cloud section', !(await section()) && !(await headings()).includes('Mây'));
  await closeTonight();
  check('switch off: no request left the page', seen.length === 0, String(seen.length));

  // 2. switched on: one request, rounded place, nothing else
  await setSwitch(true);
  check('the choice is stored', (await ev(`localStorage.getItem('weather')`)) === '1');
  await openTonight();
  let s = await section();
  const summary = nightSummary(T0, LAT, LON), night = summary.dark ?? summary.night;
  const expected = cloudSectionModel({ result: { data: parseForecast(JSON.parse(FIXTURE)), fetchedAt: Date.now(), source: 'network', error: null }, window: night, now: Date.now(), fmt: clockText, hourOf });
  check('exactly one request, to Open-Meteo, for the rounded place', seen.length === 1 && seen[0].url === forecastUrl(LAT, LON), `${seen.length}: ${seen[0]?.url}`);
  const hdr = Object.fromEntries(Object.entries(seen[0].headers).map(([k, v]) => [k.toLowerCase(), v]));
  check('no cookie, no referrer, no custom headers', !('cookie' in hdr) && !('referer' in hdr) && Object.keys(hdr).every((k) => /^(accept|accept-language|origin|user-agent|sec-[a-z-]+)$/.test(k)), JSON.stringify(Object.keys(hdr)));
  check('the cloud heading comes after the Moon section and before the planets', JSON.stringify(s.heading) === JSON.stringify(['Độ tối', 'Mặt Trăng', 'Bầu trời', 'Mây', 'Hành tinh', 'Mưa sao băng đang hoạt động'].filter((h) => s.heading.includes(h))) && s.heading.indexOf('Mây') > s.heading.indexOf('Mặt Trăng') && s.heading.indexOf('Mây') < s.heading.indexOf('Hành tinh'), JSON.stringify(s.heading));
  check('the sentence equals the independent model', s.text[0] === expected.summary, `${s.text[0]}`);
  check('the meta lines: age, note, credit', s.text[1].startsWith('Cập nhật vừa xong') && s.text.slice(2).join('|') === expected.lines.slice(1).join('|'), JSON.stringify(s.text.slice(1)));
  const raw = JSON.parse(FIXTURE).hourly;
  const barsOk = s.bars.length === expected.bars.length && s.bars.every(([c, l], i) => { const idx = raw.time.findIndex((x) => Date.parse(`${x}Z`) === expected.bars[i].t); return Number(c) === raw.cloud_cover[idx] && Number(l) === raw.cloud_cover_low[idx]; });
  check(`one bar per hour of the dark part of the night (${expected.bars.length}), each with the real cloud and low-cloud values`, barsOk && Number(s.n) === s.bars.length, `${s.bars.length} bars`);
  check('hour labels under every third bar', JSON.stringify(s.axis) === JSON.stringify(expected.bars.map((b) => b.label)), JSON.stringify(s.axis));
  check('the text alternative lists the hours', s.aria === expected.ariaLabel, s.aria?.slice(0, 80));
  check('the credit is on screen', s.text.some((x) => /Open-Meteo\.com \(CC BY 4\.0\)/.test(x)));
  await t.shot('ok');
  const dlg = await ev(`(() => { const d = document.getElementById('tonight-dialog').getBoundingClientRect(); const b = document.getElementById('tonight-body'); const st = document.querySelector('.cloud-strip').getBoundingClientRect(); return [d.left, d.top, d.right, d.bottom, b.scrollWidth <= b.clientWidth + 1, st.left >= d.left && st.right <= d.right, st.height]; })()`);
  check(`Tonight with the strip fits ${W}x${H} with no sideways scroll`, dlg[0] >= 0 && dlg[2] <= W && dlg[3] <= H && dlg[4] && dlg[5] && dlg[6] === 40, JSON.stringify(dlg));
  // red mode
  await closeTonight(); await click('btn-red'); await sleep(200); await openTonight();
  check('red mode: Tonight with the cloud strip has no non-red pixels', (await t.nonRed((await t.shot('red')).b64)) === 0);
  await closeTonight(); await click('btn-red');

  // 3. opened again within the hour: no new request
  await openTonight(); s = await section();
  check('opened again: the same content, no new request', seen.length === 1 && s.text[0] === expected.summary, `${seen.length} request(s)`);
  await closeTonight();

  // 4. another place (different rounding): a new request for that place only
  await t.go(url(10.8, 106.7));
  await openTonight();
  check('another place: a second request with that place, rounded', seen.length === 2 && seen[1].url === forecastUrl(10.8, 106.7), seen[1]?.url);
  await closeTonight();
  await t.go(url(10.83, 106.74)); await openTonight();
  check('a place that rounds to the same 0.1 degrees uses the stored copy', seen.length === 2, `${seen.length}`);
  await closeTonight();

  // 5. a night the forecast does not reach
  await t.go(url(LAT, LON, '2026-12-20T14:00:00Z')); await openTonight(); s = await section();
  check('a night beyond the forecast: "Chưa có dự báo cho đêm này", no bars, still the credit', s.text[0] === 'Chưa có dự báo cho đêm này.' && s.bars.length === 0 && s.text.some((x) => /Open-Meteo/.test(x)) && seen.length === 2, JSON.stringify(s.text.slice(0, 2)));
  await closeTonight();

  // 6. an old copy and a failing service: the copy, its age, the reason
  await t.go(url(LAT, LON));
  await ev(`(() => { const k = 'cf:weather:21,105.9'; const r = JSON.parse(localStorage.getItem(k)); r.fetchedAt = Date.now() - 3 * 3600000; r.attemptedAt = Date.now() - 3 * 3600000; localStorage.setItem(k, JSON.stringify(r)); })()`);
  mode = 'http'; await openTonight(); s = await section();
  check('503 with a 3-hour-old copy: the copy is shown with its age and the problem', s.text[0] === expected.summary && s.text[1] === 'Cập nhật 3 giờ trước' && s.text[2] === 'Không tải được dự báo mới (dịch vụ báo lỗi 503); đang dùng bản đã lưu.' && s.bars.length === expected.bars.length, JSON.stringify(s.text.slice(0, 3)));
  await closeTonight();

  // 7. no copy at all: each failure is explained, and Tonight itself is not held up
  const failing = async (m, lat, lon, expectText, label) => {
    mode = m; await t.go(url(lat, lon)); await openTonight(700); s = await section();
    check(label, s && s.text[0] === expectText && s.bars.length === 0, s?.text[0]);
    await closeTonight();
  };
  await failing('http', 16.0, 108.2, 'Chưa tải được dự báo mây (dịch vụ báo lỗi 503). Thử lại khi có mạng.', 'service error with no copy');
  await failing('bad', 12.2, 109.2, 'Chưa tải được dự báo mây (dữ liệu nhận về không đúng dạng). Thử lại khi có mạng.', 'malformed answer is refused and said so');
  await failing('down', 20.8, 106.7, 'Chưa tải được dự báo mây (không có mạng hoặc không kết nối được). Thử lại khi có mạng.', 'connection failure is said so');
  const before = seen.length;
  await t.go(url(LAT, LON)); await openTonight(0); // same place as 6, still the broken copy: no new request inside 10 minutes
  await closeTonight();
  check('after a failure, opening Tonight again does not hammer the service', seen.length === before, `${seen.length - before} extra request(s)`);

  // 8. a service that never answers: Tonight appears at once, the section says it is loading, then gives up
  mode = 'hang'; await t.go(url(14.0, 108.0));
  await click('btn-tonight'); await sleep(700);
  s = await section();
  const planets = await ev(`document.querySelectorAll('#tonight-planets li').length`);
  check('while waiting: Tonight is complete and the section says it is loading', s.text[0] === 'Đang tải dự báo mây…' && planets === 5, `${s.text[0]}, ${planets} planets`);
  await sleep(8500); s = await section();
  check('after 8 seconds it gives up and says why', s.text[0] === 'Chưa tải được dự báo mây (dịch vụ không trả lời kịp). Thử lại khi có mạng.', s.text[0]);
  await closeTonight();

  // 9. an answer that arrives after Tonight was closed and opened again lands only in the dialog that is open now
  mode = 'late'; await t.go(url(18.7, 105.7));
  const beforeLate = seen.length;
  await click('btn-tonight'); await sleep(500); await closeTonight();
  await click('btn-tonight'); await sleep(800); // the second opening: the first request is still in flight
  s = await section();
  check('the late answer: while it is pending the section says it is loading', s.text[0] === 'Đang tải dự báo mây…', s.text[0]);
  await sleep(1500); s = await section();
  check('the late answer then fills the dialog that is open, from one request only', s.bars.length > 0 && /^(Trời quang|Ít mây|Nhiều mây|Gần như kín mây):/.test(s.text[0]) && seen.length === beforeLate + 1, `${seen.length - beforeLate} request(s), ${s.text[0]}`);
  await closeTonight();
  mode = 'ok';

  // 10. switched off again: the section goes, nothing more is sent
  await t.go(url(LAT, LON)); await setSwitch(false);
  const n = seen.length;
  await openTonight(); const gone = !(await section());
  await closeTonight();
  check('switched off again: no cloud section and no request', gone && seen.length === n && (await ev(`localStorage.getItem('weather')`)) === '0', `${seen.length - n} extra`);

  // 11. every request went to Open-Meteo, with a one-decimal place
  check('every request was to Open-Meteo with a place rounded to 0.1 degree', seen.every((r) => r.url.startsWith(HOST) && /latitude=-?\d+\.\d&longitude=-?\d+\.\d&hourly=/.test(r.url) && r.method === 'GET'), `${seen.length} requests`);

  // 12. offline: the stored forecast is still shown
  await setSwitch(true); await t.go(url(LAT, LON)); await t.offline(); await t.go(url(LAT, LON), 1500);
  await openTonight(900); s = await section();
  check('offline: the stored forecast still shows', s && s.bars.length === expected.bars.length && s.text[0] === expected.summary, s?.text[0]);
});

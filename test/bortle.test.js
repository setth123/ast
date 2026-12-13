import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { parseBortle, loadBortle, bortleAt, describeBortle, skyLines, SKY_NOTE, NO_FILE } from '../src/data/bortle.js';

// A small file in the layout of tools/build-bortle.py: 4 x 3 cells of 90 degrees, 2 rows per band (so the last band
// is short), north edge at +135 so row r covers lat 135-90r down to 45-90r (the latitudes are made up, so the toy
// grid reaches south to -135).
const W = 4, H = 3, BAND_ROWS = 2, CELL = 90, LON0 = -180, LAT0 = 135;
const GRID = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 0, 1, 2]];

function makeFile({ grid = GRID, magic = 'BRTL', version = 1 } = {}) {
  const bands = [];
  for (let r = 0; r < grid.length; r += BAND_ROWS) bands.push(deflateSync(Buffer.from(grid.slice(r, r + BAND_ROWS).flat())));
  const start = 44 + 4 * (bands.length + 1);
  const head = Buffer.alloc(start);
  head.write(magic, 0, 'latin1');
  head.writeUInt8(version, 4);
  head.writeUInt16LE(BAND_ROWS, 6);
  head.writeUInt32LE(W, 8);
  head.writeUInt32LE(grid.length, 12);
  head.writeDoubleLE(LON0, 16);
  head.writeDoubleLE(LAT0, 24);
  head.writeDoubleLE(CELL, 32);
  head.writeUInt32LE(bands.length, 40);
  let at = start;
  bands.forEach((b, i) => { head.writeUInt32LE(at, 44 + 4 * i); at += b.length; });
  head.writeUInt32LE(at, 44 + 4 * bands.length);
  const all = Buffer.concat([head, ...bands]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
}

test('header is read back', () => {
  const d = parseBortle(makeFile());
  assert.deepEqual([d.bandRows, d.w, d.h, d.lon0, d.lat0, d.cell], [BAND_ROWS, W, H, LON0, LAT0, CELL]);
  assert.equal(d.offsets.length, 3);
});

test('every cell is found, including across the band boundary', async () => {
  const d = parseBortle(makeFile());
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const lat = LAT0 - CELL * (r + 0.5), lon = LON0 + CELL * (c + 0.5);
      assert.equal(await bortleAt(d, lat, lon), GRID[r][c], `row ${r} col ${c}`);
    }
  }
});

test('cell edges: the north and west edge belong to the cell, the south and east edge to the next one', async () => {
  const d = parseBortle(makeFile());
  assert.equal(await bortleAt(d, 135, -180), 1);       // top-left corner
  assert.equal(await bortleAt(d, 134.999, -90.001), 1);
  assert.equal(await bortleAt(d, 135, -90), 2);        // east edge of cell 0 is cell 1
  assert.equal(await bortleAt(d, 45, -180), 5);        // south edge of row 0 is row 1
  assert.equal(await bortleAt(d, -134.999, 179.999), 2); // bottom-right of the grid
});

test('longitude wraps, latitude does not', async () => {
  const d = parseBortle(makeFile());
  assert.equal(await bortleAt(d, 100, 180), 1);        // +180 is the west edge again
  assert.equal(await bortleAt(d, 100, 270), await bortleAt(d, 100, -90));
  assert.equal(await bortleAt(d, 100, -450), await bortleAt(d, 100, -90));
  assert.equal(await bortleAt(d, 135.001, 0), null);   // north of the grid
  assert.equal(await bortleAt(d, -135, 0), null);      // 135 - 3 * 90: the south edge is outside
  assert.equal(await bortleAt(d, NaN, 0), null);
  assert.equal(await bortleAt(d, 0, Infinity), null);
});

test('a cell with no data reads as class 0', async () => {
  const d = parseBortle(makeFile());
  assert.equal(await bortleAt(d, -90, -45), 0); // row 2 (lat -45 to -135), col 1
});

test('the same band is not unpacked twice, and a different band is', async () => {
  const d = parseBortle(makeFile());
  await bortleAt(d, 100, 0);
  const first = d.cache;
  await bortleAt(d, 90, 0);
  assert.equal(d.cache, first);
  await bortleAt(d, -90, 0); // row 2 is in the second band
  assert.notEqual(d.cache, first);
  assert.equal(d.cache.band, 1);
});

test('bad files are refused', () => {
  assert.throws(() => parseBortle(new ArrayBuffer(10)), /too short/);
  assert.throws(() => parseBortle(makeFile({ magic: 'XXXX' })), /not a bortle file/);
  assert.throws(() => parseBortle(makeFile({ version: 2 })), /not a bortle file/);
  const cut = makeFile().slice(0, -3);
  assert.throws(() => parseBortle(cut), /bands are wrong/);
});

test('a band with the wrong number of bytes is refused', async () => {
  const d = parseBortle(makeFile({ grid: [[1, 2, 3, 4], [5, 6, 7, 8], [9, 0, 1, 2]] }));
  d.h = 5; // pretend the file is taller than its bands: the second band should then hold 2 rows, not 1
  await assert.rejects(bortleAt(d, 135 - CELL * 2.5, 0), /wrong size/);
});

test('loadBortle gives null instead of throwing when the file is missing or broken', async () => {
  assert.equal(await loadBortle('x', async () => ({ ok: false, status: 404 })), null);
  assert.equal(await loadBortle('x', async () => { throw new Error('offline'); }), null);
  assert.equal(await loadBortle('x', async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(100) })), null);
  const good = await loadBortle('x', async () => ({ ok: true, arrayBuffer: async () => makeFile() }));
  assert.equal(good.w, W);
});

test('describeBortle: nine classes with words, nothing for class 0 or junk', () => {
  assert.equal(describeBortle(0), null);
  assert.equal(describeBortle(10), null);
  assert.equal(describeBortle(undefined), null);
  const limits = [];
  for (let c = 1; c <= 9; c++) {
    const d = describeBortle(c);
    assert.equal(d.cls, c);
    for (const k of ['name', 'limit', 'rating', 'sees']) assert.ok(typeof d[k] === 'string' && d[k].length >= 3, `${c} ${k}`);
    limits.push(parseFloat(d.limit.replace(',', '.').replace(/^khoảng /, '')));
  }
  assert.deepEqual([...limits].sort((a, b) => b - a), limits, 'the faintest star gets brighter as the sky gets worse');
});

test('skyLines: the words shown in the Tonight dialog', () => {
  const s = skyLines(7);
  assert.equal(s.lines.length, 3);
  assert.equal(s.lines[0], 'Bortle 7: Ranh giới ngoại ô và đô thị');
  assert.match(s.lines[1], /^Sao mờ nhất thấy bằng mắt thường: cấp 4,6–5,0$/);
  assert.match(s.lines[2], /^Quan sát hạn chế\. /);
  assert.equal(s.note, SKY_NOTE);
  assert.match(SKY_NOTE, /ước lượng/i);
  assert.match(skyLines(9).lines[1], /cấp 4,0 hoặc kém hơn$/);
  for (const none of [0, null, 10]) {
    assert.deepEqual(skyLines(none), { lines: ['Chưa có dữ liệu ô nhiễm ánh sáng cho vị trí này.'], note: null });
  }
  assert.ok(NO_FILE.length > 10);
});

// The real file is built from licensed data and is not in the repository: these run only where it has been built.
const REAL = new URL('../data/bortle.bin', import.meta.url);
const has = existsSync(REAL);

test('the baked file: places with a known sky', { skip: !has }, async () => {
  const buf = readFileSync(REAL);
  const d = parseBortle(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  assert.equal(d.w, 21600);
  assert.ok(Math.abs(d.cell - 1 / 60) < 1e-4);
  const at = (lat, lon) => bortleAt(d, lat, lon);
  const hanoi = await at(21.03, 105.85), soc = await at(21.25, 105.85);
  assert.ok(hanoi >= 6 && hanoi <= 9, `Hanoi centre ${hanoi}`);
  assert.ok(soc < hanoi, `the suburb (${soc}) is darker than the centre (${hanoi})`);
  assert.ok(await at(22.30, 103.78) <= 3, 'Fansipan');
  assert.equal(await at(23.0, 10.0), 1, 'Sahara');
  assert.equal(await at(35.68, 139.76), 9, 'Tokyo');
  assert.equal(await at(40.71, -74.0), 9, 'New York');
  assert.equal(await at(-80, 0), null, 'Antarctica is outside the atlas');
  assert.equal(await at(89, 0), null, 'north of 85 degrees');
  assert.equal(await at(0, 180), await at(0, -180), 'the date line wraps');
});

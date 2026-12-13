// Light pollution at a place, from data/bortle.bin (built by tools/build-bortle.py; the file layout is described there).
// The grid is cut into bands of rows, each zlib-compressed on its own, so only the band that holds the place asked
// about is unpacked. Classes: 0 = no data, 1..9 = Bortle class (an estimate from the 2015 World Atlas).

const HEAD = 44;

// Parses the header. Throws when the buffer is not a version 1 file of the right size.
export function parseBortle(buffer) {
  if (buffer.byteLength < HEAD) throw new Error('bortle file too short');
  const v = new DataView(buffer);
  if (String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3)) !== 'BRTL' || v.getUint8(4) !== 1) {
    throw new Error('not a bortle file');
  }
  const bandRows = v.getUint16(6, true), w = v.getUint32(8, true), h = v.getUint32(12, true);
  const lon0 = v.getFloat64(16, true), lat0 = v.getFloat64(24, true), cell = v.getFloat64(32, true);
  const n = v.getUint32(40, true);
  if (!bandRows || !w || !h || !(cell > 0) || n !== Math.ceil(h / bandRows) || buffer.byteLength < HEAD + 4 * (n + 1)) {
    throw new Error('bortle header is wrong');
  }
  const offsets = [];
  for (let i = 0; i <= n; i++) offsets.push(v.getUint32(HEAD + 4 * i, true));
  if (offsets[n] !== buffer.byteLength || offsets.some((o, i) => i && o <= offsets[i - 1])) throw new Error('bortle bands are wrong');
  return { buffer, bandRows, w, h, lon0, lat0, cell, offsets, cache: null };
}

// Fetches and parses the file. Resolves to null (never throws) when it is missing or unusable: the file is not
// part of the repository, so an app without it must carry on.
export async function loadBortle(url = 'data/bortle.bin', fetchFn = (...a) => globalThis.fetch(...a)) {
  try {
    if (typeof DecompressionStream !== 'function') return null;
    const res = await fetchFn(url);
    if (!res.ok) return null;
    return parseBortle(await res.arrayBuffer());
  } catch {
    return null;
  }
}

async function unpack(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// The class 0..9 of the cell holding (lat, lon) degrees, or null for a place outside the grid (the poles) or bad input.
// Longitude wraps around, latitude does not.
export async function bortleAt(data, lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const row = Math.floor((data.lat0 - lat) / data.cell);
  if (row < 0 || row >= data.h) return null;
  const col = ((Math.floor((lon - data.lon0) / data.cell) % data.w) + data.w) % data.w;
  const band = Math.floor(row / data.bandRows);
  if (data.cache?.band !== band) {
    const rows = await unpack(data.buffer.slice(data.offsets[band], data.offsets[band + 1]));
    if (rows.length !== Math.min(data.bandRows, data.h - band * data.bandRows) * data.w) throw new Error('bortle band has the wrong size');
    data.cache = { band, rows };
  }
  return data.cache.rows[(row - band * data.bandRows) * data.w + col];
}

// Words for each class, from the Bortle scale: name, faintest star the naked eye reaches (magnitude), what the sky
// shows, and how good it is for watching. null for 0 or anything else.
const CLASSES = [
  null,
  { name: 'Bầu trời tối nhất', limit: '7,6–8,0', rating: 'Rất tốt',
    sees: 'Dải Ngân Hà sáng đến mức đổ bóng xuống đất, ánh hoàng đạo rõ, thiên hà Tam Giác (M33) thấy bằng mắt thường.' },
  { name: 'Bầu trời rất tối', limit: '7,1–7,5', rating: 'Rất tốt',
    sees: 'Dải Ngân Hà nhiều chi tiết, ánh hoàng đạo rõ; mây chỉ hiện ra như mảng đen che sao.' },
  { name: 'Bầu trời nông thôn', limit: '6,6–7,0', rating: 'Tốt',
    sees: 'Dải Ngân Hà còn cấu trúc, thiên hà Tiên Nữ (M31) thấy rõ; chân trời hơi sáng về phía thành phố.' },
  { name: 'Chuyển từ nông thôn sang ngoại ô', limit: '6,1–6,5', rating: 'Tốt',
    sees: 'Dải Ngân Hà vẫn thấy nhưng mất chi tiết gần chân trời; thiên hà Tiên Nữ vẫn thấy.' },
  { name: 'Bầu trời ngoại ô', limit: '5,6–6,0', rating: 'Khá',
    sees: 'Dải Ngân Hà yếu, chỉ rõ gần đỉnh đầu; chân trời sáng lên ở nhiều hướng.' },
  { name: 'Ngoại ô sáng', limit: '5,1–5,5', rating: 'Hạn chế',
    sees: 'Dải Ngân Hà chỉ thấy gần đỉnh đầu khi trời rất trong; bầu trời xám quanh chân trời.' },
  { name: 'Ranh giới ngoại ô và đô thị', limit: '4,6–5,0', rating: 'Hạn chế',
    sees: 'Không thấy Dải Ngân Hà, bầu trời xám sáng; còn thấy các chòm sao sáng, hành tinh và Mặt Trăng. Muốn xem thiên hà hay tinh vân nên ra xa thành phố.' },
  { name: 'Bầu trời thành phố', limit: '4,1–4,5', rating: 'Kém',
    sees: 'Chỉ thấy các sao sáng nhất, hành tinh và Mặt Trăng; nhiều chòm sao mờ khó nhận ra. Nên ra xa thành phố để quan sát.' },
  { name: 'Trung tâm thành phố', limit: '4,0 hoặc kém hơn', rating: 'Kém',
    sees: 'Chỉ thấy Mặt Trăng, hành tinh và vài chục sao sáng nhất. Nên ra xa thành phố để quan sát.' },
];

export function describeBortle(cls) {
  const c = CLASSES[cls];
  return c ? { cls, ...c } : null;
}

// What the "Bầu trời" part of the Tonight dialog says. cls = bortleAt()'s answer (null or 0: no data for this place).
export const NO_FILE = 'Chưa có dữ liệu ô nhiễm ánh sáng trên máy này.';
export const SKY_NOTE = 'Ước lượng từ bản đồ ô nhiễm ánh sáng năm 2015 (mỗi ô khoảng 2 km), nay có thể sáng hơn, nhất là gần đô thị đang mở rộng. Nguồn: Falchi và cộng sự (2016), xem mục giới thiệu.';
export function skyLines(cls) {
  const d = describeBortle(cls);
  if (!d) return { lines: ['Chưa có dữ liệu ô nhiễm ánh sáng cho vị trí này.'], note: null };
  return {
    lines: [`Bortle ${d.cls}: ${d.name}`, `Sao mờ nhất thấy bằng mắt thường: cấp ${d.limit}`, `Quan sát ${d.rating.toLowerCase()}. ${d.sees}`],
    note: SKY_NOTE,
  };
}

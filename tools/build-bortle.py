#!/usr/bin/env python3
"""Bakes the World Atlas of Artificial Night Sky Brightness 2015 into data/bortle.bin.

Usage: python3 tools/build-bortle.py <path to World_Atlas_2015.tif> [output]

Input: Falchi et al. 2016 (doi 10.5880/GFZ.1.4.2016.001), a tiled, uncompressed float32 GeoTIFF in plate carree
(about 1 km cells, artificial zenith brightness in mcd/m2; negative = no data). Licence: CC BY-NC 4.0, and the
authors forbid redistributing the files, so the output is for personal use only and is listed in .gitignore.

Output: every 2 x 2 input cells are averaged (in brightness) into one cell of about 1.85 km, turned into a sky
brightness in mag/arcsec2 (artificial + natural background) and then into a class byte:
  0 = no data (sea, outside the atlas), 1..9 = Bortle class (approximate, see THRESHOLDS).
The grid is cut into bands of BAND_ROWS rows, each zlib-compressed on its own, so a phone only has to unpack the
band that holds the place it is asked about.

File layout (little endian):
  0   4 bytes  magic "BRTL"
  4   u8       version (1)
  5   u8       0
  6   u16      BAND_ROWS
  8   u32      W (columns)
  12  u32      H (rows)
  16  f64      lon0  west edge, degrees
  24  f64      lat0  north edge, degrees
  32  f64      cell  size of a cell, degrees (same for both axes)
  40  u32      N bands
  44  u32 x (N + 1)  start of each band from the start of the file; the last entry is the file size
  then the bands: zlib stream of rows x W bytes, row 0 = north, column 0 = west
Cell (row, col) holds lat0 - cell*(row+1) .. lat0 - cell*row, lon0 + cell*col .. lon0 + cell*(col+1).
"""
import math, struct, sys, zlib
import numpy as np

BAND_ROWS = 128
BLOCK = 2                 # input cells per output cell, each way
NATURAL = 0.171168        # natural background, mcd/m2 (22.00 mag/arcsec2)
# Sky brightness (mag/arcsec2) at or above which a place is class 1, 2, ... 8; below the last one it is class 9.
# One of several SQM -> Bortle tables in use (they disagree by a few tenths): an estimate, not a measurement.
THRESHOLDS = [21.99, 21.89, 21.69, 20.49, 19.50, 18.94, 18.38, 17.80]


def read_tags(f):
    """Tags of the first image of a classic little-endian TIFF as {tag: tuple of values}."""
    head = f.read(8)
    if head[:4] != b'II*\x00':
        raise SystemExit('not a classic little-endian TIFF')
    f.seek(struct.unpack('<I', head[4:8])[0])
    n = struct.unpack('<H', f.read(2))[0]
    sizes = {1: 1, 3: 2, 4: 4, 12: 8}
    codes = {1: 'B', 3: 'H', 4: 'I', 12: 'd'}
    tags = {}
    for _ in range(n):
        entry = f.read(12)
        tag, kind, count = struct.unpack('<HHI', entry[:8])
        if kind not in sizes:
            continue
        size = sizes[kind] * count
        if size <= 4:
            raw = entry[8:8 + size]
        else:
            here = f.tell()
            f.seek(struct.unpack('<I', entry[8:12])[0])
            raw = f.read(size)
            f.seek(here)
        tags[tag] = struct.unpack('<' + codes[kind] * count, raw)
    return tags


def band_of(art):
    """art: float array of artificial brightness in mcd/m2, negative or NaN = no data. Returns the class bytes."""
    valid = np.isfinite(art) & (art >= 0)
    total = np.where(valid, art, 0.0) + NATURAL
    mag = -2.5 * np.log10(total * 1e-3 / 1.08e5)      # cd/m2 -> mag/arcsec2
    cls = np.full(art.shape, 9, np.uint8)
    for i in range(len(THRESHOLDS) - 1, -1, -1):
        cls[mag >= THRESHOLDS[i]] = i + 1
    cls[~valid] = 0
    return cls


def build(src):
    with open(src, 'rb') as f:
        t = read_tags(f)
        width, height = t[256][0], t[257][0]
        tile = t[322][0]
        if t.get(259, (1,))[0] != 1 or t[258][0] != 32 or t.get(339, (0,))[0] != 3 or t[323][0] != tile:
            raise SystemExit('expected an uncompressed, square-tiled float32 TIFF')
        scale, tie = t[33550][0], t[33922]
        lon0, lat0 = tie[3], tie[4]
        offsets, counts = t[324], t[325]
        tx, ty = -(-width // tile), -(-height // tile)
        out_w, out_h = width // BLOCK, -(-height // BLOCK)
        grid = np.zeros((ty * tile // BLOCK, out_w), np.uint8)
        for r in range(ty):
            rows = np.zeros((tile, tx * tile), np.float32)
            for c in range(tx):
                i = r * tx + c
                f.seek(offsets[i])
                rows[:, c * tile:(c + 1) * tile] = np.frombuffer(f.read(counts[i]), '<f4').reshape(tile, tile)
            rows = rows[:, :out_w * BLOCK]
            bad = ~np.isfinite(rows) | (rows < 0)
            good = np.where(bad, 0.0, rows).astype(np.float64)
            n = (~bad).reshape(tile // BLOCK, BLOCK, out_w, BLOCK).sum(axis=(1, 3))
            s = good.reshape(tile // BLOCK, BLOCK, out_w, BLOCK).sum(axis=(1, 3))
            mean = np.where(n > 0, s / np.maximum(n, 1), -1.0)
            grid[r * tile // BLOCK:(r + 1) * tile // BLOCK] = band_of(mean)
        grid = grid[:out_h]
    return grid, lon0, lat0, scale * BLOCK


def pack(grid, lon0, lat0, cell):
    h, w = grid.shape
    bands = [zlib.compress(grid[r:r + BAND_ROWS].tobytes(), 9) for r in range(0, h, BAND_ROWS)]
    start = 44 + 4 * (len(bands) + 1)
    offsets = [start]
    for b in bands:
        offsets.append(offsets[-1] + len(b))
    head = b'BRTL' + struct.pack('<BBHIIdddI', 1, 0, BAND_ROWS, w, h, lon0, lat0, cell, len(bands))
    head += struct.pack('<%dI' % len(offsets), *offsets)
    return head + b''.join(bands)


def lookup(blob, lat, lon):
    """Reference reader (the app does the same in JavaScript): class byte at a place, or None outside the grid."""
    band_rows, w, h = struct.unpack('<HII', blob[6:16])
    lon0, lat0, cell = struct.unpack('<ddd', blob[16:40])
    n = struct.unpack('<I', blob[40:44])[0]
    offsets = struct.unpack('<%dI' % (n + 1), blob[44:44 + 4 * (n + 1)])
    row, col = math.floor((lat0 - lat) / cell), math.floor((lon - lon0) / cell)
    if not (0 <= row < h and 0 <= col < w):
        return None
    b = row // band_rows
    rows = zlib.decompress(blob[offsets[b]:offsets[b + 1]])
    return rows[(row - b * band_rows) * w + col]


if __name__ == '__main__':
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    out = sys.argv[2] if len(sys.argv) > 2 else 'data/bortle.bin'
    grid, lon0, lat0, cell = build(sys.argv[1])
    blob = pack(grid, lon0, lat0, cell)
    with open(out, 'wb') as f:
        f.write(blob)
    counts = np.bincount(grid.ravel(), minlength=10)
    print(f'{out}: {len(blob) / 1e6:.2f} MB, grid {grid.shape[1]}x{grid.shape[0]}, cell {cell:.6f} deg')
    print('cells per class 0..9:', counts.tolist())

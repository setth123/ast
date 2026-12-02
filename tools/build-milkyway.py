#!/usr/bin/env python3
"""Bakes the d3-celestial Milky Way outlines into data/milkyway.bin.

Usage: python3 tools/build-milkyway.py <path to milkyway.json> [output]

Input: five nested outlines (ol1 = faint outer edge ... ol5 = bright core), as GeoJSON
polygons whose longitude is the right ascension (-180..180) and latitude the declination.
Output: a 720 x 360 grid of bytes, one per 0.5 degree, row 0 = Dec +90, column 0 = RA 0 (RA grows
with the column), 0 = dark sky, 255 = the brightest part; zlib-compressed. The number of outlines
that contain a point gives its level, then a 1 degree blur smooths the steps.
"""
import json, sys, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 720, 360          # 0.5 degree per cell
BLUR = 2.0               # cells (1 degree)

def ring_mask(ring):
    """Boolean W x H mask (rows = declination) of one ring, with the RA 0/360 seam handled."""
    lon = [p[0] for p in ring]
    # unwrap: consecutive points never differ by more than 180 degrees
    for i in range(1, len(lon)):
        while lon[i] - lon[i - 1] > 180: lon[i] -= 360
        while lon[i] - lon[i - 1] < -180: lon[i] += 360
    lat = [p[1] for p in ring]
    if abs(lon[-1] - lon[0]) > 180:
        # An edge of the band itself: it runs once all the way round the sky and does not close in this
        # flat map. Take everything north of it (close the shape through the north pole); the XOR of two
        # such edges is the band between them.
        lon = lon + [lon[-1], lon[0]]
        lat = lat + [90, 90]
    out = np.zeros((H, W), dtype=bool)
    for off in (-360, 0, 360):                       # draw on a canvas 3 times as wide, then fold it
        img = Image.new('L', (3 * W, H), 0)
        pts = [((l + off + 360) * 2, (90 - b) * 2) for l, b in zip(lon, lat)]
        ImageDraw.Draw(img).polygon(pts, fill=1)
        a = np.asarray(img, dtype=bool)
        out |= a[:, :W] | a[:, W:2 * W] | a[:, 2 * W:]
    return out

def main():
    src = sys.argv[1]
    dst = sys.argv[2] if len(sys.argv) > 2 else 'data/milkyway.bin'
    features = json.load(open(src))['features']
    assert [f['id'] for f in features] == ['ol1', 'ol2', 'ol3', 'ol4', 'ol5'], 'unexpected outlines'
    level = np.zeros((H, W), dtype=np.float32)
    for f in features:
        inside = np.zeros((H, W), dtype=bool)
        for ring in f['geometry']['coordinates']:     # separate islands and holes: even-odd = XOR
            inside ^= ring_mask(ring)
        level += inside
    grid = level / 5 * 255
    padded = np.concatenate([grid[:, -20:], grid, grid[:, :20]], axis=1)   # blur must wrap around RA 0
    blurred = Image.fromarray(padded.astype(np.uint8)).filter(ImageFilter.GaussianBlur(BLUR))
    out = np.asarray(blurred)[:, 20:-20]
    raw = out.astype(np.uint8).tobytes()
    open(dst, 'wb').write(zlib.compress(raw, 9))
    print(f'{W}x{H}, {len(raw)} bytes raw, {len(zlib.compress(raw, 9))} bytes compressed, '
          f'{(out > 0).mean() * 100:.1f}% of the sky above zero, max {out.max()}')

main()

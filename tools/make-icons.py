"""Generates icons/icon-192.png, icon-512.png and icon-maskable-512.png.
Orion on the night-mode background. Needs Pillow. Run: python3 tools/make-icons.py
"""
import os
from PIL import Image, ImageDraw

BG = (5, 7, 13)
LINE = (58, 90, 122)
STAR = (242, 238, 230)
AMBER = (232, 176, 74)

# (x, y, radius) in 0..1 units; kept inside the central 80% so it survives maskable cropping.
STARS = {
    "betelgeuse": (0.34, 0.30, 0.050, AMBER),
    "bellatrix": (0.66, 0.31, 0.034, STAR),
    "alnitak": (0.42, 0.51, 0.030, STAR),
    "alnilam": (0.50, 0.50, 0.030, STAR),
    "mintaka": (0.58, 0.49, 0.030, STAR),
    "saiph": (0.36, 0.72, 0.030, STAR),
    "rigel": (0.68, 0.74, 0.046, STAR),
}
LINES = [("betelgeuse", "bellatrix"), ("betelgeuse", "alnitak"), ("bellatrix", "mintaka"),
         ("alnitak", "alnilam"), ("alnilam", "mintaka"), ("alnitak", "saiph"), ("mintaka", "rigel")]

def draw(size):
    s = size * 4  # supersample for smooth edges
    img = Image.new("RGB", (s, s), BG)
    d = ImageDraw.Draw(img)
    for a, b in LINES:
        d.line([(STARS[a][0] * s, STARS[a][1] * s), (STARS[b][0] * s, STARS[b][1] * s)], fill=LINE, width=max(2, s // 90))
    for x, y, r, color in STARS.values():
        d.ellipse([(x - r) * s, (y - r) * s, (x + r) * s, (y + r) * s], fill=color)
    return img.resize((size, size), Image.LANCZOS)

out = os.path.join(os.path.dirname(__file__), "..", "icons")
os.makedirs(out, exist_ok=True)
draw(512).save(os.path.join(out, "icon-512.png"))
draw(192).save(os.path.join(out, "icon-192.png"))
draw(512).save(os.path.join(out, "icon-maskable-512.png"))  # full-bleed background + safe-zone content
print("icons written to", os.path.abspath(out))

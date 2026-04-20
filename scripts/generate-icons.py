"""Generate PNG icons for the M-Code Formatierer Chrome extension.

Run from the repo root:
    pip install Pillow
    python scripts/generate-icons.py

Writes icon{16,32,48,128}.png into extension/icons/.
"""
from PIL import Image, ImageDraw
import os

# Repo root = parent of this script's directory
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "extension", "icons")
os.makedirs(OUT, exist_ok=True)

# Power Query-ish green palette
BG = (17, 24, 39)          # slate-900
ACCENT = (16, 185, 129)    # emerald-500
ACCENT2 = (5, 150, 105)    # emerald-600
FG = (243, 244, 246)       # gray-100


def draw_icon(size):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # rounded square background
    r = int(size * 0.22)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=BG)
    # accent bar (left)
    d.rounded_rectangle(
        [int(size * 0.10), int(size * 0.18),
         int(size * 0.22), int(size * 0.82)],
        radius=int(size * 0.04), fill=ACCENT
    )
    # "M" stylized with three bars on the right
    bar_w = max(2, int(size * 0.08))
    x0 = int(size * 0.34)
    gap = int(size * 0.10)
    for i, h_frac in enumerate([0.55, 0.70, 0.45]):
        x = x0 + i * (bar_w + gap)
        h = int(size * h_frac)
        y0 = int(size * 0.82) - h
        color = ACCENT if i % 2 == 0 else ACCENT2
        d.rounded_rectangle(
            [x, y0, x + bar_w, int(size * 0.82)],
            radius=int(size * 0.03), fill=color
        )
    # small dot (cursor / format indicator)
    dot = max(3, int(size * 0.08))
    d.ellipse(
        [size - int(size * 0.28), size - int(size * 0.28),
         size - int(size * 0.28) + dot, size - int(size * 0.28) + dot],
        fill=FG
    )
    return img


for s in (16, 32, 48, 128):
    img = draw_icon(s)
    img.save(os.path.join(OUT, f"icon{s}.png"))
    print("wrote", s)
print("done ->", OUT)

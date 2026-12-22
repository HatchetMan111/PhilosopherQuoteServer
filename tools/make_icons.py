#!/usr/bin/env python3
"""Erzeugt die PWA-/Favicon-Icons für Philosopher Quotes (Pillow).

Aufruf: python3 tools/make_icons.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "frontend" / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

FONT_SERIF_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
GOLD = (214, 178, 112)
GOLD_LIGHT = (240, 213, 160)
INK_CENTER = (24, 34, 52)
INK_EDGE = (8, 12, 19)


def _lerp(a: int, b: int, t: float) -> int:
    return int(round(a + (b - a) * t))


def _make_icon(size: int, *, maskable: bool = False) -> Image.Image:
    scale = 4
    s = 1024
    img = Image.new("RGB", (s, s), INK_EDGE)
    px = img.load()
    # Radialer Verlauf: warmes Nachtblau in der Mitte, dunkles Ink außen.
    for y in range(s):
        for x in range(s):
            dx = (x - s / 2) / (s / 2)
            dy = (y - s / 2) / (s / 2)
            d = min(1.0, (dx * dx + dy * dy) ** 0.5)
            px[x, y] = (
                _lerp(INK_CENTER[0], INK_EDGE[0], d),
                _lerp(INK_CENTER[1], INK_EDGE[1], d),
                _lerp(INK_CENTER[2], INK_EDGE[2], d),
            )

    draw = ImageDraw.Draw(img, "RGBA")
    # Goldener Ring – bei maskable bewusst innerhalb der 80%-Safe-Zone.
    ring_r = 360 if maskable else 415
    ring_w = 14 if maskable else 16
    cx = cy = s // 2
    draw.ellipse(
        (cx - ring_r, cy - ring_r, cx + ring_r, cy + ring_r),
        outline=(*GOLD, 255),
        width=ring_w,
    )
    inner_r = ring_r - 46
    draw.ellipse(
        (cx - inner_r, cy - inner_r, cx + inner_r, cy + inner_r),
        outline=(*GOLD, 90),
        width=4,
    )
    # Feine Eckpunkte als klassische Ornamente.
    for angle in range(0, 360, 45):
        import math

        a = math.radians(angle)
        r1 = ring_r - 14
        r2 = ring_r + 22
        x1 = cx + r1 * math.cos(a)
        y1 = cy + r1 * math.sin(a)
        x2 = cx + r2 * math.cos(a)
        y2 = cy + r2 * math.sin(a)
        draw.line((x1, y1, x2, y2), fill=(*GOLD, 160), width=8)

    # Großes öffnendes Anführungszeichen.
    font_size = 430 if maskable else 520
    font = ImageFont.truetype(FONT_SERIF_BOLD, font_size)
    glyph = "\u201c"
    bbox = draw.textbbox((0, 0), glyph, font=font)
    gw, gh = bbox[2] - bbox[0], bbox[3] - bbox[1]
    gx = cx - gw / 2 - bbox[0]
    gy = cy - gh / 2 - bbox[1] - (24 if not maskable else 14)
    # Schatten + heller Goldverlauf-Ersatz (zweilagig).
    draw.text((gx + 8, gy + 10), glyph, font=font, fill=(0, 0, 0, 140))
    draw.text((gx, gy), glyph, font=font, fill=(*GOLD, 255))
    # Highlight-Kante oben links (leicht versetzt, dünn).
    hi_layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hi_layer)
    hd.text((gx - 3, gy - 4), glyph, font=font, fill=(*GOLD_LIGHT, 110))
    img.paste(hi_layer, (0, 0), hi_layer)

    img = img.resize((size * scale, size * scale), Image.LANCZOS)
    # Kleine Zielgröße exakt (bereits durch LANCZOS auf scale*size -> size).
    img = img.resize((size, size), Image.LANCZOS)
    return img


def main() -> None:
    targets = {
        "icon-192.png": _make_icon(192),
        "icon-512.png": _make_icon(512),
        "icon-maskable-512.png": _make_icon(512, maskable=True),
        "apple-touch-icon-180.png": _make_icon(180),
        "favicon-32.png": _make_icon(32),
    }
    for name, img in targets.items():
        img.save(OUT / name, "PNG", optimize=True)
        print(f"geschrieben: {OUT / name} ({img.size[0]}x{img.size[1]})")

    (ROOT / "frontend" / "public" / "favicon.svg").write_text(
        """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="72%">
      <stop offset="0" stop-color="#182234"/>
      <stop offset="1" stop-color="#080c13"/>
    </radialGradient>
  </defs>
  <rect width="64" height="64" rx="14" fill="url(#bg)"/>
  <circle cx="32" cy="32" r="25" fill="none" stroke="#d6b270" stroke-width="2.2"/>
  <circle cx="32" cy="32" r="20" fill="none" stroke="#d6b270" stroke-opacity=".35" stroke-width=".9"/>
  <text x="32" y="46" text-anchor="middle" font-family="Georgia, 'DejaVu Serif', serif" font-weight="700" font-size="44" fill="#d6b270">\u201c</text>
</svg>
""",
        encoding="utf-8",
    )
    print("geschrieben:", ROOT / "frontend" / "public" / "favicon.svg")


if __name__ == "__main__":
    main()

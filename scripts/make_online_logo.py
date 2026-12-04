"""Make images/gta6-online.png: the app's Grand Theft Auto VI logo (images/gta6.png) with a red
ONLINE word across its foot, for the GTA Online side of the Library.

    python scripts/make_online_logo.py

The word is set in a heavy condensed face (Impact, from Windows) in red with the logo's own deep
purple outline, so it reads as part of the same badge. Needs Pillow.
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'images', 'gta6.png')
OUT = os.path.join(ROOT, 'images', 'gta6-online.png')
FONT = os.path.join(os.environ.get('WINDIR', r'C:\Windows'), 'Fonts', 'impact.ttf')

RED = (232, 16, 24, 255)
OUTLINE = (42, 6, 52, 255)   # the deep purple round the logo's letters
EDGE = (255, 255, 255, 255)  # a thin white line inside the outline, as on the logo's lettering


def main():
    logo = Image.open(SRC).convert('RGBA')
    w, h = logo.size
    word = 'ONLINE'
    size = int(h * 0.30)
    font = ImageFont.truetype(FONT, size)
    # Fit the word to about 82% of the logo's width.
    while font.getlength(word) > w * 0.82:
        size -= 2
        font = ImageFont.truetype(FONT, size)
    tw = font.getlength(word)
    asc, desc = font.getmetrics()
    th = asc + desc
    stroke = max(6, size // 9)
    pad = stroke * 2
    # The word overlaps the logo's foot by about 40% of its height, like the "auto" line above it.
    overlap = int(th * 0.40)
    canvas = Image.new('RGBA', (w, h + th - overlap + pad), (0, 0, 0, 0))
    canvas.alpha_composite(logo, (0, 0))
    x = (w - tw) / 2
    y = h - overlap - (th - asc) * 0.25
    d = ImageDraw.Draw(canvas)
    d.text((x, y), word, font=font, fill=OUTLINE, stroke_width=stroke + stroke // 2, stroke_fill=OUTLINE)
    d.text((x, y), word, font=font, fill=RED, stroke_width=max(2, stroke // 3), stroke_fill=EDGE)
    d.text((x, y), word, font=font, fill=RED)
    canvas = canvas.crop(canvas.getbbox())
    canvas.save(OUT, optimize=True)
    print('wrote', OUT, canvas.size)


if __name__ == '__main__':
    main()

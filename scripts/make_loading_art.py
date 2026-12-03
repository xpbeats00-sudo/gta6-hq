"""Make the loading-screen art set: official GTA VI artwork as clean 1920x1080 pictures.

    python scripts/make_loading_art.py

Writes images/loading/<name>.jpg. Each picture is the official artwork from images/artwork/, scaled
to 1920x1080 (the sources are 16:9, so nothing is cut off), with one light, shared grade so the set
reads as one series: a touch more contrast and colour, violet in the shadows, warmth in the lights,
and a soft vignette. Nothing is painted over the people or places.

One picture is an edit, `hot-pursuit`: Jason's motorbike chase with the police car's light bar
glowing red and blue and the helicopter's searchlight on the road. The lights are added glow only
(drawn shapes, blurred and screened on); the artwork underneath is unchanged.

Records for every picture are in data/media.json (derived_from the artwork). It also draws
installer/uninstall-art.png, the banner on the uninstaller's own screen. Needs Pillow.
"""
import os
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'images', 'loading')
W, H = 1920, 1080

# name in images/loading/ -> the official artwork it is made from
SET = {
    'hot-pursuit': 'jason-motorbike-police.webp',
    'motorbike-chase': 'jason-motorbike-police.webp',
    'canal-police-raid': 'canal-police-raid.webp',
    'bank-job': 'jason-lucia-bank-robbery.webp',
    'night-drive': 'jason-lucia-convertible-night.webp',
    'muscle-car-couple': 'couple-on-muscle-car.webp',
    'pastel-palms': 'muscle-car-pastel-palms.jpg',
    'vice-city-sunset': 'vice-city-sunset.jpg',
    'skyline-at-night': 'vice-city-skyline-night.webp',
    'boat-day': 'cal-hampton-boat.webp',
    'biker-standoff': 'jason-biker-standoff.webp',
    'ocean-view': 'real-dimez-ocean-view.webp',
    'dawn-of-the-heist': 'dawn-of-the-heist.jpg',
    'pier-showdown': 'pier-showdown.jpg',
    'the-duffel': 'raul-bautista-duffel.webp',
    'hilltop-sunset': 'hilltop-sunset.webp',
    'car-meet': 'car-meet-selfie.webp',
    'gas-station': 'jason-lucia-gas-station.webp',
}


def fit(path):
    """The artwork scaled to fill 1920x1080, centred (a 16:9 source loses nothing)."""
    src = Image.open(os.path.join(ROOT, 'images', 'artwork', path)).convert('RGB')
    scale = max(W / src.width, H / src.height)
    src = src.resize((round(src.width * scale), round(src.height * scale)), Image.LANCZOS)
    left, top = (src.width - W) // 2, (src.height - H) // 2
    return src.crop((left, top, left + W, top + H))


def grade(img):
    """The shared look: a little contrast and colour, violet shadows, warm lights, a soft vignette."""
    img = ImageEnhance.Contrast(img).enhance(1.06)
    img = ImageEnhance.Color(img).enhance(1.08)
    lum = img.convert('L')
    shadows = lum.point(lambda v: round(max(0, 110 - v) * 0.22))     # strongest in the darkest parts
    lights = lum.point(lambda v: round(max(0, v - 170) * 0.16))      # strongest in the brightest parts
    img = Image.composite(Image.new('RGB', img.size, (40, 18, 78)), img, shadows)
    img = Image.composite(Image.new('RGB', img.size, (255, 190, 120)), img, lights)
    vignette = Image.new('L', img.size, 0)
    ImageDraw.Draw(vignette).ellipse([-W * 0.25, -H * 0.3, W * 1.25, H * 1.3], fill=255)
    vignette = vignette.filter(ImageFilter.GaussianBlur(180)).point(lambda v: 255 - round((255 - v) * 0.45))
    return Image.composite(img, Image.new('RGB', img.size, (8, 6, 16)), vignette)


def glow(size, shapes, blur):
    """Coloured light: each (kind, box or points, colour) drawn on black, blurred, to be screened on."""
    layer = Image.new('RGB', size, (0, 0, 0))
    d = ImageDraw.Draw(layer)
    for kind, geo, colour in shapes:
        (d.ellipse if kind == 'ellipse' else d.polygon)(geo, fill=colour)
    return layer.filter(ImageFilter.GaussianBlur(blur))


def hot_pursuit(img):
    """Police lights on the chase: red and blue bloom on the light bar, the helicopter's searchlight."""
    # The light bar sits across the police car's roof (about x 1350-1600, y 360-420 at 1920 wide).
    bloom = glow(img.size, [('ellipse', (1250, 300, 1480, 480), (255, 30, 60)),
                            ('ellipse', (1480, 260, 1720, 450), (40, 90, 255))], 70)
    core = glow(img.size, [('ellipse', (1345, 372, 1430, 410), (255, 120, 130)),
                           ('ellipse', (1545, 340, 1640, 380), (150, 190, 255))], 14)
    # The searchlight: a soft cone from the helicopter (top right) down across the wet road.
    beam = glow(img.size, [('polygon', [(1500, 120), (1545, 120), (1900, 1080), (1150, 1080)], (70, 80, 110))], 60)
    img = ImageChops.screen(img, ImageEnhance.Brightness(bloom).enhance(0.85))
    img = ImageChops.screen(img, core)
    return ImageChops.screen(img, beam)


def uninstall_banner():
    """installer/uninstall-art.png: the picture at the top of the uninstaller's own 'are you sure'
    screen (640 x 250 at 100%, drawn at twice that). The sunset, darkened toward the bottom left,
    with "Leaving Leonida?" in the app's display face."""
    from PIL import ImageFont
    w, h = 1280, 500
    img = Image.open(os.path.join(OUT, 'vice-city-sunset.jpg')).convert('RGB')
    scale = w / img.width
    img = img.resize((w, round(img.height * scale)), Image.LANCZOS)
    top = round((img.height - h) * 0.42)
    img = img.crop((0, top, w, top + h))
    shade = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(shade)
    for y in range(h):
        d.line([(0, y), (w, y)], fill=round(225 * max(0, (y - h * 0.35) / (h * 0.65)) ** 1.3))
    img = Image.composite(Image.new('RGB', (w, h), (11, 10, 22)), img, shade)
    side = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(side)
    for x in range(w):
        d.line([(x, 0), (x, h)], fill=round(150 * max(0, 1 - x / (w * 0.55))))
    img = Image.composite(Image.new('RGB', (w, h), (11, 10, 22)), img, side)
    d = ImageDraw.Draw(img)
    face = os.path.join(os.environ.get('WINDIR', r'C:\Windows'), 'Fonts', 'bahnschrift.ttf')
    big = ImageFont.truetype(face, 92)
    try:
        big.set_variation_by_name('Bold')
    except Exception:
        pass
    small = ImageFont.truetype(face, 30)
    d.text((64, h - 210), 'UNINSTALL GTA 6 HQ', font=small, fill=(255, 196, 107))
    d.text((60, h - 168), 'LEAVING LEONIDA?', font=big, fill=(247, 243, 247))
    for x in range(64, 64 + 360):  # a short sunset rule under the title
        t = (x - 64) / 360
        colour = tuple(round(a + (b - a) * t) for a, b in zip((247, 161, 60), (124, 63, 214)))
        d.line([(x, h - 52), (x, h - 47)], fill=colour)
    path = os.path.join(ROOT, 'installer', 'uninstall-art.png')
    img.save(path, optimize=True)
    print(f'uninstall-art.png  {os.path.getsize(path) // 1024} KB')


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, source in SET.items():
        img = fit(source)
        if name == 'hot-pursuit':
            img = hot_pursuit(img)
        img = grade(img)
        path = os.path.join(OUT, f'{name}.jpg')
        img.save(path, quality=88, optimize=True, progressive=True)
        print(f'{name}.jpg  {os.path.getsize(path) // 1024} KB  from {source}')
    uninstall_banner()


if __name__ == '__main__':
    main()

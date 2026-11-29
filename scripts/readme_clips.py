"""Join the frames scripts/readme_clips.mjs recorded into the README's animated pictures.

    python scripts/readme_clips.py <folder with the frames> [--fps 30] [--width 860] [--quality 58]

For each clip folder (numbered JPEGs and times.json) it writes docs/media/<name>.webp. The recording
has a frame for every change on screen, at uneven times; the clip takes the frame that was showing at
each tick of a steady clock, so it plays at the speed it happened and stays a size GitHub will serve.
Animated WebP plays on GitHub for everyone; a GIF is paused for readers with animations off.
Needs Pillow.
"""
import json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1]
def option(flag, default):
    return int(sys.argv[sys.argv.index(flag) + 1]) if flag in sys.argv else default


fps, width, quality = option('--fps', 30), option('--width', 860), option('--quality', 58)

for name in sorted(os.listdir(src)):
    folder = os.path.join(src, name)
    times_file = os.path.join(folder, 'times.json')
    if not os.path.isfile(times_file):
        continue
    times = json.load(open(times_file))
    files = sorted(f for f in os.listdir(folder) if f.endswith('.jpg'))
    frames, at = [], 0
    ticks = int((times[-1] + 1.2) * fps)   # the last frame rests a moment before the clip loops
    for tick in range(ticks):
        while at + 1 < len(times) and times[at + 1] <= tick / fps:
            at += 1
        im = Image.open(os.path.join(folder, files[at])).convert('RGB')
        if im.width != width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        frames.append(im)
    holds = [round(1000 * (i + 1) / fps) - round(1000 * i / fps) for i in range(len(frames))]
    out = os.path.join(ROOT, 'docs', 'media', name + '.webp')
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=holds, loop=0, quality=quality, method=4)
    total = sum(holds) / 1000
    print(f'{name}.webp: {len(frames)} frames, {total:.1f} s, about {len(frames) / total:.0f} a second, {os.path.getsize(out) / 1e6:.1f} MB')

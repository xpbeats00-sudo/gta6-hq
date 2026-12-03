"""Draw the trophy and achievement icons for the Trophy Guides page.

    python scripts/make_trophy_icons.py

Writes images/ui/trophies/:
  ps-platinum.svg, ps-gold.svg, ps-silver.svg, ps-bronze.svg   a trophy cup in each grade's metal,
                                                               in the manner of PlayStation's trophies
  xbox-achievement.svg                                         an achievement badge in Xbox green
  xbox-mythic.svg                                              the Mythic badge (Xbox's reward for every
                                                               original achievement): a star in a laurel

These are this project's own drawings, made to look like the consoles' icons without copying their
files or using Sony's or Microsoft's logos (no licensed files exist to use instead). To use the real
icons, put files with the same names in that folder.
"""
import math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'images', 'ui', 'trophies')

# light, mid, dark, outline for each metal
METALS = {
    'platinum': ('#f6f9ff', '#c4d2ea', '#7b8fb2', '#4f6185'),
    'gold': ('#fff3b0', '#f2bb36', '#a66d12', '#6e4508'),
    'silver': ('#fbfcfd', '#bcc6cf', '#6f7c89', '#4a5560'),
    'bronze': ('#f6bf91', '#c47b47', '#7c3f1c', '#542812'),
}

CUP = ('M18 9h28v9c0 10.5-6 18.2-14 19.4C24 36.2 18 28.5 18 18z'          # the bowl
       'M29 37h6v6.5h-6z'                                                  # the stem
       'M22.5 43.5h19l2.5 7.5h-24z'                                        # the foot
       'M17 51h30a1.6 1.6 0 0 1 1.6 1.6V56H15.4v-3.4A1.6 1.6 0 0 1 17 51z')  # the plinth
HANDLES = 'M18 12.5h-6.2c-.4 8.6 3.6 13.6 9 15.2M46 12.5h6.2c.4 8.6-3.6 13.6-9 15.2'


def ps_cup(grade):
    light, mid, dark, line = METALS[grade]
    sparkle = ('<path d="M50 4.5l1.4 3.6 3.6 1.4-3.6 1.4L50 14.5l-1.4-3.6-3.6-1.4 3.6-1.4z" fill="#ffffff" opacity="0.95"/>'
               '<path d="M55.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="#ffffff" opacity="0.8"/>') if grade == 'platinum' else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="{grade.title()} trophy">
  <defs>
    <linearGradient id="m" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="{light}"/><stop offset="0.45" stop-color="{mid}"/><stop offset="1" stop-color="{dark}"/>
    </linearGradient>
    <linearGradient id="s" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.75"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <path d="{HANDLES}" fill="none" stroke="{line}" stroke-width="3.4" stroke-linecap="round"/>
  <path d="{HANDLES}" fill="none" stroke="url(#m)" stroke-width="2" stroke-linecap="round"/>
  <path d="{CUP}" fill="url(#m)" stroke="{line}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M21 11.5h5.5v8c0 7 2.2 12 5 14.6-4.6-1.6-10.5-7.2-10.5-15.3z" fill="url(#s)"/>
  <path d="M17.5 52.5h29" stroke="#ffffff" stroke-opacity="0.45" stroke-width="0.8"/>
  {sparkle}
</svg>
'''


def xbox_achievement():
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Achievement">
  <defs>
    <radialGradient id="g" cx="0.35" cy="0.3" r="0.8">
      <stop offset="0" stop-color="#5fd35f"/><stop offset="0.55" stop-color="#16a316"/><stop offset="1" stop-color="#0a5c0a"/>
    </radialGradient>
  </defs>
  <circle cx="32" cy="32" r="29.5" fill="url(#g)" stroke="#063f06" stroke-width="1.5"/>
  <circle cx="32" cy="32" r="25.5" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.2"/>
  <g transform="translate(13.6 13.4) scale(0.575)">
    <path d="{HANDLES}" fill="none" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>
    <path d="{CUP}" fill="#ffffff"/>
  </g>
</svg>
'''


def xbox_mythic():
    # Laurel: two branches meet at the bottom and climb the sides of the disc to about halfway up.
    # Each step along a branch has a pair of pointed leaves, angled up the branch and splayed apart,
    # shrinking toward the top. (SVG angles: 90 is straight down; a leaf is drawn pointing up.)
    leaf = 'M0-4.6C2.1-2.2 2.1 2.2 0 4.6-2.1 2.2-2.1-2.2 0-4.6z'
    leaves, stems = [], []
    for side in (-1, 1):
        points = []
        for i in range(6):
            deg = 97 + i * 13.5 if side < 0 else 83 - i * 13.5
            t = math.radians(deg)
            x, y = 32 + 24.5 * math.cos(t), 30 + 24.5 * math.sin(t)
            points.append(f'{x:.1f},{y:.1f}')
            along = deg + 180 if side < 0 else deg      # pointing up the branch
            scale = 1 - i * 0.07
            for splay in (-30, 30):
                leaves.append(f'<path d="{leaf}" transform="translate({x:.1f} {y:.1f}) rotate({along + splay:.0f}) translate(0 -3.2) scale({scale:.2f})"/>')
        stems.append(f'<polyline points="{" ".join(points)}"/>')
    star = 'M32 8l5.2 18.8L56 32l-18.8 5.2L32 56l-5.2-18.8L8 32l18.8-5.2z'
    small = 'M32 15.5l3.2 13.3 13.3 3.2-13.3 3.2-3.2 13.3-3.2-13.3L15.5 32l13.3-3.2z'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Mythic">
  <defs>
    <radialGradient id="b" cx="0.5" cy="0.4" r="0.7">
      <stop offset="0" stop-color="#3fbf86"/><stop offset="0.7" stop-color="#16774e"/><stop offset="1" stop-color="#0b4a31"/>
    </radialGradient>
    <linearGradient id="st" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f4fff9"/><stop offset="0.5" stop-color="#b9ead2"/><stop offset="1" stop-color="#6fbf98"/>
    </linearGradient>
    <radialGradient id="core" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="32" cy="30" r="21" fill="url(#b)" stroke="#0b4a31" stroke-width="1"/>
  <g fill="none" stroke="#5fbf92" stroke-width="0.9" stroke-linecap="round">{''.join(stems)}</g>
  <g fill="#9fe6c2" stroke="#2f8f64" stroke-width="0.45">{''.join(leaves)}</g>
  <g transform="translate(32 30) rotate(45) translate(-32 -30)"><path d="{small}" transform="translate(0 -2)" fill="#7fd1ab" stroke="#2f8f64" stroke-width="0.6"/></g>
  <path d="{star}" transform="translate(0 -2)" fill="url(#st)" stroke="#3f9e74" stroke-width="0.8" stroke-linejoin="round"/>
  <path d="M32 21l2.6 9 -2.6 9 -2.6 -9z" transform="translate(0 -2)" fill="#ffffff" opacity="0.7"/>
  <circle cx="32" cy="30" r="5" fill="url(#core)"/>
</svg>
'''


def main():
    os.makedirs(OUT, exist_ok=True)
    files = {f'ps-{g}.svg': ps_cup(g) for g in METALS}
    files['xbox-achievement.svg'] = xbox_achievement()
    files['xbox-mythic.svg'] = xbox_mythic()
    for name, svg in files.items():
        open(os.path.join(OUT, name), 'w', encoding='utf-8', newline='\n').write(svg)
        print(name)


if __name__ == '__main__':
    main()

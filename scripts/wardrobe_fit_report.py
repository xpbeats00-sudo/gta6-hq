"""Write docs/wardrobe/WARDROBE-COMPATIBILITY-REPORT.md from scripts/wardrobe_fit.mjs's measurements.

    node scripts/wardrobe_fit.mjs http://127.0.0.1:4664 <folder>          measure (and contact sheets)
    python scripts/wardrobe_fit_report.py <folder> [<folder measured before a change>]

With a second folder, the report also gives the counts before, to show what a change did.
Contact sheets are copied to docs/wardrobe/contact-sheets/ at a smaller size.
"""
import json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOC = os.path.join(ROOT, 'docs', 'wardrobe', 'WARDROBE-COMPATIBILITY-REPORT.md')
SHEETS = os.path.join(ROOT, 'docs', 'wardrobe', 'contact-sheets')
# Hair is made of flat cards and eyewear's arms are meant to pass behind the head, so neither has an
# outside to break through in the sense measured: reported apart, not counted as faults.
APART = ('hair-', 'glasses-', 'shades-')
OPEN_SHOES = ('flip-flops', 'sandals', 'slides', 'heels-strappy')


def load(folder):
    return json.load(open(os.path.join(folder, 'fit.json'), encoding='utf-8'))


def worst(rows):
    """Largest fraction of the outline broken through, and where."""
    best = (0.0, '', 0, 0)
    for k, r in rows.items():
        if r['outline'] <= 80:
            continue
        f = max(r['skin'], r['layer']) / r['outline']
        if f > best[0]:
            best = (f, k, r['skin'], r['layer'])
    return best


def summary(d):
    out = {}
    for who, c in d['characters'].items():
        g = {p: worst(x['rows']) for p, x in c['garments'].items()}
        pr = {n: worst(v) for n, v in c['pairs'].items()}
        out[who] = (g, pr)
    return out


def counts(g, t):
    real = [p for p in g if not p.startswith(APART)]
    return sum(g[p][0] > t for p in real), len(real)


def main():
    now = load(sys.argv[1])
    before = load(sys.argv[2]) if len(sys.argv) > 2 else None
    S, B = summary(now), summary(before) if before else None
    pushed = {w: json.load(open(os.path.join(ROOT, 'ui', 'models', 'wardrobe', f'{w}.json')))['pushedOut'] for w in S}
    L = ['# Wardrobe compatibility report: what shows through what', '',
         f'Measured {now["at"][:10]} in {now["engine"]} by `scripts/wardrobe_fit.mjs`, written by `scripts/wardrobe_fit_report.py`. '
         'The geometric report (`COMPATIBILITY-REPORT.md`, `scripts/wardrobe_compat.py`) is still written and still checks the files; this one measures what can be seen.', '',
         '## How it is measured', '',
         'Each garment part is put on each character over the catalogue\'s default outfit and drawn by the Wardrobe\'s own viewer, at 200 x 320, three times, each pixel holding its distance from the camera:',
         '1. the garment alone, its outside only (its inside seen through a neckline does not count);',
         '2. the body, as the Wardrobe draws it (less the faces clothes cover);',
         '3. the garments worn under it (bottoms under a top, a top under a jacket).', '',
         'A pixel of the garment\'s outline where the body or a lower layer lies between 2 mm and 4 cm in front of the cloth is something breaking through it. '
         'Further in front is something passing in front of it (an arm in front of a vest), which is not a fault. '
         'This is done from the front, the side and the back, standing still and with the arms raised (the "Arms up" motion at its highest), so a sleeve that tears open as the arm moves counts too. '
         'Figures are the largest share of the outline broken through, over those six pictures.', '',
         'Not counted as faults, and listed apart: hair (flat cards, both sides, with no outside in this sense) and eyewear (its arms are meant to go behind the head). Open shoes are counted, but toes over a strap are by design.', '',
         '## What changed in this round', '',
         '- **Garments kept out of the body** (`scripts/make_wardrobe_models.py`, `push_out`): a garment point up to 4 cm inside the body, or under 3 mm above it, is moved out along the body\'s normal to 3 mm above the skin. Only those points move; nothing is pushed out wholesale. '
         f'Points moved: Jason {sum(pushed.get("jason", {}).values()):,} over {len(pushed.get("jason", {}))} parts, Lucia {sum(pushed.get("lucia", {}).values()):,} over {len(pushed.get("lucia", {}))} parts (per part in the models\' `pushedOut`).',
         '- **A top under a jacket** (`ui/wardrobe3d.js`, `coveredIndices`): the top\'s triangles that lie under the jacket\'s cloth, away from its collar, cuffs and hem, are not drawn, as the body\'s are not under clothes. The two were cut for different bodies and broke through each other in patches.', '']
    L += ['## Counts', '', '| | Garments over 1% | over 3% | over 5% | Jacket-over-top pairs over 3% |', '|---|---:|---:|---:|---:|']
    for who, (g, pr) in S.items():
        cells = []
        for t in (0.01, 0.03, 0.05):
            n, total = counts(g, t)
            was = f' (was {counts(B[who][0], t)[0]})' if B else ''
            cells.append(f'{n} of {total}{was}')
        pn = sum(v[0] > 0.03 for v in pr.values())
        pw = f' (was {sum(v[0] > 0.03 for v in B[who][1].values())})' if B else ''
        L.append(f'| {who.title()} | {" | ".join(cells)} | {pn} of {len(pr)}{pw} |')
    L.append('')
    for who, (g, pr) in S.items():
        L += [f'## {who.title()}: the garments that still show something', '', '| Part | Worst | Where | Skin px | Lower layer px | Points moved out |', '|---|---:|---|---:|---:|---:|']
        for p, (f, k, sk, la) in sorted(g.items(), key=lambda x: -x[1][0]):
            if p.startswith(APART) or f <= 0.01:
                continue
            note = ' (open shoe: toes over a strap)' if p in OPEN_SHOES else ''
            L.append(f'| {p}{note} | {f * 100:.1f}% | {k} | {sk} | {la} | {pushed[who].get(p, 0):,} |')
        L += ['', f'**Risky combinations** (jacket over top, worst first):', '', '| Pair | Worst | Where |', '|---|---:|---|']
        for n, (f, k, _, _) in sorted(pr.items(), key=lambda x: -x[1][0])[:8]:
            L.append(f'| {n} | {f * 100:.1f}% | {k} |')
        L += ['', f'**Listed apart** (hair, eyewear): ' + ', '.join(f'{p} {v[0] * 100:.0f}%' for p, v in sorted(g.items(), key=lambda x: -x[1][0]) if p.startswith(APART) and v[0] > 0.02), '']
    L += ['## Contact sheets', '',
          'Every garment part on each character, lit as in the Wardrobe, framed on the garment: front, side and back. In `docs/wardrobe/contact-sheets/`:', '']
    os.makedirs(SHEETS, exist_ok=True)
    for who in S:
        for view in ('front', 'side', 'back'):
            src = os.path.join(sys.argv[1], f'sheet-{who}-{view}.jpg')
            if not os.path.exists(src):
                continue
            im = Image.open(src).convert('RGB')
            im = im.resize((im.width * 3 // 4, im.height * 3 // 4), Image.LANCZOS)
            name = f'{who}-{view}.jpg'
            im.save(os.path.join(SHEETS, name), quality=72, optimize=True)
            L.append(f'- [{who.title()}, {view}](contact-sheets/{name})')
    L += ['', '## Known limits', '',
          '- Measured at bind pose and one raised-arms pose; walking poses are not sampled.',
          '- 200 x 320 pictures: breaks smaller than a pixel at that size (about 7 mm on the body) are not seen.',
          '- The occlusion of a top under a jacket hides what is covered; it does not re-fit either garment. A jacket and a top cut for very different bodies can still show a seam at the collar or cuff, where the top is meant to show.',
          '- The 4 cm limit: a body part breaking through by more than 4 cm would be read as passing in front. None was seen in the contact sheets.', '']
    open(DOC, 'w', encoding='utf-8', newline='\n').write('\n'.join(L))
    print(f'wrote {DOC}')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main()

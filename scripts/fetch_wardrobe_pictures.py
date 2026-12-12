"""Fetch real pictures of the Wardrobe's game items and write ui/wardrobe-pictures.js.

    python scripts/fetch_wardrobe_pictures.py            fetch what is missing, write the list
    python scripts/fetch_wardrobe_pictures.py --dry-run  say what would be fetched

The pictures are in-game captures of each item, published by two fan sites whose robots.txt
allows AI agents (checked 8 December 2026):
  1. GTA Town (gtatown.com/style/clothes): a 400 x 400 crop of the item worn in the game, per
     colour. Used first.
  2. GTA 6 Easter Eggs (gta6eastereggs.com/gta-6/clothing): a 256 x 198 shot in the store, per
     character. Used only where GTA Town has none.
They are matched to the catalogue by item name. Each picture is checked to be an image, kept in
images/wardrobe/ and given a rights record in data/media.json: the game imagery is Rockstar's,
the capture is the site's; neither site's licence covers reuse, so the record says
"permission_required", and every card credits and links the site. Removed on request.

Needs Pillow. Writes nothing for an item whose picture cannot be fetched or read.
"""
import html, io, json, os, re, sys, time, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'images', 'wardrobe')
LIST = os.path.join(ROOT, 'ui', 'wardrobe-pictures.js')
MEDIA = os.path.join(ROOT, 'data', 'media.json')
UA = 'GTA6HQ-wardrobe-pictures/1.0 (fan app; one request a second)'
TODAY = time.strftime('%Y-%m-%d')


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def norm(name):
    return re.sub(r'\s+', ' ', html.unescape(name).lower().replace('*', '').replace('’', "'")).strip()


def split(name):
    """'Hawaiian Shirt (Teal Palms)' -> ('hawaiian shirt', 'teal palms')."""
    m = re.match(r'^(.*?)\s*\(([^)]*)\)\s*$', name)
    return (norm(m.group(1)), norm(m.group(2))) if m else (norm(name), '')


def town_index():
    page = get('https://gtatown.com/style/clothes').decode('utf-8', 'replace')
    out = {}
    for m in re.finditer(r'<a class="sty-icard" href="(/style/clothes/[^"]+)"[^>]*>.*?<img data-th-fb src="([^"]+)"[^>]*alt="([^"]*)"', page, re.S):
        href, src, alt = m.groups()
        name = re.sub(r'\s+in\s+.*?,\s*worn in GTA 6$', '', html.unescape(alt)).strip()
        colour = re.search(r'\s+in\s+(.*?),\s*worn in GTA 6$', html.unescape(alt))
        out.setdefault(norm(name), []).append({'src': 'https://gtatown.com' + src, 'page': 'https://gtatown.com' + href,
                                               'colour': colour.group(1) if colour else ''})
    return out


def egg_index():
    page = get('https://gta6eastereggs.com/gta-6/clothing').decode('utf-8', 'replace')
    out = {}
    for m in re.finditer(r'"name":"((?:[^"\\]|\\.)*)","url":"https://gta6eastereggs\.com/gta-6/clothing/([a-z0-9-]+)"', page):
        name, slug = json.loads('"' + m.group(1) + '"'), m.group(2)
        if f'/outfits/{slug}-0.jpg' not in page:
            continue
        who = 'lucia' if slug.endswith('-lucia') else 'jason' if slug.endswith('-jason') else ''
        out.setdefault(norm(name), []).append({'src': f'https://gta6eastereggs.com/outfits/{slug}-0.jpg',
                                               'page': f'https://gta6eastereggs.com/gta-6/clothing/{slug}', 'who': who})
    return out


def catalogue():
    text = open(os.path.join(ROOT, 'ui', 'wardrobe-game-items.js'), encoding='utf-8').read()
    items = []
    for line in text.splitlines():
        line = line.strip().rstrip(',')
        if line.startswith('{"id"'):
            items.append(json.loads(line))
    return items


def previous():
    """The list this script wrote last time, so a picture already fetched keeps its credit."""
    try:
        text = open(LIST, encoding='utf-8').read()
    except OSError:
        return {}
    m = re.search(r'const pictures = (\{.*?\n  \});', text, re.S) or re.search(r'pictures, (\{.*\})\)\);', text, re.S)
    return json.loads(m.group(1)) if m else {}


def main():
    dry = '--dry-run' in sys.argv
    items = catalogue()
    town, egg = town_index(), egg_index()
    print(f'{len(items)} game items; GTA Town lists {len(town)} names, GTA 6 Easter Eggs {len(egg)}')
    os.makedirs(OUT_DIR, exist_ok=True)
    pictures, records, failed = {}, [], []
    before = previous()
    for it in items:
        key, shade = split(it['name'])
        # Every picture that could be this item, best first: GTA Town in the item's own colour, its
        # other colours, then GTA 6 Easter Eggs for this character, then for the other one.
        tries = []
        for o in sorted(town.get(key, []), key=lambda o: norm(o['colour']) != shade):
            tries.append({'src': o['src'], 'page': o['page'], 'site': 'GTA Town', 'note': o['colour']})
        for o in sorted(egg.get(key, []), key=lambda o: o['who'] not in (it['who'], '')):
            tries.append({'src': o['src'], 'page': o['page'], 'site': 'GTA 6 Easter Eggs', 'note': o['who']})
        if not tries:
            continue
        file = re.sub(r'[^a-z0-9-]+', '-', it['id'].lower()).strip('-') + '.webp'
        path = os.path.join(OUT_DIR, file)
        if dry:
            print(f"would fetch {it['id']} from {tries[0]['site']}")
            continue
        pick = None
        if os.path.exists(path):
            # Already fetched: keep it, credited to where it came from.
            was = before.get(it['id'], {})
            pick = next((t for t in tries if t['page'] == was.get('page') and t['src'] == was.get('img', t['src'])), None)
        if not pick:
            errors = []
            for t in tries:
                try:
                    raw = get(t['src'])
                    im = Image.open(io.BytesIO(raw))
                    im.load()
                    if min(im.size) < 64:
                        raise ValueError(f'too small ({im.size})')
                    im = im.convert('RGB')
                    im.thumbnail((400, 400), Image.LANCZOS)
                    im.save(path, 'WEBP', quality=86, method=6)
                    pick = t
                    break
                except Exception as err:
                    errors.append(f"{t['src']}: {str(err)[:60]}")
                finally:
                    time.sleep(1.0)
            if not pick:
                failed.append((it['id'], ' | '.join(errors)))
                continue
        rel = f'images/wardrobe/{file}'
        pictures[it['id']] = {'src': '/' + rel, 'credit': f"Picture: {pick['site']}", 'page': pick['page'], 'img': pick['src']}
        records.append({
            'file': rel, 'title': f"{it['name']} (in the game)",
            'alt': f"{it['name']} in GTA 6" + (f" ({pick['note']})" if pick['note'] else ''),
            'creator': f"Rockstar Games (in-game); capture published by {pick['site']}",
            'source': f"{pick['site']}, {pick['page']} (image: {pick['src']})",
            'license': f"Game imagery copyright Rockstar Games; capture by {pick['site']}, whose terms do not license reuse. Credited and linked on every card; removed on request",
            'rights_status': 'permission_required', 'approval_status': 'approved', 'accessed': TODAY,
        })
    # Pictures no item uses any more.
    if not dry:
        keep = {os.path.basename(p['src']) for p in pictures.values()}
        for name in os.listdir(OUT_DIR):
            if name not in keep and not name.startswith('store-'):  # store-*: scripts/add_wardrobe_store_items.py's
                os.remove(os.path.join(OUT_DIR, name))
    if dry:
        return
    head = ('// GTA 6 HQ: real pictures of the Wardrobe\'s game items (generated by scripts/fetch_wardrobe_pictures.py).\n'
            '// In-game captures published by GTA Town (first) and GTA 6 Easter Eggs, matched by item name.\n'
            '// Each has a rights record in data/media.json; each card credits and links its source.\n'
            '// Loaded after wardrobe-game-items.js: gives each matched item image, imageCredit and imagePage.\n'
            '(function () {\n  const pictures = ')
    body = '{\n' + ',\n'.join(f'    {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in sorted(pictures.items())) + '\n  }'
    tail = (';\n  for (const it of window.WARDROBE.items) {\n    const p = pictures[it.id];\n'
            '    if (p) Object.assign(it, { image: p.src, imageCredit: p.credit, imagePage: p.page });\n  }\n})();\n')
    open(LIST, 'w', encoding='utf-8', newline='\n').write(head + body + tail)
    # Rights records: replace this script's earlier ones, keep the rest.
    raw = open(MEDIA, encoding='utf-8', newline='').read()
    nl = '\r\n' if '\r\n' in raw else '\n'
    lines = [l for l in raw.split(nl) if '"file": "images/wardrobe/' not in l or '"file": "images/wardrobe/store-' in l]
    anchor = max(i for i, l in enumerate(lines) if l.strip().startswith('{"file"'))
    if not lines[anchor].rstrip().endswith(','):
        lines[anchor] = lines[anchor].rstrip() + ','
    new = ['    ' + json.dumps(r, ensure_ascii=False) + ',' for r in records]
    if new:
        new[-1] = new[-1].rstrip(',')
        after = lines[anchor + 1:]
        lines = lines[:anchor + 1] + new + after
    text = nl.join(lines)
    json.loads(text)
    open(MEDIA, 'w', encoding='utf-8', newline='').write(text)
    by = {}
    for p in pictures.values():
        by[p['credit']] = by.get(p['credit'], 0) + 1
    print(f'{len(pictures)} pictures ({by}); {len(failed)} could not be fetched or read')
    for f in failed:
        print('  failed:', *f)


if __name__ == '__main__':
    main()

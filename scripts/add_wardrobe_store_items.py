"""Wardrobe V3: add the store items the catalogue lacks, from GTA 6 Easter Eggs' clothing list.

    py scripts/add_wardrobe_store_items.py <cache folder>            fetch what is missing, write the files
    py scripts/add_wardrobe_store_items.py <cache folder> --offline  rebuild from the cache only

Source: gta6eastereggs.com/gta-6/clothing (robots.txt allows it; its about page sets no rule against
reuse; checked 12 December 2026). Each of its items was read by the site's editors from the in-game
store menu shown in a named creator's store tour, with the moment in the video, so an item added
here is 'gameplay' evidence, credited to that page. Facts only are taken: name, the store menu's
section, price, store, who it is for, colour names, and the item's in-game picture (the creator's
video frame, credited to them and to the site, recorded as permission_required like the Wardrobe's
other pictures of the game).

An item already in ui/wardrobe-game-items.js (same name, colour in brackets left off) is skipped:
that file is not touched. Nothing is invented: an item with no stand-in garment to wear it on
(dresses, swimwear, whole outfits) is left out and counted; a colour the Wardrobe cannot name keeps
the stand-in's own look; where the same item costs different amounts in different stores, each
store's price is kept.

Writes ui/wardrobe-store-items.js, images/wardrobe/store-*.webp, and records in data/media.json.
One request a second. Needs Pillow.
"""
import colorsys
import collections, html, io, json, os, re, sys, time, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://gta6eastereggs.com'
OUT_JS = os.path.join(ROOT, 'ui', 'wardrobe-store-items.js')
PICS = os.path.join(ROOT, 'images', 'wardrobe')
MEDIA = os.path.join(ROOT, 'data', 'media.json')
UA = 'GTA6HQ-wardrobe/1.0 (fan app; one request a second)'
TODAY = time.strftime('%Y-%m-%d')

COLOUR = [  # colour words, longest first (as scripts' earlier generator names them)
    ('light gray', '#b9b8bb'), ('dark gray', '#4b4a4f'), ('heather', '#8b8a8f'), ('charcoal', '#38373c'), ('graphite', '#38373c'), ('gray', '#8b8a8f'), ('grey', '#8b8a8f'),
    ('off-white', '#e2dccb'), ('off white', '#e2dccb'), ('cream', '#e5dcc8'), ('ivory', '#ece4cf'), ('bone', '#e2dccb'), ('white', '#ebe8e1'), ('black', '#1d1c20'),
    ('navy', '#1f2a46'), ('royal blue', '#2f4fa8'), ('baby blue', '#9fb7d6'), ('light blue', '#9fb7d6'), ('sky', '#8fbfe0'), ('indigo', '#2d3f63'), ('cobalt', '#2f4fa8'),
    ('denim', '#4f6c95'), ('blue', '#3e6aa8'), ('teal', '#2a8a86'), ('turquoise', '#3fb2ad'), ('aqua', '#3fb2ad'), ('mint', '#9fd3bd'), ('lime', '#9bd13a'), ('neon', '#b6e33a'),
    ('olive', '#545b3c'), ('khaki', '#7e7457'), ('camo', '#5b6141'), ('forest', '#2f4a33'), ('emerald', '#1f7a4d'), ('green', '#2f7a45'), ('sage', '#9aa98a'),
    ('yellow', '#e2b43b'), ('mustard', '#c49a2c'), ('gold', '#c9a54a'), ('orange', '#d6662a'), ('rust', '#9a4a2a'), ('coral', '#e07c66'), ('peach', '#eab08f'),
    ('crimson', '#8e1f2b'), ('burgundy', '#5c1d27'), ('maroon', '#5c1d27'), ('wine', '#5c1d27'), ('cherry', '#a8222a'), ('red', '#a8222a'), ('hot pink', '#d6478a'), ('fuchsia', '#c2318a'), ('magenta', '#c2318a'),
    ('pink', '#e0789f'), ('blush', '#e6b3b8'), ('rose', '#d98a9a'), ('lilac', '#a98bd0'), ('lavender', '#a98bd0'), ('purple', '#6a3a9a'), ('violet', '#6a3a9a'), ('plum', '#5a2f5f'),
    ('tan', '#a58a62'), ('beige', '#c9b593'), ('sand', '#c2ab84'), ('camel', '#a8835a'), ('almond', '#c9a98a'), ('chocolate', '#3e2518'), ('cedar', '#6b3f2a'), ('chestnut', '#6b3f2a'), ('mocha', '#5a4032'),
    ('brown', '#5a3623'), ('silver', '#b9bcc2'), ('stone', '#b6ab92'), ('taupe', '#8d7f6e')]


def colour(text):
    t = (text or '').lower()
    found = [(word, hexa) for word, hexa in COLOUR if re.search(r'(?<![a-z])' + re.escape(word) + r'(?![a-z])', t)]
    if not found:
        return None
    # "Neon Orange" is a bright orange, not the neon yellow-green that "Neon" alone stands for.
    rest = [f for f in found if f[0] != 'neon']
    if len(rest) < len(found) and rest:
        r, g, b = (int(rest[0][1][i:i + 2], 16) / 255 for i in (1, 3, 5))
        h, l, sat = colorsys.rgb_to_hls(r, g, b)
        if sat < 0.2:  # "Black & Neon": the first colour named is the main one
            return rest[0][1]
        r, g, b = colorsys.hls_to_rgb(h, min(0.62, max(l, 0.5)), 1.0)
        return '#%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255))
    return found[0][1]


def norm(name):
    return re.sub(r'\s+', ' ', html.unescape(name).lower().replace('’', "'")).strip()


def base(name):
    return norm(re.sub(r'\s*\([^)]*\)\s*$', '', name))


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:60]


def place(label, name, who):
    """(category, slot, stand-in part, accessory) for a store menu section and an item name, or None
    if the Wardrobe has nothing to wear it on. Garments name a part; a necklace or earrings an accessory."""
    at = _place(label, name, who)
    return at and (tuple(at) + (None,))[:4]


def outfit(name, who):
    """A store outfit, "Store Kind: First Piece & Second Piece", as one set: each piece placed as it
    would be on its own, in its own slot. None if a piece has nothing to be worn on."""
    pieces = name.split(':', 1)[-1].split('&')
    worn = {}
    for piece in pieces:
        at = _place('', piece.strip(), who)
        if not at or (len(at) > 3 and at[3]):
            return None
        if isinstance(at[2], dict):
            worn.update(at[2])
        else:
            worn[at[1]] = at[2]
    if len(worn) < 2:
        return None
    slot = 'top' if 'top' in worn else next(iter(worn))
    return ('outfits', slot, worn)


def _place(label, name, who):
    l, n, lucia = label.lower(), name.lower(), who == 'lucia'
    # Sections that mix kinds of thing ("Bargains", "Top", "Hats", "Jewelry"...) are read by the item's name.
    if l in ('bargains', 'vice city merch', 'top', 'hats', 'shoes', 'base layers', 'jewelry', 'bralettes', 'bras', 'slip-ons', 'outfit'):
        l = {'hats': 'hat', 'shoes': 'shoe', 'base layers': 'base layer', 'bralettes': 'bralette', 'bras': 'bralette', 'jewelry': 'jewelry', 'outfit': 'outfit'}.get(l, '')
    has = lambda *words: any(w in l or w in n for w in words)
    dress = re.search(r'dress(es)?$', l) or re.search(r'dress(es)?$', n)  # a dress, not dress pants or a dress shirt
    # Wardrobe V4: one-pieces are worn as a "set" of stand-in parts, one per slot they cover (a dress
    # is a top and a skirt drawn as one, in one colour), and a store outfit ("Shirt & Shorts") as its pieces.
    if l == 'outfit':
        return outfit(name, who)
    if dress:
        if has('t-shirt dress'):
            top = 'tee-fitted'
        elif has('strapless', 'tube', 'bandeau', 'martini'):
            top = 'tube-top'
        elif has('slip', 'strappy', 'satin', 'slit'):
            top = 'cami'
        elif has('cutout'):
            top = 'keyhole-tank'
        else:
            top = 'tank-fitted'
        return ('dresses', 'top', {'top': top, 'bottom': 'skirt-pencil' if has('bodycon', 'midi') else 'skirt-mini'})
    if has('jumpsuit', 'unitard', 'catsuit'):
        return ('dresses', 'top', {'top': 'tube-top' if has('strapless') else 'tank-fitted', 'bottom': 'leggings'})
    if has('swimsuit'):
        return ('swimwear', 'top', {'top': 'tank-fitted', 'bottom': 'bikini-bottom'})
    if has('bikini'):
        return ('swimwear', 'top', 'bikini-top')
    if has('bracelet'):
        return ('other', 'wrist', None, 'bracelet')
    if has('gilet'):
        return ('jackets', 'outer', 'gilet')
    if has('suit') and not has('jacket', 'pants', 'trousers', 'swimsuit', 'bodysuit', 'jumpsuit', 'pursuit'):
        return ('outfits', 'top', {'outer': 'blazer-fitted' if lucia else 'suit-jacket', 'top': 'blouse-office' if lucia else 'shirt-button',
                                   'bottom': 'suit-trousers-fitted' if lucia else 'suit-trousers'})
    if has('swim trunk', 'ring set'):
        return None
    if has('earring'):
        return ('earrings', 'ears', None, 'earrings')
    if has('pendant', 'necklace', 'chain') and l == 'jewelry':
        return ('necklaces', 'neck', None, 'necklace')
    if l == 'jewelry':
        return None
    if has('hot pants'):
        return ('shorts', 'bottom', 'shorts-denim-cut' if lucia else 'shorts-chain')
    if has('monk strap'):
        return ('dress-shoes', 'shoes', 'monk-straps')
    if has('bustier', 'corset'):
        return ('tops', 'top', 'crop-highneck')
    if has('eyewear', 'shades', 'glasses', 'aviator'):
        if has('aviator'):
            return ('glasses', 'glasses', 'shades-aviator')
        if has('wrap', 'sport', 'shield'):
            return ('glasses', 'glasses', 'shades-sport')
        if has('round', 'oval'):
            return ('glasses', 'glasses', 'shades-round')
        return ('glasses', 'glasses', 'glasses-square' if has('square', 'frame', 'reading') else 'shades-aviator')
    if has('beanie'):
        return ('beanies', 'hat', 'beanie-knit')
    if has('cap', 'hats', 'visor', 'bucket', 'bandana') and not has('cape'):
        if has('bandana', 'ski mask', 'mask', 'helmet'):
            return None
        if has('bucket'):
            return ('hats', 'hat', 'hat-bucket')
        if has('visor'):
            return ('hats', 'hat', 'visor')
        if has('cap'):
            return ('caps', 'hat', 'cap-flat' if has('flat brim', 'skate') else 'cap-patrol')
        return ('hats', 'hat', 'hat-fedora' if has('fedora', 'trilby', 'cowboy', 'panama') else 'cap-patrol') if not has('hats') or has('fedora', 'trilby', 'cowboy', 'panama') else ('caps', 'hat', 'cap-patrol')
    if has('sneaker', 'runner', 'tennis shoe', 'high top', 'low top'):
        if has('high top', 'hi-top', ' high'):
            return ('sneakers', 'shoes', 'sneakers-hi')
        if has('run', 'strife', 'elite runner'):
            return ('sneakers', 'shoes', 'runners')
        if has('slip'):
            return ('sneakers', 'shoes', 'slip-ons')
        return ('sneakers', 'shoes', 'sneakers-court')
    if has('boot'):
        for key, part in [('chelsea', 'boots-ankle'), ('knee', 'boots-knee'), ('thigh', 'boots-knee'), ('logger', 'boots-work'), ('work', 'boots-work'), ('combat', 'boots-biker'), ('biker', 'boots-biker'), ('cowboy', 'boots-biker'), ('heel', 'boots-ankle-heel')]:
            if key in n:
                return ('boots', 'shoes', part)
        return ('boots', 'shoes', 'boots-ankle-heel' if lucia else 'boots-work')
    if has('heels', 'stiletto', 'pump'):
        return ('dress-shoes', 'shoes', 'heels-booties')
    if has('slip-on'):
        return ('sneakers', 'shoes', 'slip-ons')
    if has('slides', 'sandal', 'flip flop', 'flip-flop'):
        return ('sandals', 'shoes', 'flip-flops' if has('slide', 'flip') else 'sandals')
    if has('loafer'):
        return ('dress-shoes', 'shoes', 'loafers')
    if l == 'shoe' or has('oxford', 'derby', 'brogue', 'dress shoe'):
        return ('dress-shoes', 'shoes', 'oxfords')
    if has('legging'):
        return ('trousers', 'bottom', 'leggings')
    if has('denim shorts', 'cutoff', 'cut-off', 'jorts'):
        return ('shorts', 'bottom', 'shorts-denim-cut' if lucia else 'shorts-denim')
    if has('swim shorts', 'board shorts'):
        return ('shorts', 'bottom', 'shorts-swim')
    if has('shorts'):
        return ('shorts', 'bottom', 'shorts-chain')
    if has('skirt'):
        for key, part in [('pencil', 'skirt-pencil'), ('denim', 'skirt-denim'), ('plaid', 'skirt-plaid'), ('pleat', 'skirt-plaid'), ('midi', 'skirt-midi'), ('maxi', 'skirt-midi')]:
            if key in n:
                return ('skirts', 'bottom', part)
        return ('skirts', 'bottom', 'skirt-mini')
    if has('jeans'):
        if lucia or has('skinny'):
            return ('jeans', 'bottom', 'jeans-skinny')
        return ('jeans', 'bottom', 'jeans-straight' if has('straight', 'loose', 'relaxed', 'baggy') else 'jeans-classic')
    if has('track pants', 'sweatpants', 'joggers', 'pants', 'trousers', 'chinos', 'cargos'):
        if has('cargo'):
            return ('trousers', 'bottom', 'cargo')
        return ('trousers', 'bottom', 'suit-trousers-fitted' if lucia else 'trousers-dark')
    if has('hoodie'):
        return ('hoodies', 'outer', 'hoodie-zip')
    if has('suit jacket', 'blazer'):
        return ('jackets', 'outer', 'blazer-black' if lucia else 'blazer-navy')
    if has('vest') and not has('vest top'):
        return None
    if has('jacket', 'windbreaker', 'bomber', 'coat'):
        if has('coat') and not has('jacket'):
            return ('coats', 'outer', 'coat-long')
        if has('denim', 'trucker', 'baseball', 'varsity', 'track', 'ripstop', 'windbreaker', 'bomber', 'puffer'):
            return ('jackets', 'outer', 'puffer')
        return ('jackets', 'outer', 'blazer-fitted' if lucia else 'suit-jacket')
    if has('sweatshirt', 'sweater', 'half zip', 'crewneck'):
        return ('shirts', 'top', 'sweater-knit')
    if has('long sleeve', 'base layer', 'track shirt'):
        return ('tops', 'top', 'sweater-knit')
    if has('tank'):
        return ('tops', 'top', 'tank-fitted' if lucia else 'tank-vest')
    if has('bralette', 'sports bra', 'bra top', 'bandeau', 'tube'):
        return ('tops', 'top', 'tube-top' if has('bandeau', 'tube') else 'crop-sleeveless')
    if has('bodysuit'):
        return ('tops', 'top', 'tank-fitted')
    if has('crop'):
        return ('tops', 'top', 'crop-tee' if has('t-shirt', 'tee') else 'crop-sleeveless')
    if has('blouse'):
        return ('shirts', 'top', 'blouse-office')
    if has('jersey'):
        return ('tees', 'top', 'tee-crew' if not lucia else 'tee-fitted')
    if has('polo'):
        return ('tees', 'top', 'polo')
    if has('plaid shirt', 'flannel'):
        return ('shirts', 'top', 'shirt-check')
    if has('shirts', 'shirt') and not has('t-shirt'):
        return ('shirts', 'top', 'shirt-button')
    if has('t-shirt', 'tee'):
        return ('tees', 'top', 'tee-fitted' if lucia else 'tee-crew')
    if has(' top') or n.endswith('top'):
        return ('tops', 'top', 'cami' if lucia else 'tee-crew')
    return None


def get(url, cache, name):
    """A page or picture, from the cache folder if it is there."""
    path = os.path.join(cache, name)
    if os.path.exists(path) and os.path.getsize(path) > 200:
        return open(path, 'rb').read()
    if '--offline' in sys.argv:
        return None
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    for wait in (0, 5, 20):
        time.sleep(1 + wait)
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                raw = r.read()
            open(path, 'wb').write(raw)
            return raw
        except Exception as err:
            last = err
    print(f'!! {url}: {str(last)[:80]}')
    return None


def text_of(page):
    s = re.sub(r'<(script|style|svg)\b.*?</\1>', '', page, flags=re.S)
    m = re.search(r'<main.*?</main>', s, re.S)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', m.group(0) if m else s))).strip()


def main():
    cache = sys.argv[1]
    os.makedirs(cache, exist_ok=True)
    os.makedirs(PICS, exist_ok=True)
    have = set()
    for f in ('wardrobe-game-items.js',):
        for line in open(os.path.join(ROOT, 'ui', f), encoding='utf-8'):
            line = line.strip().rstrip(',')
            if line.startswith('{"id"'):
                have.add(base(json.loads(line)['name']))
    listing = get(f'{SITE}/gta-6/clothing', cache, 'clothing.html').decode('utf-8', 'replace')
    # Each store's section, then its cards: link, picture, name, the menu section and the price.
    cards = []
    for sec in re.finditer(r'<section id="([^"]+)" class="guide-section cl-store".*?<h2[^>]*>(.*?)<!-- -->.*?(?=<section id="|</main>)', listing, re.S):
        store = html.unescape(re.sub(r'<[^>]+>', '', sec.group(2))).strip()
        for m in re.finditer(r'<a href="/gta-6/clothing/([a-z0-9-]+)"><img src="(/outfits/[^"]+)"[^>]*/><b>(.*?)</b><span>(.*?)</span></a>', sec.group(0), re.S):
            sl, img, name, rest = m.groups()
            rest = html.unescape(re.sub(r'<!--.*?-->', '', rest))
            label, _, price = rest.partition('·')
            who = 'lucia' if sl.endswith('-lucia') else 'jason' if sl.endswith('-jason') else ''
            price = price.strip() if re.match(r'^(\$[\d,]+|Free)$', price.strip()) else ''  # "Price not shown" is no price
            cards.append({'slug': sl, 'img': img, 'name': html.unescape(name).strip(), 'label': label.strip(), 'price': price, 'store': store, 'who': who})
    print(f'{len(cards)} cards in {len({c["store"] for c in cards})} stores; catalogue has {len(have)} names')
    skipped = collections.Counter()
    groups = collections.OrderedDict()  # (name, placement) -> cards
    for c in cards:
        if base(c['name']) in have:
            skipped['already in the catalogue'] += 1
            continue
        if not c['who']:
            skipped['no character named'] += 1
            continue
        at = place(c['label'], c['name'], c['who'])
        if not at:
            skipped[f'no stand-in garment ({c["label"]})'] += 1
            continue
        groups.setdefault((norm(c['name']), at[0], at[1]), []).append((c, at))
    items, records = [], []
    for (key, cat, slot), members in groups.items():
        first = members[0][0]
        whos = sorted({c['who'] for c, _ in members})
        # One item per name; where Jason and Lucia wear different stand-ins, the first listed is kept
        # for both only if they match, else one item each.
        by_part = collections.OrderedDict()
        for c, at in members:
            by_part.setdefault((json.dumps(at[2], sort_keys=True) if isinstance(at[2], dict) else at[2], at[3]), []).append(c)
        for (part, acc), cs in by_part.items():
            who = 'both' if len({c['who'] for c in cs}) == 2 else cs[0]['who']
            lead = cs[0]
            page = get(f'{SITE}/gta-6/clothing/{lead["slug"]}', cache, lead['slug'] + '.html')
            colours, credit, edition, spread = [], '', '', ''
            if page:
                page = page.decode('utf-8', 'replace')
                t = text_of(page)
                m = re.search(r'"creditText":"((?:[^"\\]|\\.)*)"', page)
                credit = json.loads('"' + m.group(1) + '"') if m else ''
                # "sold at X for $379 in Cedar Patent Leather ." or "... for $19 to $20 depending on colour ,
                # in colours including Pink, White & Yellow, Blue ."
                m = re.search(r'in colours including (.+?) \. In game at', t) or re.search(r'for (?:\$[\d,]+|free) in ([^.]+?) \. In game at', t, re.I)
                if m:
                    colours = [x.strip() for x in re.split(r',\s*|\s+and\s+(?=[A-Z])', m.group(1)) if x.strip() and len(x.strip()) < 40]
                m = re.search(r'for (\$[\d,]+ to \$[\d,]+) depending on colour', t)
                spread = m.group(1) if m else ''
                m = re.search(r'Edition (.+? only)', t)
                edition = m.group(1) if m else ''
            variants = [{'name': n, **({'main': colour(n)} if colour(n) else {})} for n in colours[:8]] or [{'name': 'As sold'}]
            # Stores and prices: each store once, with its price; one price if they all agree.
            by_store = collections.OrderedDict()
            for c in cs:
                by_store.setdefault(c['store'], c['price'])
            prices = list(dict.fromkeys(p for p in by_store.values() if p))
            item_id = 'store-' + slug(first['name']) + ('' if len(by_part) == 1 else '-' + who)
            entry = {'id': item_id, 'name': first['name'], 'cat': cat, 'slot': slot, 'who': who, 'variants': variants, 'source': 'game', 'confidence': 'confirmed',
                     'ref': {'title': f'{first["name"]} in GTA 6: price and where to buy', 'publisher': 'GTA 6 Easter Eggs', 'url': f'{SITE}/gta-6/clothing/{lead["slug"]}'},
                     **({'set': json.loads(part)} if part and part.startswith('{') else {'part': part} if part else {'acc': acc}), 'store': ' / '.join(by_store), 'evidence': 'gameplay', 'menu': lead['label']}
            if len(prices) == 1:
                entry['price'] = prices[0]
            elif prices:
                entry['price'] = prices[0]
                entry['priceNote'] = 'By store: ' + '; '.join(f'{p} ({s})' for s, p in by_store.items() if p)
            if spread:
                entry['priceNote'] = ' · '.join(x for x in (f'{spread} depending on colour', entry.get('priceNote', '')) if x)
            if edition:
                entry['note'] = edition
            # The picture.
            raw = get(SITE + lead['img'], cache, os.path.basename(lead['img']))
            if raw:
                try:
                    im = Image.open(io.BytesIO(raw))
                    im.load()
                    if min(im.size) >= 64:
                        file = f'{item_id}.webp'
                        im.convert('RGB').save(os.path.join(PICS, file), 'WEBP', quality=86, method=6)
                        by = f'{credit}; ' if credit else ''
                        entry['image'] = f'/images/wardrobe/{file}'
                        entry['imageCredit'] = f'Picture: {credit + ", via " if credit else ""}GTA 6 Easter Eggs'
                        entry['imagePage'] = entry['ref']['url']
                        records.append({'file': f'images/wardrobe/{file}', 'title': f'{first["name"]} (in the game)', 'alt': f'{first["name"]} in GTA 6, in the store menu',
                                        'creator': f'Rockstar Games (in-game); capture by {by}published by GTA 6 Easter Eggs',
                                        'source': f'GTA 6 Easter Eggs, {entry["ref"]["url"]} (image: {SITE}{lead["img"]})',
                                        'license': 'Game imagery copyright Rockstar Games; a frame of a creator\'s video, published by GTA 6 Easter Eggs. No licence recorded. Credited and linked on every card; removed on request',
                                        'rights_status': 'permission_required', 'approval_status': 'approved', 'accessed': TODAY})
                except Exception as err:
                    print(f'!! {lead["img"]}: not a picture ({str(err)[:50]})')
            items.append(entry)
    ids = [i['id'] for i in items]
    assert len(ids) == len(set(ids)), [k for k, v in collections.Counter(ids).items() if v > 1]
    head = ('// GTA 6 HQ: Wardrobe V3, store items the catalogue lacked (generated by scripts/add_wardrobe_store_items.py).\n'
            '//\n'
            '// Each was read by GTA 6 Easter Eggs\' editors from the in-game store menu shown in a creator\'s store\n'
            '// tour (each item\'s page names the video and the moment), so `evidence` is \'gameplay\'. Name, menu\n'
            '// section, price, store, who it is for and colour names are as that page gives them; nothing is\n'
            '// invented. Each is worn on the nearest of the Wardrobe\'s stand-in garments (`part`), which is not\n'
            '// the game\'s model. A one-piece or a store outfit is a `set`: one stand-in part for each slot it\n'
            '// covers (a dress is a top and a skirt drawn as one), and nothing else is worn in those slots.\n'
            f'// {len(items)} items, read {TODAY}. Loaded after wardrobe-game-items.js.\n'
            '(window.WARDROBE.items).push(\n')
    with open(OUT_JS, 'w', encoding='utf-8', newline='\n') as f:
        f.write(head + ',\n'.join('  ' + json.dumps(i, ensure_ascii=False) for i in items) + '\n);\n')
    # Rights records: replace this script's earlier ones, keep the rest.
    raw = open(MEDIA, encoding='utf-8', newline='').read()
    nl = '\r\n' if '\r\n' in raw else '\n'
    lines = [l for l in raw.split(nl) if '"file": "images/wardrobe/store-' not in l]
    anchor = max(i for i, l in enumerate(lines) if l.strip().startswith('{"file"'))
    lines[anchor] = lines[anchor].rstrip().rstrip(',') + (',' if records else '')
    new = ['    ' + json.dumps(r, ensure_ascii=False) + ',' for r in records]
    if new:
        new[-1] = new[-1].rstrip(',')
    text = nl.join(lines[:anchor + 1] + new + lines[anchor + 1:])
    json.loads(text)
    open(MEDIA, 'w', encoding='utf-8', newline='').write(text)
    keep = {os.path.basename(i['image']) for i in items if i.get('image')}
    for name in os.listdir(PICS):
        if name.startswith('store-') and name not in keep:
            os.remove(os.path.join(PICS, name))
    print(f'{len(items)} items added ({sum(1 for i in items if i.get("image"))} with a picture)')
    print('by category:', dict(collections.Counter(i['cat'] for i in items).most_common()))
    print('for:', dict(collections.Counter(i['who'] for i in items)))
    print('left out:', dict(skipped))


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main()

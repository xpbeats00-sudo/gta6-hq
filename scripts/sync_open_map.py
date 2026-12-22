"""Bring the map's pins up to date from Open GTA 6 Map (fbritoferreira), CC BY 4.0.

    py scripts/sync_open_map.py cache/openmap

The folder holds that project's data/locations.json (fetched by hand, see docs/MAP-SOURCES.md). The
project gives each place in the game's own coordinates, with a description and often a screenshot.
This script:

  1. lines its coordinates up with our map (0..1 on Rockstar's map picture) from the pins both share;
  2. gives each of our GTABase pins the matching place's screenshot and, where we had no text, its
     description;
  3. moves each older Gamersky pin onto the matching place (the old spot is kept as ox/oy, and an old
     name as oname, because "Found" and favourites are saved under them);
  4. writes the places we did not have to data/wiki/map.03-open-gta6-map.json.

Nothing is guessed: a pin with no confident match is left exactly as it was, and a place whose kind we
have no category for is left out and counted in the report.
"""
import collections, json, os, re, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HAND, BASE, OPEN = (os.path.join(ROOT, 'data', 'wiki', f) for f in
                    ('map.01-hand-placed.json', 'map.02-gtabase.json', 'map.03-open-gta6-map.json'))
SAME = 3e-4     # a GTABase pin and an open-map place this close (map widths) are the same place
REACH = 0.05    # how far a Gamersky pin may be from the place it is matched to
# Open-map types whose kind our older pins name differently. Others are learnt from the shared pins.
TYPES = {
    'Street food': 'Street Food', 'Bar': 'Bars', 'Café and takeout': 'Cafés and Takeout', 'Cafe Takeout': 'Cafés and Takeout',
    'Convenience store': 'Convenience Stores', 'Gas station': 'Gas Stations', 'Gang operation': 'Gang Operations',
    "Smash 'n' Grab": 'Smash and Grabs', 'Station': 'Train Stations', "Pay 'n' Spray": 'Paint Shops', 'Hair salon': 'Barbers and Salons',
    'Shoe shop': 'Shoe Shops', 'EV charger': 'EV Chargers', 'Race': 'Races', 'Gym': 'Fitness', 'Stunt jump': 'Stunt Jumps',
    'Drone race': 'Drones', 'Shooting range': 'Shooting Range Challenges', 'Hunting': 'Hunting Spots', 'Bus stop': 'Bus Stops',
    'Food and drink': 'Fast Food', 'Electronics': 'Electronics', 'Mod shop': 'Mod Shops', 'Liquor store': 'Liquor Stores',
    'Garage': 'Garages', 'Towable ATM': 'ATMs', 'Tattoo parlour': 'Tattoo Parlors', 'Payday loan': 'Payday Loan Stores',
    'Car wash': 'Car Washes', 'Fishing spot': 'Fishing Spots', 'Golf': 'Golf', 'Vehicle rental': 'Vehicle Rentals', 'Ferry': 'Ferry Docks',
    'Clothes shop': '*clothes',
    'Standout vehicle': 'Standout Vehicles', 'Side Mission': 'Side Missions', 'Car Dealership': 'Vehicle Dealers',
    'Backyard Wrestling card': 'Backyard Wrestling cards', 'WAiNK curiosity': 'WAiNK Curiosities', 'Armor Spawn': 'Armor Pickups',
    'Clothing Souvenir': 'Souvenirs and Swimwear', 'Clothing Sportswear': 'Sportswear',
}
CLOTHES = {'Streetwear', 'Sportswear', 'Formalwear', 'Souvenirs and Swimwear', 'Thrift Shops', 'High Heels'}


def norm(s):
    return re.sub(r'[^a-z0-9]+', ' ', (s or '').lower()).strip()


STOP = {'the', 's', 'store', 'shop', 'station', 'and', 'of', 'a', 'stop'}


def words(s):
    return {w[:-1] if len(w) > 3 and w.endswith('s') else w for w in norm(s.replace('’', "'")).split()} - STOP


def alike(a, b):
    """Whether two names are one place's name written two ways (most of their words shared)."""
    a, b = words(a), words(b)
    return bool(a and b) and len(a & b) / len(a | b) > 0.6


def read(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def write(path, pins):
    # As the other map files are written: one field a line, Windows line ends.
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write((json.dumps(pins, ensure_ascii=False, indent=1) + '\n').replace('\n', '\r\n'))


def main(folder):
    places = read(os.path.join(folder, 'locations.json'))
    hand, base = read(HAND), read(BASE)
    ours = hand + base

    # 1. The fit: straight scale and shift, from places with one name on both maps.
    by_name = collections.defaultdict(list)
    for p in places:
        by_name[norm(p['name'])].append(p)
    pairs = [(pin, by_name[norm(pin['name'])][0]) for pin in base
             if len(norm(pin['name'])) > 8 and len(by_name.get(norm(pin['name']), [])) == 1]
    X = np.array([[m['x'], m['y'], 1] for _, m in pairs])
    Y = np.array([[pin.get('ox', pin['x']), pin.get('oy', pin['y'])] for pin, _ in pairs])
    keep = np.ones(len(pairs), bool)
    for _ in range(6):
        fit, *_ = np.linalg.lstsq(X[keep], Y[keep], rcond=None)
        miss = np.hypot(*(X @ fit - Y).T)
        keep = miss < max(np.median(miss[keep]) * 4, 1e-4)
    sx, sy, tx, ty = fit[0][0], fit[1][1], fit[2][0], fit[2][1]
    at = np.array([[p['x'] * sx + tx, p['y'] * sy + ty] for p in places])
    print(f'fit from {int(keep.sum())} shared places: median miss {np.median(miss[keep]):.6f} of the map width')

    def gain(pin, place):
        """What a matched place adds to a pin: its id, its screenshot, and text where we had none."""
        pin['open'] = place['id']
        if place.get('screenshot'):
            pin['shot'] = place['screenshot'].split('/')[-1]
        if not pin.get('summary') and place.get('description'):
            pin['summary'] = place['description'].strip()

    # 2. GTABase pins: the place at the same spot.
    claimed, learnt, spoils = {}, collections.defaultdict(collections.Counter), collections.defaultdict(list)
    for pin in base:
        for key in ('open', 'shot'):
            pin.pop(key, None)
        d = np.hypot(at[:, 0] - pin['x'], at[:, 1] - pin['y'])
        k = int(d.argmin())
        spoils[pin['kind']].append(bool(pin.get('spoiler')))
        if d[k] < SAME and k not in claimed:
            claimed[k] = pin
            learnt[places[k].get('type') or ''][(pin['category'], pin['kind'])] += 1
            gain(pin, places[k])
    category = {pin['kind']: pin['category'] for pin in ours if pin.get('kind')}

    def kind_of(place):
        t = place.get('type') or ''
        if t in TYPES:
            return TYPES[t]
        seen = learnt.get(t)
        if seen:
            (cat_kind, n), = seen.most_common(1)
            if n >= 0.6 * sum(seen.values()):
                return cat_kind[1]
        return None

    # 3. Gamersky pins: the nearest unclaimed place of the same kind, same-named ones first.
    free = [k for k in range(len(places)) if k not in claimed]
    free_kind = {k: kind_of(places[k]) for k in free}
    moved = 0
    old = [pin for pin in hand if pin.get('via') in ('gamersky', 'open-gta6') and pin.get('kind')]
    options = []
    for n, pin in enumerate(old):
        px, py = pin.get('ox', pin['x']), pin.get('oy', pin['y'])
        for k in free:
            fk = free_kind[k]
            if not (fk == pin['kind'] or (fk == '*clothes' and pin['kind'] in CLOTHES)):
                continue
            d = float(np.hypot(at[k][0] - px, at[k][1] - py))
            named = alike(places[k]['name'], pin['name'])
            if d < REACH or (named and d < REACH * 1.6):
                options.append((0 if named else 1, d, n, k))
    used_pin, used_place = set(), set()
    renamed = 0
    for rank, d, n, k in sorted(options):
        if n in used_pin or k in used_place:
            continue
        pin = old[n]
        # Same kind and close by, but another name: the two lists cover the same places, so this is
        # most likely the same one. It then takes the surveyed place's own name and text, so that a
        # name is never put on the wrong building. A pin tied to an Encyclopedia entry is left alone.
        if rank and (pin.get('entry') or pin.get('location') or pin.get('image')):
            continue
        used_pin.add(n); used_place.add(k)
        pin.setdefault('ox', pin['x']); pin.setdefault('oy', pin['y'])
        if rank:
            pin.setdefault('oname', pin['name'])
            pin['name'] = places[k]['name']
            pin.pop('summary', None)
            renamed += 1
        pin['x'], pin['y'] = round(float(at[k][0]), 5), round(float(at[k][1]), 5)
        pin['via'] = 'open-gta6'
        gain(pin, places[k])
        claimed[k] = pin
        moved += 1
    left = collections.Counter(pin['kind'] for n, pin in enumerate(old) if n not in used_pin)

    # 4. Places we did not have.
    fresh, skipped = [], collections.Counter()
    for k, place in enumerate(places):
        if k in claimed:
            continue
        kind = kind_of(place)
        if kind == '*clothes':  # which kind of clothes shop is not said, so it is not guessed
            skipped['Clothes shop (kind not said)'] += 1
            continue
        if not kind or kind not in category:
            skipped[place.get('type') or place['kind']] += 1
            continue
        pin = {'name': place['name'], 'category': category[kind], 'kind': kind,
               'x': round(float(at[k][0]), 5), 'y': round(float(at[k][1]), 5), 'via': 'open-gta6'}
        if place.get('description'):
            pin['summary'] = place['description'].strip()
        if sum(spoils.get(kind, [])) > 0.5 * max(1, len(spoils.get(kind, []))):
            pin['spoiler'] = True
        gain(pin, place)
        if not (0 <= pin['x'] <= 1 and 0 <= pin['y'] <= 1):
            skipped['off the map picture'] += 1
            continue
        fresh.append(pin)
    fresh.sort(key=lambda p: (p['category'], p['kind'], p['name'], p['x']))

    write(HAND, hand); write(BASE, base); write(OPEN, fresh)
    everything = hand + base + fresh
    print(f'GTABase pins matched: {sum(1 for p in base if p.get("open"))} of {len(base)}')
    print(f'Gamersky pins moved onto a surveyed place: {moved} of {len(old)} ({renamed} took the place\'s own name); left as they were: {dict(left.most_common(12))}')
    print(f'new places: {len(fresh)}; by kind: {dict(collections.Counter(p["kind"] for p in fresh).most_common(14))}')
    print(f'left out (no category of ours): {dict(skipped.most_common(20))}')
    print(f'pins now: {len(everything)}; with a screenshot: {sum(1 for p in everything if p.get("shot"))}; with text: {sum(1 for p in everything if p.get("summary"))}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'cache', 'openmap'))

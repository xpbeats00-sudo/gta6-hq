"""Build the Wardrobe's 3D bodies and clothes (ui/models/wardrobe) from MakeHuman's open assets.

    python scripts/make_wardrobe_models.py <tools folder>

<tools folder> holds what is downloaded once and not kept in this repository:
    mpfb2/   a checkout of github.com/makehumancommunity/mpfb2 (the base body and shape targets, CC0)
    zips/    MakeHuman asset packs from static.makehumancommunity.org/assets/assetpacks.html

A body is MakeHuman's base mesh shaped by its targets into a man of Jason's build or a woman of
Lucia's, scaled to their heights. They are realistic stand-ins, NOT Rockstar's characters. Each
garment in PARTS below is fitted to both bodies (MakeHuman clothes are stored as offsets from the
body, scripts/wardrobe_mh.py) and written with the body faces it covers, so the page can hide
those and nothing pokes through.

Writes, per character: ui/models/wardrobe/<who>.json (the list of parts) and <who>/<part>.bin;
pictures shared by both go to ui/models/wardrobe/tex/. CREDITS.txt lists every asset used with
its author and licence (CC0 or CC-BY). Needs numpy and Pillow.

A mesh file is: "HQM2", uint32 points, uint32 triangles, float32 scale, then per point int16 x,y,z
(times scale = metres, y up, feet at 0), int8 normal x,y,z and a spare byte, uint16 u,v (of 65535),
then uint16 a,b,c per triangle.
"""
import io, json, os, re, struct, sys
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wardrobe_mh as mh

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'ui', 'models', 'wardrobe')

M = 'macrodetails/'
PEOPLE = {
    'jason': {
        'height': 1.83,
        'mix': {M + 'caucasian-male-young.target.gz': 1.0, M + 'universal-male-young-maxmuscle-averageweight.target.gz': 0.3},
        'skin': 'skins/young_caucasian_male/young_lightskinned_male_diffuse.png', 'tint': [1.0, 0.94, 0.88],
        'brows': 'eyebrow001', 'eyes': 'brown',
    },
    'lucia': {
        'height': 1.68,
        'mix': {M + 'caucasian-female-young.target.gz': 0.6, M + 'african-female-young.target.gz': 0.2, M + 'asian-female-young.target.gz': 0.2,
                M + 'universal-female-young-averagemuscle-averageweight.target.gz': 1.0},
        'skin': 'skins/young_caucasian_female/young_lightskinned_female_diffuse.png', 'tint': [0.84, 0.69, 0.58],
        'brows': 'eyebrow006', 'eyes': 'brown',
    },
}

# Pieces of an asset are picked by where they sit on the body, as fractions of its height:
# ('all',) the whole asset; ('above', y) pieces whose middle is above y; ('below', y); ('between', lo, hi).
ALL = ('all',)
PARTS = []  # filled by parts(): (part id, asset key, pick)


def parts(*rows):
    PARTS.extend(rows)


# The always-on pieces of a body.
FACE = [('eyes', 'low-poly', ALL), ('lashes', 'eyelashes01', ALL)]


def pick(sel, lo, hi):
    mid = (lo + hi) / 2
    if sel[0] == 'all':
        return True
    if sel[0] == 'above':
        return mid > sel[1]
    if sel[0] == 'below':
        return mid < sel[1]
    if sel[0] == 'between':
        return sel[1] < mid < sel[2]
    return False


def triangles(faces, fuv):
    tri, tuv = [], []
    for f, u in zip(faces, fuv):
        for k in range(1, len(f) - 1):
            tri.append((f[0], f[k], f[k + 1]))
            tuv.append((u[0], u[k], u[k + 1]))
    return np.array(tri, dtype=np.int64).reshape(-1, 3), np.array(tuv, dtype=np.int64).reshape(-1, 3)


def smooth_normals(points, tri):
    """One normal per point, shared across seams (points in the same place get the same normal)."""
    w = mh.weld(points, 5)
    n = np.zeros((w.max() + 1, 3))
    a, b, c = points[tri[:, 0]], points[tri[:, 1]], points[tri[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3):
        np.add.at(n, w[tri[:, k]], fn)
    n = n[w]
    length = np.linalg.norm(n, axis=1, keepdims=True)
    return n / np.where(length == 0, 1, length)


def write_mesh(path, points, normals, vt, tri, tuv):
    """Split points where the picture's seams need it, and write the HQM2 file. Returns (points, triangles)."""
    pairs = np.stack([tri.reshape(-1), tuv.reshape(-1)], axis=1)
    uniq, inverse = np.unique(pairs, axis=0, return_inverse=True)
    if len(uniq) > 65535:
        raise ValueError(f'{path}: {len(uniq)} points is more than a mesh file holds')
    p = points[uniq[:, 0]]
    n = normals[uniq[:, 0]]
    uv = vt[uniq[:, 1]] if len(vt) else np.zeros((len(uniq), 2))
    uv = np.stack([uv[:, 0] % 1.0 if (uv[:, 0] > 1).any() or (uv[:, 0] < 0).any() else uv[:, 0], uv[:, 1]], axis=1)
    reach = max(np.abs(p).max(), 1e-6)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(b'HQM2' + struct.pack('<IIf', len(p), len(tri), reach / 32767))
        f.write(np.round(p / reach * 32767).astype('<i2').tobytes())
        n8 = np.concatenate([np.round(n * 127), np.zeros((len(n), 1))], axis=1).astype('i1')
        f.write(n8.tobytes())
        f.write(np.round(np.clip(np.stack([uv[:, 0], 1 - uv[:, 1]], axis=1), 0, 1) * 65535).astype('<u2').tobytes())
        f.write(inverse.reshape(-1, 3).astype('<u2').tobytes())
    return len(p), len(tri)


def save_picture(data, name, size, written):
    """A picture as WebP, no bigger than `size`. Returns (file name, whether it has see-through parts)."""
    if name in written:
        return written[name]
    im = Image.open(io.BytesIO(data))
    alpha = False
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        alpha = im.getchannel('A').getextrema()[0] < 250
    im = im.convert('RGBA' if alpha else 'RGB')
    if max(im.size) > size:
        im.thumbnail((size, size), Image.LANCZOS)
    os.makedirs(os.path.join(OUT, 'tex'), exist_ok=True)
    file = f'{name}.webp'
    im.save(os.path.join(OUT, 'tex', file), 'WEBP', quality=84, method=6)
    written[name] = (file, alpha)
    return written[name]


def runs(indices):
    """Sorted numbers as [start, count, start, count...]."""
    out = []
    for i in sorted(indices):
        if out and out[-2] + out[-1] == i:
            out[-1] += 1
        else:
            out.extend([i, 1])
    return out


# The arms: MakeHuman's bodies stand with them held out at about 45 degrees. They are lowered to a
# relaxed stance with MakeHuman's own skin weights (rigs/standard/weights.game_engine.json, CC0):
# each point moves with the arm bones as much as it belongs to them, and clothes follow the points
# of the body they hang from, so a sleeve goes down with its arm.
ARM_DROP = 0.52  # radians the arm turns down at the shoulder
ARM_BONES = ('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')


def arm_weights(data, count):
    w = __import__('json').load(open(os.path.join(data, 'rigs', 'standard', 'weights.game_engine.json')))['weights']
    out = {}
    for side in ('l', 'r'):
        arm, clav = np.zeros(count), np.zeros(count)
        for bone, pairs in w.items():
            if not bone.endswith('_' + side):
                continue
            target = arm if bone.split('_')[0] in ARM_BONES else clav if bone.startswith('clavicle') else None
            if target is None:
                continue
            for idx, weight in pairs:
                if idx < count:
                    target[idx] += weight
        out[side] = (np.clip(arm, 0, 1), np.clip(clav, 0, 1))
    return out


def lower_arms(points, weights, shoulders):
    """points (n x 3) moved with per-point arm and clavicle weights {side: (arm, clav)}."""
    out = points.copy()
    for side, sign in (('l', 1), ('r', -1)):
        arm, clav = weights[side]
        pivot = shoulders[side]
        for amount, w in ((ARM_DROP, arm), (ARM_DROP * 0.25, clav)):
            angle = -sign * amount  # the left arm (at +x) turns clockwise seen from the front
            c, s_ = np.cos(angle), np.sin(angle)
            rel = points - pivot
            turned = np.stack([rel[:, 0] * c - rel[:, 1] * s_, rel[:, 0] * s_ + rel[:, 1] * c, rel[:, 2]], axis=1) + pivot
            out += (turned - points) * w[:, None]
    return out


def build(tools):
    data = os.path.join(tools, 'mpfb2', 'src', 'mpfb', 'data')
    base = mh.Obj(open(os.path.join(data, '3dobjs', 'base.obj')).read())
    packs = mh.Packs(os.path.join(tools, 'zips'))
    body_faces = [k for k, g in enumerate(base.groups) if g == 'body']
    btri, btuv = triangles([base.faces[k] for k in body_faces], [base.fuv[k] for k in body_faces])
    body_points = np.unique(btri)
    pictures, credits, missing = {}, {}, []

    for who, spec in PEOPLE.items():
        rest = mh.shape(base, os.path.join(data, 'targets'), spec['mix'])
        joint_idx = {}
        for f, g in zip(base.faces, base.groups):
            if g.startswith('joint-'):
                joint_idx.setdefault(g[6:], set()).update(f)
        shoulders = {side: rest[sorted(joint_idx[f'{side}-shoulder'])].mean(axis=0) for side in ('l', 'r')}
        aw = arm_weights(data, len(rest))
        shaped = lower_arms(rest, aw, shoulders)

        def pose_clothes(clo, fitted):
            per = {side: tuple((w[clo.refs] * clo.weights).sum(axis=1) for w in aw[side]) for side in ('l', 'r')}
            return lower_arms(fitted, per, shoulders)
        ground, top = shaped[body_points][:, 1].min(), shaped[body_points][:, 1].max()
        k = spec['height'] / (top - ground)
        centre = np.array([(shaped[body_points][:, 0].max() + shaped[body_points][:, 0].min()) / 2, ground, 0.0])

        def metres(p):
            return (p - centre) * k
        folder = os.path.join(OUT, who)
        manifest = {'who': who, 'height': spec['height'], 'parts': {}}

        world = metres(shaped)
        normals = smooth_normals(world, btri)
        nv, nt = write_mesh(os.path.join(folder, 'body.bin'), world, normals, base.vt, btri, btuv)
        skin = packs.file(spec['skin'])
        tex, _ = save_picture(skin, os.path.basename(spec['skin'])[:-4], 1024, pictures)
        manifest['body'] = {'mesh': 'body.bin', 'tex': tex, 'tint': spec['tint'], 'points': nv, 'tris': nt}
        # Places the page hangs small things on (a watch, a necklace, earrings), read off the body.
        joint = {}
        for f, g in zip(base.faces, base.groups):
            if g.startswith('joint-'):
                joint.setdefault(g[6:], []).extend(f)
        manifest['joints'] = {name: [round(float(x), 4) for x in world[sorted(set(idx))].mean(axis=0)] for name, idx in joint.items()
                              if name in ('l-hand', 'r-hand', 'l-elbow', 'r-elbow', 'neck', 'head', 'l-ankle', 'r-ankle', 'pelvis', 'spine-1', 'spine-2', 'spine-3', 'l-shoulder', 'r-shoulder', 'l-eye', 'r-eye')}

        always = FACE + [('brows', spec['brows'], ALL)]
        for part, asset, sel in always + PARTS:
            if asset not in packs.assets:
                if (part, asset) not in missing:
                    missing.append((part, asset))
                continue
            clo, obj, mat, picture, pack = packs.read(asset)
            fitted = pose_clothes(clo, clo.fit(rest))
            if len(fitted) != len(obj.v):
                print(f'!! {asset}: its point list does not match its mesh'); continue
            pts = metres(fitted)
            w = mh.weld(obj.v)
            comp = mh.components([list(np.where(w == j)[0]) for j in np.unique(w) if (w == j).sum() > 1] + obj.faces, len(obj.v))
            keep = set()
            for c in np.unique(comp):
                ys = pts[comp == c][:, 1] / spec['height']
                if pick(sel, ys.min(), ys.max()):
                    keep.add(c)
            faces = [f for f in obj.faces if comp[f[0]] in keep]
            fuv = [u for f, u in zip(obj.faces, obj.fuv) if comp[f[0]] in keep]
            if not faces:
                print(f'!! {part}: nothing of {asset} matches {sel}'); continue
            tri, tuv = triangles(faces, fuv)
            try:
                nv, nt = write_mesh(os.path.join(folder, f'{part}.bin'), pts, smooth_normals(pts, tri), obj.vt, tri, tuv)
            except ValueError as err:  # too detailed for a 16-bit mesh: left out, and said so
                print(f'!! {part}: {err}'); continue
            entry = {'mesh': f'{part}.bin', 'points': nv, 'tris': nt, 'color': [round(c, 3) for c in mat['diffuse']], 'depth': clo.z_depth}
            if part == 'eyes':  # the eye mesh names no picture of its own: the iris colour is a separate material
                picture = packs.file(f'eyes/materials/{spec["eyes"]}_eye.png') or picture
            if picture:
                size = 512 if part not in ('eyes',) else 256
                try:
                    entry['tex'], alpha = save_picture(picture, asset if part != 'eyes' else f'eye-{spec["eyes"]}', size, pictures)
                    if alpha or mat['transparent']:
                        entry['alpha'] = True
                except Exception as err:  # a picture Pillow cannot read: the part is drawn in its material's colour
                    print(f'!! {asset}: its picture could not be read ({err.__class__.__name__}); drawn in plain colour')
            # The body faces this piece covers. A piece cut out of a suit only hides what is inside its own height.
            used = np.unique(tri)
            lo, hi = pts[used][:, 1].min(), pts[used][:, 1].max()
            hidden = set(clo.delete)
            if hidden and sel[0] != 'all':
                hidden = {v for v in hidden if lo + 0.01 <= world[v][1] <= hi - 0.01}
            if hidden:
                mask = np.isin(btri, list(hidden)).any(axis=1)
                entry['hide'] = runs(np.where(mask)[0].tolist())
            entry['box'] = [[round(float(x), 3) for x in pts[used].min(axis=0)], [round(float(x), 3) for x in pts[used].max(axis=0)]]
            manifest['parts'][part] = entry
            licence = 'CC-BY' if re.search(r'cc-?by', pack.lower()) else 'CC0'
            # Community assets are named "<author>_<what>": the author's handle is the credit CC-BY asks for.
            handle = asset.split('_')[0] if '_' in asset and not pack.startswith('makehuman_system') else ''
            credits[asset] = (clo.author or (f'{handle} (MakeHuman community)' if handle else 'MakeHuman team'), licence, pack)
        with open(os.path.join(OUT, f'{who}.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(manifest, f, separators=(',', ':'))
        size = sum(os.path.getsize(os.path.join(folder, n)) for n in os.listdir(folder))
        print(f'{who}: {len(manifest["parts"])} parts, {size / 1048576:.1f} MB of meshes')

    with open(os.path.join(OUT, 'CREDITS.txt'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('The Wardrobe\'s bodies and clothes are built from MakeHuman\'s open assets\n'
                '(http://www.makehumancommunity.org) by scripts/make_wardrobe_models.py.\n'
                'The base body, its shapes and skins are CC0. Each asset below is CC0 unless marked CC-BY,\n'
                'which asks for this credit: https://creativecommons.org/licenses/by/4.0/\n\n')
        for asset in sorted(credits):
            author, licence, pack = credits[asset]
            f.write(f'{asset}: {author} ({licence}; pack {pack})\n')
    tex = os.path.join(OUT, 'tex')
    print(f'pictures: {len(os.listdir(tex))}, {sum(os.path.getsize(os.path.join(tex, n)) for n in os.listdir(tex)) / 1048576:.1f} MB')
    for part, asset in missing:
        print(f'!! not found in the packs: {asset} (for {part})')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    import wardrobe_parts  # the list of garments: scripts/wardrobe_parts.py
    wardrobe_parts.register(parts)
    build(sys.argv[1])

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
    if sel[0] in ('above', 'sleeveless'):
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


def write_mesh(path, points, normals, vt, tri, tuv, skin=None):
    """Split points where the picture's seams need it, and write the HQM2 file. Returns (points, triangles).
    With `skin` (bones, weights: n x 4 each, per source point) it also writes `<part>.skin` beside it."""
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
    if skin is not None:
        write_skin(path[:-4] + '.skin', skin[0][uniq[:, 0]], skin[1][uniq[:, 0]])
    return len(p), len(tri)


# ---------- keeping garments out of the body ----------
# A garment fitted to MakeHuman's body can sink into it where the body was shaped or posed after the
# garment was made (long hair through the chest, a skirt into the thighs). Each garment point within
# 4 cm inside the body, or closer than 3 mm above it, is moved out along the body's normal at its
# nearest body point to 3 mm above the skin. Points further inside are left alone (they belong to
# something else, as the other leg), and nothing else moves: this is not a general push outward.
SKIN_GAP, REACH_IN = 0.003, 0.04


def push_out(points, body, body_normals, chunk=384):
    out = points.copy()
    moved = 0
    bp = body.astype(np.float32)
    for at in range(0, len(points), chunk):
        p = points[at:at + chunk].astype(np.float32)
        d2 = ((p[:, None, :] - bp[None, :, :]) ** 2).sum(axis=2)
        near = d2.argmin(axis=1)
        b, n = body[near], body_normals[near]
        s = ((points[at:at + chunk] - b) * n).sum(axis=1)
        dist = np.sqrt(d2[np.arange(len(p)), near])
        fix = (s < SKIN_GAP) & (s > -REACH_IN) & (dist < 0.05)
        out[at:at + chunk][fix] += (SKIN_GAP - s[fix])[:, None] * n[fix]
        moved += int(fix.sum())
    return out, moved


# ---------- the skeleton ----------
# MakeHuman's "game engine" rig (rigs/standard/rig.game_engine.json and weights.game_engine.json,
# CC0): 53 bones. Each bone's head is placed on the finished figure (arms already lowered) at the
# middle of its joint's points, so the stance the figure is built in is the bind pose. Every point of
# the body keeps its four strongest bones; a garment's point takes the bones of the body points it is
# fitted to (its .mhclo references), so clothes move with the body.
def rig(data):
    bones = json.load(open(os.path.join(data, 'rigs', 'standard', 'rig.game_engine.json')))
    order, seen = [], set()

    def visit(name):
        if name in seen:
            return
        parent = bones[name]['parent']
        if parent:
            visit(parent)
        seen.add(name)
        order.append(name)
    for name in sorted(bones):
        visit(name)
    weights = json.load(open(os.path.join(data, 'rigs', 'standard', 'weights.game_engine.json')))['weights']
    return order, bones, weights


def body_weights(order, weights, count):
    """count x bones matrix of the body's skin weights, each row summing to 1."""
    w = np.zeros((count, len(order)), dtype=np.float32)
    for b, name in enumerate(order):
        for idx, weight in weights.get(name, []):
            if idx < count:
                w[idx, b] += weight
    sums = w.sum(axis=1, keepdims=True)
    lone = sums[:, 0] == 0
    w[lone, order.index('pelvis')] = 1.0  # points no bone claims (helpers) ride on the pelvis
    return w / np.maximum(w.sum(axis=1, keepdims=True), 1e-9)


def top4(w):
    """Four strongest bones per row and their weights, renormalised."""
    idx = np.argsort(-w, axis=1)[:, :4]
    val = np.take_along_axis(w, idx, axis=1)
    val = val / np.maximum(val.sum(axis=1, keepdims=True), 1e-9)
    return idx, val


def write_skin(path, idx, val):
    """HQS1: count, then per point four bone numbers (u8) and four weights (u8, summing to 255)."""
    q = np.round(val * 255).astype(np.int32)
    q[:, 0] += 255 - q.sum(axis=1)
    idx = np.where(q > 0, idx, 0)  # a slot with no weight names no bone (glTF asks for 0)
    with open(path, 'wb') as f:
        f.write(b'HQS1' + struct.pack('<I', len(idx)))
        f.write(idx.astype('u1').tobytes())
        f.write(np.clip(q, 0, 255).astype('u1').tobytes())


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
        order, bone_spec, bone_weights = rig(data)
        bw = body_weights(order, bone_weights, len(rest))
        body_skin = top4(bw)
        ARM_COLUMNS = [k for k, n in enumerate(order) if n.split('_')[0] in ARM_BONES]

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
        nv, nt = write_mesh(os.path.join(folder, 'body.bin'), world, normals, base.vt, btri, btuv, body_skin)
        skin = packs.file(spec['skin'])
        tex, _ = save_picture(skin, os.path.basename(spec['skin'])[:-4], 1024, pictures)
        manifest['body'] = {'mesh': 'body.bin', 'skin': 'body.skin', 'tex': tex, 'tint': spec['tint'], 'points': nv, 'tris': nt}
        # Places the page hangs small things on (a watch, a necklace, earrings), read off the body.
        joint = {}
        for f, g in zip(base.faces, base.groups):
            if g.startswith('joint-'):
                joint.setdefault(g[6:], []).extend(f)
        head_at = {name: world[sorted(set(idx))].mean(axis=0) for name, idx in joint.items()}
        manifest['skeleton'] = {'rig': 'MakeHuman game_engine (CC0)', 'bones': [
            {'name': n, 'parent': order.index(bone_spec[n]['parent']) if bone_spec[n]['parent'] else -1,
             'head': [round(float(x), 4) for x in head_at[bone_spec[n]['head']['cube_name'][6:]]]} for n in order]}
        manifest['joints'] = {name: [round(float(x), 4) for x in world[sorted(set(idx))].mean(axis=0)] for name, idx in joint.items()
                              if name in ('l-hand', 'r-hand', 'l-elbow', 'r-elbow', 'neck', 'head', 'l-ankle', 'r-ankle', 'pelvis', 'spine-1', 'spine-2', 'spine-3', 'l-shoulder', 'r-shoulder', 'l-eye', 'r-eye')}

        always = FACE + [('brows', spec['brows'], ALL)]
        pushed = {}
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
            if part not in ('eyes', 'lashes', 'brows'):
                pts, moved = push_out(pts, world[body_points], normals[body_points])
                if moved:
                    pushed[part] = moved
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
            # A garment's own share of each bone, through the body points it is fitted to.
            gw = np.einsum('nk,nkb->nb', np.asarray(clo.weights, dtype=np.float32), bw[np.asarray(clo.refs)])
            if sel[0] == 'sleeveless':
                # Sleeves off: drop the triangles that mostly belong to the arms.
                arm = gw[:, ARM_COLUMNS].sum(axis=1)
                stay = arm[tri].mean(axis=1) < 0.55
                tri, tuv = tri[stay], tuv[stay]
            try:
                garment_skin = top4(gw)
                nv, nt = write_mesh(os.path.join(folder, f'{part}.bin'), pts, smooth_normals(pts, tri), obj.vt, tri, tuv, garment_skin)
            except ValueError as err:  # too detailed for a 16-bit mesh: left out, and said so
                print(f'!! {part}: {err}'); continue
            entry = {'mesh': f'{part}.bin', 'skin': f'{part}.skin', 'points': nv, 'tris': nt, 'color': [round(c, 3) for c in mat['diffuse']], 'depth': clo.z_depth}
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
            if sel[0] == 'sleeveless':  # the arms it no longer covers are drawn
                hidden = {v for v in hidden if bw[v, ARM_COLUMNS].sum() < 0.5}
            if hidden:
                mask = np.isin(btri, list(hidden)).any(axis=1)
                entry['hide'] = runs(np.where(mask)[0].tolist())
            entry['box'] = [[round(float(x), 3) for x in pts[used].min(axis=0)], [round(float(x), 3) for x in pts[used].max(axis=0)]]
            manifest['parts'][part] = entry
            licence = 'CC-BY' if re.search(r'cc-?by', pack.lower()) else 'CC0'
            # Community assets are named "<author>_<what>": the author's handle is the credit CC-BY asks for.
            handle = asset.split('_')[0] if '_' in asset and not pack.startswith('makehuman_system') else ''
            credits[asset] = (clo.author or (f'{handle} (MakeHuman community)' if handle else 'MakeHuman team'), licence, pack)
        manifest['pushedOut'] = pushed  # garment points moved out of the body, by part (push_out)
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

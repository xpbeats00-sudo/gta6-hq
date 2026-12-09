"""Reading MakeHuman's open assets (CC0 / CC-BY) for the Wardrobe: the base body, the shape
"targets" that turn it into a man or a woman of a given build, and clothes, which are stored as
offsets from points of the body, so they can be fitted to any body made from it.

Used by scripts/make_wardrobe_models.py. Needs numpy. Nothing here comes from a game.

Sizes are in MakeHuman's unit (a decimetre) until the caller scales the result.
"""
import gzip, io, os, re, zipfile
import numpy as np


class Obj:
    """A Wavefront .obj: points, texture points, and faces (3 or 4 corners) with their group."""

    def __init__(self, text):
        v, vt, faces, fuv, groups = [], [], [], [], []
        group = ''
        for line in text.splitlines():
            if line.startswith('v '):
                p = line.split()
                v.append((float(p[1]), float(p[2]), float(p[3])))
            elif line.startswith('vt '):
                p = line.split()
                vt.append((float(p[1]), float(p[2])))
            elif line.startswith('g '):
                group = line.split()[1] if len(line.split()) > 1 else ''
            elif line.startswith('f '):
                corners = [c.split('/') for c in line.split()[1:]]
                faces.append([int(c[0]) - 1 for c in corners])
                fuv.append([int(c[1]) - 1 if len(c) > 1 and c[1] else 0 for c in corners])
                groups.append(group)
        self.v = np.array(v, dtype=np.float64)
        self.vt = np.array(vt, dtype=np.float64) if vt else np.zeros((1, 2))
        self.faces, self.fuv, self.groups = faces, fuv, groups


def read_target(path):
    """A shape target: {point index: (dx, dy, dz)} as two arrays."""
    opener = gzip.open if path.endswith('.gz') else open
    idx, delta = [], []
    with opener(path, 'rt') as f:
        for line in f:
            p = line.split()
            if len(p) == 4 and not line.startswith('#'):
                idx.append(int(p[0]))
                delta.append((float(p[1]), float(p[2]), float(p[3])))
    return np.array(idx, dtype=np.int64), np.array(delta, dtype=np.float64).reshape(-1, 3)


def shape(base, targets_dir, mix):
    """The base body's points with targets applied: mix is {path under targets_dir: weight}."""
    v = base.v.copy()
    for name, weight in mix.items():
        if not weight:
            continue
        idx, delta = read_target(os.path.join(targets_dir, name))
        if len(idx):
            v[idx] += delta * weight
    return v


class Clothes:
    """A .mhclo asset: how each of its points hangs off the body, the body points it hides, and
    where its mesh and material are."""

    def __init__(self, text):
        self.name, self.obj_file, self.material = '', '', ''
        self.scale = {}
        self.refs, self.weights, self.offsets = [], [], []
        self.delete = []
        self.tags, self.license, self.author = [], '', ''
        self.z_depth = 50
        mode = ''
        for raw in text.splitlines():
            line = raw.strip()
            if not line:
                continue
            if line.startswith('#'):
                continue
            p = line.split()
            if mode == 'verts' and re.match(r'^-?\d', line):
                if len(p) == 1:
                    self.refs.append((int(p[0]),) * 3); self.weights.append((1.0, 0.0, 0.0)); self.offsets.append((0.0, 0.0, 0.0))
                elif len(p) >= 9:
                    self.refs.append((int(p[0]), int(p[1]), int(p[2])))
                    self.weights.append((float(p[3]), float(p[4]), float(p[5])))
                    self.offsets.append((float(p[6]), float(p[7]), float(p[8])))
                continue
            if mode == 'delete' and re.match(r'^\d', line):
                tokens = p
                k = 0
                while k < len(tokens):
                    if k + 2 < len(tokens) and tokens[k + 1] == '-':
                        self.delete.extend(range(int(tokens[k]), int(tokens[k + 2]) + 1)); k += 3
                    else:
                        self.delete.append(int(tokens[k])); k += 1
                continue
            key = p[0]
            # A header line may follow "verts 0" (some files put "material" there): the list goes on after it.
            if key == 'verts':
                mode = 'verts'
            elif key in ('delete_verts', 'delete'):
                mode = 'delete'
            elif key == 'name':
                self.name = ' '.join(p[1:])
            elif key == 'obj_file':
                self.obj_file = ' '.join(p[1:])
            elif key == 'material':
                self.material = ' '.join(p[1:])
            elif key in ('x_scale', 'y_scale', 'z_scale') and len(p) >= 4:
                self.scale[key[0]] = (int(p[1]), int(p[2]), float(p[3]))
            elif key == 'tag':
                self.tags.append(' '.join(p[1:]))
            elif key == 'z_depth' and len(p) > 1:
                self.z_depth = int(float(p[1]))
            elif key == 'license':
                self.license = ' '.join(p[1:])
            elif key == 'author':
                self.author = ' '.join(p[1:])
        self.refs = np.array(self.refs, dtype=np.int64).reshape(-1, 3)
        self.weights = np.array(self.weights, dtype=np.float64).reshape(-1, 3)
        self.offsets = np.array(self.offsets, dtype=np.float64).reshape(-1, 3)

    def fit(self, body):
        """This asset's points on `body` (the shaped base points)."""
        s = np.ones(3)
        for axis, k in (('x', 0), ('y', 1), ('z', 2)):
            if axis in self.scale:
                a, b, den = self.scale[axis]
                s[k] = abs(body[a, k] - body[b, k]) / den if den else 1.0
        p = (body[self.refs] * self.weights[:, :, None]).sum(axis=1)
        return p + self.offsets * s


def read_material(text):
    """The few things the Wardrobe uses from a .mhmat: colour, picture, and whether it is see-through."""
    m = {'diffuse': (1.0, 1.0, 1.0), 'texture': '', 'transparent': False, 'shininess': 0.1}
    for line in text.splitlines():
        p = line.split()
        if len(p) < 2 or line.startswith('#'):
            continue
        if p[0] == 'diffuseColor' and len(p) >= 4:
            m['diffuse'] = tuple(float(x) for x in p[1:4])
        elif p[0] == 'diffuseTexture':
            m['texture'] = ' '.join(p[1:])
        elif p[0] == 'transparent':
            m['transparent'] = p[1].lower() == 'true'
        elif p[0] == 'shininess':
            m['shininess'] = float(p[1])
    return m


def components(faces, count):
    """Which connected piece each point belongs to (clothes that come as a "suit" are several
    separate pieces in one mesh: a shirt, trousers, shoes)."""
    parent = list(range(count))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for f in faces:
        r = find(f[0])
        for c in f[1:]:
            rc = find(c)
            if rc != r:
                parent[rc] = r
    return np.array([find(a) for a in range(count)])


def weld(points, decimals=4):
    """Points that sit in the same place get one number (a mesh's seams split points that the
    surface shares)."""
    keys = np.round(points, decimals)
    _, inverse = np.unique(keys, axis=0, return_inverse=True)
    return inverse.reshape(-1)


class Packs:
    """Every asset in a folder of MakeHuman asset-pack zips, found by its .mhclo."""

    def __init__(self, folder):
        self.zips = []
        for n in sorted(os.listdir(folder)):
            if n.endswith('.zip'):
                try:
                    self.zips.append(zipfile.ZipFile(os.path.join(folder, n)))
                except zipfile.BadZipFile:
                    print('not a complete zip, skipped:', n)
        self.assets = {}
        for z in self.zips:
            pack = os.path.basename(z.filename).rsplit('.', 1)[0]
            for name in z.namelist():
                if name.endswith('.mhclo'):
                    key = name.rsplit('/', 1)[-1][:-6]
                    self.assets.setdefault(key, (z, name, pack))

    def read(self, key):
        """(Clothes, Obj, material dict, picture bytes or None, pack name) for an asset."""
        z, path, pack = self.assets[key]
        folder = path.rsplit('/', 1)[0]
        clo = Clothes(z.read(path).decode('utf-8', 'replace'))
        names = {n.lower(): n for n in z.namelist() if n.startswith(folder + '/')}
        def member(rel):
            return names.get((folder + '/' + rel).lower())
        obj = Obj(z.read(member(clo.obj_file)).decode('utf-8', 'replace'))
        mat = {'diffuse': (1.0, 1.0, 1.0), 'texture': '', 'transparent': False, 'shininess': 0.1}
        if clo.material and member(clo.material):
            mat = read_material(z.read(member(clo.material)).decode('utf-8', 'replace'))
        picture = None
        if mat['texture']:
            rel = os.path.normpath(os.path.join(os.path.dirname(clo.material), mat['texture'])).replace('\\', '/')
            m = member(rel) or member(mat['texture'].rsplit('/', 1)[-1])
            if m:
                picture = z.read(m)
        return clo, obj, mat, picture, pack

    def file(self, suffix):
        """The bytes of the first member whose path ends with `suffix` (a skin's picture)."""
        for z in self.zips:
            for n in z.namelist():
                if n.endswith(suffix):
                    return z.read(n)
        return None

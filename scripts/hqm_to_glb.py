"""Export Wardrobe garments (ui/models/wardrobe, MakeHuman CC0 / CC-BY) as GLB files, for testing:
the renderer comparison (scripts/wardrobe_renderer_compare.mjs) and the model import checks use real,
detailed garments this way, not only made-up shapes. Also writes a reference model of material
spheres (metalness and roughness from 0 to 1, a normal-mapped, an emissive and a see-through one).

    python scripts/hqm_to_glb.py <out folder> [who] [part ...]
        Each part as <out>/<who>-<part>.glb, with its picture (PNG), its skin weights as JOINTS_0 and
        WEIGHTS_0 and the Wardrobe's skeleton (bone names as MakeHuman's game-engine rig), and the
        material the Wardrobe gives it (roughness, metalness). Default parts: five representative ones.
    python scripts/hqm_to_glb.py <out folder> --spheres
        <out>/material-spheres.glb.

The garments keep their licences (ui/models/wardrobe/CREDITS.txt); keep the files out of the repository.
Needs numpy and Pillow.
"""
import io, json, math, os, struct, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, 'ui', 'models', 'wardrobe')
FIVE = ['tee-crew', 'blazer-navy', 'cargo', 'boots-work', 'hair-long']
MATERIAL = {'tee-crew': (0.85, 0), 'blazer-navy': (0.8, 0), 'cargo': (0.9, 0), 'boots-work': (0.46, 0), 'hair-long': (0.55, 0)}


def read_hqm2(path):
    raw = open(path, 'rb').read()
    assert raw[:4] == b'HQM2'
    n, t, scale = struct.unpack_from('<IIf', raw, 4)
    at = 16
    p = np.frombuffer(raw, '<i2', n * 3, at).reshape(-1, 3).astype(np.float32) * scale; at += n * 6
    nrm = np.frombuffer(raw, 'i1', n * 4, at).reshape(-1, 4)[:, :3].astype(np.float32) / 127; at += n * 4
    uv = np.frombuffer(raw, '<u2', n * 2, at).reshape(-1, 2).astype(np.float32) / 65535; at += n * 4
    idx = np.frombuffer(raw, '<u2', t * 3, at).astype(np.uint16)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-6)
    return p, nrm, uv, idx


def read_skin(path, n):
    raw = open(path, 'rb').read()
    assert raw[:4] == b'HQS1' and struct.unpack_from('<I', raw, 4)[0] == n
    return np.frombuffer(raw, 'u1', n * 4, 8).reshape(-1, 4), np.frombuffer(raw, 'u1', n * 4, 8 + n * 4).reshape(-1, 4)


class GLB:
    def __init__(self):
        self.bin = bytearray()
        self.doc = {'asset': {'version': '2.0', 'generator': 'GTA 6 HQ hqm_to_glb.py'}, 'bufferViews': [], 'accessors': [], 'buffers': [],
                    'meshes': [], 'nodes': [], 'materials': [], 'textures': [], 'images': [], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
                    'scene': 0, 'scenes': [{'nodes': []}]}

    def view(self, data, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}
        if target:
            v['target'] = target
        self.bin += data
        self.doc['bufferViews'].append(v)
        return len(self.doc['bufferViews']) - 1

    def accessor(self, arr, kind, ctype, target=None, normalized=False, minmax=False):
        a = {'bufferView': self.view(arr.tobytes(), target), 'componentType': ctype, 'count': int(len(arr)), 'type': kind}
        if normalized:
            a['normalized'] = True
        if minmax:
            a['min'] = [float(x) for x in arr.min(axis=0)]
            a['max'] = [float(x) for x in arr.max(axis=0)]
        self.doc['accessors'].append(a)
        return len(self.doc['accessors']) - 1

    def image(self, png):
        self.doc['images'].append({'bufferView': self.view(png), 'mimeType': 'image/png'})
        self.doc['textures'].append({'source': len(self.doc['images']) - 1, 'sampler': 0})
        return len(self.doc['textures']) - 1

    def save(self, path):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.doc['buffers'] = [{'byteLength': len(self.bin)}]
        js = json.dumps(self.doc, separators=(',', ':')).encode()
        js += b' ' * ((4 - len(js) % 4) % 4)
        total = 12 + 8 + len(js) + 8 + len(self.bin)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, total) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(self.bin), 0x004E4942) + bytes(self.bin))


def png_bytes(im):
    b = io.BytesIO()
    im.save(b, 'PNG')
    return b.getvalue()


def garment(out, who, part):
    m = json.load(open(os.path.join(MODELS, f'{who}.json')))
    entry = m['parts'][part]
    p, n, uv, idx = read_hqm2(os.path.join(MODELS, who, entry['mesh']))
    g = GLB()
    attrs = {'POSITION': g.accessor(p, 'VEC3', 5126, 34962, minmax=True), 'NORMAL': g.accessor(n, 'VEC3', 5126, 34962), 'TEXCOORD_0': g.accessor(uv, 'VEC2', 5126, 34962)}
    bones = m['skeleton']['bones']
    if entry.get('skin'):
        j, w = read_skin(os.path.join(MODELS, who, entry['skin']), len(p))
        attrs['JOINTS_0'] = g.accessor(np.where(w > 0, j, 0).astype(np.uint8), 'VEC4', 5121, 34962)
        attrs['WEIGHTS_0'] = g.accessor(w.astype(np.uint8), 'VEC4', 5121, 34962, normalized=True)
    rough, metal = MATERIAL.get(part, (0.85, 0))
    mat = {'name': part, 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'roughnessFactor': rough, 'metallicFactor': metal}, 'doubleSided': True}
    if entry.get('tex'):
        im = Image.open(os.path.join(MODELS, 'tex', entry['tex']))
        mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': g.image(png_bytes(im.convert('RGBA' if entry.get('alpha') else 'RGB')))}
        if entry.get('alpha'):
            mat['alphaMode'] = 'MASK'
            mat['alphaCutoff'] = 0.45
    g.doc['materials'].append(mat)
    g.doc['meshes'].append({'name': part, 'primitives': [{'attributes': attrs, 'indices': g.accessor(idx, 'SCALAR', 5123, 34963), 'material': 0}]})
    if entry.get('skin'):
        # The skeleton as nodes (bind pose: each bone at its head, no turn), and the skin.
        first = 1
        for k, b in enumerate(bones):
            parent = bones[b['parent']]['head'] if b['parent'] >= 0 else [0, 0, 0]
            g.doc['nodes'].append({'name': b['name'], 'translation': [b['head'][a] - parent[a] for a in range(3)]})
        for k, b in enumerate(bones):
            kids = [first + c for c, x in enumerate(bones) if x['parent'] == k]
            if kids:
                g.doc['nodes'][k]['children'] = kids
        g.doc['nodes'] = [{'name': part, 'mesh': 0, 'skin': 0}] + g.doc['nodes']
        for node in g.doc['nodes'][1:]:
            if 'children' in node:
                node['children'] = [c for c in node['children']]
        ibm = np.array([[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b['head'][0], -b['head'][1], -b['head'][2], 1] for b in bones], dtype=np.float32)
        roots = [first + k for k, b in enumerate(bones) if b['parent'] < 0]
        g.doc['skins'] = [{'joints': [first + k for k in range(len(bones))], 'inverseBindMatrices': g.accessor(ibm, 'MAT4', 5126), 'skeleton': roots[0]}]
        g.doc['scenes'][0]['nodes'] = [0] + roots
    else:
        g.doc['nodes'] = [{'name': part, 'mesh': 0}]
        g.doc['scenes'][0]['nodes'] = [0]
    path = os.path.join(out, f'{who}-{part}.glb')
    g.save(path)
    return path, len(p), len(idx) // 3


def sphere(rings=24, segs=48, r=0.09):
    p, n, uv, idx = [], [], [], []
    for i in range(rings + 1):
        v = i / rings
        th = v * math.pi
        for j in range(segs + 1):
            u = j / segs
            ph = u * 2 * math.pi
            x, y, z = math.sin(th) * math.sin(ph), math.cos(th), math.sin(th) * math.cos(ph)
            p.append((x * r, y * r, z * r)); n.append((x, y, z)); uv.append((u, v))
    for i in range(rings):
        for j in range(segs):
            a = i * (segs + 1) + j
            b = a + segs + 1
            idx += [a, b, a + 1, a + 1, b, b + 1]
    return np.array(p, np.float32), np.array(n, np.float32), np.array(uv, np.float32), np.array(idx, np.uint16)


def spheres(out):
    """5 x 5 spheres: metalness 0..1 across, roughness 0..1 down; then a normal-mapped one, an
    emissive one and a see-through (BLEND) one. Gold base colour; made up here, no third-party data."""
    g = GLB()
    p, n, uv, idx = sphere()
    attrs = {'POSITION': g.accessor(p, 'VEC3', 5126, 34962, minmax=True), 'NORMAL': g.accessor(n, 'VEC3', 5126, 34962), 'TEXCOORD_0': g.accessor(uv, 'VEC2', 5126, 34962)}
    ind = g.accessor(idx, 'SCALAR', 5123, 34963)
    bumps = Image.new('RGB', (256, 128))
    px = bumps.load()
    for y in range(128):
        for x in range(256):
            a, b = math.sin(x / 256 * math.pi * 24) * 0.6, math.sin(y / 128 * math.pi * 12) * 0.6
            l = math.sqrt(a * a + b * b + 1)
            px[x, y] = tuple(int((c / l * 0.5 + 0.5) * 255) for c in (a, b, 1))
    normal_tex = g.image(png_bytes(bumps))
    nodes = []

    def add(mat, x, y):
        g.doc['materials'].append(mat)
        g.doc['meshes'].append({'primitives': [{'attributes': attrs, 'indices': ind, 'material': len(g.doc['materials']) - 1}]})
        g.doc['nodes'].append({'mesh': len(g.doc['meshes']) - 1, 'translation': [x, y, 0.3]})
        nodes.append(len(g.doc['nodes']) - 1)
    for i in range(5):
        for j in range(5):
            add({'pbrMetallicRoughness': {'baseColorFactor': [1.0, 0.78, 0.34, 1], 'metallicFactor': j / 4, 'roughnessFactor': i / 4}}, -0.44 + j * 0.22, 1.62 - i * 0.22)
    add({'pbrMetallicRoughness': {'baseColorFactor': [0.7, 0.7, 0.74, 1], 'metallicFactor': 0, 'roughnessFactor': 0.5}, 'normalTexture': {'index': normal_tex, 'scale': 1}}, -0.33, 0.45)
    add({'pbrMetallicRoughness': {'baseColorFactor': [0.1, 0.1, 0.1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.6}, 'emissiveFactor': [1, 0.25, 0.6]}, 0, 0.45)
    add({'pbrMetallicRoughness': {'baseColorFactor': [0.2, 0.6, 1, 0.4], 'metallicFactor': 0, 'roughnessFactor': 0.2}, 'alphaMode': 'BLEND'}, 0.33, 0.45)
    g.doc['scenes'][0]['nodes'] = nodes
    path = os.path.join(out, 'material-spheres.glb')
    g.save(path)
    return path


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    if '--spheres' in sys.argv:
        print(spheres(out))
    else:
        who = sys.argv[2] if len(sys.argv) > 2 else 'jason'
        for part in sys.argv[3:] or FIVE:
            print(*garment(out, who, part))

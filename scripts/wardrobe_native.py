"""Check and register garment models you supply yourself for the Wardrobe ("native assets").

The app ships no game files and this script fetches none. It works only on .glb files already on
your computer that you are entitled to use, and writes only to your own assets folder (never to
the repository): by default `wardrobe-assets` beside the app's settings file, or the folder named
by GTA6_HQ_WARDROBE_ASSETS. See docs/wardrobe/NATIVE-ASSET-PIPELINE.md.

    python scripts/wardrobe_native.py check <file.glb> [--json] [--khronos]
        Read a GLB, print an import report (what is in it, problems, notes). Exit 1 on a problem.
    python scripts/wardrobe_native.py add <file.glb> --item <catalogue id> [--asset-id ID] [--who jason,lucia]
            [--state N] [--scale S] [--offset x,y,z] [--provenance "where it came from"] [--rights "your right to use it"]
        Check the file, print the report, and only if it has no problem copy it into the assets
        folder and list it in manifest.json.
    python scripts/wardrobe_native.py add <file.glb> --item <catalogue id> --variant N
        Add the model of one colour (N counts the item's colours from 0) to an item already added; that
        colour then wears this file, the others the item's main file.
    python scripts/wardrobe_native.py report
        Check every listed file again and write VALIDATION-REPORT.md in the assets folder.
    python scripts/wardrobe_native.py folder
        Print the assets folder.

A problem blocks an import; a note does not. Limits (file size, points, triangles, picture size,
materials, number of models) have defaults below; `limits.json` in the assets folder overrides them,
and flags such as --max-vertices override both. --khronos also runs the official Khronos glTF
Validator if it is installed locally (npm install --prefix . --no-save gltf-validator); it is optional.

--state is the migration state, 1 to 8 (the Wardrobe shows a model only from 7):
    1 generic approximation   2 native asset identified   3 geometry extracted   4 textures extracted
    5 materials validated     6 character compatibility validated   7 viewer integration complete
    8 native garment verified
Standard library only.
"""
import argparse, array, json, os, re, shutil, struct, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATES = ['', 'generic approximation', 'native asset identified', 'geometry extracted', 'textures extracted', 'materials validated',
          'character compatibility validated', 'viewer integration complete', 'native garment verified']
SIZES = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}
BYTES = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
ARRAY_CODES = {5120: 'b', 5121: 'B', 5122: 'h', 5123: 'H', 5125: 'I', 5126: 'f'}
NORM = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}
MODES = {0: 'points', 1: 'lines', 2: 'line loop', 3: 'line strip', 4: 'triangles', 5: 'triangle strip', 6: 'triangle fan'}
JSON_CHUNK, BIN_CHUNK = 0x4E4F534A, 0x004E4942

# Limits: defaults, then limits.json in the assets folder, then flags.
DEFAULT_LIMITS = {'max_file_mb': 64, 'max_vertices': 300000, 'max_triangles': 500000, 'max_texture_px': 4096,
                  'max_materials': 32, 'max_assets': 500}
LIMIT_HELP = {'max_file_mb': 'largest file, in MB', 'max_vertices': 'most points (vertices) in one file',
              'max_triangles': 'most triangles in one file', 'max_texture_px': 'widest or tallest picture, in pixels',
              'max_materials': 'most materials in one file', 'max_assets': 'most models listed in the folder'}

# Extensions the Wardrobe's reader (ui/wardrobe3d.js readGLB) copes with when a file requires them.
# Quantized positions, normals and texture coordinates are read like any other accessor.
READ_WHEN_REQUIRED = {'KHR_mesh_quantization'}
# Ones that need a decoder the Wardrobe does not have: without it the file cannot be drawn at all.
NEEDS_DECODER = {'KHR_draco_mesh_compression': 'Draco-compressed geometry', 'EXT_meshopt_compression': 'meshopt-compressed data',
                 'KHR_texture_basisu': 'KTX2 / Basis Universal pictures', 'EXT_texture_webp': 'WebP pictures',
                 'EXT_texture_avif': 'AVIF pictures', 'KHR_gaussian_splatting': 'Gaussian splats'}


def folder():
    explicit = os.environ.get('GTA6_HQ_WARDROBE_ASSETS')
    if explicit:
        return explicit
    settings = os.environ.get('GTA6_HQ_SETTINGS')
    if settings:
        return os.path.join(os.path.dirname(settings), 'wardrobe-assets')
    if os.name == 'nt' and os.environ.get('APPDATA'):
        return os.path.join(os.environ['APPDATA'], 'GTA6HQ', 'wardrobe-assets')
    if sys.platform == 'darwin':
        return os.path.expanduser('~/Library/Application Support/GTA6HQ/wardrobe-assets')
    return os.path.join(os.environ.get('XDG_CONFIG_HOME') or os.path.expanduser('~/.config'), 'gta6-hq', 'wardrobe-assets')


def load_limits(base=None, overrides=None):
    """(limits, notes): the defaults, changed by `limits.json` in `base`, then by `overrides`."""
    limits, notes = dict(DEFAULT_LIMITS), []
    path = os.path.join(base, 'limits.json') if base else None
    if path and os.path.isfile(path):
        try:
            with open(path, encoding='utf-8') as f:
                data = json.load(f)
            if not isinstance(data, dict):
                raise ValueError('it is not a JSON object')
            for k, v in data.items():
                if k not in DEFAULT_LIMITS:
                    notes.append(f'limits.json: unknown key {k!r} ignored (known: {", ".join(DEFAULT_LIMITS)})')
                elif isinstance(v, bool) or not isinstance(v, (int, float)) or v <= 0:
                    notes.append(f'limits.json: {k} must be a positive number; the default {DEFAULT_LIMITS[k]} is used')
                else:
                    limits[k] = v
        except (OSError, ValueError) as err:
            notes.append(f'limits.json cannot be read ({err}); the defaults are used')
    for k, v in (overrides or {}).items():
        if v is not None:
            limits[k] = v
    return limits, notes


# ---------- pictures ----------

def picture_kind(data):
    if data[:8] == b'\x89PNG\r\n\x1a\n':
        return 'png'
    if data[:3] == b'\xff\xd8\xff':
        return 'jpeg'
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'webp'
    if data[:12] == b'\xabKTX 20\xbb\r\n\x1a\n':
        return 'ktx2'
    if data[4:12] in (b'ftypavif', b'ftypavis'):
        return 'avif'
    return 'unknown'


def picture_size(data, kind):
    """(width, height) from a picture's header, or None if it cannot be found."""
    try:
        if kind == 'png':
            if data[12:16] != b'IHDR':
                return None
            return struct.unpack_from('>II', data, 16)
        if kind == 'jpeg':
            at = 2
            while at + 9 < len(data):
                if data[at] != 0xFF:
                    return None
                marker = data[at + 1]
                if marker == 0xFF:  # fill byte
                    at += 1
                    continue
                if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                    at += 2
                    continue
                length = struct.unpack_from('>H', data, at + 2)[0]
                if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
                    h, w = struct.unpack_from('>HH', data, at + 5)
                    return w, h
                if marker == 0xDA:  # start of scan before any frame header
                    return None
                at += 2 + length
            return None
        if kind == 'webp':
            tag = data[12:16]
            if tag == b'VP8X':
                return 1 + int.from_bytes(data[24:27], 'little'), 1 + int.from_bytes(data[27:30], 'little')
            if tag == b'VP8L':
                b = int.from_bytes(data[21:25], 'little')
                return (b & 0x3FFF) + 1, ((b >> 14) & 0x3FFF) + 1
            if tag == b'VP8 ':
                w, h = struct.unpack_from('<HH', data, 26)
                return w & 0x3FFF, h & 0x3FFF
            return None
        if kind == 'ktx2':
            return struct.unpack_from('<II', data, 20)
    except (struct.error, IndexError):
        return None
    return None


# ---------- the check ----------

def element_size(component, kind):
    """Bytes one element takes, with the column padding glTF asks of 1- and 2-byte matrices."""
    size = BYTES[component]
    if kind == 'MAT2' and size == 1:
        return 8
    if kind == 'MAT3' and size in (1, 2):
        return 12 * size
    return size * SIZES[kind]


def check(path, limits=None):
    """(facts, problems, warnings) for a GLB file. Problems block an import; warnings do not."""
    limits = limits or dict(DEFAULT_LIMITS)
    facts, problems, warnings = {}, [], []
    try:
        size = os.path.getsize(path)
    except OSError as err:
        return facts, [f'cannot be read: {err}'], warnings
    facts['bytes'] = size
    max_bytes = int(limits['max_file_mb'] * 1048576)
    if size > max_bytes:
        problems.append(f'the file is {size / 1048576:.1f} MB; the limit is {limits["max_file_mb"]} MB')
        if size > 4 * max_bytes and size > 1 << 30:
            return facts, problems + ['too large to check'], warnings
    try:
        with open(path, 'rb') as f:
            raw = f.read()
    except OSError as err:
        return facts, [f'cannot be read: {err}'], warnings

    # Header: magic, version, length.
    if len(raw) < 12 or raw[:4] != b'glTF':
        return facts, problems + ['not a GLB file (it does not start with "glTF")'], warnings
    version, total = struct.unpack_from('<II', raw, 4)
    facts['glb_version'] = version
    if version != 2:
        return facts, problems + [f'GLB version {version}; only version 2 is read'], warnings
    if total != len(raw):
        problems.append(f'the header says the file is {total:,} bytes, but it is {len(raw):,} bytes'
                        + (' (cut short)' if total > len(raw) else ' (extra bytes at the end)'))
    if total % 4:
        warnings.append(f'the header length {total} is not a multiple of 4')

    # Chunks: JSON first, then at most one BIN, each 4-byte aligned and inside the file.
    at, chunks, doc, binary = 12, [], None, None
    end = min(total, len(raw))
    while at < end:
        if at + 8 > end:
            problems.append(f'a chunk header at byte {at} is cut short')
            break
        length, kind = struct.unpack_from('<II', raw, at)
        name = {JSON_CHUNK: 'JSON', BIN_CHUNK: 'BIN'}.get(kind, f'0x{kind:08X}')
        chunks.append(f'{name} {length:,} bytes')
        if at + 8 + length > end:
            problems.append(f'the {name} chunk at byte {at} says {length:,} bytes but only {end - at - 8:,} are left (cut short)')
            break
        if length % 4:
            problems.append(f'the {name} chunk is {length} bytes, not a multiple of 4 (chunks must be padded to 4 bytes)')
        body = raw[at + 8:at + 8 + length]
        if len(chunks) == 1 and kind != JSON_CHUNK:
            problems.append(f'the first chunk is {name}; it must be JSON')
        if kind == JSON_CHUNK:
            if doc is not None:
                problems.append('more than one JSON chunk')
            else:
                try:
                    doc = json.loads(body.decode('utf-8'))
                except (ValueError, UnicodeDecodeError) as err:
                    problems.append(f'its JSON cannot be read: {err}')
                    doc = False
        elif kind == BIN_CHUNK:
            if binary is not None:
                problems.append('more than one BIN chunk')
            elif len(chunks) != 2:
                problems.append('the BIN chunk must come straight after the JSON chunk')
            binary = body if binary is None else binary
        else:
            warnings.append(f'an unknown chunk ({name}) is skipped')
        at += 8 + length + ((4 - length % 4) % 4)
    facts['chunks'] = chunks
    if not doc:
        return facts, problems + (['no JSON chunk'] if doc is None else []), warnings
    if not isinstance(doc, dict):
        return facts, problems + ['the JSON chunk is not an object'], warnings
    if str(doc.get('asset', {}).get('version', '')) != '2.0':
        problems.append(f"asset.version is {doc.get('asset', {}).get('version')!r}; it must be \"2.0\"")
    if binary is None:
        binary = b''
        if doc.get('buffers'):
            problems.append('no BIN chunk (a .gltf with separate files must be packed into one .glb)')

    def items(key):
        value = doc.get(key, [])
        if not isinstance(value, list):
            problems.append(f'"{key}" is not a list')
            return []
        return value
    accessors, views, buffers = items('accessors'), items('bufferViews'), items('buffers')
    meshes, materials, textures, images, samplers = items('meshes'), items('materials'), items('textures'), items('images'), items('samplers')
    nodes, scenes, skins, animations = items('nodes'), items('scenes'), items('skins'), items('animations')

    def valid(index, of):
        return isinstance(index, int) and not isinstance(index, bool) and 0 <= index < len(of)

    # Extensions.
    used, required = doc.get('extensionsUsed', []) or [], doc.get('extensionsRequired', []) or []
    facts['extensions_used'], facts['extensions_required'] = list(used), list(required)
    for ext in required:
        if ext not in used:
            problems.append(f'{ext} is in extensionsRequired but not in extensionsUsed')
        if ext not in READ_WHEN_REQUIRED:
            what = NEEDS_DECODER.get(ext)
            problems.append(f'it requires {ext}' + (f' ({what})' if what else '') + ', which the Wardrobe cannot read: export without it')
    for ext in used:
        if ext not in required and ext not in READ_WHEN_REQUIRED:
            warnings.append(f'it uses {ext}, which the Wardrobe ignores (the file is drawn without it)')

    # Buffers and buffer views.
    for k, b in enumerate(buffers):
        if 'uri' in b:
            problems.append(f'buffer {k} is a separate file ({str(b["uri"])[:40]}); pack everything into the .glb')
        elif k > 0:
            problems.append(f'buffer {k} has no data (only buffer 0 can be the BIN chunk)')
        elif b.get('byteLength', 0) > len(binary):
            problems.append(f'buffer 0 says {b.get("byteLength"):,} bytes but the BIN chunk has {len(binary):,}')
        elif len(binary) - b.get('byteLength', 0) > 3:
            warnings.append(f'the BIN chunk has {len(binary) - b.get("byteLength", 0)} bytes more than buffer 0 says')
    view_ok = []
    for k, v in enumerate(views):
        ok = True
        if not valid(v.get('buffer'), buffers):
            problems.append(f'bufferView {k} points at buffer {v.get("buffer")!r}, which is not there')
            ok = False
        else:
            blen = buffers[v['buffer']].get('byteLength', 0)
            if 'uri' in buffers[v['buffer']] or v['buffer'] > 0:
                ok = False
            elif v.get('byteOffset', 0) + v.get('byteLength', 0) > min(blen, len(binary)):
                problems.append(f'bufferView {k} (bytes {v.get("byteOffset", 0):,} to {v.get("byteOffset", 0) + v.get("byteLength", 0):,}) '
                                f'reaches past the end of the data ({min(blen, len(binary)):,} bytes)')
                ok = False
        stride = v.get('byteStride')
        if stride is not None and (not isinstance(stride, int) or stride < 4 or stride > 252 or stride % 4):
            problems.append(f'bufferView {k} has byteStride {stride!r}; it must be 4 to 252 and a multiple of 4')
            ok = False
        view_ok.append(ok)

    # Accessors.
    acc_ok = []
    for k, a in enumerate(accessors):
        ok = True
        ct, kind, count = a.get('componentType'), a.get('type'), a.get('count')
        if ct not in BYTES:
            problems.append(f'accessor {k} has componentType {ct!r}, which is not a glTF type')
            ok = False
        if kind not in SIZES:
            problems.append(f'accessor {k} has type {kind!r}, which is not a glTF type')
            ok = False
        if not isinstance(count, int) or isinstance(count, bool) or count < 1:
            problems.append(f'accessor {k} has count {count!r}; it must be at least 1')
            ok = False
        if ok and 'bufferView' in a:
            if not valid(a['bufferView'], views):
                problems.append(f'accessor {k} points at bufferView {a["bufferView"]!r}, which is not there')
                ok = False
            elif view_ok[a['bufferView']]:
                v = views[a['bufferView']]
                comp, elem = BYTES[ct], element_size(ct, kind)
                step = v.get('byteStride') or elem
                offset = a.get('byteOffset', 0)
                if offset % comp or (v.get('byteOffset', 0) + offset) % comp:
                    problems.append(f'accessor {k} starts at byte {v.get("byteOffset", 0) + offset}, not a multiple of its {comp}-byte components')
                    ok = False
                if offset + step * (count - 1) + elem > v.get('byteLength', 0):
                    problems.append(f'accessor {k} ({count:,} x {kind}) reaches past the end of bufferView {a["bufferView"]}')
                    ok = False
            else:
                ok = False
        acc_ok.append(ok)

    def values(index, limit=None):
        """The numbers an accessor holds, as a flat list (every `count/limit`-th element when sampling)."""
        a = accessors[index]
        v = views[a['bufferView']]
        ct, n = a['componentType'], SIZES[a['type']]
        comp, elem = BYTES[ct], element_size(ct, a['type'])
        step = v.get('byteStride') or elem
        start = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        count = a['count']
        if step == elem and limit is None:
            out = array.array(ARRAY_CODES[ct])
            out.frombytes(binary[start:start + count * elem])
            if sys.byteorder == 'big':
                out.byteswap()
            return out
        pick = range(count) if limit is None or count <= limit else range(0, count, max(1, count // limit))
        fmt = '<' + ARRAY_CODES[ct] * n
        out = []
        for i in pick:
            out.extend(struct.unpack_from(fmt, binary, start + i * step))
        return out

    def usable(index, what):
        if not valid(index, accessors):
            problems.append(f'{what} points at accessor {index!r}, which is not there')
            return False
        if 'bufferView' not in accessors[index]:
            problems.append(f'{what} uses accessor {index}, which has no data ({"sparse" if "sparse" in accessors[index] else "empty"}); the Wardrobe cannot read it')
            return False
        return acc_ok[index]

    # Materials and pictures.
    for k, t in enumerate(textures):
        if 'source' in t and not valid(t['source'], images):
            problems.append(f'texture {k} points at image {t["source"]!r}, which is not there')
        if 'sampler' in t and not valid(t['sampler'], samplers):
            problems.append(f'texture {k} points at sampler {t["sampler"]!r}, which is not there')
        ext_sources = [e.get('source') for e in (t.get('extensions') or {}).values() if isinstance(e, dict) and 'source' in e]
        for s in ext_sources:
            if not valid(s, images):
                problems.append(f'texture {k} has an extension source {s!r}, which is not there')
        if 'source' not in t:
            warnings.append(f'texture {k} has no PNG/JPEG source; the Wardrobe draws its material colour instead')
    texture_slots = []
    for k, m in enumerate(materials):
        pbr = m.get('pbrMetallicRoughness', {}) or {}
        for slot, ref in (('baseColorTexture', pbr.get('baseColorTexture')), ('metallicRoughnessTexture', pbr.get('metallicRoughnessTexture')),
                          ('normalTexture', m.get('normalTexture')), ('occlusionTexture', m.get('occlusionTexture')),
                          ('emissiveTexture', m.get('emissiveTexture'))):
            if ref is None:
                continue
            texture_slots.append(slot)
            if not valid(ref.get('index'), textures):
                problems.append(f'material {k} {slot} points at texture {ref.get("index")!r}, which is not there')
            elif ref.get('texCoord', 0) != 0 and slot in ('baseColorTexture', 'normalTexture'):
                warnings.append(f'material {k} {slot} uses texture coordinates set {ref["texCoord"]}; the Wardrobe uses set 0')
    pictures, biggest = [], 0
    for k, img in enumerate(images):
        if 'bufferView' not in img:
            problems.append(f"image {k} is outside the file ({str(img.get('uri', '?'))[:40]}); pack pictures into the .glb")
            continue
        if not valid(img['bufferView'], views) or not view_ok[img['bufferView']]:
            problems.append(f'image {k} points at bufferView {img["bufferView"]!r}, which is not there or not readable')
            continue
        v = views[img['bufferView']]
        data = binary[v.get('byteOffset', 0):v.get('byteOffset', 0) + v.get('byteLength', 0)]
        kind = picture_kind(data)
        dims = picture_size(data, kind)
        pictures.append({'index': k, 'kind': kind, 'bytes': len(data), 'size': list(dims) if dims else None})
        mime = img.get('mimeType', '')
        expected = {'png': 'image/png', 'jpeg': 'image/jpeg', 'webp': 'image/webp', 'ktx2': 'image/ktx2', 'avif': 'image/avif'}.get(kind)
        if kind == 'unknown':
            problems.append(f'image {k} is not a PNG or JPEG (its bytes start {data[:8].hex(" ")})')
        elif kind in ('webp', 'ktx2', 'avif'):
            ext = {'webp': 'EXT_texture_webp', 'ktx2': 'KHR_texture_basisu', 'avif': 'EXT_texture_avif'}[kind]
            if ext not in used:
                problems.append(f'image {k} is {kind.upper()} but the file does not declare {ext}; the Wardrobe reads PNG and JPEG only')
            else:
                warnings.append(f'image {k} is {kind.upper()} ({ext}); the Wardrobe does not draw it and uses a PNG/JPEG fallback or the material colour')
        if mime and expected and mime != expected:
            warnings.append(f'image {k} says it is {mime} but its bytes are {kind.upper()}')
        if dims:
            biggest = max(biggest, *dims)
            if max(dims) > limits['max_texture_px']:
                problems.append(f'image {k} is {dims[0]} x {dims[1]} pixels; the limit is {limits["max_texture_px"]}')
        elif kind != 'unknown':
            warnings.append(f'the size of image {k} could not be read from its header')

    # Nodes and scenes: references, and no node reached twice (a loop would hang the viewer).
    for k, n in enumerate(nodes):
        if 'mesh' in n and not valid(n['mesh'], meshes):
            problems.append(f'node {k} points at mesh {n["mesh"]!r}, which is not there')
        if 'skin' in n and not valid(n['skin'], skins):
            problems.append(f'node {k} points at skin {n["skin"]!r}, which is not there')
        for c in n.get('children', []) or []:
            if not valid(c, nodes):
                problems.append(f'node {k} has child {c!r}, which is not there')
    parent = {}
    for k, n in enumerate(nodes):
        for c in n.get('children', []) or []:
            if valid(c, nodes):
                if c in parent or c == k:
                    problems.append(f'node {c} is the child of more than one node, or of itself (the node tree must be a tree)')
                parent[c] = k
    for k in range(len(nodes)):
        seen, at_node = set(), k
        while at_node in parent:
            if at_node in seen:
                problems.append(f'the node tree loops through node {k}')
                break
            seen.add(at_node)
            at_node = parent[at_node]
        else:
            continue
        break
    for k, s in enumerate(scenes):
        for r in s.get('nodes', []) or []:
            if not valid(r, nodes):
                problems.append(f'scene {k} lists node {r!r}, which is not there')
    if 'scene' in doc and not valid(doc['scene'], scenes):
        problems.append(f'the default scene {doc["scene"]!r} is not there')

    # Meshes and primitives.
    skinned_meshes = {n['mesh'] for n in nodes if 'skin' in n and 'mesh' in n}
    tris = points = prims = drawn = textured = 0
    for mi, mesh in enumerate(meshes):
        for pi, prim in enumerate(mesh.get('primitives', []) or []):
            prims += 1
            where = f'mesh {mi} primitive {pi}'
            mode = prim.get('mode', 4)
            if mode not in MODES:
                problems.append(f'{where} has mode {mode!r}, which is not a glTF mode')
                continue
            attrs = prim.get('attributes', {}) or {}
            if 'material' in prim and not valid(prim['material'], materials):
                problems.append(f'{where} points at material {prim["material"]!r}, which is not there')
            if 'POSITION' not in attrs:
                problems.append(f'{where} has no POSITION')
                continue
            for name, kinds in (('POSITION', ('VEC3',)), ('NORMAL', ('VEC3',)), ('TEXCOORD_0', ('VEC2',)),
                                ('JOINTS_0', ('VEC4',)), ('WEIGHTS_0', ('VEC4',))):
                if name in attrs and valid(attrs[name], accessors) and accessors[attrs[name]].get('type') not in kinds:
                    problems.append(f'{where} {name} is {accessors[attrs[name]].get("type")}; it must be {kinds[0]}')
            for name in attrs:
                if not valid(attrs[name], accessors):
                    problems.append(f'{where} {name} points at accessor {attrs[name]!r}, which is not there')
            pos = attrs['POSITION']
            if not valid(pos, accessors):
                continue
            count = accessors[pos].get('count', 0) if isinstance(accessors[pos].get('count'), int) else 0
            points += count
            if not ('min' in accessors[pos] and 'max' in accessors[pos]):
                problems.append(f'{where} POSITION (accessor {pos}) has no min and max, which glTF requires')
            if accessors[pos].get('componentType') != 5126 and 'KHR_mesh_quantization' not in used:
                problems.append(f'{where} POSITION is not float and the file does not declare KHR_mesh_quantization')
            for name in ('POSITION', 'NORMAL', 'TEXCOORD_0'):
                if name in attrs:
                    usable(attrs[name], f'{where} {name}')
                    if valid(attrs[name], accessors) and accessors[attrs[name]].get('count') != count:
                        problems.append(f'{where} {name} has {accessors[attrs[name]].get("count")} entries but POSITION has {count}')
            if mode != 4:
                warnings.append(f'{where} is {MODES[mode]}, which the Wardrobe skips (it draws triangles only)')
                continue
            drawn += 1
            if 'indices' in prim:
                ia = prim['indices']
                if usable(ia, f'{where} indices'):
                    acc = accessors[ia]
                    if acc['componentType'] not in (5121, 5123, 5125) or acc['type'] != 'SCALAR':
                        problems.append(f'{where} indices are {acc["type"]} of componentType {acc["componentType"]}; they must be unsigned SCALAR (5121, 5123 or 5125)')
                    else:
                        if views[acc['bufferView']].get('byteStride'):
                            problems.append(f'{where} indices sit in a bufferView with a byteStride, which glTF forbids')
                        if acc['count'] % 3:
                            warnings.append(f'{where} has {acc["count"]} indices, not a multiple of 3; the last {acc["count"] % 3} are dropped')
                        tris += acc['count'] // 3
                        idx = values(ia)
                        top = max(idx) if len(idx) else 0
                        if top >= count:
                            bad = sum(1 for x in idx if x >= count)
                            problems.append(f'{where} has {bad:,} indices out of range (largest {top:,}; the mesh has {count:,} points)')
            else:
                tris += count // 3
                if count % 3:
                    warnings.append(f'{where} has {count} points without indices, not a multiple of 3')
            if 'NORMAL' not in attrs:
                warnings.append('a primitive has no normals; the Wardrobe works them out')
            if 'TEXCOORD_0' not in attrs:
                warnings.append('a primitive has no texture coordinates; it is drawn in its material colour')
            mat = materials[prim['material']] if valid(prim.get('material'), materials) else {}
            if (mat.get('pbrMetallicRoughness') or {}).get('baseColorTexture'):
                textured += 1
            # Skinning data on meshes that a skin uses.
            if mi in skinned_meshes:
                if 'JOINTS_0' not in attrs or 'WEIGHTS_0' not in attrs:
                    problems.append(f'{where} belongs to a skinned node but has no ' + ' or '.join(x for x in ('JOINTS_0', 'WEIGHTS_0') if x not in attrs))
                elif usable(attrs['WEIGHTS_0'], f'{where} WEIGHTS_0') and accessors[attrs['WEIGHTS_0']].get('type') == 'VEC4':
                    wa = accessors[attrs['WEIGHTS_0']]
                    scale = NORM.get(wa['componentType'], 1.0) if wa.get('normalized') or wa['componentType'] != 5126 else 1.0
                    flat = values(attrs['WEIGHTS_0'], limit=1000)
                    sums = [sum(flat[i:i + 4]) / scale for i in range(0, len(flat), 4)]
                    off = [s for s in sums if abs(s - 1) > 0.02]
                    if off:
                        warnings.append(f'{where}: {len(off)} of {len(sums)} sampled skin weights do not add up to 1 (e.g. {off[0]:.3f})')
                if 'JOINTS_0' in attrs and valid(attrs['JOINTS_0'], accessors) and accessors[attrs['JOINTS_0']].get('componentType') not in (5121, 5123):
                    problems.append(f'{where} JOINTS_0 must be unsigned byte or unsigned short')
    # The viewer draws all five of glTF's metal-roughness pictures (ui/wardrobe3d.js).
    drawn_maps = ('baseColorTexture', 'normalTexture', 'metallicRoughnessTexture', 'occlusionTexture', 'emissiveTexture')
    facts['viewer_ignores'] = sorted({s for s in texture_slots if s not in drawn_maps})
    if facts['viewer_ignores']:
        warnings.append('these pictures are kept in the file but the Wardrobe does not draw them: ' + ', '.join(facts['viewer_ignores']))

    # Skins.
    for k, s in enumerate(skins):
        joints = s.get('joints', []) or []
        if not joints:
            problems.append(f'skin {k} has no joints')
        bad = [j for j in joints if not valid(j, nodes)]
        if bad:
            problems.append(f'skin {k} lists joints that are not nodes: {bad[:5]}')
        if 'skeleton' in s and not valid(s['skeleton'], nodes):
            problems.append(f'skin {k} skeleton {s["skeleton"]!r} is not a node')
        if 'inverseBindMatrices' in s:
            ib = s['inverseBindMatrices']
            if usable(ib, f'skin {k} inverseBindMatrices'):
                acc = accessors[ib]
                if acc['type'] != 'MAT4' or acc['componentType'] != 5126:
                    problems.append(f'skin {k} inverseBindMatrices are {acc["type"]}/{acc["componentType"]}; they must be MAT4 float')
                if acc['count'] != len(joints):
                    problems.append(f'skin {k} has {len(joints)} joints but {acc["count"]} inverse bind matrices')
    if skins:
        warnings.append(f"{len(skins)} skin(s): the Wardrobe moves a garment with the figure by its own weights when its bones are named as the Wardrobe's (MakeHuman game-engine rig), otherwise by the weights of the nearest body point")

    # Animations.
    for k, anim in enumerate(animations):
        samplers_a = anim.get('samplers', []) or []
        for si, smp in enumerate(samplers_a):
            for key in ('input', 'output'):
                if usable(smp.get(key), f'animation {k} sampler {si} {key}') and key == 'input':
                    acc = accessors[smp['input']]
                    if acc['type'] != 'SCALAR' or acc['componentType'] != 5126:
                        problems.append(f'animation {k} sampler {si} input must be SCALAR float (times)')
            if smp.get('interpolation', 'LINEAR') not in ('LINEAR', 'STEP', 'CUBICSPLINE'):
                problems.append(f'animation {k} sampler {si} interpolation {smp.get("interpolation")!r} is not a glTF one')
        for ci, ch in enumerate(anim.get('channels', []) or []):
            if not valid(ch.get('sampler'), samplers_a):
                problems.append(f'animation {k} channel {ci} points at sampler {ch.get("sampler")!r}, which is not there')
            target = ch.get('target', {}) or {}
            if 'node' in target and not valid(target['node'], nodes):
                problems.append(f'animation {k} channel {ci} targets node {target["node"]!r}, which is not there')
            if target.get('path') not in ('translation', 'rotation', 'scale', 'weights', 'pointer'):
                problems.append(f'animation {k} channel {ci} has path {target.get("path")!r}, which is not a glTF one')
    if animations:
        warnings.append(f'{len(animations)} animation(s): kept in the file but not played by the Wardrobe')

    # Totals and limits.
    if not prims or not tris or not drawn:
        problems.append('no triangle meshes the Wardrobe can draw')
    if points > limits['max_vertices']:
        problems.append(f'{points:,} points; the limit is {limits["max_vertices"]:,}')
    elif points > 60000:
        warnings.append(f'{points:,} points is heavy; under 60,000 is kinder to the page')
    if tris > limits['max_triangles']:
        problems.append(f'{tris:,} triangles; the limit is {limits["max_triangles"]:,}')
    if len(materials) > limits['max_materials']:
        problems.append(f'{len(materials)} materials; the limit is {limits["max_materials"]}')
    facts['normal_maps'] = sum(1 for m in materials if 'normalTexture' in m)
    facts.update(meshes=len(meshes), primitives=prims, points=points, triangles=tris, materials=len(materials),
                 pictures=len(images), picture_details=pictures, largest_picture_px=biggest, textured_primitives=textured,
                 skins=len(skins), animations=len(animations), nodes=len(nodes), generator=doc.get('asset', {}).get('generator', ''))
    return facts, list(dict.fromkeys(problems)), sorted(set(warnings))


# ---------- the Khronos glTF Validator (optional) ----------

def khronos(path, cap=40):
    """(ran, problems, warnings, note) from the official Khronos glTF Validator, if installed locally."""
    script = os.path.join(ROOT, 'scripts', 'wardrobe_khronos.mjs')
    node = shutil.which('node')
    if not node:
        return False, [], [], 'Khronos glTF Validator not run: Node.js is not installed. The built-in checks still ran.'
    try:
        done = subprocess.run([node, script, os.path.abspath(path)], capture_output=True, text=True, timeout=300, cwd=ROOT)
    except (OSError, subprocess.TimeoutExpired) as err:
        return False, [], [], f'Khronos glTF Validator not run ({err}). The built-in checks still ran.'
    try:
        out = json.loads(done.stdout)
    except ValueError:
        return False, [], [], f'Khronos glTF Validator gave no report ({(done.stderr or done.stdout).strip()[:200]}). The built-in checks still ran.'
    if not out.get('available'):
        return False, [], [], out.get('note', 'Khronos glTF Validator is not installed') + '. The built-in checks still ran.'
    errors = [f'Khronos {m["code"]}: {m["message"]}' + (f' ({m["pointer"]})' if m.get('pointer') else '') for m in out['errors']]
    warns = [f'Khronos {m["code"]}: {m["message"]}' + (f' ({m["pointer"]})' if m.get('pointer') else '') for m in out['warnings']]
    if len(errors) > cap:
        errors = errors[:cap] + [f'Khronos: {len(errors) - cap} more errors']
    if len(warns) > cap:
        warns = warns[:cap] + [f'Khronos: {len(warns) - cap} more warnings']
    return True, errors, warns, f'Khronos glTF Validator {out.get("version", "")}: {len(out["errors"])} errors, {len(out["warnings"])} warnings, {out.get("infos", 0)} infos'


# ---------- reports ----------

def report_text(path, facts, problems, warnings, limits, notes=()):
    lines = [f'Import report: {path}']
    if facts.get('bytes') is not None:
        lines.append(f'  size        {facts["bytes"]:,} bytes (limit {limits["max_file_mb"]} MB)')
    if 'points' in facts:
        lines += [f'  geometry    {facts["meshes"]} mesh(es), {facts["primitives"]} primitive(s), {facts["points"]:,} points '
                  f'(limit {limits["max_vertices"]:,}), {facts["triangles"]:,} triangles (limit {limits["max_triangles"]:,})',
                  f'  materials   {facts["materials"]} (limit {limits["max_materials"]}), {facts["textured_primitives"]} textured primitive(s), {facts["normal_maps"]} normal map(s)',
                  f'  pictures    {facts["pictures"]}' + (f', largest {facts["largest_picture_px"]} px (limit {limits["max_texture_px"]})' if facts['pictures'] else ''),
                  f'  skins       {facts["skins"]}, animations {facts["animations"]}, nodes {facts["nodes"]}']
        if facts.get('extensions_used'):
            lines.append(f'  extensions  used: {", ".join(facts["extensions_used"])}; required: {", ".join(facts["extensions_required"]) or "none"}')
        if facts.get('generator'):
            lines.append(f'  made by     {facts["generator"]}')
    for n in notes:
        lines.append(f'  ({n})')
    lines += [f'  note: {w}' for w in warnings]
    lines += [f'  PROBLEM: {p}' for p in problems]
    lines.append(f'  result: {"REFUSED, " + str(len(problems)) + " problem(s)" if problems else "OK"}{", " + str(len(warnings)) + " note(s)" if warnings else ""}')
    return '\n'.join(lines)


def full_check(path, limits, with_khronos=False):
    facts, problems, warnings = check(path, limits)
    notes = []
    if with_khronos:
        ran, kp, kw, note = khronos(path)
        notes.append(note)
        problems, warnings = problems + kp, warnings + kw
        facts['khronos'] = note
    return facts, problems, warnings, notes


def catalogue_ids():
    ids = set()
    for name in ('wardrobe-items.js', 'wardrobe-game-items.js', 'wardrobe-store-items.js'):
        text = open(os.path.join(ROOT, 'ui', name), encoding='utf-8').read()
        ids |= set(re.findall(r'"id": "([^"]+)"', text)) | set(re.findall(r"HQ\('([^']+)'", text))
    return ids


def read_manifest(base):
    try:
        m = json.load(open(os.path.join(base, 'manifest.json'), encoding='utf-8'))
        return m if isinstance(m.get('assets'), list) else {'version': 1, 'assets': []}
    except (OSError, ValueError, AttributeError):
        return {'version': 1, 'assets': []}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    sub = ap.add_subparsers(dest='cmd', required=True)
    c = sub.add_parser('check'); c.add_argument('file')
    c.add_argument('--json', action='store_true', help='print the report as JSON')
    a = sub.add_parser('add'); a.add_argument('file'); a.add_argument('--item', required=True); a.add_argument('--asset-id', default='')
    a.add_argument('--who', default=''); a.add_argument('--state', type=int, default=7); a.add_argument('--scale', type=float, default=1.0)
    a.add_argument('--offset', default='0,0,0'); a.add_argument('--provenance', default=''); a.add_argument('--rights', default='')
    a.add_argument('--variant', type=int, default=None)
    r = sub.add_parser('report'); sub.add_parser('folder')
    for p in (c, a, r):
        p.add_argument('--khronos', action='store_true', help='also run the Khronos glTF Validator if installed (optional)')
        for k, h in LIMIT_HELP.items():
            p.add_argument('--' + k.replace('_', '-'), type=float if k == 'max_file_mb' else int, default=None, help=f'{h} (default {DEFAULT_LIMITS[k]})')
    args = ap.parse_args()
    base = folder()
    if args.cmd == 'folder':
        print(base); return
    limits, limit_notes = load_limits(base, {k: getattr(args, k) for k in DEFAULT_LIMITS})
    for n in limit_notes:
        print('note:', n, file=sys.stderr)
    if args.cmd == 'check':
        facts, problems, warnings, notes = full_check(args.file, limits, args.khronos)
        if args.json:
            print(json.dumps({'file': args.file, 'ok': not problems, 'problems': problems, 'warnings': warnings,
                              'facts': facts, 'limits': limits, 'notes': notes}, indent=1))
        else:
            print(report_text(args.file, facts, problems, warnings, limits, notes))
        sys.exit(1 if problems else 0)
    if args.cmd == 'add':
        if os.path.abspath(args.file).startswith(os.path.abspath(ROOT) + os.sep):
            sys.exit('Keep your models outside the repository folder, so they can never be committed.')
        if not 1 <= args.state <= 8:
            sys.exit('--state is 1 to 8')
        facts, problems, warnings, notes = full_check(args.file, limits, args.khronos)
        manifest = read_manifest(base)
        if args.variant is None and not any(x.get('item') == args.item for x in manifest['assets']) \
                and len(manifest['assets']) >= limits['max_assets']:
            problems.append(f'the folder already lists {len(manifest["assets"])} models; the limit is {limits["max_assets"]}')
        print(report_text(args.file, facts, problems, warnings, limits, notes))
        if problems:
            sys.exit('Not added: fix the problems above first.')
        if args.item not in catalogue_ids():
            sys.exit(f'{args.item} is not an item in the Wardrobe catalogue (ui/wardrobe-items.js, ui/wardrobe-game-items.js, ui/wardrobe-store-items.js).')
        if args.variant is not None:
            entry = next((x for x in manifest['assets'] if x.get('item') == args.item), None)
            if not entry:
                sys.exit(f'Add the main model for {args.item} first, then its colours with --variant.')
            if args.variant < 0:
                sys.exit('--variant counts from 0')
            name = re.sub(r'[^A-Za-z0-9._-]+', '-', os.path.basename(args.file))
            if not name.lower().endswith('.glb'):
                name += '.glb'
            if name == entry.get('file'):
                sys.exit('Give the colour a file name of its own.')
            shutil.copyfile(args.file, os.path.join(base, name))
            entry.setdefault('variants', {})[str(args.variant)] = name
            json.dump(manifest, open(os.path.join(base, 'manifest.json'), 'w', encoding='utf-8'), indent=1)
            print(f'colour {args.variant} of {args.item} now wears {name}')
            return
        if not args.provenance or not args.rights:
            sys.exit('Say where the model came from (--provenance) and your right to use it (--rights): both are kept with it.')
        name = re.sub(r'[^A-Za-z0-9._-]+', '-', os.path.basename(args.file))
        if not name.lower().endswith('.glb'):
            name += '.glb'
        os.makedirs(base, exist_ok=True)
        shutil.copyfile(args.file, os.path.join(base, name))
        manifest['assets'] = [x for x in manifest['assets'] if x.get('item') != args.item]
        who = [w for w in args.who.split(',') if w in ('jason', 'lucia')]
        fit = {'scale': args.scale, 'offset': [float(x) for x in args.offset.split(',')][:3]}
        kept = {k: v for k, v in facts.items() if k != 'picture_details'}
        entry = {'item': args.item, 'file': name, 'assetId': args.asset_id, 'who': who, 'state': args.state, 'stateName': STATES[args.state],
                 'fit': {'both': fit}, 'provenance': args.provenance, 'rights': args.rights, 'facts': kept, 'added': time.strftime('%Y-%m-%d')}
        manifest['assets'].append(entry)
        json.dump(manifest, open(os.path.join(base, 'manifest.json'), 'w', encoding='utf-8'), indent=1)
        print(f'added {name} for {args.item} (state {args.state}: {STATES[args.state]}) in {base}')
        if args.state < 7: print('The Wardrobe shows a model from state 7; this one is listed but not shown yet.')
        return
    if args.cmd == 'report':
        manifest = read_manifest(base)
        lines = ['# Your Wardrobe models: validation report', '', f'Folder: `{base}`. Written {time.strftime("%Y-%m-%d %H:%M")} by `scripts/wardrobe_native.py report`.', '',
                 'Limits: ' + ', '.join(f'{k} {v}' for k, v in limits.items()) + '.', '',
                 '| Item | File | State | Bytes | Points | Triangles | Materials | Pictures (largest px) | Extensions required | Problems | Notes |',
                 '|---|---|---|---:|---:|---:|---:|---|---|---|---|']
        bad = 0
        known = catalogue_ids()
        if len(manifest['assets']) > limits['max_assets']:
            lines[4] += f' The folder lists {len(manifest["assets"])} models, over the limit of {limits["max_assets"]}: the app lists only the first ones.'
        for e in manifest['assets']:
            facts, problems, warnings, _ = full_check(os.path.join(base, e.get('file', '')), limits, args.khronos)
            if e.get('item') not in known:
                problems.append('its item is no longer in the catalogue')
            for k, f in sorted((e.get('variants') or {}).items()):
                _, vp, _, _ = full_check(os.path.join(base, str(f)), limits, args.khronos)
                problems += [f'colour {k} ({f}): {x}' for x in vp]
            bad += bool(problems)
            state = e.get('state')
            state_text = f"{state} {STATES[state] if isinstance(state, int) and 0 < state <= 8 else ''}"
            cell = lambda xs: '; '.join(x.replace('|', '/') for x in xs)
            lines.append(f"| {e.get('item')} | {e.get('file')} | {state_text} | {facts.get('bytes', '')} | {facts.get('points', '')} | {facts.get('triangles', '')} | "
                         f"{facts.get('materials', '')} | {facts.get('pictures', '')} ({facts.get('largest_picture_px', '')}) | {', '.join(facts.get('extensions_required', [])) or 'none'} | "
                         f"{cell(problems) or 'none'} | {cell(warnings)} |")
        lines += ['', f"{len(manifest['assets'])} listed, {bad} with problems.", '']
        os.makedirs(base, exist_ok=True)
        open(os.path.join(base, 'VALIDATION-REPORT.md'), 'w', encoding='utf-8').write('\n'.join(lines))
        print(f"{len(manifest['assets'])} listed, {bad} with problems; report in {os.path.join(base, 'VALIDATION-REPORT.md')}")
        sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()

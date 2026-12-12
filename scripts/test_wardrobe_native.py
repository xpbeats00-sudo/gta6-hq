"""Tests for scripts/wardrobe_native.py: GLB checks, limits and the add command.

    python scripts/test_wardrobe_native.py

Every GLB here is made up in code (grids, made-up pictures) or converted from the repository's own
MakeHuman garment parts (ui/models/wardrobe, CC0/CC-BY); nothing is downloaded and no game data is
used. Files are written to a temporary folder and removed afterwards. Standard library only.
"""
import json, math, os, struct, subprocess, sys, tempfile, unittest, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import wardrobe_native as wn  # noqa: E402


# ---------- making GLBs ----------

def png(width, height, pixel=None):
    """A real RGB PNG."""
    pixel = pixel or (lambda x, y: (x * 255 // max(1, width - 1), y * 255 // max(1, height - 1), 128))
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        for x in range(width):
            rows.extend(pixel(x, y))
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(bytes(rows), 6)) + chunk(b'IEND', b''))


def jpeg_header(width, height):
    """The start of a baseline JPEG: enough for the size to be read (not a decodable picture)."""
    app0 = b'\xff\xe0' + struct.pack('>H', 16) + b'JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00'
    sof0 = b'\xff\xc0' + struct.pack('>HBHHB', 17, 8, height, width, 3) + b'\x01\x11\x00\x02\x11\x01\x03\x11\x01'
    return b'\xff\xd8' + app0 + sof0 + b'\xff\xd9'


class Builder:
    """Collects buffer views and accessors into one BIN chunk."""

    def __init__(self):
        self.bin = bytearray()
        self.doc = {'asset': {'version': '2.0', 'generator': 'test_wardrobe_native'}, 'buffers': [{}], 'bufferViews': [], 'accessors': []}

    def view(self, data, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}
        if target:
            v['target'] = target
        self.bin.extend(data)
        self.doc['bufferViews'].append(v)
        return len(self.doc['bufferViews']) - 1

    def accessor(self, values, fmt, component, kind, minmax=False, target=None):
        data = struct.pack('<' + fmt * len(values), *values)
        a = {'bufferView': self.view(data, target), 'componentType': component, 'type': kind, 'count': len(values) // wn.SIZES[kind]}
        if minmax:
            n = wn.SIZES[kind]
            a['min'] = [min(values[i::n]) for i in range(n)]
            a['max'] = [max(values[i::n]) for i in range(n)]
        self.doc['accessors'].append(a)
        return len(self.doc['accessors']) - 1

    def finish(self):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.doc['buffers'][0]['byteLength'] = len(self.bin)
        return self.doc, bytes(self.bin)


def pack_glb(doc, binary):
    j = json.dumps(doc).encode('utf-8')
    j += b' ' * ((4 - len(j) % 4) % 4)
    out = struct.pack('<II', len(j), wn.JSON_CHUNK) + j
    if binary is not None:
        out += struct.pack('<II', len(binary), wn.BIN_CHUNK) + binary
    return b'glTF' + struct.pack('<II', 2, 12 + len(out)) + out


def grid(n=8):
    """An n x n grid of points in the xy plane: positions, normals, uvs and triangle indices."""
    p, nor, uv, idx = [], [], [], []
    for y in range(n):
        for x in range(n):
            p += [x / (n - 1) - 0.5, y / (n - 1), 0.0]
            nor += [0.0, 0.0, 1.0]
            uv += [x / (n - 1), 1 - y / (n - 1)]
    for y in range(n - 1):
        for x in range(n - 1):
            a = y * n + x
            idx += [a, a + 1, a + n, a + 1, a + n + 1, a + n]
    return p, nor, uv, idx


def textured_mesh(picture=None, n=8, mime='image/png', **extra):
    """A valid textured mesh as (doc, bin) for a test to change before packing."""
    b = Builder()
    p, nor, uv, idx = grid(n)
    pos = b.accessor(p, 'f', 5126, 'VEC3', minmax=True, target=34962)
    nrm = b.accessor(nor, 'f', 5126, 'VEC3', target=34962)
    tex = b.accessor(uv, 'f', 5126, 'VEC2', target=34962)
    big = max(idx) > 65535
    ind = b.accessor(idx, 'I' if big else 'H', 5125 if big else 5123, 'SCALAR', target=34963)
    image_view = b.view(picture if picture is not None else png(64, 64))
    doc = b.doc
    doc.update(scene=0, scenes=[{'nodes': [0]}], nodes=[{'mesh': 0, 'name': 'garment'}],
               meshes=[{'primitives': [{'attributes': {'POSITION': pos, 'NORMAL': nrm, 'TEXCOORD_0': tex}, 'indices': ind, 'material': 0}]}],
               materials=[{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'roughnessFactor': 0.8}}],
               textures=[{'source': 0, 'sampler': 0}], samplers=[{}], images=[{'bufferView': image_view, 'mimeType': mime}])
    doc.update(extra)
    return b


def write(folder, name, data):
    path = os.path.join(folder, name)
    with open(path, 'wb') as f:
        f.write(data)
    return path


class GLBChecks(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = self.tmp.name

    def tearDown(self):
        self.tmp.cleanup()

    def run_check(self, data, limits=None, name='model.glb'):
        return wn.check(write(self.dir, name, data), limits)

    def assertProblem(self, problems, *words):
        self.assertTrue(any(all(w in p for w in words) for p in problems), f'no problem with {words} in {problems}')

    def test_valid_textured_mesh(self):
        facts, problems, warnings = self.run_check(pack_glb(*textured_mesh().finish()))
        self.assertEqual(problems, [])
        self.assertEqual(facts['points'], 64)
        self.assertEqual(facts['triangles'], 98)
        self.assertEqual(facts['textured_primitives'], 1)
        self.assertEqual(facts['largest_picture_px'], 64)
        self.assertEqual(facts['picture_details'][0]['kind'], 'png')

    def test_bad_magic(self):
        data = bytearray(pack_glb(*textured_mesh().finish()))
        data[:4] = b'GLTF'
        _, problems, _ = self.run_check(bytes(data))
        self.assertProblem(problems, 'not a GLB file')

    def test_wrong_version_and_header_length(self):
        data = bytearray(pack_glb(*textured_mesh().finish()))
        struct.pack_into('<I', data, 4, 1)
        self.assertProblem(self.run_check(bytes(data))[1], 'version 1')
        data = bytearray(pack_glb(*textured_mesh().finish()))
        struct.pack_into('<I', data, 8, len(data) + 40)
        self.assertProblem(self.run_check(bytes(data))[1], 'header says')

    def test_truncated_chunk(self):
        data = pack_glb(*textured_mesh().finish())
        _, problems, _ = self.run_check(data[:-100])
        self.assertProblem(problems, 'BIN chunk', 'cut short')
        self.assertProblem(problems, 'header says')

    def test_unaligned_chunk_and_json_not_first(self):
        doc, binary = textured_mesh().finish()
        j = json.dumps(doc).encode() + b' '
        if len(j) % 4 == 0:
            j += b' '
        body = struct.pack('<II', len(j), wn.JSON_CHUNK) + j
        data = b'glTF' + struct.pack('<II', 2, 12 + len(body)) + body
        self.assertProblem(self.run_check(data)[1], 'not a multiple of 4')
        body = struct.pack('<II', len(binary), wn.BIN_CHUNK) + binary
        data = b'glTF' + struct.pack('<II', 2, 12 + len(body)) + body
        self.assertProblem(self.run_check(data)[1], 'first chunk is BIN')

    def test_index_out_of_range(self):
        b = textured_mesh()
        doc, binary = b.finish()
        view = doc['bufferViews'][doc['accessors'][3]['bufferView']]
        binary = bytearray(binary)
        struct.pack_into('<H', binary, view['byteOffset'] + 2 * 5, 500)  # the grid has 64 points
        _, problems, _ = self.run_check(pack_glb(doc, bytes(binary)))
        self.assertProblem(problems, 'indices out of range', 'largest 500', '64 points')

    def test_bad_index_type(self):
        doc, binary = textured_mesh().finish()
        doc['accessors'][3]['componentType'] = 5126
        doc['accessors'][3]['count'] //= 2
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'indices', 'unsigned SCALAR')

    def test_bad_material_reference(self):
        doc, binary = textured_mesh().finish()
        doc['meshes'][0]['primitives'][0]['material'] = 3
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'material 3', 'not there')
        doc['meshes'][0]['primitives'][0]['material'] = 0
        doc['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index'] = 9
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'texture 9', 'not there')
        doc['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index'] = 0
        doc['textures'][0] = {'source': 4, 'sampler': 2}
        problems = self.run_check(pack_glb(doc, binary))[1]
        self.assertProblem(problems, 'image 4')
        self.assertProblem(problems, 'sampler 2')

    def test_required_unsupported_extension(self):
        doc, binary = textured_mesh().finish()
        doc['extensionsUsed'] = ['KHR_draco_mesh_compression', 'KHR_materials_sheen']
        doc['extensionsRequired'] = ['KHR_draco_mesh_compression']
        _, problems, warnings = self.run_check(pack_glb(doc, binary))
        self.assertProblem(problems, 'requires KHR_draco_mesh_compression')
        self.assertTrue(any('KHR_materials_sheen' in w for w in warnings))
        doc['extensionsUsed'] = doc['extensionsRequired'] = ['KHR_mesh_quantization']
        self.assertEqual(self.run_check(pack_glb(doc, binary))[1], [])

    def test_accessor_bounds_and_types(self):
        doc, binary = textured_mesh().finish()
        doc['accessors'][0]['count'] = 1000
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'accessor 0', 'past the end of bufferView')
        doc, binary = textured_mesh().finish()
        doc['accessors'][1]['byteOffset'] = 2
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'accessor 1', 'not a multiple')
        doc, binary = textured_mesh().finish()
        doc['accessors'][2]['type'] = 'VEC7'
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'VEC7')
        doc, binary = textured_mesh().finish()
        del doc['accessors'][0]['min']
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'POSITION', 'min and max')
        doc, binary = textured_mesh().finish()
        doc['bufferViews'][0]['byteLength'] = 10 ** 7
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'bufferView 0', 'past the end of the data')

    def test_skin_with_mismatched_inverse_bind_matrices(self):
        b = textured_mesh()
        n = 64
        joints = b.accessor([0, 1, 0, 0] * n, 'B', 5121, 'VEC4')
        weights = b.accessor([0.5, 0.5, 0.0, 0.0] * n, 'f', 5126, 'VEC4')
        ident = [1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0]
        ibm = b.accessor(ident * 3, 'f', 5126, 'MAT4')
        doc, binary = b.finish()
        doc['meshes'][0]['primitives'][0]['attributes'].update(JOINTS_0=joints, WEIGHTS_0=weights)
        doc['nodes'] = [{'mesh': 0, 'skin': 0}, {'children': [2]}, {}]
        doc['scenes'] = [{'nodes': [0, 1]}]
        doc['skins'] = [{'joints': [1, 2], 'inverseBindMatrices': ibm}]
        _, problems, warnings = self.run_check(pack_glb(doc, binary))
        self.assertProblem(problems, 'skin 0 has 2 joints but 3 inverse bind matrices')
        doc['skins'] = [{'joints': [1, 2, 7], 'inverseBindMatrices': ibm}]
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'joints that are not nodes', '7')
        doc['skins'] = [{'joints': [1, 2, 0], 'inverseBindMatrices': ibm}]
        _, problems, warnings = self.run_check(pack_glb(doc, binary))
        self.assertEqual(problems, [])
        self.assertTrue(any('moves a garment with the figure' in w for w in warnings))
        del doc['meshes'][0]['primitives'][0]['attributes']['WEIGHTS_0']
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'skinned node', 'WEIGHTS_0')

    def test_skin_weights_that_do_not_add_up(self):
        b = textured_mesh()
        joints = b.accessor([0, 0, 0, 0] * 64, 'B', 5121, 'VEC4')
        weights = b.accessor([0.3, 0.3, 0.0, 0.0] * 64, 'f', 5126, 'VEC4')
        doc, binary = b.finish()
        doc['meshes'][0]['primitives'][0]['attributes'].update(JOINTS_0=joints, WEIGHTS_0=weights)
        doc['nodes'] = [{'mesh': 0, 'skin': 0}]
        doc['skins'] = [{'joints': [0]}]
        _, problems, warnings = self.run_check(pack_glb(doc, binary))
        self.assertEqual(problems, [])
        self.assertTrue(any('do not add up to 1' in w for w in warnings), warnings)

    def test_animation_references(self):
        b = textured_mesh()
        times = b.accessor([0.0, 1.0], 'f', 5126, 'SCALAR', minmax=True)
        moves = b.accessor([0.0, 0, 0, 0, 1, 0], 'f', 5126, 'VEC3')
        doc, binary = b.finish()
        doc['animations'] = [{'samplers': [{'input': times, 'output': moves}], 'channels': [{'sampler': 0, 'target': {'node': 0, 'path': 'translation'}}]}]
        _, problems, warnings = self.run_check(pack_glb(doc, binary))
        self.assertEqual(problems, [])
        self.assertTrue(any('not played' in w for w in warnings))
        doc['animations'][0]['channels'][0]['target']['node'] = 5
        doc['animations'][0]['samplers'][0]['output'] = 40
        problems = self.run_check(pack_glb(doc, binary))[1]
        self.assertProblem(problems, 'targets node 5')
        self.assertProblem(problems, 'output', 'accessor 40')

    def test_node_loops_are_refused(self):
        doc, binary = textured_mesh().finish()
        doc['nodes'] = [{'mesh': 0, 'children': [1]}, {'children': [0]}]
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'node tree loops')
        doc['nodes'] = [{'mesh': 0, 'children': [2]}, {'children': [2]}, {}]
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'node 2', 'more than one node')

    def test_primitive_modes(self):
        doc, binary = textured_mesh().finish()
        doc['meshes'][0]['primitives'][0]['mode'] = 1
        _, problems, warnings = self.run_check(pack_glb(doc, binary))
        self.assertProblem(problems, 'no triangle meshes')
        self.assertTrue(any('lines' in w for w in warnings))
        doc['meshes'][0]['primitives'][0]['mode'] = 9
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'mode 9')

    def test_pictures_must_be_png_or_jpeg(self):
        _, problems, _ = self.run_check(pack_glb(*textured_mesh(picture=b'not a picture at all').finish()))
        self.assertProblem(problems, 'not a PNG or JPEG')
        webp = b'RIFF' + struct.pack('<I', 30) + b'WEBPVP8X' + struct.pack('<I', 10) + b'\0' * 4 + (511).to_bytes(3, 'little') + (255).to_bytes(3, 'little')
        doc, binary = textured_mesh(picture=webp, mime='image/webp').finish()
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'WEBP', 'EXT_texture_webp')
        doc['extensionsUsed'] = ['EXT_texture_webp']
        facts, problems, warnings = self.run_check(pack_glb(doc, binary))
        self.assertEqual(problems, [])
        self.assertEqual(facts['picture_details'][0]['size'], [512, 256])
        self.assertTrue(any('does not draw it' in w for w in warnings))

    def test_jpeg_size_is_read(self):
        facts, problems, _ = self.run_check(pack_glb(*textured_mesh(picture=jpeg_header(800, 600), mime='image/jpeg').finish()))
        self.assertEqual(problems, [])
        self.assertEqual(facts['picture_details'][0]['size'], [800, 600])

    def test_oversize_texture_against_a_low_limit(self):
        data = pack_glb(*textured_mesh(picture=png(256, 128)).finish())
        self.assertEqual(self.run_check(data)[1], [])
        limits = dict(wn.DEFAULT_LIMITS, max_texture_px=128)
        self.assertProblem(self.run_check(data, limits)[1], '256 x 128', 'limit is 128')

    def test_other_limits(self):
        data = pack_glb(*textured_mesh(n=20).finish())
        limits = dict(wn.DEFAULT_LIMITS, max_vertices=100, max_triangles=100, max_materials=0, max_file_mb=0.001)
        problems = self.run_check(data, limits)[1]
        self.assertProblem(problems, '400 points', 'limit is 100')
        self.assertProblem(problems, '722 triangles', 'limit is 100')
        self.assertProblem(problems, '1 materials', 'limit is 0')
        self.assertProblem(problems, 'MB', 'limit is 0.001')

    def test_limits_file_and_flags(self):
        with open(os.path.join(self.dir, 'limits.json'), 'w') as f:
            json.dump({'max_vertices': 1234, 'max_texture_px': -5, 'colour': 1}, f)
        limits, notes = wn.load_limits(self.dir, {'max_triangles': 77, 'max_materials': None})
        self.assertEqual(limits['max_vertices'], 1234)
        self.assertEqual(limits['max_triangles'], 77)
        self.assertEqual(limits['max_texture_px'], wn.DEFAULT_LIMITS['max_texture_px'])
        self.assertEqual(limits['max_materials'], wn.DEFAULT_LIMITS['max_materials'])
        self.assertEqual(len(notes), 2)

    def test_external_files_are_refused(self):
        doc, binary = textured_mesh().finish()
        doc['images'][0] = {'uri': 'shirt.png'}
        self.assertProblem(self.run_check(pack_glb(doc, binary))[1], 'outside the file')


class Commands(unittest.TestCase):
    """The command line: check --json, and add refusing a bad file."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.env = dict(os.environ, GTA6_HQ_WARDROBE_ASSETS=os.path.join(self.tmp.name, 'assets'))

    def tearDown(self):
        self.tmp.cleanup()

    def run_tool(self, *args):
        return subprocess.run([sys.executable, os.path.join(HERE, 'wardrobe_native.py'), *args], capture_output=True, text=True, env=self.env)

    def test_check_json_and_text(self):
        good = write(self.tmp.name, 'good.glb', pack_glb(*textured_mesh().finish()))
        done = self.run_tool('check', good, '--json')
        self.assertEqual(done.returncode, 0, done.stderr)
        report = json.loads(done.stdout)
        self.assertTrue(report['ok'])
        self.assertEqual(report['facts']['points'], 64)
        self.assertEqual(report['limits']['max_vertices'], 300000)
        done = self.run_tool('check', good, '--max-texture-px', '32')
        self.assertEqual(done.returncode, 1)
        self.assertIn('Import report', done.stdout)
        self.assertIn('PROBLEM: image 0 is 64 x 64 pixels; the limit is 32', done.stdout)

    def test_add_refuses_a_file_with_problems_and_respects_limits_json(self):
        doc, binary = textured_mesh().finish()
        doc['meshes'][0]['primitives'][0]['material'] = 5
        bad = write(self.tmp.name, 'bad.glb', pack_glb(doc, binary))
        done = self.run_tool('add', bad, '--item', 'anything', '--provenance', 'test', '--rights', 'test')
        self.assertNotEqual(done.returncode, 0)
        self.assertIn('Not added', done.stderr)
        self.assertFalse(os.path.exists(os.path.join(self.env['GTA6_HQ_WARDROBE_ASSETS'], 'bad.glb')))
        os.makedirs(self.env['GTA6_HQ_WARDROBE_ASSETS'])
        with open(os.path.join(self.env['GTA6_HQ_WARDROBE_ASSETS'], 'limits.json'), 'w') as f:
            json.dump({'max_vertices': 10}, f)
        good = write(self.tmp.name, 'good.glb', pack_glb(*textured_mesh().finish()))
        done = self.run_tool('add', good, '--item', 'anything', '--provenance', 'test', '--rights', 'test')
        self.assertNotEqual(done.returncode, 0)
        self.assertIn('64 points; the limit is 10', done.stdout)

    def test_khronos_flag_is_optional(self):
        good = write(self.tmp.name, 'good.glb', pack_glb(*textured_mesh().finish()))
        done = self.run_tool('check', good, '--khronos')
        # Passes whether or not Node and the validator are installed; the report says which.
        self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
        self.assertIn('Khronos', done.stdout)


class RealisticModel(unittest.TestCase):
    """One of the repository's own MakeHuman garment parts (HQM2, see ui/wardrobe3d.js readHQM2),
    turned into a GLB with a 1024 x 1024 made-up picture."""

    PART = os.path.join(ROOT, 'ui', 'models', 'wardrobe', 'jason', 'heels-booties.bin')

    @unittest.skipUnless(os.path.exists(PART), 'garment part not present')
    def test_makehuman_part_as_glb(self):
        with open(self.PART, 'rb') as f:
            raw = f.read()
        magic, count, tris, scale = struct.unpack_from('<IIIf', raw, 0)
        self.assertEqual(magic, 0x324D5148)
        at = 16
        q = struct.unpack_from(f'<{count * 3}h', raw, at); at += count * 6
        n8 = struct.unpack_from(f'<{count * 4}b', raw, at); at += count * 4
        uv16 = struct.unpack_from(f'<{count * 2}H', raw, at); at += count * 4
        idx = struct.unpack_from(f'<{tris * 3}H', raw, at)
        b = Builder()
        pos = b.accessor([v * scale for v in q], 'f', 5126, 'VEC3', minmax=True, target=34962)
        normals = []
        for k in range(count):
            x, y, z = n8[k * 4] / 127, n8[k * 4 + 1] / 127, n8[k * 4 + 2] / 127
            length = math.sqrt(x * x + y * y + z * z) or 1
            normals += [x / length, y / length, z / length]
        nrm = b.accessor(normals, 'f', 5126, 'VEC3', target=34962)
        tex = b.accessor([v / 65535 for v in uv16], 'f', 5126, 'VEC2', target=34962)
        ind = b.accessor(list(idx), 'H', 5123, 'SCALAR', target=34963)
        picture = png(1024, 1024, lambda x, y: ((x ^ y) & 255, (x * 3) & 255, (y * 5) & 255))
        img = b.view(picture)
        doc, binary = b.finish()
        doc.update(scene=0, scenes=[{'nodes': [0]}], nodes=[{'mesh': 0, 'name': 'heels-booties'}],
                   meshes=[{'primitives': [{'attributes': {'POSITION': pos, 'NORMAL': nrm, 'TEXCOORD_0': tex}, 'indices': ind, 'material': 0}]}],
                   materials=[{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}}}], textures=[{'source': 0}],
                   images=[{'bufferView': img, 'mimeType': 'image/png'}])
        with tempfile.TemporaryDirectory() as tmp:
            path = write(tmp, 'heels-booties.glb', pack_glb(doc, binary))
            facts, problems, warnings = wn.check(path)
            self.assertEqual(problems, [])
            self.assertGreater(facts['points'], 20000)
            self.assertEqual(facts['points'], count)
            self.assertEqual(facts['triangles'], tris)
            self.assertEqual(facts['largest_picture_px'], 1024)
            # The same file against limits it is over.
            low = dict(wn.DEFAULT_LIMITS, max_vertices=20000, max_texture_px=512)
            problems = wn.check(path, low)[1]
            self.assertTrue(any('limit is 20,000' in p for p in problems))
            self.assertTrue(any('1024 x 1024' in p for p in problems))
            if os.environ.get('WARDROBE_KEEP_SAMPLE'):
                import shutil
                shutil.copyfile(path, os.environ['WARDROBE_KEEP_SAMPLE'])


if __name__ == '__main__':
    unittest.main()

"""Check and register garment models you supply yourself for the Wardrobe ("native assets").

The app ships no game files and this script fetches none. It works only on .glb files already on
your computer that you are entitled to use, and writes only to your own assets folder (never to
the repository): by default `wardrobe-assets` beside the app's settings file, or the folder named
by GTA6_HQ_WARDROBE_ASSETS. See docs/wardrobe/NATIVE-ASSET-PIPELINE.md.

    python scripts/wardrobe_native.py check <file.glb>
        Read a GLB and say what is in it and what is wrong with it.
    python scripts/wardrobe_native.py add <file.glb> --item <catalogue id> [--asset-id ID] [--who jason,lucia]
            [--state N] [--scale S] [--offset x,y,z] [--provenance "where it came from"] [--rights "your right to use it"]
        Check the file, copy it into the assets folder and list it in manifest.json.
    python scripts/wardrobe_native.py add <file.glb> --item <catalogue id> --variant N
        Add the model of one colour (N counts the item's colours from 0) to an item already added; that
        colour then wears this file, the others the item's main file.
    python scripts/wardrobe_native.py report
        Check every listed file again and write VALIDATION-REPORT.md in the assets folder.
    python scripts/wardrobe_native.py folder
        Print the assets folder.

--state is the migration state, 1 to 8 (the Wardrobe shows a model only from 7):
    1 generic approximation   2 native asset identified   3 geometry extracted   4 textures extracted
    5 materials validated     6 character compatibility validated   7 viewer integration complete
    8 native garment verified
Standard library only.
"""
import argparse, json, os, re, shutil, struct, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATES = ['', 'generic approximation', 'native asset identified', 'geometry extracted', 'textures extracted', 'materials validated',
          'character compatibility validated', 'viewer integration complete', 'native garment verified']
SIZES = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}
BYTES = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}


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


def check(path):
    """(facts, problems, warnings) for a GLB file."""
    facts, problems, warnings = {}, [], []
    try:
        raw = open(path, 'rb').read()
    except OSError as err:
        return facts, [f'cannot be read: {err}'], warnings
    facts['bytes'] = len(raw)
    if len(raw) < 20 or raw[:4] != b'glTF':
        return facts, ['not a GLB file (it does not start with "glTF")'], warnings
    version, total = struct.unpack_from('<II', raw, 4)
    if version != 2:
        problems.append(f'glTF version {version}; only 2 is read')
    if total != len(raw):
        warnings.append(f'the header says {total} bytes, the file has {len(raw)}')
    at, doc, binary = 12, None, None
    while at + 8 <= len(raw):
        length, kind = struct.unpack_from('<II', raw, at)
        chunk = raw[at + 8:at + 8 + length]
        if kind == 0x4E4F534A:
            try:
                doc = json.loads(chunk.decode('utf-8'))
            except ValueError as err:
                problems.append(f'its JSON cannot be read: {err}')
        elif kind == 0x004E4942:
            binary = chunk
        at += 8 + length + ((4 - length % 4) % 4)
    if doc is None:
        return facts, problems + ['no JSON chunk'], warnings
    if binary is None:
        return facts, problems + ['no binary chunk (a .gltf with separate files must be packed into one .glb)'], warnings
    accessors, views = doc.get('accessors', []), doc.get('bufferViews', [])

    def span(index):
        a = accessors[index]
        v = views[a['bufferView']]
        step = v.get('byteStride') or BYTES[a['componentType']] * SIZES[a['type']]
        return v.get('byteOffset', 0) + a.get('byteOffset', 0) + (a['count'] - 1) * step + BYTES[a['componentType']] * SIZES[a['type']]
    tris = points = prims = textured = 0
    for mesh in doc.get('meshes', []):
        for prim in mesh.get('primitives', []):
            prims += 1
            if prim.get('mode', 4) != 4:
                warnings.append('a primitive that is not triangles is skipped by the Wardrobe')
                continue
            attrs = prim.get('attributes', {})
            if 'POSITION' not in attrs:
                problems.append('a primitive has no POSITION')
                continue
            for name in ('POSITION', 'NORMAL', 'TEXCOORD_0'):
                if name in attrs:
                    try:
                        if 'bufferView' not in accessors[attrs[name]]:
                            problems.append(f'{name} uses a sparse or empty accessor, which is not read')
                        elif span(attrs[name]) > len(binary):
                            problems.append(f'{name} reaches past the end of the file')
                    except (IndexError, KeyError) as err:
                        problems.append(f'{name} points at something that is not there ({err})')
            count = accessors[attrs['POSITION']]['count'] if attrs['POSITION'] < len(accessors) else 0
            points += count
            if 'indices' in prim:
                try:
                    tris += accessors[prim['indices']]['count'] // 3
                    if span(prim['indices']) > len(binary):
                        problems.append('indices reach past the end of the file')
                except (IndexError, KeyError) as err:
                    problems.append(f'indices point at something that is not there ({err})')
            else:
                tris += count // 3
            if 'NORMAL' not in attrs:
                warnings.append('a primitive has no normals; the Wardrobe works them out')
            if 'TEXCOORD_0' not in attrs:
                warnings.append('a primitive has no texture coordinates; it is drawn in its material colour')
            mat = (doc.get('materials') or [{}])[prim['material']] if 'material' in prim and prim['material'] < len(doc.get('materials', [])) else {}
            if mat.get('pbrMetallicRoughness', {}).get('baseColorTexture'):
                textured += 1
    for image in doc.get('images', []):
        if 'bufferView' not in image:
            problems.append(f"a picture is outside the file ({image.get('uri', '?')[:40]}); pack pictures into the .glb")
    used = sorted({k for m in doc.get('materials', []) for k in ('occlusionTexture', 'emissiveTexture') if k in m}
                  | {'metallicRoughnessTexture' for m in doc.get('materials', []) if m.get('pbrMetallicRoughness', {}).get('metallicRoughnessTexture')})
    if used:
        warnings.append('the Wardrobe draws base colour and normal maps; these maps are kept in the file but not drawn: ' + ', '.join(used))
    facts['normal_maps'] = sum(1 for m in doc.get('materials', []) if 'normalTexture' in m)
    if doc.get('skins'):
        warnings.append(f"{len(doc['skins'])} skin(s): the Wardrobe shows a skinned garment as exported (bind pose); it is not posed with the figure")
    if not prims or not tris:
        problems.append('no triangle meshes')
    if points > 400000:
        warnings.append(f'{points:,} points is heavy; under 60,000 is kinder to the page')
    facts.update(meshes=len(doc.get('meshes', [])), primitives=prims, points=points, triangles=tris, materials=len(doc.get('materials', [])),
                 pictures=len(doc.get('images', [])), textured_primitives=textured, skins=len(doc.get('skins', [])), generator=doc.get('asset', {}).get('generator', ''))
    return facts, problems, sorted(set(warnings))


def catalogue_ids():
    ids = set()
    for name in ('wardrobe-items.js', 'wardrobe-game-items.js'):
        text = open(os.path.join(ROOT, 'ui', name), encoding='utf-8').read()
        ids |= set(re.findall(r'"id": "([^"]+)"', text)) | set(re.findall(r"HQ\('([^']+)'", text))
    return ids


def read_manifest(base):
    try:
        m = json.load(open(os.path.join(base, 'manifest.json'), encoding='utf-8'))
        return m if isinstance(m.get('assets'), list) else {'version': 1, 'assets': []}
    except (OSError, ValueError):
        return {'version': 1, 'assets': []}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    sub = ap.add_subparsers(dest='cmd', required=True)
    c = sub.add_parser('check'); c.add_argument('file')
    a = sub.add_parser('add'); a.add_argument('file'); a.add_argument('--item', required=True); a.add_argument('--asset-id', default='')
    a.add_argument('--who', default=''); a.add_argument('--state', type=int, default=7); a.add_argument('--scale', type=float, default=1.0)
    a.add_argument('--offset', default='0,0,0'); a.add_argument('--provenance', default=''); a.add_argument('--rights', default='')
    a.add_argument('--variant', type=int, default=None)
    sub.add_parser('report'); sub.add_parser('folder')
    args = ap.parse_args()
    base = folder()
    if args.cmd == 'folder':
        print(base); return
    if args.cmd == 'check':
        facts, problems, warnings = check(args.file)
        print(json.dumps(facts, indent=1))
        for w in warnings: print('note:', w)
        for p in problems: print('PROBLEM:', p)
        sys.exit(1 if problems else 0)
    if args.cmd == 'add':
        if os.path.abspath(args.file).startswith(os.path.abspath(ROOT) + os.sep):
            sys.exit('Keep your models outside the repository folder, so they can never be committed.')
        if not 1 <= args.state <= 8:
            sys.exit('--state is 1 to 8')
        facts, problems, warnings = check(args.file)
        if problems:
            sys.exit('Not added:\n  ' + '\n  '.join(problems))
        if args.item not in catalogue_ids():
            sys.exit(f'{args.item} is not an item in the Wardrobe catalogue (ui/wardrobe-items.js, ui/wardrobe-game-items.js).')
        if args.variant is not None:
            manifest = read_manifest(base)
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
            for w in warnings: print('note:', w)
            return
        if not args.provenance or not args.rights:
            sys.exit('Say where the model came from (--provenance) and your right to use it (--rights): both are kept with it.')
        name = re.sub(r'[^A-Za-z0-9._-]+', '-', os.path.basename(args.file))
        if not name.lower().endswith('.glb'):
            name += '.glb'
        os.makedirs(base, exist_ok=True)
        shutil.copyfile(args.file, os.path.join(base, name))
        manifest = read_manifest(base)
        manifest['assets'] = [x for x in manifest['assets'] if x.get('item') != args.item]
        who = [w for w in args.who.split(',') if w in ('jason', 'lucia')]
        fit = {'scale': args.scale, 'offset': [float(x) for x in args.offset.split(',')][:3]}
        entry = {'item': args.item, 'file': name, 'assetId': args.asset_id, 'who': who, 'state': args.state, 'stateName': STATES[args.state],
                 'fit': {'both': fit}, 'provenance': args.provenance, 'rights': args.rights, 'facts': facts, 'added': time.strftime('%Y-%m-%d')}
        manifest['assets'].append(entry)
        json.dump(manifest, open(os.path.join(base, 'manifest.json'), 'w', encoding='utf-8'), indent=1)
        print(f'added {name} for {args.item} (state {args.state}: {STATES[args.state]}) in {base}')
        for w in warnings: print('note:', w)
        if args.state < 7: print('The Wardrobe shows a model from state 7; this one is listed but not shown yet.')
        return
    if args.cmd == 'report':
        manifest = read_manifest(base)
        lines = ['# Your Wardrobe models: validation report', '', f'Folder: `{base}`. Written {time.strftime("%Y-%m-%d %H:%M")} by `scripts/wardrobe_native.py report`.', '',
                 '| Item | File | State | Points | Triangles | Pictures | Problems | Notes |', '|---|---|---|---:|---:|---:|---|---|']
        bad = 0
        known = catalogue_ids()
        for e in manifest['assets']:
            facts, problems, warnings = check(os.path.join(base, e.get('file', '')))
            if e.get('item') not in known:
                problems.append('its item is no longer in the catalogue')
            for k, f in sorted((e.get('variants') or {}).items()):
                _, vp, _ = check(os.path.join(base, str(f)))
                problems += [f'colour {k} ({f}): {x}' for x in vp]
            bad += bool(problems)
            lines.append(f"| {e.get('item')} | {e.get('file')} | {e.get('state')} {STATES[e.get('state', 0)] if isinstance(e.get('state'), int) and 0 < e.get('state') <= 8 else ''} | {facts.get('points', '')} | {facts.get('triangles', '')} | {facts.get('pictures', '')} | {'; '.join(problems) or 'none'} | {'; '.join(warnings)} |")
        lines += ['', f"{len(manifest['assets'])} listed, {bad} with problems.", '']
        os.makedirs(base, exist_ok=True)
        open(os.path.join(base, 'VALIDATION-REPORT.md'), 'w', encoding='utf-8').write('\n'.join(lines))
        print(f"{len(manifest['assets'])} listed, {bad} with problems; report in {os.path.join(base, 'VALIDATION-REPORT.md')}")
        sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()

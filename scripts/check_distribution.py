"""Check that nothing a release must not carry would go into one. Exit 1 if something would.

    python scripts/check_distribution.py [--list]

The policy this enforces
------------------------
1. No 3D model files of any kind: no `*.glb` or `*.gltf` is tracked in git, and none is on disk in
   a packaging input (below). The Wardrobe only reads models the reader supplies from their own
   folder outside the app (src/native.rs, docs/wardrobe/NATIVE-ASSET-PIPELINE.md).
2. Nothing from a reader's models folder or a conversion workspace: no path with a
   `wardrobe-assets` or `native-workspace` folder in it is tracked in git or present in an input,
   and `.gitignore` ignores `wardrobe-assets/`, `native-workspace/` and `*.glb`.
3. No path to a personal models folder: the folder scripts/wardrobe_native.py writes to (and
   GTA6_HQ_WARDROBE_ASSETS, if set) is not inside an input, and no text file in an input holds
   an absolute path into someone's home folder (C:\\Users\\<name>, /home/<name>, /Users/<name>).
4. Media rights, as docs/compliance/MEDIA-DISTRIBUTION-POLICY.md records them: since 2026-11-22
   every release deliberately ships every picture, logo, clip and wallpaper, including files whose
   rights_status in data/media.json is `permission_required` or `unknown` (audit decision
   `local_personal_use_only` / `unknown`). Those are counted and reported, not failed. A file whose
   record is `rejected` (rights_status or approval_status) must not be used at all, so a rejected
   file present in an input fails.

The packaging inputs, as the packagers read them today (they walk the folders on disk, so an
untracked or git-ignored file in them ships too):
    ui/, data/, images/, wallpapers/   every package (scripts/package_release.py, package_unix.py,
                                       package_store.py, installer/gta6-hq.iss); build_site.py
                                       takes ui/, images/, wallpapers/
    README.md                          Windows zip and installer, Linux package
    installer/                         icon, uninstall picture, notice, setup window (installer/shell)
    store/                             Microsoft Store package (scripts/package_store.py)
    web/                               the hosted site (scripts/build_site.py)

This script only reads; it changes nothing about what ships. Standard library only.
"""
import argparse, collections, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INPUTS = ['ui', 'data', 'images', 'wallpapers', 'README.md', 'installer', 'store', 'web']
MEDIA_DIRS = ('images', 'wallpapers')
MODEL_EXT = ('.glb', '.gltf')
PRIVATE_DIRS = ('wardrobe-assets', 'native-workspace')
TEXT_EXT = {'.js', '.mjs', '.cjs', '.json', '.html', '.htm', '.css', '.md', '.txt', '.xml', '.svg', '.iss', '.rs', '.toml', '.rc', '.csv'}
# Build output and dependencies inside an input are not packaged inputs themselves.
SKIP_DIRS = {'target', 'node_modules', '.git', '__pycache__'}
HOME_PATH = re.compile(r'(?<![\w])[A-Za-z]:[\\/]{1,2}Users[\\/]{1,2}(?!Public\b)[\w .-]+[\\/]|(?<![\w.:/-])/(?:home|Users)/(?!runner\b)[\w.-]+/')


def walk(top):
    path = os.path.join(ROOT, top)
    if os.path.isfile(path):
        yield top
        return
    for base, dirs, files in os.walk(path):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for f in files:
            yield os.path.relpath(os.path.join(base, f), ROOT).replace(os.sep, '/')


def git(*args):
    try:
        done = subprocess.run(['git', *args], cwd=ROOT, capture_output=True)
    except OSError:
        return None
    return done


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--list', action='store_true', help='list every file behind each count')
    args = ap.parse_args()
    failures, notes = [], []

    def fail(rule, items):
        items = sorted(items)
        if items:
            failures.append((rule, items))

    # Everything the packagers would pick up.
    shipped = sorted({f for top in INPUTS for f in walk(top)})
    print(f'Packaging inputs: {", ".join(INPUTS)} ({len(shipped):,} files on disk)')

    # 1 and 2: model files and private folders, in git and in the inputs.
    listed = git('ls-files', '-z')
    if listed is None or listed.returncode != 0:
        notes.append('git is not available: tracked files were not checked')
        tracked = []
    else:
        tracked = [p for p in listed.stdout.decode('utf-8', 'replace').split('\0') if p]
    fail('model files tracked in git', [p for p in tracked if p.lower().endswith(MODEL_EXT)])
    fail('model files in a packaging input', [p for p in shipped if p.lower().endswith(MODEL_EXT)])
    private = lambda p: any(part in PRIVATE_DIRS for part in p.split('/')[:-1])
    fail('files from wardrobe-assets/ or native-workspace/ tracked in git', [p for p in tracked if private(p)])
    fail('files from wardrobe-assets/ or native-workspace/ in a packaging input', [p for p in shipped if private(p)])
    if listed is not None and listed.returncode == 0:
        probes = ['wardrobe-assets/probe.glb', 'native-workspace/probe.bin', 'ui/probe.glb', 'images/x/probe.glb']
        ignored = git('check-ignore', '--no-index', *probes)
        found = set(ignored.stdout.decode().split()) if ignored else set()
        fail('.gitignore does not ignore', [p for p in probes if p not in found])

    # 3: personal models folders and home paths.
    sys.path.insert(0, os.path.join(ROOT, 'scripts'))
    try:
        import wardrobe_native
        folders = {wardrobe_native.folder()}
    except Exception as err:  # the check must not depend on that script working
        folders = set()
        notes.append(f'scripts/wardrobe_native.py could not be loaded ({err}); its folder was not checked')
    if os.environ.get('GTA6_HQ_WARDROBE_ASSETS'):
        folders.add(os.environ['GTA6_HQ_WARDROBE_ASSETS'])
    inside = []
    for f in folders:
        real = os.path.realpath(f)
        for top in INPUTS:
            base = os.path.realpath(os.path.join(ROOT, top))
            if real == base or real.startswith(base + os.sep):
                inside.append(f'{f} (inside {top})')
    fail('the models folder is inside a packaging input', inside)
    home_hits = []
    for p in shipped:
        if os.path.splitext(p)[1].lower() not in TEXT_EXT or os.path.getsize(os.path.join(ROOT, p)) > 8 << 20:
            continue
        text = open(os.path.join(ROOT, p), encoding='utf-8', errors='replace').read()
        for m in HOME_PATH.finditer(text):
            home_hits.append(f'{p}: {m.group(0)}')
    fail('absolute paths into a home folder in a shipped text file', home_hits)

    # 4: media rights by data/media.json.
    try:
        with open(os.path.join(ROOT, 'data', 'media.json'), encoding='utf-8') as f:
            records = {a['file']: a for a in json.load(f)['assets']}
    except (OSError, ValueError, KeyError) as err:
        records = None
        failures.append(('data/media.json cannot be read', [str(err)]))
    if records is not None:
        media = [p for p in shipped if p.split('/')[0] in MEDIA_DIRS]
        by_rights, unrecorded = collections.defaultdict(list), []
        for p in media:
            rec = records.get(p)
            if rec is None:
                unrecorded.append(p)
            else:
                by_rights[rec.get('rights_status', 'missing')].append(p)
        rejected = [p for p in media if p in records and 'rejected' in (records[p].get('rights_status'), records[p].get('approval_status'))]
        staged = [p for p in media if p in records and records[p].get('approval_status') not in ('approved', 'rejected')]
        decision = {'approved': 'approved_for_distribution', 'permission_required': 'local_personal_use_only', 'unknown': 'unknown', 'rejected': 'rejected'}
        print(f'Media in images/ and wallpapers/: {len(media):,} files, shipped by every release (MEDIA-DISTRIBUTION-POLICY.md, 2026-11-22)')
        for status in sorted(by_rights, key=lambda s: -len(by_rights[s])):
            print(f'  rights_status {status:<20} {len(by_rights[status]):>6,}  ({decision.get(status, "unknown")})')
            if args.list:
                print('    ' + '\n    '.join(sorted(by_rights[status])))
        print(f'  no record in data/media.json  {len(unrecorded):>6,}' + ('' if args.list or not unrecorded else f'  (e.g. {", ".join(sorted(unrecorded)[:3])})'))
        if args.list and unrecorded:
            print('    ' + '\n    '.join(sorted(unrecorded)))
        if staged:
            print(f'  approval_status not yet approved: {len(staged):,} (shown only once approved; shipped as files)')
        fail('rejected media in a packaging input (data/media.json)', rejected)

    for n in notes:
        print('note:', n)
    if failures:
        print('\nFAILED: these would ship and must not:')
        for rule, items in failures:
            print(f'- {rule}: {len(items)}')
            for i in items[:20]:
                print(f'    {i}')
            if len(items) > 20:
                print(f'    ... and {len(items) - 20} more')
        sys.exit(1)
    print('\nOK: no model files, no private folders, no home paths, no rejected media in the packaging inputs.')


if __name__ == '__main__':
    main()

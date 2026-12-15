"""Check every Wardrobe garment on both bodies and write docs/wardrobe/COMPATIBILITY-REPORT.md.

    python scripts/wardrobe_compat.py            write the report
    python scripts/wardrobe_compat.py --check    also exit 1 if a file is broken (used by CI)

What it measures, per character (ui/models/wardrobe/<who>.json and its meshes):
  files      each part's mesh reads, has points and triangles, and its picture exists
  body       how much of the body still showing near a garment lies OUTSIDE its cloth (skin poking
             through). The page hides the body faces a garment covers; this measures what is left.
  layers     for every top under every jacket, and every pair of bottoms under every top, how much
             of the inner garment lies outside the outer one after the page pushes each layer out
             (ui/wardrobe.js LAYER). Tops are also cut off below the waistband, as the page does.
A point counts as poking through when it is within 3 cm of the outer cloth and more than 2.5 cm
from the cloth's open edges (skin is meant to show at a neckline), on its outer side by more than
2 mm, and facing the same way. Figures are fractions of the inner points near the cloth.
Needs numpy. Nothing here draws anything: it is geometry only, so it runs anywhere.
"""
import json, os, re, struct, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, 'ui', 'models', 'wardrobe')
OUT = os.path.join(ROOT, 'docs', 'wardrobe', 'COMPATIBILITY-REPORT.md')
LAYER = {'bottom': 0.002, 'top': 0.0075, 'outer': 0.014}
FLAG = 0.03  # more than 3% of nearby points outside the cloth is worth a look


def read_mesh(path):
    raw = open(path, 'rb').read()
    if raw[:4] != b'HQM2':
        raise ValueError('not a wardrobe mesh')
    count, tris, scale = struct.unpack_from('<IIf', raw, 4)
    at = 16
    p = np.frombuffer(raw, '<i2', count * 3, at).reshape(-1, 3) * scale
    at += count * 6
    n = np.frombuffer(raw, 'i1', count * 4, at).reshape(-1, 4)[:, :3] / 127.0
    at += count * 4 + count * 4
    idx = np.frombuffer(raw, '<u2', tris * 3, at).reshape(-1, 3)
    return p, n, idx


def nearest(a, b):
    """For each point of a, the index of the nearest point of b and its distance."""
    best = np.zeros(len(a), dtype=np.int64)
    dist = np.full(len(a), np.inf)
    for start in range(0, len(a), 2000):
        chunk = a[start:start + 2000]
        d = ((chunk[:, None, :] - b[None, :, :]) ** 2).sum(axis=2)
        k = d.argmin(axis=1)
        best[start:start + 2000] = k
        dist[start:start + 2000] = np.sqrt(d[np.arange(len(chunk)), k])
    return best, dist


def edge_distance(p, idx):
    """For each point of a mesh, how far it is from the cloth's open edge (a neckline, an armhole, a hem).
    Points split by the picture's seams are joined first, so a seam is not taken for an edge."""
    key = np.round(p, 4)
    _, w = np.unique(key, axis=0, return_inverse=True)
    w = w.reshape(-1)
    tri = w[idx]
    edges = np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), axis=1)
    uniq, counts = np.unique(edges, axis=0, return_counts=True)
    on_edge = np.zeros(w.max() + 1, dtype=bool)
    on_edge[uniq[counts == 1].reshape(-1)] = True
    rim = p[on_edge[w]]
    if not len(rim):
        return np.full(len(p), np.inf)
    return nearest(p, rim)[1]


def poke(inner_p, inner_n, outer_p, outer_n, outer_edge, margin=0.002):
    """(points of inner under the outer cloth, how many of those lie outside it). Points beside
    the cloth's open edges are left out: skin is meant to show at a neckline."""
    if not len(inner_p) or not len(outer_p):
        return 0, 0
    lo, hi = outer_p.min(axis=0) - 0.03, outer_p.max(axis=0) + 0.03
    sel = ((inner_p >= lo) & (inner_p <= hi)).all(axis=1)
    ip, inn = inner_p[sel], inner_n[sel]
    if not len(ip):
        return 0, 0
    k, dist = nearest(ip, outer_p)
    near = (dist < 0.03) & (outer_edge[k] > 0.025)
    side = ((ip - outer_p[k]) * outer_n[k]).sum(axis=1)
    facing = (inn * outer_n[k]).sum(axis=1) > 0.3
    return int(near.sum()), int((near & facing & (side > margin)).sum())


def slots():
    """part id -> slot, read from the catalogue."""
    text = open(os.path.join(ROOT, 'ui', 'wardrobe-items.js'), encoding='utf-8').read()
    out = {}
    for m in re.finditer(r"HQ\('[^']+', '(?:[^'\\]|\\.)*', '[^']+', '([^']+)', '([^']+)'", text):
        out[m.group(2)] = m.group(1)
    return out


def main():
    slot_of = slots()
    lines = ['# Wardrobe garment compatibility report', '',
             'Written by `scripts/wardrobe_compat.py` from the meshes in `ui/models/wardrobe`. It measures geometry; it does not look at pictures.',
             'A figure is the share of the inner points under a cloth (more than 2.5 cm from its open edges) that lie outside it by more than 2 mm, after the page pushes each layer out. Above 3% is flagged for a look by eye. It is a strict measure: a point can count while hidden behind another fold, so a flag means "look", not "broken".', '']
    broken = []
    summary = []
    for who in ('jason', 'lucia'):
        m = json.load(open(os.path.join(MODELS, f'{who}.json'), encoding='utf-8'))
        body_p, body_n, body_i = read_mesh(os.path.join(MODELS, who, m['body']['mesh']))
        meshes, rows = {}, []
        for part, e in sorted(m['parts'].items()):
            problems = []
            try:
                p, n, idx = read_mesh(os.path.join(MODELS, who, e['mesh']))
                if not len(p) or not len(idx):
                    problems.append('empty mesh')
                if len(idx) and idx.max() >= len(p):
                    problems.append('a triangle points past the last point')
                meshes[part] = (p, n, edge_distance(p, idx))
            except Exception as err:
                problems.append(f'mesh unreadable ({err})')
                p = n = np.zeros((0, 3))
            if e.get('tex') and not os.path.exists(os.path.join(MODELS, 'tex', e['tex'])):
                problems.append(f"picture missing ({e['tex']})")
            hide = e.get('hide', [])
            if hide and max(hide[k] + hide[k + 1] for k in range(0, len(hide), 2)) > len(body_i):
                problems.append('hides body triangles that do not exist')
            # The body still showing (triangles this part does not hide) against its cloth.
            shown = np.ones(len(body_i), dtype=bool)
            for k in range(0, len(hide), 2):
                shown[hide[k]:hide[k] + hide[k + 1]] = False
            verts = np.unique(body_i[shown])
            slot = slot_of.get(part, 'hair' if part.startswith('hair-') else 'face' if part in ('eyes', 'brows', 'lashes') else 'base')
            near = out = 0
            if slot in ('top', 'outer', 'bottom') and len(p):
                near, out = poke(body_p[verts], body_n[verts], p + n * LAYER.get(slot, 0), n, meshes[part][2])
            rows.append((part, slot, len(p), len(hide) // 2, near, out, problems))
            for prob in problems:
                broken.append(f'{who}/{part}: {prob}')
        lines += [f'## {who.capitalize()}', '', f"{len(m['parts'])} parts on a body of {len(body_p):,} points ({m['height']} m).", '',
                  '### Skin showing through clothes', '', '| Garment | Slot | Body points near it | Outside the cloth | Share |', '|---|---|---:|---:|---:|']
        flagged = 0
        for part, slot, pts, runs, near, out, problems in rows:
            if slot in ('top', 'outer', 'bottom') and near:
                share = out / near
                mark = ' ⚠' if share > FLAG else ''
                flagged += share > FLAG
                lines.append(f'| {part} | {slot} | {near} | {out} | {share:.1%}{mark} |')
        lines += ['', f'{flagged} garment(s) above 3%.', '']
        # Layers.
        tops = [r[0] for r in rows if r[1] == 'top' and r[0] in meshes]
        outers = [r[0] for r in rows if r[1] == 'outer' and r[0] in meshes]
        bottoms = [r[0] for r in rows if r[1] == 'bottom' and r[0] in meshes]
        pairs = []
        for o in outers:
            op, on, oe = meshes[o]
            for t in tops:
                tp, tn, _ = meshes[t]
                near, out = poke(tp + tn * LAYER['top'], tn, op + on * LAYER['outer'], on, oe)
                if near:
                    pairs.append((out / near, t, o, near, out))
        for t in tops:
            tp, tn, te = meshes[t]
            for b in bottoms:
                bp, bn, _ = meshes[b]
                waist = bp[:, 1].max() - 0.025
                keep = bp[:, 1] > -1  # bottoms are whole
                tk = tp[:, 1] >= waist  # the top is cut off below the waistband
                near, out = poke(bp[keep] + bn[keep] * LAYER['bottom'], bn[keep], tp[tk] + tn[tk] * LAYER['top'], tn[tk], np.minimum(te[tk], tp[tk][:, 1] - waist + 0.03))
                if near:
                    pairs.append((out / near, b, t, near, out))
        pairs.sort(reverse=True)
        bad = [x for x in pairs if x[0] > FLAG]
        lines += ['### Layers', '', f'{len(pairs)} pairs measured (each top under each jacket, each pair of bottoms under each top). {len(bad)} above 3%.', '']
        if bad:
            lines += ['| Inner | Outer | Inner points near | Outside | Share |', '|---|---|---:|---:|---:|']
            for share, a, b, near, out in bad[:40]:
                lines.append(f'| {a} | {b} | {near} | {out} | {share:.1%} |')
            if len(bad) > 40:
                lines.append(f'| … | {len(bad) - 40} more | | | |')
            lines.append('')
        summary.append((who, len(rows), flagged, len(pairs), len(bad)))
    head = ['## Summary', '', '| Character | Parts | Garments with skin showing above 3% | Layer pairs | Pairs above 3% | Broken files |', '|---|---:|---:|---:|---:|---:|']
    for who, parts, flagged, pairs, bad in summary:
        head.append(f'| {who.capitalize()} | {parts} | {flagged} | {pairs} | {bad} | {sum(1 for b in broken if b.startswith(who))} |')
    head += ['']
    if broken:
        head += ['### Broken files', ''] + [f'- {b}' for b in broken] + ['']
    head += ['Other rules the page applies, checked by the page test (`scripts/ci_pages.mjs`) rather than here: one item per slot; a piece for one character is refused for the other; gloves and a watch take each other off; hair is cut off under a hat (not under a visor); tall boots go over trousers; with no top or bottoms a base layer is worn.', '']
    lines[5:5] = head
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines) + '\n')
    for who, parts, flagged, pairs, bad in summary:
        print(f'{who}: {parts} parts, {flagged} with skin showing above 3%, {bad} of {pairs} layer pairs above 3%')
    print(f'{len(broken)} broken file(s)')
    if '--check' in sys.argv and broken:
        sys.exit(1)


if __name__ == '__main__':
    main()

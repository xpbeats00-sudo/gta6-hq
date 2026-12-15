"""Make ui/models/jason-statue.bin and lucia-statue.bin for the Outfits page's "Statue" view.

    python scripts/make_wardrobe_statues.py "JASON AND LUCIA (GTA 6) - 7437782.zip"

The source is "JASON AND LUCIA (GTA 6)" by PAECM on Thingiverse (thing 7437782), licensed Creative
Commons Attribution-ShareAlike. Each statue is one fused sculpt of about a million triangles (the
clothes are part of the figure and cannot be taken off). This thins each to roughly 60,000
triangles by snapping its points to a grid and merging the ones that land together, stands it
upright with its feet on the ground, and writes a small file the page can read:

    "HQM1", uint32 points, uint32 triangles, float32 height-over-32767 scale,
    int16 x,y,z per point (y up, feet at 0, centred on x and z), uint16 a,b,c per triangle

The results are adaptations of PAECM's work and carry the same licence (ui/models/LICENSE.txt).
Needs numpy.
"""
import os, struct, sys, zipfile
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'ui', 'models')
FILES = {'jason': 'files/JASON_GTA_6.stl', 'lucia': 'files/LUCIA_GTA_6.stl'}
LIMIT = 65000  # points: the triangles index them with 16 bits


def read_stl(raw):
    count = struct.unpack_from('<I', raw, 80)[0]
    rec = np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])
    return np.frombuffer(raw, dtype=rec, count=count, offset=84)['v'].reshape(-1, 3).astype(np.float64)


def cluster(points, cell):
    """Snap to a grid of `cell`; each used cell becomes one point at the mean of what fell in it."""
    keys = np.floor((points - points.min(axis=0)) / cell).astype(np.int64)
    flat = (keys[:, 0] << 42) | (keys[:, 1] << 21) | keys[:, 2]
    uniq, inverse = np.unique(flat, return_inverse=True)
    sums = np.zeros((len(uniq), 3))
    np.add.at(sums, inverse, points)
    counts = np.bincount(inverse, minlength=len(uniq))[:, None]
    tris = inverse.reshape(-1, 3)
    keep = (tris[:, 0] != tris[:, 1]) & (tris[:, 1] != tris[:, 2]) & (tris[:, 0] != tris[:, 2])
    return sums / counts, tris[keep]


def make(name, raw):
    pts = read_stl(raw)
    # Printable models stand on the z axis; the page's world has y up.
    pts = np.stack([pts[:, 0], pts[:, 2], -pts[:, 1]], axis=1)
    height = pts[:, 1].max() - pts[:, 1].min()
    cell = height / 420
    while True:
        verts, tris = cluster(pts, cell)
        if len(verts) <= LIMIT:
            break
        cell *= 1.08
    # Drop duplicate triangles, whichever way they wind.
    _, first = np.unique(np.sort(tris, axis=1), axis=0, return_index=True)
    tris = tris[np.sort(first)]
    verts[:, 1] -= verts[:, 1].min()
    verts[:, 0] -= (verts[:, 0].max() + verts[:, 0].min()) / 2
    verts[:, 2] -= (verts[:, 2].max() + verts[:, 2].min()) / 2
    reach = np.abs(verts).max()
    q = np.round(verts / reach * 32767).astype('<i2')
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f'{name}-statue.bin')
    with open(path, 'wb') as f:
        f.write(b'HQM1' + struct.pack('<IIf', len(q), len(tris), reach / height / 32767))
        f.write(q.tobytes())
        f.write(tris.astype('<u2').tobytes())
    print(f'{name}: {len(pts) // 3:,} triangles -> {len(tris):,} ({len(q):,} points), {os.path.getsize(path) / 1024:.0f} KB')


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    z = zipfile.ZipFile(sys.argv[1])
    for name, member in FILES.items():
        make(name, z.read(member))
    with open(os.path.join(OUT, 'LICENSE.txt'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('jason-statue.bin and lucia-statue.bin are simplified adaptations of "JASON AND LUCIA (GTA 6)" by PAECM\n'
                '(https://www.thingiverse.com/thing:7437782), made with scripts/make_wardrobe_statues.py.\n'
                'They are licensed Creative Commons Attribution-ShareAlike, as the original is (its page names\n'
                'the licence without a version number): https://creativecommons.org/licenses/by-sa/\n'
                'Jason Duval and Lucia Caminos are characters of Rockstar Games; this is fan art, not an official model.\n')


if __name__ == '__main__':
    main()

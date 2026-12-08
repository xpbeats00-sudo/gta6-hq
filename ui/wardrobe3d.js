// GTA 6 HQ: the wardrobe's 3D side (the Outfits page, wardrobe.js).
//
// Three things live here, none of them borrowed from the game:
//   1. Shapes. A figure and every garment are built in code from one primitive, a tube of
//      elliptical rings. A garment is a shell of the body part it covers, pushed out by its
//      thickness, so clothes are real geometry that sits on the figure and cannot poke through it.
//      The figure is a stylised mannequin with Jason's or Lucia's build and colouring. It is NOT
//      Rockstar's character model: no such model is published, and none is used.
//   2. A small WebGL viewer: orbit by drag or arrow keys, zoom by wheel or pinch, preset views,
//      soft light and a ground shadow, garments easing in when they change. Nothing is drawn
//      unless something moved.
//   3. Statues: the fan sculpts in ui/models (PAECM, CC BY-SA; scripts/make_wardrobe_statues.py),
//      shown as they are. Their clothes are part of the sculpt and are never re-dressed.
//
// window.Wardrobe3D = { body, garment, hair, createView, thumbnail, loadStatue, SHAPES }
(function () {
  // ---------- vectors ----------
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;

  // ---------- meshes ----------
  /** A mesh is { p: number[] (xyz...), i: number[] }. Normals are worked out when it is finished. */
  const empty = () => ({ p: [], i: [] });
  function merge(...meshes) {
    const out = empty();
    for (const m of meshes.flat()) {
      if (!m) continue;
      const base = out.p.length / 3;
      for (const v of m.p) out.p.push(v);
      for (const k of m.i) out.i.push(k + base);
    }
    return out;
  }
  /** Rings joined into a tube. A ring is { c, u, v }: centre and the two half-axes of its ellipse.
      arc: [from, to] in turns leaves an opening (a jacket's front). cap: 'start', 'end' or 'both'. */
  function tube(rings, { segs = 28, arc = null, cap = '' } = {}) {
    const m = empty();
    const [a0, a1] = arc ? [arc[0] * TAU, arc[1] * TAU] : [0, TAU];
    const n = arc ? segs + 1 : segs;
    for (const r of rings) {
      for (let j = 0; j < n; j++) {
        const a = a0 + (a1 - a0) * (j / segs);
        const cs = Math.cos(a), sn = Math.sin(a);
        m.p.push(r.c[0] + r.u[0] * cs + r.v[0] * sn, r.c[1] + r.u[1] * cs + r.v[1] * sn, r.c[2] + r.u[2] * cs + r.v[2] * sn);
      }
    }
    const span = arc ? segs : segs;
    for (let k = 0; k + 1 < rings.length; k++) {
      for (let j = 0; j < span; j++) {
        const a = k * n + j, b = k * n + ((j + 1) % n), c = a + n, d = b + n;
        m.i.push(a, c, b, b, c, d);
      }
    }
    const fan = (k, flip) => {
      const centre = m.p.length / 3;
      m.p.push(...rings[k].c);
      for (let j = 0; j < span; j++) {
        const a = k * n + j, b = k * n + ((j + 1) % n);
        if (flip) m.i.push(centre, a, b); else m.i.push(centre, b, a);
      }
    };
    if (cap === 'start' || cap === 'both') fan(0, true);
    if (cap === 'end' || cap === 'both') fan(rings.length - 1, false);
    return m;
  }
  /** A level ring (the torso, a leg, the head): half-width rx along x, half-depth rz along z. */
  const ringY = (y, rx, rz, cx = 0, cz = 0) => ({ c: [cx, y, cz], u: [rx, 0, 0], v: [0, 0, rz] });
  /** A ring standing across the z axis (a foot, a shoe). */
  const ringZ = (z, rx, ry, cx = 0, cy = 0) => ({ c: [cx, cy, z], u: [rx, 0, 0], v: [0, ry, 0] });
  function ellipsoid(c, r, segs = 16, stacks = 10) {
    const rings = [];
    for (let k = 0; k <= stacks; k++) {
      const t = -Math.PI / 2 + Math.PI * (k / stacks);
      const w = Math.max(Math.cos(t), 0.0001);
      rings.push(ringY(c[1] + r[1] * Math.sin(t), r[0] * w, r[2] * w, c[0], c[2]));
    }
    return tube(rings, { segs });
  }
  /** A ring-shaped band (a watch strap, a necklace, a lens rim): circle of radii (R1, R2) round `c`
      in the plane of unit vectors e1, e2, with a round section of thickness r. */
  function torus(c, e1, e2, R1, R2, r, segs = 28, sect = 8) {
    const axis = norm(cross(e1, e2));
    const rings = [];
    for (let k = 0; k <= segs; k++) {
      const a = TAU * (k / segs);
      const out = add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a)));
      const centre = add(c, add(mul(e1, Math.cos(a) * R1), mul(e2, Math.sin(a) * R2)));
      rings.push({ c: centre, u: mul(norm(out), r), v: mul(axis, r) });
    }
    return tube(rings, { segs: sect });
  }
  function box(c, h) {
    const m = empty();
    const s = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
    // Each face has its own four points, so its edges stay sharp.
    for (const f of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]]) {
      const base = m.p.length / 3;
      for (const k of f) m.p.push(c[0] + s[k][0] * h[0], c[1] + s[k][1] * h[1], c[2] + s[k][2] * h[2]);
      m.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return m;
  }
  function finish(m) {
    const p = new Float32Array(m.p);
    const nrm = new Float32Array(p.length);
    const idx = m.i;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const n = cross([p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]);
      for (const k of [a, b, c]) { nrm[k] += n[0]; nrm[k + 1] += n[1]; nrm[k + 2] += n[2]; }
    }
    for (let k = 0; k < nrm.length; k += 3) {
      const l = Math.hypot(nrm[k], nrm[k + 1], nrm[k + 2]) || 1;
      nrm[k] /= l; nrm[k + 1] /= l; nrm[k + 2] /= l;
    }
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < p.length; k += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[k + a]); hi[a] = Math.max(hi[a], p[k + a]); }
    return { p, n: nrm, i: p.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), lo, hi };
  }

  // ---------- the figure ----------
  /** A smooth curve through rows of numbers keyed by their first column (Catmull-Rom). */
  function curve(keys, y) {
    let k = 0;
    while (k + 2 < keys.length && y > keys[k + 1][0]) k++;
    const p1 = keys[k], p2 = keys[k + 1], p0 = keys[Math.max(k - 1, 0)], p3 = keys[Math.min(k + 2, keys.length - 1)];
    const t = Math.min(Math.max((y - p1[0]) / (p2[0] - p1[0] || 1), 0), 1);
    return p1.map((_, c) => {
      if (c === 0) return y;
      const m1 = (p2[c] - p0[c]) / 2, m2 = (p3[c] - p1[c]) / 2, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * p1[c] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[c] + (t3 - t2) * m2;
    });
  }
  // Rows are [height, half-width, half-depth, forward shift], in metres for a figure 1.80 m tall.
  const BUILD = {
    jason: {
      height: 1.83, skin: [0.80, 0.61, 0.49], hairColor: [0.23, 0.17, 0.12], brow: [0.2, 0.15, 0.11],
      torso: [[0.84, 0.05, 0.06, 0], [0.88, 0.15, 0.1, 0], [0.96, 0.172, 0.112, 0], [1.06, 0.156, 0.102, 0], [1.16, 0.16, 0.106, 0.005], [1.28, 0.18, 0.12, 0.01], [1.38, 0.192, 0.122, 0.008], [1.445, 0.186, 0.1, 0], [1.485, 0.12, 0.085, -0.005], [1.515, 0.062, 0.062, -0.005]],
      neck: 0.056, shoulder: [0.205, 1.43], armOut: 0.12, arm: [[0, 0.058], [0.2, 0.053], [0.5, 0.042], [0.62, 0.045], [1, 0.029]],
      hip: 0.092, leg: [[0.085, 0.037], [0.12, 0.037], [0.3, 0.05], [0.4, 0.058], [0.5, 0.055], [0.62, 0.068], [0.8, 0.086], [0.92, 0.093]],
    },
    lucia: {
      height: 1.68, skin: [0.68, 0.47, 0.35], hairColor: [0.13, 0.09, 0.07], brow: [0.12, 0.08, 0.06],
      torso: [[0.84, 0.05, 0.06, 0], [0.88, 0.156, 0.106, 0], [0.96, 0.18, 0.118, -0.005], [1.07, 0.132, 0.092, 0], [1.16, 0.137, 0.096, 0.006], [1.27, 0.156, 0.118, 0.022], [1.36, 0.166, 0.108, 0.012], [1.435, 0.165, 0.09, 0], [1.475, 0.11, 0.075, -0.005], [1.505, 0.052, 0.054, -0.005]],
      neck: 0.047, shoulder: [0.18, 1.42], armOut: 0.11, arm: [[0, 0.05], [0.2, 0.045], [0.5, 0.036], [0.62, 0.038], [1, 0.025]],
      hip: 0.095, leg: [[0.085, 0.033], [0.12, 0.033], [0.3, 0.046], [0.4, 0.054], [0.5, 0.05], [0.62, 0.066], [0.8, 0.088], [0.92, 0.096]],
    },
  };
  const HEAD = [[1.585, 0.03, 0.035, 0.012], [1.605, 0.052, 0.062, 0.012], [1.64, 0.066, 0.082, 0.01], [1.69, 0.074, 0.094, 0.005], [1.74, 0.077, 0.098, 0], [1.78, 0.072, 0.092, 0], [1.81, 0.052, 0.068, 0], [1.826, 0.018, 0.026, 0]];

  /** The measured figure for 'jason' or 'lucia': functions that give rings for any part of it,
      pushed out by `off`, so a garment is cut from the same cloth as the body under it. */
  function body(who) {
    const B = BUILD[who] || BUILD.jason;
    const k = B.height / 1.80; // the rows below are for a figure 1.80 m tall
    const Y = (y) => y * k;
    const steps = (y0, y1, n) => Array.from({ length: n + 1 }, (_, j) => lerp(y0, y1, j / n));
    const torso = (off = 0, y0 = 0.84, y1 = 1.515, n = 22) => steps(y0, y1, n).map((y) => {
      const [, rx, rz, cz] = curve(B.torso, y);
      return ringY(Y(y), (rx + off) * k, (rz + off) * k, 0, cz * k);
    });
    const leg = (side, off = 0, y0 = 0.085, y1 = 0.92, n = 18) => steps(y0, y1, n).map((y) => {
      const [, r] = curve(B.leg, y);
      const cx = side * lerp(B.hip * 0.9, B.hip, (y - 0.085) / 0.835);
      return ringY(Y(y), (r + off) * k, (r * 1.06 + off) * k, cx * k, 0);
    });
    // The arm hangs a little out from the shoulder: t runs 0 at the shoulder to 1 at the wrist.
    const dir = (side) => norm([side * Math.sin(B.armOut), -Math.cos(B.armOut), 0.035]);
    const armLen = 0.575;
    const armPoint = (side, t) => add([side * B.shoulder[0] * k, B.shoulder[1] * k, 0], mul(dir(side), t * armLen * k));
    const arm = (side, off = 0, t0 = 0, t1 = 1, n = 14) => steps(t0, t1, n).map((t) => {
      const [, r] = curve(B.arm, t);
      const d = dir(side);
      const u = norm(cross(d, [0, 0, 1]));
      const v = norm(cross(u, d));
      return { c: armPoint(side, t), u: mul(u, (r + off) * k), v: mul(v, (r + off) * k) };
    });
    const head = (off = 0, y0 = 1.585, y1 = 1.826, n = 16) => steps(y0, y1, n).map((y) => {
      const [, rx, rz, cz] = curve(HEAD, y);
      return ringY(Y(y), (rx + off) * k, (rz + off) * k, 0, cz * k);
    });
    const foot = (side, off = 0, lift = 0) => [[-0.078, 0.028, 0.03, 0.034], [-0.045, 0.04, 0.042, 0.043], [0.03, 0.046, 0.04, 0.04], [0.1, 0.05, 0.031, 0.031], [0.16, 0.045, 0.023, 0.023], [0.196, 0.02, 0.012, 0.014]]
      .map(([z, rx, ry, cy]) => ringZ(z * k, (rx + off) * k, (ry + off) * k, side * B.hip * 0.9 * k, (cy + lift) * k));
    return { who, k, B, Y, torso, leg, arm, armPoint, head, foot, dir };
  }

  /** The figure's own parts. The chest and hips are a plain fitted base layer (a sports top and
      shorts), so taking every garment off never leaves an undressed figure. */
  function figure(b) {
    const { k, B, Y } = b;
    const parts = [];
    const skin = [], base = [], dark = [];
    // Base layer: vest top from the hips to the chest, shorts over the upper thighs.
    base.push(tube(b.torso(0.004, 0.84, 1.03, 8), { cap: 'start' }), tube(b.torso(0.004, 1.15, 1.41, 10)));
    for (const side of [-1, 1]) base.push(tube(b.leg(side, 0.004, 0.8, 0.92, 4)));
    // Skin: the midriff, shoulders and neck around the base layer, arms, lower legs, feet, head.
    skin.push(tube(b.torso(0, 1.0, 1.515, 18)));
    skin.push(tube([ringY(Y(1.49), B.neck * k * 1.15, B.neck * k * 1.15, 0, -0.004), ringY(Y(1.6), B.neck * k, B.neck * k, 0, 0.004)]));
    for (const side of [-1, 1]) {
      skin.push(ellipsoid([side * B.shoulder[0] * k * 0.96, B.shoulder[1] * k, 0], [B.arm[0][1] * k * 0.98, B.arm[0][1] * k * 0.9, B.arm[0][1] * k * 1.0], 14, 8));
      skin.push(tube(b.arm(side), { cap: 'end' }));
      const wrist = b.armPoint(side, 1), d = b.dir(side);
      skin.push(ellipsoid(add(wrist, mul(d, 0.075 * k)), [0.024 * k, 0.085 * k, 0.042 * k], 12, 8));
      skin.push(tube(b.leg(side, 0, 0.085, 0.72, 16)));
      skin.push(tube(b.foot(side), { cap: 'both', segs: 16 }));
    }
    skin.push(tube(b.head(), { cap: 'both' }));
    skin.push(ellipsoid([0, Y(1.672), 0.1 * k], [0.012 * k, 0.022 * k, 0.015 * k], 10, 6));
    for (const side of [-1, 1]) {
      skin.push(ellipsoid([side * 0.077 * k, Y(1.69), -0.004 * k], [0.009 * k, 0.027 * k, 0.016 * k], 10, 6));
      dark.push(ellipsoid([side * 0.031 * k, Y(1.706), 0.087 * k], [0.011 * k, 0.0055 * k, 0.005 * k], 10, 6));
      dark.push(box([side * 0.032 * k, Y(1.724), 0.089 * k], [0.015 * k, 0.003 * k, 0.004 * k]));
    }
    dark.push(ellipsoid([0, Y(1.636), 0.084 * k], [0.02 * k, 0.0035 * k, 0.004 * k], 10, 4));
    parts.push({ mesh: finish(merge(skin)), color: B.skin, shine: 0.18 });
    parts.push({ mesh: finish(merge(base)), color: [0.2, 0.19, 0.22], shine: 0.08 });
    parts.push({ mesh: finish(merge(dark)), color: B.brow, shine: 0.05 });
    return parts;
  }

  // ---------- hair ----------
  /** Each style gives { top, back }: the part a hat covers, and the part that still shows under one. */
  const HAIR = {
    swept(b) {
      const { k, Y } = b;
      return {
        top: [tube(b.head(0.011, 1.715, 1.826, 10), { cap: 'end' }), ellipsoid([0, Y(1.815), 0.02 * k], [0.06 * k, 0.03 * k, 0.085 * k], 14, 8)],
        back: [tube(b.head(0.009, 1.63, 1.74, 8), { arc: [0.53, 0.97] })],
      };
    },
    spikes(b) {
      const { k, Y } = b;
      const top = [tube(b.head(0.012, 1.71, 1.826, 10), { cap: 'end' })];
      for (let r = 0; r < 4; r++) for (let c = -2; c <= 2; c++) top.push(ellipsoid([c * 0.027 * k, Y(1.835 - Math.abs(c) * 0.006), (0.05 - r * 0.035) * k], [0.017 * k, 0.03 * k, 0.02 * k], 8, 5));
      return { top, back: [tube(b.head(0.009, 1.64, 1.74, 8), { arc: [0.53, 0.97] })] };
    },
    buzz(b) {
      return { top: [tube(b.head(0.004, 1.71, 1.826, 10), { cap: 'end' })], back: [tube(b.head(0.004, 1.65, 1.74, 8), { arc: [0.53, 0.97] })] };
    },
    ponytail(b) {
      const { k, Y } = b;
      const tail = [];
      for (let j = 0; j < 7; j++) tail.push(ellipsoid([0, Y(1.79 - j * 0.045), (-0.11 - Math.sin(j / 6 * Math.PI) * 0.035) * k], [(0.036 - j * 0.003) * k, 0.04 * k, (0.036 - j * 0.003) * k], 10, 6));
      return { top: [tube(b.head(0.01, 1.7, 1.826, 10), { cap: 'end' })], back: [tube(b.head(0.009, 1.63, 1.74, 8), { arc: [0.53, 0.97] }), ...tail] };
    },
    bun(b) {
      const { k, Y } = b;
      return {
        top: [tube(b.head(0.01, 1.7, 1.826, 10), { cap: 'end' }), ellipsoid([0, Y(1.85), -0.035 * k], [0.045 * k, 0.04 * k, 0.045 * k], 12, 8)],
        back: [tube(b.head(0.009, 1.64, 1.74, 8), { arc: [0.53, 0.97] })],
      };
    },
    waves(b) {
      const { k, Y } = b;
      const fall = [];
      for (const side of [-1, 1]) for (let j = 0; j < 6; j++) fall.push(ellipsoid([side * (0.07 + Math.sin(j) * 0.008) * k, Y(1.7 - j * 0.05), (-0.03 - j * 0.004) * k], [0.03 * k, 0.04 * k, 0.045 * k], 10, 6));
      for (let j = 0; j < 6; j++) fall.push(ellipsoid([0, Y(1.7 - j * 0.05), -0.09 * k], [0.07 * k, 0.04 * k, 0.035 * k], 12, 6));
      return { top: [tube(b.head(0.012, 1.7, 1.826, 10), { cap: 'end' })], back: [tube(b.head(0.01, 1.62, 1.74, 8), { arc: [0.53, 0.97] }), ...fall] };
    },
  };
  function hair(b, style, underHat) {
    const h = (HAIR[style] || HAIR.buzz)(b);
    return finish(merge(underHat ? h.back : [...h.top, ...h.back]));
  }

  // ---------- garments ----------
  // A shape gets the figure and what is worn with it, and gives back parts: { mesh, role }.
  // Roles are coloured by the item's variant: main, trim, sole, metal, lens, dark.
  const FRONT_OPEN = [0.25 + 0.035, 1.25 - 0.035]; // the gap at the front of an open jacket or shirt
  const sleeves = (b, off, to) => [-1, 1].flatMap((side) => [
    ellipsoid([side * b.B.shoulder[0] * b.k * 0.96, b.B.shoulder[1] * b.k, 0], [(b.B.arm[0][1] * 0.98 + off) * b.k, (b.B.arm[0][1] * 0.9 + off) * b.k, (b.B.arm[0][1] + off) * b.k], 14, 8),
    tube(b.arm(side, off, 0, to, 12)),
  ]);
  const collar = (b, off, open) => tube([ringY(b.Y(1.485), (b.B.neck + 0.03 + off) * b.k, (b.B.neck + 0.03 + off) * b.k, 0, -0.004), ringY(b.Y(1.535), (b.B.neck + 0.022 + off) * b.k, (b.B.neck + 0.026 + off) * b.k, 0, -0.006)], { arc: open ? [0.25 + 0.07, 1.25 - 0.07] : null });
  /** Two shoulder straps: bands over each shoulder from the front of the top to its back. */
  const straps = (b, r) => [-1, 1].map((side) => {
    const y = 1.4, depth = (curve(b.B.torso, y)[2] + 0.016) * b.k;
    return torus([side * 0.088 * b.k, b.Y(y), 0], [0, 0, 1], [0, 1, 0], depth, 0.075 * b.k, r * b.k, 24, 6);
  });
  const SHAPES = {
    // ----- tops (ctx.tuck: a belt is worn, so the hem stops at the waistband) -----
    tee: (b, c) => [{ role: 'main', mesh: merge(tube(b.torso(0.016, c.tuck ? 1.01 : 0.94, 1.47, 20)), sleeves(b, 0.014, 0.4)) }],
    tank: (b, c) => [{ role: 'main', mesh: merge(tube(b.torso(0.015, c.tuck ? 1.01 : 0.95, 1.4, 18)), straps(b, 0.011)) }],
    crop: (b) => [{ role: 'main', mesh: merge(tube(b.torso(0.015, 1.17, 1.4, 12)), straps(b, 0.008)) }],
    shirt: (b, c) => [
      { role: 'main', mesh: merge(tube(b.torso(0.018, c.tuck ? 1.01 : 0.93, 1.48, 20)), sleeves(b, 0.016, 1), collar(b, 0.004, false)) },
      { role: 'trim', mesh: box([0, b.Y(1.22), (curve(b.B.torso, 1.22)[2] + 0.02) * b.k], [0.012 * b.k, 0.25 * b.k, 0.003 * b.k]) },
    ],
    polo: (b, c) => [
      { role: 'main', mesh: merge(tube(b.torso(0.017, c.tuck ? 1.01 : 0.94, 1.48, 20)), sleeves(b, 0.015, 0.4)) },
      { role: 'trim', mesh: collar(b, 0.004, false) },
    ],
    hoodie: (b) => [
      { role: 'main', mesh: merge(tube(b.torso(0.026, 0.93, 1.48, 20)), sleeves(b, 0.024, 1), ellipsoid([0, b.Y(1.5), -0.075 * b.k], [0.1 * b.k, 0.06 * b.k, 0.065 * b.k], 14, 8), box([0, b.Y(1.08), (curve(b.B.torso, 1.08)[2] + 0.03) * b.k], [0.085 * b.k, 0.045 * b.k, 0.004 * b.k])) },
      { role: 'trim', mesh: tube(b.torso(0.03, 0.93, 0.975, 2)) },
    ],
    // ----- outerwear (ctx.over: how thick the top under it is) -----
    openshirt: (b, c) => [{ role: 'main', mesh: merge(tube(b.torso(c.over + 0.01, 0.92, 1.48, 20), { arc: [0.25 + 0.06, 1.25 - 0.06] }), sleeves(b, c.over + 0.006, 0.42), collar(b, c.over, true)) }],
    jacket: (b, c) => [
      { role: 'main', mesh: merge(tube(b.torso(c.over + 0.012, 0.97, 1.48, 20), { arc: FRONT_OPEN }), sleeves(b, c.over + 0.01, 1), collar(b, c.over + 0.004, true)) },
      { role: 'trim', mesh: tube(b.torso(c.over + 0.016, 0.97, 1.01, 2), { arc: FRONT_OPEN }) },
    ],
    varsity: (b, c) => [
      { role: 'main', mesh: tube(b.torso(c.over + 0.012, 0.97, 1.48, 20), { arc: FRONT_OPEN }) },
      { role: 'trim', mesh: merge(sleeves(b, c.over + 0.01, 1), tube(b.torso(c.over + 0.016, 0.97, 1.01, 2), { arc: FRONT_OPEN }), collar(b, c.over + 0.004, true)) },
    ],
    coat: (b, c) => {
      const o = c.over + 0.014;
      const skirt = [0.88, 0.8, 0.7, 0.62].map((y) => ringY(b.Y(y), (0.2 + o) * b.k, (0.125 + o) * b.k));
      return [{ role: 'main', mesh: merge(tube([...skirt.reverse(), ...b.torso(o, 0.9, 1.48, 18)], { arc: FRONT_OPEN }), sleeves(b, c.over + 0.012, 1), collar(b, c.over + 0.006, true)) }];
    },
    vest: (b, c) => [{ role: 'main', mesh: tube(b.torso(c.over + 0.01, 0.98, 1.44, 18), { arc: FRONT_OPEN }) }],
    puffer: (b, c) => {
      const bands = [];
      for (let y = 0.99; y < 1.42; y += 0.075) bands.push(tube(b.torso(c.over + 0.03, y, y + 0.06, 3), { arc: FRONT_OPEN }));
      return [{ role: 'main', mesh: merge(tube(b.torso(c.over + 0.018, 0.97, 1.46, 18), { arc: FRONT_OPEN }), bands) }];
    },
    // ----- bottoms -----
    trousers: (b, c, fit = 0.016) => [{ role: 'main', mesh: merge(tube(b.torso(0.011, 0.84, 1.03, 8), { cap: 'start' }), [-1, 1].map((s) => tube(b.leg(s, fit, 0.1, 0.92, 18)))) }],
    slim: (b, c) => SHAPES.trousers(b, c, 0.01),
    loose: (b, c) => SHAPES.trousers(b, c, 0.028),
    cargo: (b, c) => {
      const [p] = SHAPES.trousers(b, c, 0.024);
      const pockets = [-1, 1].map((s) => box([s * (b.B.hip + 0.085 + 0.024) * b.k, b.Y(0.62), 0], [0.012 * b.k, 0.07 * b.k, 0.05 * b.k]));
      return [{ role: 'main', mesh: merge(p.mesh, pockets) }];
    },
    shorts: (b) => [{ role: 'main', mesh: merge(tube(b.torso(0.011, 0.84, 1.03, 8), { cap: 'start' }), [-1, 1].map((s) => tube(b.leg(s, 0.028, 0.58, 0.92, 8)))) }],
    hotpants: (b) => [{ role: 'main', mesh: merge(tube(b.torso(0.011, 0.84, 1.03, 8), { cap: 'start' }), [-1, 1].map((s) => tube(b.leg(s, 0.012, 0.76, 0.92, 5)))) }],
    skirt: (b, c, hem = 0.68) => [{ role: 'main', mesh: tube([ringY(b.Y(hem), 0.225 * b.k, 0.15 * b.k), ringY(b.Y((hem + 0.9) / 2), 0.208 * b.k, 0.138 * b.k), ...b.torso(0.013, 0.9, 1.03, 6)]) }],
    midi: (b, c) => SHAPES.skirt(b, c, 0.48),
    // ----- shoes -----
    sneaker: (b) => [
      { role: 'main', mesh: merge([-1, 1].flatMap((s) => [tube(b.foot(s, 0.008, 0.014), { cap: 'both', segs: 16 }), tube(b.leg(s, 0.007, 0.085, 0.14, 3))])) },
      { role: 'sole', mesh: merge([-1, 1].map((s) => tube(b.foot(s, 0.011, 0.014).map((r) => ({ c: [r.c[0], 0.012 * b.k, r.c[2]], u: r.u, v: [0, 0.012 * b.k, 0] })), { cap: 'both', segs: 16 }))) },
    ],
    boot: (b) => [
      { role: 'main', mesh: merge([-1, 1].flatMap((s) => [tube(b.foot(s, 0.012, 0.022), { cap: 'both', segs: 16 }), tube(b.leg(s, 0.008, 0.085, 0.27, 6))])) },
      { role: 'sole', mesh: merge([-1, 1].map((s) => tube(b.foot(s, 0.016, 0.02).map((r) => ({ c: [r.c[0], 0.018 * b.k, r.c[2]], u: r.u, v: [0, 0.018 * b.k, 0] })), { cap: 'both', segs: 16 }))) },
    ],
    dress: (b) => [
      { role: 'main', mesh: merge([-1, 1].map((s) => tube(b.foot(s, 0.004, 0.012).map((r, j, all) => (j >= all.length - 2 ? { c: add(r.c, [0, 0, 0.012 * b.k]), u: mul(r.u, 0.8), v: r.v } : r)), { cap: 'both', segs: 16 }))) },
      { role: 'sole', mesh: merge([-1, 1].map((s) => box([s * b.B.hip * 0.9 * b.k, 0.012 * b.k, -0.05 * b.k], [0.032 * b.k, 0.012 * b.k, 0.03 * b.k]))) },
    ],
    sandal: (b) => [
      { role: 'sole', mesh: merge([-1, 1].map((s) => tube(b.foot(s, 0.006, 0).map((r) => ({ c: [r.c[0], 0.008 * b.k, r.c[2]], u: r.u, v: [0, 0.008 * b.k, 0] })), { cap: 'both', segs: 16 }))) },
      { role: 'main', mesh: merge([-1, 1].map((s) => torus([s * b.B.hip * 0.9 * b.k, 0.04 * b.k, 0.07 * b.k], [1, 0, 0], [0, 1, 0], 0.055 * b.k, 0.04 * b.k, 0.007 * b.k, 16, 6))) },
    ],
    // ----- headwear -----
    cap: (b) => [
      { role: 'main', mesh: tube(b.head(0.013, 1.735, 1.826, 8), { cap: 'end' }) },
      { role: 'trim', mesh: tube([0.09, 0.13, 0.17, 0.195].map((z, j) => ringZ(z * b.k, [0.07, 0.068, 0.058, 0.03][j] * b.k, 0.004 * b.k, 0, b.Y(1.742 - j * 0.004))), { cap: 'both', segs: 14 }) },
    ],
    beanie: (b) => [
      { role: 'main', mesh: merge(tube(b.head(0.014, 1.715, 1.826, 8), { cap: 'end' }), ellipsoid([0, b.Y(1.832), 0], [0.055 * b.k, 0.03 * b.k, 0.065 * b.k], 12, 6)) },
      { role: 'trim', mesh: tube(b.head(0.019, 1.715, 1.75, 3)) },
    ],
    brimmed: (b, c, brim = 0.17) => [{ role: 'main', mesh: merge(
      tube([ringY(b.Y(1.755), 0.09 * b.k, 0.11 * b.k), ringY(b.Y(1.84), 0.082 * b.k, 0.1 * b.k), ringY(b.Y(1.865), 0.07 * b.k, 0.088 * b.k)], { cap: 'end' }),
      tube([ringY(b.Y(1.752), 0.088 * b.k, 0.108 * b.k), ringY(b.Y(1.758), brim * b.k, (brim + 0.02) * b.k), ringY(b.Y(1.764), 0.088 * b.k, 0.108 * b.k)])) },
    { role: 'trim', mesh: tube([ringY(b.Y(1.762), 0.093 * b.k, 0.113 * b.k), ringY(b.Y(1.785), 0.091 * b.k, 0.111 * b.k)]) }],
    cowboy: (b, c) => SHAPES.brimmed(b, c, 0.205),
    bucket: (b) => [{ role: 'main', mesh: merge(
      tube([ringY(b.Y(1.76), 0.09 * b.k, 0.11 * b.k), ringY(b.Y(1.835), 0.078 * b.k, 0.097 * b.k)], { cap: 'end' }),
      tube([ringY(b.Y(1.72), 0.125 * b.k, 0.145 * b.k), ringY(b.Y(1.762), 0.09 * b.k, 0.11 * b.k)])) }],
    // ----- accessories -----
    glasses: (b, c, filled = false) => {
      const y = b.Y(1.706), z = 0.094 * b.k, parts = [], lens = [];
      for (const s of [-1, 1]) {
        parts.push(torus([s * 0.032 * b.k, y, z], [1, 0, 0], [0, 1, 0], 0.022 * b.k, 0.016 * b.k, 0.0028 * b.k, 18, 6));
        parts.push(box([s * 0.068 * b.k, y + 0.004 * b.k, 0.04 * b.k], [0.002 * b.k, 0.003 * b.k, 0.055 * b.k]));
        lens.push(ellipsoid([s * 0.032 * b.k, y, z], [0.021 * b.k, 0.015 * b.k, 0.002 * b.k], 14, 4));
      }
      parts.push(box([0, y + 0.004 * b.k, z], [0.012 * b.k, 0.0025 * b.k, 0.002 * b.k]));
      return [{ role: 'main', mesh: merge(parts) }, { role: filled ? 'lens' : 'glass', mesh: merge(lens) }];
    },
    shades: (b, c) => SHAPES.glasses(b, c, true),
    watch: (b) => {
      const w = b.armPoint(-1, 0.96), d = b.dir(-1), u = norm(cross(d, [0, 0, 1])), v = norm(cross(u, d));
      return [
        { role: 'main', mesh: torus(w, u, v, 0.034 * b.k, 0.034 * b.k, 0.007 * b.k, 18, 6) },
        { role: 'metal', mesh: ellipsoid(add(w, mul(u, -0.036 * b.k)), [0.008 * b.k, 0.02 * b.k, 0.02 * b.k], 12, 6) },
      ];
    },
    wristband: (b) => [{ role: 'main', mesh: tube(b.arm(1, 0.006, 0.9, 0.98, 2)) }],
    necklace: (b, c) => {
      const o = Math.max(c.over || 0, c.top || 0) + 0.006;
      const centre = [0, b.Y(1.44), 0.02 * b.k];
      return [{ role: 'metal', mesh: merge(torus(centre, [1, 0, 0], norm([0, -0.5, 1]), (0.085 + o) * b.k, (0.105 + o) * b.k, 0.0035 * b.k, 28, 6), ellipsoid([0, b.Y(1.39), (curve(b.B.torso, 1.39)[2] + o + 0.012) * b.k], [0.011 * b.k, 0.014 * b.k, 0.004 * b.k], 10, 6)) }];
    },
    earrings: (b) => [{ role: 'metal', mesh: merge([-1, 1].map((s) => torus([s * 0.08 * b.k, b.Y(1.655), 0], [0, 1, 0], [0, 0, 1], 0.012 * b.k, 0.012 * b.k, 0.0025 * b.k, 14, 6))) }],
    belt: (b) => [
      { role: 'main', mesh: tube(b.torso(0.0145, 1.0, 1.03, 2)) },
      { role: 'metal', mesh: box([0, b.Y(1.015), (curve(b.B.torso, 1.015)[2] + 0.017) * b.k], [0.02 * b.k, 0.016 * b.k, 0.004 * b.k]) },
    ],
    bandana: (b, c) => {
      const o = Math.max(c.over || 0, c.top || 0);
      return [{ role: 'main', mesh: merge(tube([ringY(b.Y(1.5), (b.B.neck + 0.022 + o) * b.k, (b.B.neck + 0.024 + o) * b.k, 0, 0), ringY(b.Y(1.545), (b.B.neck + 0.012) * b.k, (b.B.neck + 0.014) * b.k, 0, 0)]), ellipsoid([0, b.Y(1.47), (b.B.neck + 0.05 + o) * b.k], [0.05 * b.k, 0.045 * b.k, 0.012 * b.k], 10, 6)) }];
    },
    gloves: (b) => [{ role: 'main', mesh: merge([-1, 1].flatMap((s) => { const w = b.armPoint(s, 1), d = b.dir(s); return [ellipsoid(add(w, mul(d, 0.075 * b.k)), [0.028 * b.k, 0.09 * b.k, 0.046 * b.k], 12, 8), tube(b.arm(s, 0.005, 0.93, 1, 2))]; })) }],
  };
  /** How far a top pushes out what is worn over it. */
  const THICK = { tee: 0.016, tank: 0.015, crop: 0.015, shirt: 0.018, polo: 0.017, hoodie: 0.028 };
  function garment(b, shape, ctx = {}) {
    const make = SHAPES[shape];
    if (!make) return [];
    return make(b, { over: 0.016, top: 0, tuck: false, ...ctx }).map((part) => ({ role: part.role, mesh: finish(part.mesh) }));
  }

  // ---------- the viewer ----------
  const VS = `attribute vec3 aP; attribute vec3 aN; uniform mat4 uVP; uniform float uPuff; varying vec3 vN; varying vec3 vW;
    void main() { vec3 p = aP + aN * uPuff; vW = p; vN = aN; gl_Position = uVP * vec4(p, 1.0); }`;
  const FS = `precision mediump float; varying vec3 vN; varying vec3 vW; uniform vec3 uColor; uniform vec3 uEye; uniform float uShine; uniform float uAlpha; uniform float uMode;
    void main() {
      if (uMode > 0.5) { float d = length(vW.xz) / 0.62; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5 * (1.0 - smoothstep(0.15, 1.0, d))); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      vec3 v = normalize(uEye - vW);
      vec3 key = normalize(vec3(0.45, 0.75, 0.6)), fill = normalize(vec3(-0.7, 0.25, 0.4));
      float kd = max(dot(n, key) * 0.6 + 0.4, 0.0); kd *= kd;
      float fd = max(dot(n, fill), 0.0);
      float sky = n.y * 0.5 + 0.5;
      vec3 amb = mix(vec3(0.20, 0.15, 0.24), vec3(0.50, 0.47, 0.55), sky);
      float spec = pow(max(dot(n, normalize(key + v)), 0.0), 36.0) * uShine;
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec3 c = uColor * (amb + vec3(1.0, 0.95, 0.88) * kd * 0.85 + vec3(0.55, 0.45, 0.75) * fd * 0.22) + vec3(spec) + vec3(0.95, 0.5, 0.75) * rim * 0.16;
      gl_FragColor = vec4(pow(c, vec3(0.9)), uAlpha);
    }`;
  const VIEWS = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 };
  const reduced = () => document.body.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;

  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
  }
  function lookAt(eye, at) {
    const z = norm(sub(eye, at)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]), -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]), -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]), 1];
  }
  function matMul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  const GROUND = finish(tube([ringY(0.001, 0.0001, 0.0001), ringY(0.001, 0.62, 0.62)], { segs: 32 }));

  /** A viewer on a canvas. Its scene is a list of { mesh, color, shine, alpha?, born? } it is given
      with set(); it draws them, and nothing else. `ok` is false where WebGL is not available: the
      scene is still kept (so the page and its tests can read what is worn), just not drawn. */
  function createView(canvas, { interactive = true } = {}) {
    let gl = null;
    try { gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: !interactive }); } catch { /* no WebGL here */ }
    const HOME = { yaw: 0.35, pitch: 0.08, dist: 4.6, focus: 0.93 };
    const view = { ok: Boolean(gl), scene: [], ...HOME, target: { ...HOME }, home: { ...HOME }, shadow: true };
    let prog = null, loc = null, uints = false, raf = 0, dead = false;
    const buffers = new WeakMap();
    if (gl) {
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { view.ok = false; gl = null; } else {
        uints = Boolean(gl.getExtension('OES_element_index_uint'));
        loc = { p: gl.getAttribLocation(prog, 'aP'), n: gl.getAttribLocation(prog, 'aN') };
        for (const u of ['uVP', 'uPuff', 'uColor', 'uEye', 'uShine', 'uAlpha', 'uMode']) loc[u] = gl.getUniformLocation(prog, u);
      }
    }
    const upload = (mesh) => {
      let b = buffers.get(mesh);
      if (b) return b;
      b = { p: gl.createBuffer(), n: gl.createBuffer(), i: gl.createBuffer(), type: mesh.i instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, count: mesh.i.length };
      gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.bufferData(gl.ARRAY_BUFFER, mesh.p, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.bufferData(gl.ARRAY_BUFFER, mesh.n, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.i, gl.STATIC_DRAW);
      buffers.set(mesh, b);
      return b;
    };
    const drawMesh = (item, puff, alpha, mode) => {
      if (item.mesh.i instanceof Uint32Array && !uints) return;
      const b = upload(item.mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.enableVertexAttribArray(loc.n); gl.vertexAttribPointer(loc.n, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i);
      gl.uniform3fv(loc.uColor, item.color || [0.6, 0.6, 0.6]);
      gl.uniform1f(loc.uShine, item.shine ?? 0.12);
      gl.uniform1f(loc.uPuff, puff);
      gl.uniform1f(loc.uAlpha, alpha);
      gl.uniform1f(loc.uMode, mode);
      gl.drawElements(gl.TRIANGLES, b.count, b.type, 0);
    };
    function draw(now) {
      raf = 0;
      if (dead || !gl) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(Math.round(canvas.clientWidth * dpr), 2), h = Math.max(Math.round(canvas.clientHeight * dpr), 2);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      let moving = false;
      const ease = reduced() ? 1 : 0.16;
      for (const key of ['yaw', 'pitch', 'dist', 'focus']) {
        const gap = view.target[key] - view[key];
        if (Math.abs(gap) > 0.0005) { view[key] += gap * ease; moving = true; } else view[key] = view.target[key];
      }
      const eye = [Math.sin(view.yaw) * Math.cos(view.pitch) * view.dist, view.focus + Math.sin(view.pitch) * view.dist, Math.cos(view.yaw) * Math.cos(view.pitch) * view.dist];
      const vp = matMul(perspective(0.5, w / h, 0.1, 30), lookAt(eye, [0, view.focus, 0]));
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniformMatrix4fv(loc.uVP, false, new Float32Array(vp));
      gl.uniform3fv(loc.uEye, eye);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (view.shadow) { gl.depthMask(false); drawMesh({ mesh: GROUND }, 0, 1, 1); gl.depthMask(true); }
      const fading = [];
      for (const item of view.scene) {
        // A garment that was just put on eases in: a touch puffed out, and see-through, for a moment.
        const age = item.born && !reduced() ? Math.min((now - item.born) / 260, 1) : 1;
        if (age < 1) { fading.push([item, age]); moving = true; } else if ((item.alpha ?? 1) < 1) fading.push([item, 1]); else drawMesh(item, 0, 1, 0);
      }
      for (const [item, age] of fading) drawMesh(item, (1 - age) * 0.02, (item.alpha ?? 1) * (0.25 + 0.75 * age), 0);
      if (moving) request();
    }
    const request = () => { if (!raf && !dead) raf = requestAnimationFrame(draw); };
    view.request = request;
    view.set = (scene) => { view.scene = scene; request(); };
    view.look = (name) => {
      if (name === 'reset') Object.assign(view.target, view.home);
      else if (name in VIEWS) {
        // Turn the short way round to the named side.
        let to = VIEWS[name];
        while (to - view.target.yaw > Math.PI) to -= TAU;
        while (to - view.target.yaw < -Math.PI) to += TAU;
        view.target.yaw = to; view.target.pitch = 0.04;
      }
      request();
    };
    view.frame = (lo, hi, pad = 1.25) => {
      const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
      const f = { yaw: 0.5, pitch: 0.12, dist: Math.max(size * pad / (2 * Math.tan(0.25)), 0.35), focus: (lo[1] + hi[1]) / 2 };
      Object.assign(view, f); Object.assign(view.target, f);
    };
    view.zoom = (factor) => { view.target.dist = Math.min(Math.max(view.target.dist * factor, 1.1), 7); request(); };
    view.turn = (dYaw, dPitch) => {
      view.target.yaw += dYaw;
      view.target.pitch = Math.min(Math.max(view.target.pitch + dPitch, -0.25), 1.1);
      request();
    };
    view.drawNow = () => draw(performance.now());
    view.destroy = () => { dead = true; cancelAnimationFrame(raf); observer?.disconnect(); };
    let observer = null;
    if (interactive) {
      const pointers = new Map();
      let pinch = 0;
      canvas.addEventListener('pointerdown', (e) => { pointers.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-turning'); });
      const up = (e) => { pointers.delete(e.pointerId); pinch = 0; if (!pointers.size) canvas.classList.remove('is-turning'); };
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('pointermove', (e) => {
        const was = pointers.get(e.pointerId);
        if (!was) return;
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
        if (pointers.size === 2) {
          const [a, b] = [...pointers.values()];
          const gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (pinch) view.zoom(pinch / gap);
          pinch = gap;
        } else view.turn(-(e.clientX - was[0]) * 0.01, (e.clientY - was[1]) * 0.006);
      });
      canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
      canvas.addEventListener('keydown', (e) => {
        const step = { ArrowLeft: [0.2, 0], ArrowRight: [-0.2, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
        if (step) { e.preventDefault(); view.turn(...step); } else if (e.key === '+' || e.key === '=') view.zoom(0.9); else if (e.key === '-') view.zoom(1.1);
      });
      if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(request); observer.observe(canvas); }
    }
    request();
    return view;
  }

  // ---------- thumbnails ----------
  // One small off-screen viewer draws an item on its own and hands back a picture of it.
  let thumbView = null, thumbCanvasEl = null;
  const thumbCache = new Map();
  function thumbnail(key, parts) {
    if (thumbCache.has(key)) return thumbCache.get(key);
    if (!thumbView) {
      const c = document.createElement('canvas');
      c.width = 176; c.height = 176;
      c.style.cssText = 'position:fixed;left:-400px;top:0;width:176px;height:176px;pointer-events:none;visibility:hidden';
      document.body.append(c);
      thumbCanvasEl = c;
      thumbView = createView(c, { interactive: false });
      thumbView.shadow = false;
    }
    let url = '';
    if (thumbView.ok && parts.length) {
      let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (const part of parts) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], part.mesh.lo[a]); hi[a] = Math.max(hi[a], part.mesh.hi[a]); }
      thumbView.frame(lo, hi);
      thumbView.scene = parts;
      thumbView.drawNow();
      try { url = thumbCanvasEl.toDataURL('image/png'); } catch { url = ''; }
    }
    thumbCache.set(key, url);
    return url;
  }

  // ---------- statues ----------
  const statues = new Map();
  /** The fan sculpt for 'jason' or 'lucia' as a mesh `tall` metres high (see the file's top). */
  function loadStatue(who, tall) {
    const key = `${who}:${tall}`;
    if (!statues.has(key)) {
      statues.set(key, fetch(`/models/${who}-statue.bin`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((buf) => {
        const head = new DataView(buf);
        if (head.getUint32(0, true) !== 0x314d5148) throw new Error('not a statue file');
        const count = head.getUint32(4, true), tris = head.getUint32(8, true), scale = head.getFloat32(12, true) * tall;
        const q = new Int16Array(buf, 16, count * 3);
        const m = { p: Array.from(q, (v) => v * scale), i: Array.from(new Uint16Array(buf, 16 + count * 6, tris * 3)) };
        return finish(m);
      }));
    }
    return statues.get(key);
  }

  window.Wardrobe3D = { body, figure, hair, garment, createView, thumbnail, loadStatue, SHAPES, THICK, HAIR, finish };
}());

// GTA 6 HQ: the wardrobe's 3D side (the Outfits page, wardrobe.js).
//
//   1. A small WebGL viewer, no library: orbit by drag or arrow keys, zoom by wheel, pinch or +/-,
//      preset views, soft light and a ground shadow, pictures (textures) and recolouring, pieces
//      easing in when they change. Nothing is drawn unless something moved.
//   2. Loading the Wardrobe's bodies and clothes: MakeHuman's open models (CC0 / CC-BY) fitted to
//      Jason's and Lucia's builds by scripts/make_wardrobe_models.py into ui/models/wardrobe.
//      They are realistic stand-ins, not Rockstar's characters, which are not published.
//   3. Statues: the fan sculpts in ui/models (PAECM, CC BY-SA; scripts/make_wardrobe_statues.py),
//      shown as they are. Their clothes are part of the sculpt and are never re-dressed.
//   4. A few mesh primitives (rings, tubes, ellipsoids, boxes) for the small pieces wardrobe.js
//      draws itself: a watch, a chain, earrings, a belt.
//
// window.Wardrobe3D = { createView, thumbnail, loadStatue, loadManifest, loadPart, bodyIndices, pictureLum, ... }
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

  // ---------- the viewer ----------
  // Skinning: every point carries up to four bones (aJ) and their weights (aW, summing to 1). A part
  // with no weights of its own is given one bone for all its points (a watch rides the forearm), or
  // the last slot, which never moves. Bone matrices are uploaded each frame the figure moves.
  // uPuff pushes a layer out along its normal (a jacket over a shirt); vR is the point where it stands
  // at rest, so a hem cut (uClip, uClipLow) stays on the garment as the figure moves.
  const BONES = 54; // 53 MakeHuman game-engine bones and one that never moves
  const VS = `attribute vec3 aP; attribute vec3 aN; attribute vec2 aUV; attribute vec4 aJ; attribute vec4 aW;
    uniform mat4 uVP; uniform float uPuff; varying vec3 vN; varying vec3 vW; varying vec2 vUV; varying vec3 vR;
    #ifdef SKIN
    uniform mat4 uBones[${BONES}];
    #endif
    void main() {
      vec3 p = aP, n = aN;
      #ifdef SKIN
      mat4 m = uBones[int(aJ.x)] * aW.x + uBones[int(aJ.y)] * aW.y + uBones[int(aJ.z)] * aW.z + uBones[int(aJ.w)] * aW.w;
      p = (m * vec4(aP, 1.0)).xyz;
      n = mat3(m[0].xyz, m[1].xyz, m[2].xyz) * aN;
      #endif
      vR = aP + aN * uPuff;
      p += n * uPuff;
      vW = p; vN = n; vUV = aUV;
      gl_Position = uVP * vec4(p, 1.0);
    }`;
  // Materials are glTF's metal-roughness model: base colour (a picture in sRGB, times a factor),
  // metalness and roughness (factors, and a picture: green roughness, blue metalness), a normal map,
  // an occlusion map (red) and emission (a picture in sRGB, times a colour). Light is GGX: a key and a
  // fill light, light from the sky and the ground, and an edge glow, set by the lighting choice.
  // The Wardrobe's own garments use the same model with a roughness and metalness per material
  // (cotton, leather, satin, metal...). uTexMode: 0 plain colour; 1 the picture times the colour;
  // 2 the picture's light and shade in the colour (a garment in another colour keeps its folds and
  // stitching). uCut: see-through below this alpha (alphaMode MASK); uBlend: alpha kept (BLEND).
  // A normal map needs OES_standard_derivatives to work out the surface's direction from the picture
  // coordinates; without it the map is left out. glTF normal maps have +Y up in the picture, whose
  // v runs down: hence the -y.
  const FS_NORMALS = `#extension GL_OES_standard_derivatives : enable
    #define NORMALS 1
  `;
  const FS = `precision mediump float; varying vec3 vN; varying vec3 vW; varying vec2 vUV; varying vec3 vR;
    uniform vec3 uColor; uniform vec3 uEye; uniform float uAlpha; uniform float uMode;
    uniform sampler2D uTex; uniform float uTexMode; uniform float uLum; uniform float uCut; uniform float uBlend; uniform float uClip; uniform float uClipLow;
    uniform vec3 uKey; uniform vec3 uFill; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uRim;
    uniform float uRough; uniform float uMetal; uniform sampler2D uMR; uniform float uMROn;
    uniform sampler2D uNorm; uniform float uNormOn; uniform sampler2D uOcc; uniform float uOccOn;
    uniform sampler2D uEmis; uniform float uEmisOn; uniform vec3 uEmisColor; uniform vec3 uFlat;
    const float PI = 3.14159265;
    vec3 ggx(vec3 n, vec3 v, vec3 l, vec3 f0, float rough, out vec3 fres) {
      vec3 h = normalize(l + v);
      float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.001), nh = max(dot(n, h), 0.0), vh = max(dot(v, h), 0.0);
      float a = rough * rough, a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0;
      float D = a2 / (PI * d * d);
      float k = (rough + 1.0) * (rough + 1.0) / 8.0;
      float G = nv / (nv * (1.0 - k) + k) * nl / (nl * (1.0 - k) + k);
      fres = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
      return D * G * fres / (4.0 * nv * max(nl, 0.001) + 0.0001) * nl;
    }
    void main() {
      if (vR.y > uClip || vR.y < uClipLow) discard;
      // Flat colour (uMode 2), for measuring what shows where: cut-outs still cut.
      // Measuring modes. 2: flat colour; 3: flat, only the side facing the camera (a garment's outside,
      // not its inside seen through a neckline); 4: distance from the eye packed into the colour (up to
      // 10 m, in 24 bits); 5: distance, facing side only. Cut-outs still cut.
      if ((uMode > 2.5 && uMode < 3.5) || uMode > 4.5) { if (dot(vN, uEye - vW) < 0.0) discard; }
      if (uMode > 1.5) {
        if (uTexMode > 0.5 && uCut > 0.0 && texture2D(uTex, vUV).a < uCut) discard;
        if (uMode > 3.5) {
          float d = clamp(length(uEye - vW) / 10.0, 0.0, 0.99999);
          vec3 e = fract(d * vec3(1.0, 255.0, 65025.0));
          e -= e.yzz * vec3(1.0 / 255.0, 1.0 / 255.0, 0.0);
          gl_FragColor = vec4(e, 1.0); return;
        }
        gl_FragColor = vec4(uFlat, 1.0); return;
      }
      if (uMode > 0.5) { float d = length(vW.xz) / 0.62; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5 * (1.0 - smoothstep(0.15, 1.0, d))); return; }
      vec3 base = uColor; float a = uAlpha;
      if (uTexMode > 0.5) {
        vec4 t = texture2D(uTex, vUV);
        if (t.a < uCut) discard;
        vec3 lin = pow(t.rgb, vec3(2.2));
        if (uTexMode > 1.5) { float l = dot(lin, vec3(0.2126, 0.7152, 0.0722)); base = uColor * clamp(l / max(uLum, 0.02), 0.0, 2.2); }
        else base = lin * uColor;
        if (uBlend > 0.5) a *= t.a;
      }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      #ifdef NORMALS
      if (uNormOn > 0.0) {
        vec3 dp1 = dFdx(vW), dp2 = dFdy(vW); vec2 du1 = dFdx(vUV), du2 = dFdy(vUV);
        vec3 p2 = cross(dp2, n), p1 = cross(n, dp1);
        vec3 T = p2 * du1.x + p1 * du2.x, B = p2 * du1.y + p1 * du2.y;
        float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
        vec3 m = texture2D(uNorm, vUV).xyz * 2.0 - 1.0;
        m.xy *= uNormOn; m.y = -m.y;
        n = normalize(mat3(T * s, B * s, n) * m);
      }
      #endif
      float rough = uRough, metal = uMetal;
      if (uMROn > 0.5) { vec4 mr = texture2D(uMR, vUV); rough *= mr.g; metal *= mr.b; }
      rough = clamp(rough, 0.045, 1.0); metal = clamp(metal, 0.0, 1.0);
      float occ = uOccOn > 0.0 ? mix(1.0, texture2D(uOcc, vUV).r, uOccOn) : 1.0;
      vec3 v = normalize(uEye - vW);
      vec3 f0 = mix(vec3(0.04), base, metal), diff = base * (1.0 - metal);
      vec3 key = normalize(vec3(0.45, 0.75, 0.6)), fill = normalize(vec3(-0.7, 0.25, 0.4));
      // Wrapped diffuse keeps the soft studio look the Wardrobe has always had.
      float kd = max(dot(n, key) * 0.6 + 0.4, 0.0); kd *= kd;
      float fd = max(dot(n, fill), 0.0);
      vec3 fk, ff;
      vec3 sk = ggx(n, v, key, f0, rough, fk), sf = ggx(n, v, fill, f0, rough, ff);
      vec3 amb = mix(uGround, uSky, n.y * 0.5 + 0.5);
      vec3 r = reflect(-v, n);
      vec3 env = mix(uGround, uSky, r.y * 0.5 + 0.5);
      float nv = max(dot(n, v), 0.0);
      vec3 fenv = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - nv, 5.0);
      float rim = pow(1.0 - nv, 3.0);
      vec3 c = diff * amb * occ + diff * (1.0 - fk) * uKey * kd * 0.85 + diff * (1.0 - ff) * uFill * fd * 0.22
        + (sk * uKey * 0.85 + sf * uFill * 0.22) * PI * 0.25 + env * fenv * (1.0 - rough * 0.7) * occ * 0.9 + uRim * rim * 0.16 * occ;
      if (uEmisOn > -0.5) c += uEmisColor * (uEmisOn > 0.5 ? pow(texture2D(uEmis, vUV).rgb, vec3(2.2)) : vec3(1.0));
      gl_FragColor = vec4(pow(c, vec3(0.9)), a);
    }`;
  const VIEWS = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 };
  // Lighting set-ups: the colour of the main light, the fill, the light from above and below, and the edge glow.
  const LIGHTS = {
    studio: { key: [1.0, 0.95, 0.88], fill: [0.55, 0.45, 0.75], sky: [0.50, 0.47, 0.55], ground: [0.20, 0.15, 0.24], rim: [0.95, 0.5, 0.75] },
    daylight: { key: [1.08, 1.02, 0.92], fill: [0.55, 0.7, 0.95], sky: [0.62, 0.68, 0.78], ground: [0.30, 0.27, 0.22], rim: [0.7, 0.85, 1.0] },
    sunset: { key: [1.15, 0.72, 0.42], fill: [0.75, 0.35, 0.65], sky: [0.52, 0.36, 0.42], ground: [0.22, 0.12, 0.2], rim: [1.0, 0.45, 0.3] },
    neon: { key: [0.95, 0.4, 0.85], fill: [0.2, 0.75, 0.95], sky: [0.3, 0.22, 0.45], ground: [0.1, 0.07, 0.18], rim: [0.2, 0.9, 1.0] },
    night: { key: [0.6, 0.68, 0.95], fill: [0.25, 0.3, 0.55], sky: [0.26, 0.29, 0.42], ground: [0.08, 0.08, 0.14], rim: [0.55, 0.65, 1.0] },
  };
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
  const translate = (v) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v[0], v[1], v[2], 1];
  /** A turn by [x, y, z] radians about the figure's own axes (x first, then y, then z). */
  function rotation([x, y, z]) {
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    const X = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1];
    const Y = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1];
    const Z = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    return matMul(Z, matMul(Y, X));
  }
  // Motions for trying clothes on a figure that moves: each gives, at t seconds, the turns of the
  // bones it moves (MakeHuman game-engine names). The figure faces +z, its left side is +x. Turning a
  // leg forward is a negative turn about x; raising a left arm sideways is a positive turn about z.
  const MOTIONS = {
    idle: (t) => {
      const b = Math.sin(t * 1.3) * 0.018, look = Math.sin(t * 0.45) * 0.22;
      return { spine_02: [b, 0, 0], spine_03: [b, 0, 0], neck_01: [0, look * 0.4, 0], head: [Math.sin(t * 0.6) * 0.04, look * 0.6, 0],
        upperarm_l: [Math.sin(t * 1.3) * 0.03, 0, 0.03], upperarm_r: [Math.sin(t * 1.3 + 0.4) * 0.03, 0, -0.03] };
    },
    walk: (t) => {
      const w = t * 5.4, s = Math.sin(w);
      return { thigh_l: [-0.42 * s, 0, 0], thigh_r: [0.42 * s, 0, 0], calf_l: [0.55 * Math.max(0, Math.sin(w + 1.3)), 0, 0], calf_r: [0.55 * Math.max(0, -Math.sin(w + 1.3)), 0, 0],
        foot_l: [0.18 * s, 0, 0], foot_r: [-0.18 * s, 0, 0],
        upperarm_l: [0.38 * s, 0, 0.04], upperarm_r: [-0.38 * s, 0, -0.04], lowerarm_l: [-0.25 - 0.15 * Math.max(0, s), 0, 0], lowerarm_r: [-0.25 - 0.15 * Math.max(0, -s), 0, 0],
        spine_02: [0.03, 0.08 * s, 0], pelvis: [0, -0.06 * s, 0], head: [0, -0.05 * s, 0] };
    },
    reach: (t) => {
      const up = 1.25 * (0.5 - 0.5 * Math.cos(t * 1.4)), bend = 0.35 * (0.5 - 0.5 * Math.cos(t * 1.4));
      return { upperarm_l: [0, 0, up], upperarm_r: [0, 0, -up], lowerarm_l: [-bend, 0, 0], lowerarm_r: [-bend, 0, 0], spine_03: [-0.04 * up, 0, 0] };
    },
  };
  const GROUND = finish(tube([ringY(0.001, 0.0001, 0.0001), ringY(0.001, 0.62, 0.62)], { segs: 32 }));

  /** A viewer on a canvas. Its scene is a list of { mesh, color, shine, alpha?, born? } it is given
      with set(); it draws them, and nothing else. `ok` is false where WebGL is not available: the
      scene is still kept (so the page and its tests can read what is worn), just not drawn. */
  function createView(canvas, { interactive = true } = {}) {
    let gl = null;
    try { gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: !interactive }); } catch { /* no WebGL here */ }
    const HOME = { yaw: 0.35, pitch: 0.06, dist: 4.0, focus: 0.9 };
    const view = { ok: Boolean(gl), scene: [], ...HOME, target: { ...HOME }, home: { ...HOME }, shadow: true, light: 'studio', spin: false, sharp: 1, skinning: false, normalMaps: false, motion: null };
    let prog = null, loc = null, uints = false, raf = 0, dead = false;
    if (gl) {
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      view.normalMaps = Boolean(gl.getExtension('OES_standard_derivatives'));
      // Skinning needs room for the bone matrices among the vertex shader's uniforms (4 vectors each).
      view.skinning = gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) >= BONES * 4 + 16;
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, (view.skinning ? '#define SKIN 1\n' : '') + VS));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, (view.normalMaps ? FS_NORMALS : '') + FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { view.ok = false; gl = null; } else {
        uints = Boolean(gl.getExtension('OES_element_index_uint'));
        loc = { p: gl.getAttribLocation(prog, 'aP'), n: gl.getAttribLocation(prog, 'aN'), uv: gl.getAttribLocation(prog, 'aUV'), j: gl.getAttribLocation(prog, 'aJ'), w: gl.getAttribLocation(prog, 'aW') };
        for (const u of ['uVP', 'uPuff', 'uColor', 'uEye', 'uAlpha', 'uMode', 'uTex', 'uTexMode', 'uLum', 'uCut', 'uBlend', 'uClip', 'uClipLow', 'uKey', 'uFill', 'uSky', 'uGround', 'uRim',
          'uRough', 'uMetal', 'uMR', 'uMROn', 'uNorm', 'uNormOn', 'uOcc', 'uOccOn', 'uEmis', 'uEmisOn', 'uEmisColor', 'uFlat', 'uBones']) loc[u] = gl.getUniformLocation(prog, u);
        if (!loc.uBones) loc.uBones = gl.getUniformLocation(prog, 'uBones[0]');
      }
    }
    // ---- what this viewer holds on the graphics card, and letting go of it ----
    // Meshes and pictures are uploaded when first drawn and kept while used; past a limit, the ones
    // used longest ago (and not in the scene) are deleted from the card. Counts are in view.stats().
    const MAX_MESHES = 160, MAX_TEXTURES = 96, MAX_BYTES = 64 * 1048576;
    const stats = { meshesUploaded: 0, meshesFreed: 0, texturesUploaded: 0, texturesFreed: 0, bytes: 0 };
    const meshGPU = new Map(); // mesh -> { p, n, uv, i, j, w, type, count, bytes, used }
    let frame = 0;
    const bytesOf = (...arrays) => arrays.reduce((s, a) => s + (a ? a.byteLength : 0), 0);
    const upload = (mesh) => {
      let b = meshGPU.get(mesh);
      if (b) { b.used = frame; return b; }
      const uv = mesh.uv || new Float32Array((mesh.p.length / 3) * 2);
      b = { p: gl.createBuffer(), n: gl.createBuffer(), uv: gl.createBuffer(), i: gl.createBuffer(), type: mesh.i instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, count: mesh.i.length, used: frame };
      gl.bindBuffer(gl.ARRAY_BUFFER, b.uv); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.bufferData(gl.ARRAY_BUFFER, mesh.p, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.bufferData(gl.ARRAY_BUFFER, mesh.n, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.i, gl.STATIC_DRAW);
      b.bytes = bytesOf(uv, mesh.p, mesh.n, mesh.i);
      meshGPU.set(mesh, b);
      stats.meshesUploaded++; stats.bytes += b.bytes;
      return b;
    };
    // A mesh's bones and weights go up separately, once it has them (they arrive after the mesh).
    const uploadSkin = (mesh, b) => {
      if (b.j || !mesh.skin) return;
      b.j = gl.createBuffer(); b.w = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b.j); gl.bufferData(gl.ARRAY_BUFFER, mesh.skin.j, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.w); gl.bufferData(gl.ARRAY_BUFFER, mesh.skin.w, gl.STATIC_DRAW);
      b.bytes += bytesOf(mesh.skin.j, mesh.skin.w); stats.bytes += bytesOf(mesh.skin.j, mesh.skin.w);
    };
    const freeMesh = (mesh, b) => {
      for (const k of ['p', 'n', 'uv', 'i', 'j', 'w']) if (b[k]) gl.deleteBuffer(b[k]);
      meshGPU.delete(mesh); stats.meshesFreed++; stats.bytes -= b.bytes;
    };
    // Pictures, loaded once per viewer and sampler; a mesh is drawn without one until it has arrived.
    const textures = new Map(); // key -> { tex, ready, loaded, used, url }
    const WRAP = { 33071: 'CLAMP_TO_EDGE', 33648: 'MIRRORED_REPEAT', 10497: 'REPEAT' };
    const texKey = (url, sampler) => (sampler ? `${url}|${sampler.wrapS || 10497}|${sampler.wrapT || 10497}|${sampler.magFilter || 0}|${sampler.minFilter || 0}` : url);
    const texture = (url, sampler) => {
      const key = texKey(url, sampler);
      const known = textures.get(key);
      if (known) { known.used = frame; return known.ready ? known.tex : null; }
      const t = { tex: gl.createTexture(), ready: false, used: frame, url };
      t.loaded = new Promise((done) => { t.done = done; });
      textures.set(key, t);
      const img = new Image();
      img.onerror = () => t.done();
      img.onload = () => {
        t.done();
        if (dead || !textures.has(key)) return;
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        // glTF samplers: wrapping and filtering as the file asks, where WebGL 1 allows it (a picture
        // whose sides are not powers of two can only be clamped and has no mipmaps).
        const pow2 = (n) => (n & (n - 1)) === 0;
        const full = pow2(img.width) && pow2(img.height);
        const wrap = (w) => (full ? gl[WRAP[w || 10497]] : gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, sampler ? wrap(sampler.wrapS) : (full ? gl.REPEAT : gl.CLAMP_TO_EDGE));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, sampler ? wrap(sampler.wrapT) : (full ? gl.REPEAT : gl.CLAMP_TO_EDGE));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, sampler?.magFilter === 9728 ? gl.NEAREST : gl.LINEAR);
        const mips = full && ![9728, 9729].includes(sampler?.minFilter);
        if (mips) gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? (sampler?.minFilter || gl.LINEAR_MIPMAP_LINEAR) : (sampler?.minFilter === 9728 ? gl.NEAREST : gl.LINEAR));
        t.ready = true; t.bytes = img.width * img.height * 4 * (mips ? 1.34 : 1);
        stats.texturesUploaded++; stats.bytes += t.bytes;
        request();
      };
      img.src = url;
      return null;
    };
    // After a scene change: let go of what has not been used for the longest, past the limits.
    const trim = () => {
      if (meshGPU.size > MAX_MESHES) {
        const live = new Set(view.scene.map((s) => s.mesh));
        const old = [...meshGPU].filter(([m]) => !live.has(m)).sort((a, b) => a[1].used - b[1].used);
        for (const [m, b] of old.slice(0, meshGPU.size - MAX_MESHES)) freeMesh(m, b);
      }
      if (textures.size > MAX_TEXTURES) {
        const live = new Set(view.scene.flatMap((s) => [s.tex, s.norm, s.mr, s.occ, s.emis]).filter(Boolean));
        const old = [...textures].filter(([, t]) => !live.has(t.url) && t.ready).sort((a, b) => a[1].used - b[1].used);
        for (const [k, t] of old.slice(0, textures.size - MAX_TEXTURES)) { gl.deleteTexture(t.tex); textures.delete(k); stats.texturesFreed++; stats.bytes -= t.bytes || 0; }
      }
      // And a budget in bytes (meshes and pictures together): past it, the longest unused go first.
      if (stats.bytes > MAX_BYTES) {
        const liveMeshes = new Set(view.scene.map((s) => s.mesh));
        const liveUrls = new Set(view.scene.flatMap((s) => [s.tex, s.norm, s.mr, s.occ, s.emis]).filter(Boolean));
        const candidates = [
          ...[...meshGPU].filter(([m]) => !liveMeshes.has(m)).map(([m, b]) => ({ used: b.used, free: () => freeMesh(m, b) })),
          ...[...textures].filter(([, t]) => t.ready && !liveUrls.has(t.url)).map(([k, t]) => ({ used: t.used, free: () => { gl.deleteTexture(t.tex); textures.delete(k); stats.texturesFreed++; stats.bytes -= t.bytes || 0; } })),
        ].sort((a, b) => a.used - b.used);
        for (const c of candidates) { if (stats.bytes <= MAX_BYTES * 0.8) break; c.free(); }
      }
    };
    view.stats = () => ({ ...stats, meshesHeld: meshGPU.size, texturesHeld: textures.size, megabytes: Math.round(stats.bytes / 1048576 * 10) / 10 });
    const indexBuffers = new WeakMap();
    const indexBuffer = (arr) => {
      let b = indexBuffers.get(arr);
      if (!b) { b = { buf: gl.createBuffer(), count: arr.length }; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.buf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, arr, gl.STATIC_DRAW); indexBuffers.set(arr, b); }
      return b;
    };
    // ---- the skeleton and its motion ----
    // view.rig(bones): the figure's bones ({ name, parent, head }); view.move(name): a motion from
    // MOTIONS, or null to stand still. Each frame the motion gives some bones a turn about their head;
    // a bone's matrix is its parent's, then that turn: the bind pose is the stance the figure is built in.
    let bones = null, boneMats = new Float32Array(BONES * 16), still = true;
    const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (let b = 0; b < BONES; b++) boneMats.set(IDENTITY, b * 16);
    view.rig = (list) => { bones = list && list.length < BONES ? list : null; view.boneIndex = new Map((bones || []).map((b, k) => [b.name, k])); pose(0); request(); };
    view.boneIndex = new Map();
    view.move = (name) => { view.motion = name && MOTIONS[name] ? name : null; view.motionStart = performance.now(); if (!view.motion) pose(0); request(); };
    function pose(t) {
      boneMats = new Float32Array(BONES * 16);
      for (let b = 0; b < BONES; b++) boneMats.set(IDENTITY, b * 16);
      still = true;
      // A motion plays only when the reader picks one (and stops when they pick Still), so it plays
      // under reduced motion too: it was asked for.
      if (!bones || !view.motion) return;
      const turns = MOTIONS[view.motion](t);
      const world = [];
      bones.forEach((bone, k) => {
        const parent = bone.parent >= 0 ? world[bone.parent] : IDENTITY;
        const r = turns[bone.name];
        let local = IDENTITY;
        if (r) {
          const h = bone.head, R = rotation(r);
          local = matMul(matMul(translate(h), R), translate([-h[0], -h[1], -h[2]]));
        }
        const m = r ? matMul(parent, local) : parent;
        world[k] = m;
        boneMats.set(m, k * 16);
      });
      still = false;
    }
    view.pose = pose;
    view.boneMatrix = (k) => Array.from(boneMats.subarray(k * 16, k * 16 + 16));
    const drawMesh = (item, puff, alpha, mode) => {
      if (item.mesh.i instanceof Uint32Array && !uints) return;
      const b = upload(item.mesh);
      uploadSkin(item.mesh, b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.enableVertexAttribArray(loc.n); gl.vertexAttribPointer(loc.n, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.uv); gl.enableVertexAttribArray(loc.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      // Bones: the mesh's own, else one bone for the whole part (item.bone), else the one that never moves.
      if (loc.j >= 0) {
        if (b.j) {
          gl.bindBuffer(gl.ARRAY_BUFFER, b.j); gl.enableVertexAttribArray(loc.j); gl.vertexAttribPointer(loc.j, 4, gl.UNSIGNED_BYTE, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, b.w); gl.enableVertexAttribArray(loc.w); gl.vertexAttribPointer(loc.w, 4, gl.UNSIGNED_BYTE, true, 0, 0);
        } else {
          const one = typeof item.bone === 'string' ? view.boneIndex.get(item.bone) : item.bone;
          gl.disableVertexAttribArray(loc.j); gl.disableVertexAttribArray(loc.w);
          gl.vertexAttrib4f(loc.j, Number.isInteger(one) ? one : BONES - 1, 0, 0, 0);
          gl.vertexAttrib4f(loc.w, 1, 0, 0, 0);
        }
      }
      // Some meshes draw only part of their triangles (the body under clothes): their own index list.
      const indices = item.indices ? indexBuffer(item.indices) : null;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices ? indices.buf : b.i);
      const tex = item.tex ? texture(item.tex, item.sampler) : null;
      gl.uniform1f(loc.uTexMode, tex ? (item.texMode ?? 1) : 0);
      gl.uniform1f(loc.uLum, item.lum ?? 0.5);
      gl.uniform1f(loc.uCut, item.cut ?? 0);
      gl.uniform1f(loc.uBlend, item.blend ? 1 : 0);
      gl.uniform1f(loc.uClip, item.clip ?? 99);
      gl.uniform1f(loc.uClipLow, item.clipLow ?? -99);
      gl.uniform1i(loc.uTex, 0); gl.uniform1i(loc.uNorm, 1); gl.uniform1i(loc.uMR, 2); gl.uniform1i(loc.uOcc, 3); gl.uniform1i(loc.uEmis, 4);
      if (tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); }
      // Material: a supplied model's own factors and maps; the Wardrobe's garments name theirs
      // (rough, metal); older callers pass a single shine, turned into the nearest pair.
      const shine = item.shine ?? 0.12;
      const rough = item.rough ?? (shine >= 0.85 ? 0.32 : shine >= 0.5 ? 0.3 : shine >= 0.3 ? 0.45 : shine >= 0.15 ? 0.6 : 0.85);
      const metal = item.metal ?? (shine >= 0.85 ? 1 : 0);
      gl.uniform1f(loc.uRough, rough); gl.uniform1f(loc.uMetal, metal);
      const map = (url, unit) => { const t = url && item.mesh.uv ? texture(url, item.sampler) : null; if (t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); } return t; };
      const norm = view.normalMaps ? map(item.norm, 1) : null;
      gl.uniform1f(loc.uNormOn, norm ? (item.normScale ?? 1) || 1e-3 : 0);
      gl.uniform1f(loc.uMROn, map(item.mr, 2) ? 1 : 0);
      gl.uniform1f(loc.uOccOn, map(item.occ, 3) ? (item.occStrength ?? 1) : 0);
      const emis = item.emissive && (item.emissive[0] || item.emissive[1] || item.emissive[2]);
      gl.uniform1f(loc.uEmisOn, emis ? (map(item.emis, 4) ? 1 : item.emis ? -1 : 0) : -1);
      gl.uniform3fv(loc.uEmisColor, item.emissive || [0, 0, 0]);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform3fv(loc.uColor, item.color || [0.6, 0.6, 0.6]);
      gl.uniform3fv(loc.uFlat, item.flat || [0, 0, 0]);
      gl.uniform1f(loc.uPuff, puff);
      gl.uniform1f(loc.uAlpha, alpha);
      gl.uniform1f(loc.uMode, item.depth ? (item.frontOnly ? 5 : 4) : item.flat ? (item.frontOnly ? 3 : 2) : mode);
      gl.drawElements(gl.TRIANGLES, indices ? indices.count : b.count, b.type, 0);
    };
    function draw(now) {
      raf = 0;
      if (dead || !gl) return;
      frame++;
      const dpr = Math.min(window.devicePixelRatio || 1, 2) * view.sharp;
      const w = Math.max(Math.round(canvas.clientWidth * dpr), 2), h = Math.max(Math.round(canvas.clientHeight * dpr), 2);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      let moving = false;
      if (view.spin && !reduced()) { view.target.yaw += 0.006; view.yaw += 0.006; moving = true; }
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
      const L = LIGHTS[view.light] || LIGHTS.studio;
      gl.uniform3fv(loc.uKey, L.key); gl.uniform3fv(loc.uFill, L.fill); gl.uniform3fv(loc.uSky, L.sky); gl.uniform3fv(loc.uGround, L.ground); gl.uniform3fv(loc.uRim, L.rim);
      if (view.motion && bones && view.skinning) { pose((now - view.motionStart) / 1000); moving = true; }
      if (view.skinning && loc.uBones) gl.uniformMatrix4fv(loc.uBones, false, boneMats);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (view.shadow) { gl.depthMask(false); drawMesh({ mesh: GROUND }, 0, 1, 1); gl.depthMask(true); }
      const fading = [], blended = [];
      for (const item of view.scene) {
        // A garment that was just put on eases in: a touch puffed out, and see-through, for a moment.
        const age = item.born && !reduced() ? Math.min((now - item.born) / 260, 1) : 1;
        if (age < 1) { fading.push([item, age]); moving = true; } else if (item.blend) blended.push(item); else if ((item.alpha ?? 1) < 1) fading.push([item, 1]); else drawMesh(item, item.puff || 0, 1, 0);
      }
      // See-through materials (glTF BLEND) after everything solid, furthest first, without hiding
      // what is behind them from later ones.
      const far = (item) => { const c = [0, 1, 2].map((a) => (item.mesh.lo[a] + item.mesh.hi[a]) / 2); return -((c[0] - eye[0]) ** 2 + (c[1] - eye[1]) ** 2 + (c[2] - eye[2]) ** 2); };
      blended.sort((a, b) => far(a) - far(b));
      gl.depthMask(false);
      for (const item of blended) drawMesh(item, item.puff || 0, item.alpha ?? 1, 0);
      gl.depthMask(true);
      for (const [item, age] of fading) drawMesh(item, (item.puff || 0) + (1 - age) * 0.02, (item.alpha ?? 1) * (0.25 + 0.75 * age), 0);
      if (moving) request();
    }
    const request = () => { if (!raf && !dead) raf = requestAnimationFrame(draw); };
    view.request = request;
    view.set = (scene) => { view.scene = scene; if (gl) trim(); request(); };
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
    view.zoom = (factor) => { view.target.dist = Math.min(Math.max(view.target.dist * factor, 0.45), 7); request(); };
    view.turn = (dYaw, dPitch) => {
      view.target.yaw += dYaw;
      view.target.pitch = Math.min(Math.max(view.target.pitch + dPitch, -0.25), 1.1);
      request();
    };
    view.drawNow = () => draw(performance.now());
    /** Draws now and returns the canvas's pixels (RGBA, bottom row first), for measuring. */
    view.pixels = () => {
      if (!gl) return null;
      const keep = view.shadow; view.shadow = false;
      draw(performance.now());
      view.shadow = keep;
      const out = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, out);
      request();
      return { data: out, width: canvas.width, height: canvas.height };
    };
    /** Look at one part of a figure `tall` metres high: full, face, upper, lower or feet. */
    view.inspect = (part, tall) => {
      // Each view looks a little above its subject, so the figure sits below the buttons at the top of the stage.
      const P = { full: [0.6 * tall, 2.75 * tall], face: [0.96 * tall, 0.5 * tall], upper: [0.8 * tall, 1.25 * tall], lower: [0.38 * tall, 1.5 * tall], feet: [0.13 * tall, 0.8 * tall] }[part];
      if (!P) return;
      view.target.focus = P[0]; view.target.dist = P[1]; view.target.pitch = part === 'feet' ? 0.3 : 0.05;
      view.home = { ...view.home, focus: 0.6 * tall, dist: 2.75 * tall };
      request();
    };
    /** A picture of the figure as it stands, `sharp` times the canvas's size, as a PNG address. */
    view.snapshot = (sharp = 2) => {
      if (!gl) return '';
      view.sharp = sharp;
      draw(performance.now());
      let url = '';
      try { url = canvas.toDataURL('image/png'); } catch { url = ''; }
      view.sharp = 1;
      request();
      return url;
    };
    /** Resolves once these pictures are loaded into this viewer (or failed to load). */
    view.texturesReady = (urls) => {
      if (!gl) return Promise.resolve();
      for (const u of urls) texture(u);
      return Promise.all(urls.map((u) => textures.get(u).loaded));
    };
    /** Resolves once every picture these parts use (base colour and every map, with its sampler) is
        loaded into this viewer, so a snapshot is never taken with one missing. */
    view.partsReady = (parts) => {
      if (!gl) return Promise.resolve();
      const jobs = [];
      for (const p of parts) for (const url of [p.tex, p.norm, p.mr, p.occ, p.emis]) {
        if (!url) continue;
        texture(url, p.sampler);
        jobs.push(textures.get(texKey(url, p.sampler)).loaded);
      }
      return Promise.all(jobs);
    };
    view.destroy = () => { dead = true; cancelAnimationFrame(raf); observer?.disconnect(); };
    let observer = null;
    if (interactive) {
      const pointers = new Map();
      let pinch = 0;
      canvas.addEventListener('pointerdown', (e) => {
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
        try { canvas.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer knows: turning still works */ }
        canvas.classList.add('is-turning');
      });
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
  // One small off-screen viewer draws an item on its own and hands back a picture of it, once its
  // pictures have loaded. Requests are drawn one at a time.
  let thumbView = null, thumbCanvasEl = null, thumbQueue = Promise.resolve();
  const thumbCache = new Map();
  function thumbnail(key, parts) {
    if (thumbCache.has(key)) return thumbCache.get(key);
    const job = thumbQueue.then(async () => {
      if (!thumbView) {
        const c = document.createElement('canvas');
        c.width = 176; c.height = 176;
        c.style.cssText = 'position:fixed;left:-400px;top:0;width:176px;height:176px;pointer-events:none;visibility:hidden';
        document.body.append(c);
        thumbCanvasEl = c;
        thumbView = createView(c, { interactive: false });
        thumbView.shadow = false;
      }
      if (!thumbView.ok || !parts.length) return '';
      let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (const part of parts) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], part.mesh.lo[a]); hi[a] = Math.max(hi[a], part.mesh.hi[a]); }
      thumbView.frame(lo, hi);
      thumbView.scene = parts;
      await thumbView.partsReady(parts);
      thumbView.drawNow();
      try { return thumbCanvasEl.toDataURL('image/png'); } catch { return ''; }
    });
    thumbQueue = job.catch(() => '');
    thumbCache.set(key, job);
    return job;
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

  // ---------- the MakeHuman bodies and clothes (ui/models/wardrobe, scripts/make_wardrobe_models.py) ----------
  const MODEL_DIR = '/models/wardrobe';
  const manifests = new Map(), partCache = lru(260);
  /** A character's list of parts: { who, height, body, parts: {id: entry}, joints }. */
  function loadManifest(who) {
    if (!manifests.has(who)) manifests.set(who, fetch(`${MODEL_DIR}/${who}.json`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }));
    return manifests.get(who);
  }
  /** One HQM2 mesh file as { p, n, uv, i, lo, hi }. */
  function readHQM2(buf) {
    const head = new DataView(buf);
    if (head.getUint32(0, true) !== 0x324d5148) throw new Error('not a wardrobe mesh');
    const count = head.getUint32(4, true), tris = head.getUint32(8, true), scale = head.getFloat32(12, true);
    let at = 16;
    const q = new Int16Array(buf, at, count * 3); at += count * 6;
    const n8 = new Int8Array(buf, at, count * 4); at += count * 4;
    const uv16 = new Uint16Array(buf, at, count * 2); at += count * 4;
    const idx = new Uint16Array(buf.slice(at, at + tris * 6));
    const p = new Float32Array(count * 3), n = new Float32Array(count * 3), uv = new Float32Array(count * 2);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < count; k++) {
      for (let a = 0; a < 3; a++) {
        const v = q[k * 3 + a] * scale;
        p[k * 3 + a] = v;
        if (v < lo[a]) lo[a] = v;
        if (v > hi[a]) hi[a] = v;
        n[k * 3 + a] = n8[k * 4 + a] / 127;
      }
      uv[k * 2] = uv16[k * 2] / 65535;
      uv[k * 2 + 1] = uv16[k * 2 + 1] / 65535;
    }
    return { p, n, uv, i: idx, lo, hi };
  }
  /** A small cache that forgets what was used longest ago once it holds `max` things. */
  function lru(max, forget = () => {}) {
    const m = new Map();
    return {
      get(k) { if (!m.has(k)) return undefined; const v = m.get(k); m.delete(k); m.set(k, v); return v; },
      set(k, v) { m.delete(k); m.set(k, v); while (m.size > max) { const [old, ov] = m.entries().next().value; m.delete(old); forget(ov, old); } },
      has: (k) => m.has(k), delete: (k) => m.delete(k), get size() { return m.size; },
    };
  }
  /** One HQS1 skin file: per point four bone numbers and four weights (bytes). */
  function readSkin(buf, count) {
    const head = new DataView(buf);
    if (head.getUint32(0, true) !== 0x31535148 || head.getUint32(4, true) !== count) throw new Error('the skin file does not match its mesh');
    return { j: new Uint8Array(buf, 8, count * 4), w: new Uint8Array(buf, 8 + count * 4, count * 4) };
  }
  /** A part's mesh; with `skinFile` its bones and weights follow (mesh.skin), without holding it up. */
  function loadPart(who, file, skinFile) {
    const key = `${who}/${file}`;
    let job = partCache.get(key);
    if (!job) {
      job = fetch(`${MODEL_DIR}/${key}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(readHQM2);
      job.catch(() => partCache.delete(key));
      partCache.set(key, job);
    }
    if (skinFile) job.then((mesh) => loadSkin(who, skinFile, mesh)).catch(() => {});
    return job;
  }
  const skinJobs = new Map();
  /** Fetches a part's bones and weights once and hangs them on the mesh. Resolves to the mesh. */
  function loadSkin(who, file, mesh) {
    if (mesh.skin) return Promise.resolve(mesh);
    const key = `${who}/${file}`;
    if (!skinJobs.has(key)) {
      skinJobs.set(key, fetch(`${MODEL_DIR}/${key}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
        .then((buf) => { mesh.skin = readSkin(buf, mesh.p.length / 3); return mesh; })
        .catch((err) => { skinJobs.delete(key); throw err; }));
    }
    return skinJobs.get(key);
  }
  // Weights for a garment that has none of its own (a model the reader supplies): each point takes
  // the bones of the nearest point of the body, as it stands in the bind pose, so the garment moves
  // with the figure. A grid of the body's points keeps the search short.
  function borrowSkin(mesh, body) {
    if (mesh.skin || !body?.skin) return false;
    const cell = 0.04, grid = new Map();
    const bp = body.p, n = bp.length / 3;
    const keyOf = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
    for (let k = 0; k < n; k++) { const key = keyOf(bp[k * 3], bp[k * 3 + 1], bp[k * 3 + 2]); let c = grid.get(key); if (!c) grid.set(key, c = []); c.push(k); }
    const count = mesh.p.length / 3, j = new Uint8Array(count * 4), w = new Uint8Array(count * 4);
    for (let k = 0; k < count; k++) {
      const x = mesh.p[k * 3], y = mesh.p[k * 3 + 1], z = mesh.p[k * 3 + 2];
      let best = -1, bestD = Infinity;
      for (let r = 1; r <= 4 && best < 0; r++) {
        const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) {
          for (const q of grid.get(`${cx + a},${cy + b},${cz + c}`) || []) {
            const d = (bp[q * 3] - x) ** 2 + (bp[q * 3 + 1] - y) ** 2 + (bp[q * 3 + 2] - z) ** 2;
            if (d < bestD) { bestD = d; best = q; }
          }
        }
      }
      if (best < 0) { j[k * 4] = BONES - 1; w[k * 4] = 255; continue; }
      j.set(body.skin.j.subarray(best * 4, best * 4 + 4), k * 4); w.set(body.skin.w.subarray(best * 4, best * 4 + 4), k * 4);
    }
    mesh.skin = { j, w, borrowed: true };
    return true;
  }
  /** The body's triangles less those in `runs` ([start, count, ...] lists of triangles to hide). */
  const bodyCache = new Map();
  function bodyIndices(mesh, hideRuns, key) {
    if (bodyCache.has(key)) return bodyCache.get(key);
    const tris = mesh.i.length / 3;
    const hidden = new Uint8Array(tris);
    for (const runs of hideRuns) for (let k = 0; k < runs.length; k += 2) hidden.fill(1, runs[k], Math.min(runs[k] + runs[k + 1], tris));
    let kept = 0;
    for (let t = 0; t < tris; t++) if (!hidden[t]) kept++;
    const out = new Uint16Array(kept * 3);
    let o = 0;
    for (let t = 0; t < tris; t++) if (!hidden[t]) { out[o++] = mesh.i[t * 3]; out[o++] = mesh.i[t * 3 + 1]; out[o++] = mesh.i[t * 3 + 2]; }
    if (bodyCache.size > 40) bodyCache.clear();
    bodyCache.set(key, out);
    return out;
  }
  // ---------- a garment hidden under another ----------
  // The triangles of an inner garment (a sweater) that lie under an outer one (a jacket) are not
  // drawn, as the body's are not under clothes: where the two were cut for different bodies the
  // inner one can break through the outer in patches, and nothing of it should show there. A point of
  // the inner garment counts as covered when the outer cloth is within 8 cm of it, it is no more than
  // 5 cm outside that cloth (a ribbed hem stands out past a tight waist), and it is more than 3 cm from the outer garment's open edges (collar,
  // cuffs, hem), so a collar or a cuff that shows past a jacket still shows. A triangle is hidden when
  // all three of its points are covered. Worked out in the bind pose; both garments move with the
  // same bones, so it holds as the figure moves.
  const coverCache = new Map();
  function coveredIndices(inner, outer, key, { reach = 0.08, outside = 0.05, edge = 0.03 } = {}) {
    if (coverCache.has(key)) return coverCache.get(key);
    const op = outer.p, on = outer.n, oc = op.length / 3;
    const cell = 0.03, grid = new Map();
    const cellOf = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
    for (let k = 0; k < oc; k++) { const c = cellOf(op[k * 3], op[k * 3 + 1], op[k * 3 + 2]); let l = grid.get(c); if (!l) grid.set(c, l = []); l.push(k); }
    // The outer garment's open edges: edges used by one triangle, once points in the same place
    // (split at the picture's seams) are counted as one.
    const weld = new Map(), id = new Int32Array(oc);
    for (let k = 0; k < oc; k++) { const q = `${Math.round(op[k * 3] * 1000)},${Math.round(op[k * 3 + 1] * 1000)},${Math.round(op[k * 3 + 2] * 1000)}`; if (!weld.has(q)) weld.set(q, weld.size); id[k] = weld.get(q); }
    const uses = new Map();
    for (let t = 0; t < outer.i.length; t += 3) for (let e = 0; e < 3; e++) {
      const a = id[outer.i[t + e]], b = id[outer.i[t + (e + 1) % 3]];
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      uses.set(k, (uses.get(k) || 0) + 1);
    }
    const open = [];
    const firstOf = new Map(); for (let k = 0; k < oc; k++) if (!firstOf.has(id[k])) firstOf.set(id[k], k);
    for (const [k, n] of uses) if (n === 1) for (const w of k.split('_')) open.push(firstOf.get(Number(w)));
    const near = (x, y, z, r, test) => {
      const R = Math.ceil(r / cell), cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) for (const q of grid.get(`${cx + a},${cy + b},${cz + c}`) || []) test(q);
    };
    const openGrid = new Map();
    for (const k of open) { const c = cellOf(op[k * 3], op[k * 3 + 1], op[k * 3 + 2]); let l = openGrid.get(c); if (!l) openGrid.set(c, l = []); l.push(k); }
    const nearOpen = (x, y, z) => {
      const R = Math.ceil(edge / cell), cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) for (const q of openGrid.get(`${cx + a},${cy + b},${cz + c}`) || []) {
        if ((op[q * 3] - x) ** 2 + (op[q * 3 + 1] - y) ** 2 + (op[q * 3 + 2] - z) ** 2 < edge * edge) return true;
      }
      return false;
    };
    const ip = inner.p, ic = ip.length / 3, covered = new Uint8Array(ic);
    for (let k = 0; k < ic; k++) {
      const x = ip[k * 3], y = ip[k * 3 + 1], z = ip[k * 3 + 2];
      let best = -1, bestD = reach * reach;
      near(x, y, z, reach, (q) => { const d = (op[q * 3] - x) ** 2 + (op[q * 3 + 1] - y) ** 2 + (op[q * 3 + 2] - z) ** 2; if (d < bestD) { bestD = d; best = q; } });
      if (best < 0) continue;
      const s = (x - op[best * 3]) * on[best * 3] + (y - op[best * 3 + 1]) * on[best * 3 + 1] + (z - op[best * 3 + 2]) * on[best * 3 + 2];
      if (s < outside && !nearOpen(op[best * 3], op[best * 3 + 1], op[best * 3 + 2])) covered[k] = 1;
    }
    const src = inner.i, keep = [];
    for (let t = 0; t < src.length; t += 3) if (!(covered[src[t]] && covered[src[t + 1]] && covered[src[t + 2]])) keep.push(src[t], src[t + 1], src[t + 2]);
    const out = src instanceof Uint32Array ? new Uint32Array(keep) : new Uint16Array(keep);
    if (coverCache.size > 60) coverCache.delete(coverCache.keys().next().value);
    coverCache.set(key, out);
    return out;
  }
  /** The average brightness of a picture, so a garment drawn in another colour keeps its own light and shade. */
  const lums = new Map();
  function pictureLum(url) {
    if (!lums.has(url)) {
      lums.set(url, new Promise((done) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = 32; c.height = 32;
          const g = c.getContext('2d');
          g.drawImage(img, 0, 0, 32, 32);
          const d = g.getImageData(0, 0, 32, 32).data;
          let sum = 0, count = 0;
          for (let k = 0; k < d.length; k += 4) {
            if (d[k + 3] < 128) continue;
            const lin = (x) => (x / 255) ** 2.2;
            sum += 0.2126 * lin(d[k]) + 0.7152 * lin(d[k + 1]) + 0.0722 * lin(d[k + 2]);
            count++;
          }
          done(count ? sum / count : 0.5);
        };
        img.onerror = () => done(0.5);
        img.src = url;
      }));
    }
    return lums.get(url);
  }

  // ---------- garments the reader supplies (GLB) ----------
  // A .glb from the reader's own folder (src/native.rs), read here without a library: every mesh
  // of every node, each with its material's colour and picture. Skins are not animated: a skinned
  // garment is shown as it was exported (its bind pose).
  const GL_TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const GL_SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  // Required extensions this reader copes with (quantized attributes are read like any other).
  const GLB_REQUIRED_OK = new Set(['KHR_mesh_quantization']);
  function nodeMatrix(node) {
    if (node.matrix) return node.matrix;
    const t = node.translation || [0, 0, 0], q = node.rotation || [0, 0, 0, 1], sc = node.scale || [1, 1, 1];
    const [x, y, z, w] = q;
    return [
      (1 - 2 * (y * y + z * z)) * sc[0], (2 * (x * y + z * w)) * sc[0], (2 * (x * z - y * w)) * sc[0], 0,
      (2 * (x * y - z * w)) * sc[1], (1 - 2 * (x * x + z * z)) * sc[1], (2 * (y * z + x * w)) * sc[1], 0,
      (2 * (x * z + y * w)) * sc[2], (2 * (y * z - x * w)) * sc[2], (1 - 2 * (x * x + y * y)) * sc[2], 0,
      t[0], t[1], t[2], 1];
  }
  /** The parts of a GLB file: [{ mesh, color, tex, cut, shine }]. Throws on a file it cannot read. */
  function readGLB(buf) {
    const dv = new DataView(buf);
    if (buf.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB file');
    if (dv.getUint32(4, true) !== 2) throw new Error('only glTF 2 is read');
    const end = Math.min(dv.getUint32(8, true), buf.byteLength);
    let at = 12, json = null, bin = null;
    while (at + 8 <= end) {
      const len = dv.getUint32(at, true), type = dv.getUint32(at + 4, true);
      if (at + 8 + len > end) throw new Error('the GLB is cut short');
      if (at === 12 && type !== 0x4e4f534a) throw new Error('the GLB does not start with its JSON');
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, at + 8, len)));
      else if (type === 0x004e4942 && !bin) bin = buf.slice(at + 8, at + 8 + len);
      at += 8 + len + ((4 - (len % 4)) % 4);
    }
    if (!json || !bin) throw new Error('the GLB has no data');
    // Extensions a file cannot be drawn without (Draco, meshopt, KTX2 ...): say so rather than draw nonsense.
    const missing = (json.extensionsRequired || []).filter((e) => !GLB_REQUIRED_OK.has(e));
    if (missing.length) throw new Error(`the GLB needs ${missing.join(', ')}, which the Wardrobe cannot read`);
    const view = (k) => {
      const v = json.bufferViews?.[k];
      if (!v || (v.buffer ?? 0) !== 0) throw new Error('a buffer view that is not there');
      const off = v.byteOffset || 0;
      if (off + v.byteLength > bin.byteLength) throw new Error('a buffer view reaches past the end of the file');
      return { off, len: v.byteLength, stride: v.byteStride || 0 };
    };
    const read = (k) => {
      const a = json.accessors?.[k];
      if (!a) throw new Error('an accessor that is not there');
      const T = GL_TYPES[a.componentType], n = GL_SIZES[a.type];
      if (!T || !n || a.bufferView === undefined || !(a.count >= 1)) throw new Error('an accessor of a kind that is not read');
      const v = view(a.bufferView), start = v.off + (a.byteOffset || 0), step = v.stride || T.BYTES_PER_ELEMENT * n;
      if (start % T.BYTES_PER_ELEMENT) throw new Error('an accessor that is not aligned');
      const out = new Float32Array(a.count * n), d = new DataView(bin);
      const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
      const norm = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] || 1 : 1;
      if ((a.byteOffset || 0) + (a.count - 1) * step + T.BYTES_PER_ELEMENT * n > v.len) throw new Error('an accessor reaches past the end of its buffer view');
      for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = d[get](start + i * step + c * T.BYTES_PER_ELEMENT, true) / norm;
      return { data: out, count: a.count };
    };
    const images = new Map();
    const picture = (texIndex) => {
      const img = json.images?.[json.textures?.[texIndex]?.source];
      if (!img || img.bufferView === undefined || !json.bufferViews?.[img.bufferView]) return null;
      if (!images.has(img)) { const v = view(img.bufferView); images.set(img, URL.createObjectURL(new Blob([new Uint8Array(bin, v.off, v.len)], { type: img.mimeType || 'image/png' }))); }
      return images.get(img);
    };
    const parts = [];
    const seen = new Set();
    const walk = (index, parent) => {
      const node = json.nodes?.[index];
      if (!node) throw new Error('a node that is not there');
      if (seen.has(index)) throw new Error('the GLB node tree loops');
      seen.add(index);
      const m = matMul(parent, nodeMatrix(node));
      if (node.mesh !== undefined && !json.meshes?.[node.mesh]) throw new Error('a mesh that is not there');
      for (const prim of (node.mesh !== undefined ? json.meshes[node.mesh].primitives : [])) {
        if ((prim.mode ?? 4) !== 4 || prim.attributes.POSITION === undefined) continue;
        const pos = read(prim.attributes.POSITION);
        const nor = prim.attributes.NORMAL !== undefined ? read(prim.attributes.NORMAL).data : null;
        const uv = prim.attributes.TEXCOORD_0 !== undefined ? read(prim.attributes.TEXCOORD_0).data : null;
        const p = [];
        for (let i = 0; i < pos.count; i++) {
          const x = pos.data[i * 3], y = pos.data[i * 3 + 1], z = pos.data[i * 3 + 2];
          p.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
        }
        if (prim.indices !== undefined && ![5121, 5123, 5125].includes(json.accessors?.[prim.indices]?.componentType)) throw new Error('indices that are not unsigned integers');
        const idx = prim.indices !== undefined ? Array.from(read(prim.indices).data) : Array.from({ length: pos.count }, (_, i) => i);
        for (const x of idx) if (x >= pos.count) throw new Error(`an index (${x}) past the mesh's ${pos.count} points`);
        idx.length -= idx.length % 3;
        const mesh = finish({ p, i: idx });
        if (nor) {
          for (let i = 0; i < pos.count; i++) {
            const x = nor[i * 3], y = nor[i * 3 + 1], z = nor[i * 3 + 2];
            const nx = m[0] * x + m[4] * y + m[8] * z, ny = m[1] * x + m[5] * y + m[9] * z, nz = m[2] * x + m[6] * y + m[10] * z, l = Math.hypot(nx, ny, nz) || 1;
            mesh.n[i * 3] = nx / l; mesh.n[i * 3 + 1] = ny / l; mesh.n[i * 3 + 2] = nz / l;
          }
        }
        if (uv) mesh.uv = uv;
        // Bones, where the model was rigged to the Wardrobe's own skeleton (bone names as MakeHuman's
        // game-engine rig): its weights are used as they are. Otherwise the Wardrobe lends it the
        // body's (borrowSkin) when it is worn.
        const skin = node.skin !== undefined ? json.skins?.[node.skin] : null;
        if (skin && prim.attributes.JOINTS_0 !== undefined && prim.attributes.WEIGHTS_0 !== undefined) {
          const names = skin.joints.map((n) => json.nodes[n]?.name);
          const J = read(prim.attributes.JOINTS_0).data, Wt = read(prim.attributes.WEIGHTS_0).data;
          mesh.skinNames = names; mesh.skinJ = J; mesh.skinW = Wt;
        }
        // The material as glTF describes it (metal-roughness): factors, the five pictures, how
        // see-through it is, and how its pictures are sampled.
        const mat = json.materials?.[prim.material] || {}, pbr = mat.pbrMetallicRoughness || {};
        const f = pbr.baseColorFactor || [1, 1, 1, 1];
        const tex = pbr.baseColorTexture ? picture(pbr.baseColorTexture.index) : null;
        const samplerOf = (info) => json.samplers?.[json.textures?.[info?.index]?.sampler] || null;
        const mode = mat.alphaMode || 'OPAQUE';
        const strength = mat.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
        parts.push({
          mesh, color: [f[0], f[1], f[2]], tex, texMode: tex ? 1 : 0, sampler: samplerOf(pbr.baseColorTexture),
          rough: pbr.roughnessFactor ?? 1, metal: pbr.metallicFactor ?? 1, mr: pbr.metallicRoughnessTexture ? picture(pbr.metallicRoughnessTexture.index) : null,
          norm: mat.normalTexture ? picture(mat.normalTexture.index) : null, normScale: mat.normalTexture?.scale ?? 1,
          occ: mat.occlusionTexture ? picture(mat.occlusionTexture.index) : null, occStrength: mat.occlusionTexture?.strength ?? 1,
          emis: mat.emissiveTexture ? picture(mat.emissiveTexture.index) : null, emissive: (mat.emissiveFactor || [0, 0, 0]).map((x) => x * strength),
          cut: mode === 'MASK' ? (mat.alphaCutoff ?? 0.5) : 0, blend: mode === 'BLEND', alpha: mode === 'BLEND' ? f[3] : 1,
          doubleSided: Boolean(mat.doubleSided), skinned: node.skin !== undefined,
        });
      }
      for (const child of node.children || []) walk(child, m);
    };
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const children = new Set((json.nodes || []).flatMap((n) => n.children || []));
    const roots = json.scenes?.[json.scene ?? 0]?.nodes || (json.nodes || []).map((_, i) => i).filter((i) => !children.has(i));
    for (const r of roots) walk(r, identity);
    if (!parts.length) throw new Error('the GLB has no triangle meshes');
    parts.urls = [...images.values()];
    return parts;
  }
  /** Gives a model's parts the skeleton's own bone numbers where its bones are named as the
      Wardrobe's (MakeHuman game-engine). Parts whose bones do not all match are left to borrowSkin. */
  function useOwnSkin(parts, boneIndex) {
    for (const part of parts) {
      const m = part.mesh;
      if (!m.skinNames || m.skin) continue;
      const map = m.skinNames.map((n) => boneIndex.get(n));
      const count = m.p.length / 3, j = new Uint8Array(count * 4), w = new Uint8Array(count * 4);
      let ok = true;
      for (let k = 0; k < count * 4 && ok; k++) {
        const weight = m.skinW[k];
        if (weight <= 0) continue;
        const b = map[m.skinJ[k]];
        if (b === undefined) ok = false; else { j[k] = b; w[k] = Math.round(weight * 255); }
      }
      if (ok) m.skin = { j, w, own: true };
    }
    return parts;
  }
  // Supplied models in memory: the 24 used most recently (pictures let go of with them). The same file
  // under two names is read once (by its SHA-256), and a file whose SHA-256 is not the one its list
  // records is refused.
  const glbs = lru(24, (job) => job.then((parts) => { for (const u of parts.urls || []) URL.revokeObjectURL(u); }).catch(() => {}));
  const glbByHash = new Map();
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  async function digest(buf) {
    try { return crypto?.subtle ? hex(await crypto.subtle.digest('SHA-256', buf)) : ''; } catch { return ''; }
  }
  /** The parts of a GLB at `url`, moved to fit: fit is { scale, offset: [x, y, z] } (both optional);
      `sha256`, if given, must match the file. */
  function loadGLB(url, fit = {}, sha256 = '') {
    const key = `${url}|${JSON.stringify(fit)}`;
    if (!glbs.has(key)) {
      glbs.set(key, fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(async (buf) => {
        const sum = await digest(buf);
        if (sha256 && sum && sum !== sha256.toLowerCase()) throw new Error('the file is not the one its list describes (SHA-256 differs)');
        const same = sum && glbByHash.get(`${sum}|${JSON.stringify(fit)}`);
        if (same) return same;
        const parts = readGLB(buf);
        parts.sha256 = sum;
        const s = Number(fit.scale) || 1, o = Array.isArray(fit.offset) ? fit.offset : [0, 0, 0];
        for (const part of parts) {
          const p = part.mesh.p;
          for (let k = 0; k < p.length; k += 3) { p[k] = p[k] * s + (o[0] || 0); p[k + 1] = p[k + 1] * s + (o[1] || 0); p[k + 2] = p[k + 2] * s + (o[2] || 0); }
          for (let a = 0; a < 3; a++) { part.mesh.lo[a] = part.mesh.lo[a] * s + (o[a] || 0); part.mesh.hi[a] = part.mesh.hi[a] * s + (o[a] || 0); }
        }
        if (sum) { glbByHash.set(`${sum}|${JSON.stringify(fit)}`, parts); if (glbByHash.size > 48) glbByHash.delete(glbByHash.keys().next().value); }
        return parts;
      }));
      glbs.get(key).catch(() => glbs.delete(key));
    }
    return glbs.get(key);
  }

  window.Wardrobe3D = { createView, thumbnail, loadStatue, LIGHTS, MOTIONS, finish, torus, ellipsoid, merge, box, loadManifest, loadPart, loadSkin, borrowSkin, useOwnSkin, bodyIndices, coveredIndices, pictureLum, MODEL_DIR, readGLB, loadGLB };
}());

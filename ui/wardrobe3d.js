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
  const VS = `attribute vec3 aP; attribute vec3 aN; attribute vec2 aUV; uniform mat4 uVP; uniform float uPuff; varying vec3 vN; varying vec3 vW; varying vec2 vUV;
    void main() { vec3 p = aP + aN * uPuff; vW = p; vN = aN; vUV = aUV; gl_Position = uVP * vec4(p, 1.0); }`;
  // uTexMode: 0 plain colour; 1 the picture tinted by the colour; 2 the picture's light and shade
  // in the colour (a garment in another colour keeps its folds and stitching); uCut: see-through
  // below this (hair, lashes).
  const FS = `precision mediump float; varying vec3 vN; varying vec3 vW; varying vec2 vUV; uniform vec3 uColor; uniform vec3 uEye; uniform float uShine; uniform float uAlpha; uniform float uMode;
    uniform sampler2D uTex; uniform float uTexMode; uniform float uLum; uniform float uCut; uniform float uClip; uniform float uClipLow;
    void main() {
      if (vW.y > uClip || vW.y < uClipLow) discard;
      if (uMode > 0.5) { float d = length(vW.xz) / 0.62; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5 * (1.0 - smoothstep(0.15, 1.0, d))); return; }
      vec3 base = uColor; float a = uAlpha;
      if (uTexMode > 0.5) {
        vec4 t = texture2D(uTex, vUV);
        if (t.a < uCut) discard;
        vec3 lin = pow(t.rgb, vec3(2.2));
        if (uTexMode > 1.5) { float l = dot(lin, vec3(0.2126, 0.7152, 0.0722)); base = uColor * clamp(l / max(uLum, 0.02), 0.0, 2.2); }
        else base = lin * uColor;
        a *= uCut > 0.0 ? 1.0 : t.a;
      }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      vec3 v = normalize(uEye - vW);
      vec3 key = normalize(vec3(0.45, 0.75, 0.6)), fill = normalize(vec3(-0.7, 0.25, 0.4));
      float kd = max(dot(n, key) * 0.6 + 0.4, 0.0); kd *= kd;
      float fd = max(dot(n, fill), 0.0);
      float sky = n.y * 0.5 + 0.5;
      vec3 amb = mix(vec3(0.20, 0.15, 0.24), vec3(0.50, 0.47, 0.55), sky);
      float spec = pow(max(dot(n, normalize(key + v)), 0.0), 36.0) * uShine;
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec3 c = base * (amb + vec3(1.0, 0.95, 0.88) * kd * 0.85 + vec3(0.55, 0.45, 0.75) * fd * 0.22) + vec3(spec) + vec3(0.95, 0.5, 0.75) * rim * 0.16;
      gl_FragColor = vec4(pow(c, vec3(0.9)), a);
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
    const HOME = { yaw: 0.35, pitch: 0.06, dist: 4.0, focus: 0.9 };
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
        loc = { p: gl.getAttribLocation(prog, 'aP'), n: gl.getAttribLocation(prog, 'aN'), uv: gl.getAttribLocation(prog, 'aUV') };
        for (const u of ['uVP', 'uPuff', 'uColor', 'uEye', 'uShine', 'uAlpha', 'uMode', 'uTex', 'uTexMode', 'uLum', 'uCut', 'uClip', 'uClipLow']) loc[u] = gl.getUniformLocation(prog, u);
      }
    }
    const upload = (mesh) => {
      let b = buffers.get(mesh);
      if (b) return b;
      b = { p: gl.createBuffer(), n: gl.createBuffer(), uv: gl.createBuffer(), i: gl.createBuffer(), type: mesh.i instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, count: mesh.i.length };
      gl.bindBuffer(gl.ARRAY_BUFFER, b.uv); gl.bufferData(gl.ARRAY_BUFFER, mesh.uv || new Float32Array((mesh.p.length / 3) * 2), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.bufferData(gl.ARRAY_BUFFER, mesh.p, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.bufferData(gl.ARRAY_BUFFER, mesh.n, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.i, gl.STATIC_DRAW);
      buffers.set(mesh, b);
      return b;
    };
    // Pictures, loaded once per viewer; a mesh is drawn plain until its picture has arrived.
    const textures = new Map();
    const texture = (url) => {
      if (textures.has(url)) return textures.get(url).ready ? textures.get(url).tex : null;
      const t = { tex: gl.createTexture(), ready: false };
      t.loaded = new Promise((done) => { t.done = done; });
      textures.set(url, t);
      const img = new Image();
      img.onerror = () => t.done();
      img.onload = () => {
        t.done();
        if (dead) return;
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        const pow2 = (n) => (n & (n - 1)) === 0;
        if (pow2(img.width) && pow2(img.height)) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
        else { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
        t.ready = true;
        request();
      };
      img.src = url;
      return null;
    };
    const indexBuffers = new WeakMap();
    const indexBuffer = (arr) => {
      let b = indexBuffers.get(arr);
      if (!b) { b = { buf: gl.createBuffer(), count: arr.length }; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.buf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, arr, gl.STATIC_DRAW); indexBuffers.set(arr, b); }
      return b;
    };
    const drawMesh = (item, puff, alpha, mode) => {
      if (item.mesh.i instanceof Uint32Array && !uints) return;
      const b = upload(item.mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.enableVertexAttribArray(loc.n); gl.vertexAttribPointer(loc.n, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.uv); gl.enableVertexAttribArray(loc.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      // Some meshes draw only part of their triangles (the body under clothes): their own index list.
      const indices = item.indices ? indexBuffer(item.indices) : null;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices ? indices.buf : b.i);
      const tex = item.tex ? texture(item.tex) : null;
      gl.uniform1f(loc.uTexMode, tex ? (item.texMode ?? 1) : 0);
      gl.uniform1f(loc.uLum, item.lum ?? 0.5);
      gl.uniform1f(loc.uCut, item.cut ?? 0);
      gl.uniform1f(loc.uClip, item.clip ?? 99);
      gl.uniform1f(loc.uClipLow, item.clipLow ?? -99);
      if (tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(loc.uTex, 0); }
      gl.uniform3fv(loc.uColor, item.color || [0.6, 0.6, 0.6]);
      gl.uniform1f(loc.uShine, item.shine ?? 0.12);
      gl.uniform1f(loc.uPuff, puff);
      gl.uniform1f(loc.uAlpha, alpha);
      gl.uniform1f(loc.uMode, mode);
      gl.drawElements(gl.TRIANGLES, indices ? indices.count : b.count, b.type, 0);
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
        if (age < 1) { fading.push([item, age]); moving = true; } else if ((item.alpha ?? 1) < 1) fading.push([item, 1]); else drawMesh(item, item.puff || 0, 1, 0);
      }
      for (const [item, age] of fading) drawMesh(item, (item.puff || 0) + (1 - age) * 0.02, (item.alpha ?? 1) * (0.25 + 0.75 * age), 0);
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
    /** Resolves once these pictures are loaded into this viewer (or failed to load). */
    view.texturesReady = (urls) => {
      if (!gl) return Promise.resolve();
      for (const u of urls) texture(u);
      return Promise.all(urls.map((u) => textures.get(u).loaded));
    };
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
      await thumbView.texturesReady(parts.map((p) => p.tex).filter(Boolean));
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
  const manifests = new Map(), parts = new Map();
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
  function loadPart(who, file) {
    const key = `${who}/${file}`;
    if (!parts.has(key)) parts.set(key, fetch(`${MODEL_DIR}/${key}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(readHQM2));
    return parts.get(key);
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

  window.Wardrobe3D = { createView, thumbnail, loadStatue, finish, torus, ellipsoid, merge, box, loadManifest, loadPart, bodyIndices, pictureLum, MODEL_DIR };
}());

// Compares the Wardrobe's own WebGL viewer with Three.js (GLTFLoader) on the same GLB files, in
// WebKit (the engine of the macOS and Linux windows) and, where installed, Chromium (Windows' WebView2).
// For docs/wardrobe/WARDROBE-RENDERER-REPORT.md. Three.js is installed for this test only
// (npm install --no-save playwright three); the app does not use it.
//
//   gta6-hq --serve --port 4664 &      (with GTA6_HQ_WARDROBE_ASSETS holding the test files below)
//   python scripts/hqm_to_glb.py <assets folder> jason        five garments
//   python scripts/hqm_to_glb.py <assets folder> --spheres    the material reference
//   node scripts/wardrobe_renderer_compare.mjs http://127.0.0.1:4664 <out folder> [webkit|chromium]
//
// Measures, per renderer: what it takes to start (script size, time to import), each model's load
// time to its first drawn frame, the frame time drawing all of them as the camera turns, an estimate
// of graphics memory, the WebGL version it needs, and pictures of the material spheres and the
// garments for comparing by eye and by colour.
import { mkdirSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { webkit, chromium } from 'playwright';

const require = createRequire(import.meta.url);
const [base, out = 'renderer', engine = 'webkit'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const MODELS = ['jason-tee-crew', 'jason-blazer-navy', 'jason-cargo', 'jason-boots-work', 'jason-hair-long', 'material-spheres'];
const threeDir = require.resolve('three').replace(/build[\\/].*$/, '');
const browser = await (engine === 'chromium' ? chromium : webkit).launch();
// The app's Content Security Policy does not allow fetch() of blob: addresses (connect-src), which
// GLTFLoader uses for a GLB's embedded pictures, so in the app itself Three.js would draw garments
// untextured. The test lifts the policy so the comparison is of the renderers; the finding is in the report.
const page = await browser.newPage({ viewport: { width: 900, height: 1000 }, bypassCSP: true });
page.on('pageerror', (e) => console.log('page error:', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`console ${m.type()}: ${m.text().slice(0, 300)}`); });
// Three.js served from node_modules under /__three/ (same origin as the app, so it can read the models).
await page.route(/\/__three\//, (route) => {
  const rel = new URL(route.request().url()).pathname.replace('/__three/', '');
  // The loaders import the bare name 'three' (meant for an import map); point it at the served copy.
  const body = readFileSync(`${threeDir}${rel}`, 'utf8').replace(/from\s+(['"])three\1/g, "from '/__three/build/three.module.js'").replace(/from\s+(['"])three\/addons\//g, 'from $1/__three/examples/jsm/');
  route.fulfill({ body, contentType: 'text/javascript' });
});
// WebKit keeps a policy sent as a header even with bypassCSP: the test takes it off the page itself.
await page.route((url) => url.href.split('#')[0] === `${base}/`, async (route) => {
  const res = await route.fetch();
  const headers = { ...res.headers() };
  delete headers['content-security-policy'];
  route.fulfill({ response: res, headers });
});
await page.goto(`${base}#/library`, { waitUntil: 'load' });
await page.waitForFunction(() => window.Wardrobe3D, null, { timeout: 60000 });
await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.body.classList.remove('is-loading'); });

const sizes = {
  own: statSync('ui/wardrobe3d.js').size,
  three: statSync(`${threeDir}build/three.module.js`).size + statSync(`${threeDir}build/three.core.js`).size + statSync(`${threeDir}examples/jsm/loaders/GLTFLoader.js`).size + statSync(`${threeDir}examples/jsm/utils/BufferGeometryUtils.js`).size,
};
const result = await page.evaluate(async ({ MODELS }) => {
  const sleep = (ms) => new Promise((z) => setTimeout(z, ms));
  const W = window.Wardrobe3D;
  const stage = (id) => {
    const c = document.createElement('canvas');
    c.id = id;
    c.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:1000px;z-index:99999;background:#24202c';
    document.body.append(c);
    return c;
  };
  const sync = (gl) => { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const out = { webgl2: Boolean(document.createElement('canvas').getContext('webgl2')), own: { load: {} }, three: { load: {} } };

  // ---- the Wardrobe's own viewer ----
  {
    const c = stage('own');
    const v = W.createView(c, { interactive: false });
    v.shadow = false;
    const gl = c.getContext('webgl');
    v.target.focus = v.focus = 0.95; v.target.dist = v.dist = 4.2; v.target.yaw = v.yaw = 0; v.target.pitch = v.pitch = 0.02;
    const scene = [];
    for (const name of MODELS) {
      const t0 = performance.now();
      const parts = await W.loadGLB(`/wardrobe-assets/${name}.glb`, { who: 'compare' });
      for (const p of parts) scene.push({ ...p, born: 0 });
      v.scene = scene;
      await v.partsReady(parts);
      v.drawNow(); sync(gl);
      out.own.load[name] = Math.round(performance.now() - t0);
    }
    let t = performance.now();
    for (let k = 0; k < 120; k++) { v.yaw = v.target.yaw = k * 0.05; v.drawNow(); sync(gl); }
    out.own.frameMs = +((performance.now() - t) / 120).toFixed(2);
    out.own.gpuMB = v.stats().megabytes;
    v.yaw = v.target.yaw = 0; v.drawNow();
    out.own.picture = c.toDataURL('image/png');
    out.own.draws = scene.length;
    v.destroy(); c.remove();
  }

  // ---- Three.js ----
  {
    const t0 = performance.now();
    const THREE = await import('/__three/build/three.module.js');
    const { GLTFLoader } = await import('/__three/examples/jsm/loaders/GLTFLoader.js');
    out.three.importMs = Math.round(performance.now() - t0);
    out.three.version = THREE.REVISION;
    const c = stage('three');
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }); } catch (e) { out.three.error = String(e.message || e); c.remove(); return out; }
    renderer.setSize(800, 1000, false);
    renderer.setClearColor(0x24202c, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    // Lights set up like the Wardrobe's studio: a key light, a fill, sky and ground light.
    scene.add(new THREE.HemisphereLight(0x807888, 0x33263d, 1.6));
    const key = new THREE.DirectionalLight(0xfff2e0, 2.4); key.position.set(0.45, 0.75, 0.6); scene.add(key);
    const fill = new THREE.DirectionalLight(0x8c73bf, 0.6); fill.position.set(-0.7, 0.25, 0.4); scene.add(fill);
    const cam = new THREE.PerspectiveCamera(0.5 * 180 / Math.PI, 0.8, 0.1, 30);
    const place = (yaw) => { cam.position.set(Math.sin(yaw) * 4.2, 0.95 + Math.sin(0.02) * 4.2, Math.cos(yaw) * 4.2); cam.lookAt(0, 0.95, 0); };
    place(0);
    const loader = new GLTFLoader();
    for (const name of MODELS) {
      const t1 = performance.now();
      const gltf = await loader.loadAsync(`/wardrobe-assets/${name}.glb`);
      scene.add(gltf.scene);
      renderer.render(scene, cam); sync(renderer.getContext());
      out.three.load[name] = Math.round(performance.now() - t1);
    }
    const gl = renderer.getContext();
    let t = performance.now();
    for (let k = 0; k < 120; k++) { place(k * 0.05); renderer.render(scene, cam); sync(gl); }
    out.three.frameMs = +((performance.now() - t) / 120).toFixed(2);
    // Graphics memory: every geometry's arrays and every texture's pixels (with mipmaps).
    let bytes = 0;
    const seen = new Set();
    scene.traverse((o) => {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); for (const a of Object.values(o.geometry.attributes)) bytes += a.array.byteLength; if (o.geometry.index) bytes += o.geometry.index.array.byteLength; }
      for (const m of [].concat(o.material || [])) for (const tex of Object.values(m)) {
        if (!tex?.isTexture || seen.has(tex.source || tex)) continue;
        seen.add(tex.source || tex);
        const img = tex.source?.data || tex.image;
        if (img?.width) bytes += img.width * img.height * 4 * (tex.generateMipmaps ? 1.34 : 1);
      }
    });
    out.three.gpuMB = Math.round(bytes / 1048576 * 10) / 10;
    out.three.draws = renderer.info.render.calls;
    out.three.programs = renderer.info.programs?.length;
    place(0); renderer.render(scene, cam);
    out.three.picture = c.toDataURL('image/png');
    renderer.dispose(); c.remove();
  }
  return out;
}, { MODELS });
for (const k of ['own', 'three']) if (result[k].picture) { writeFileSync(`${out}/${engine}-${k}.png`, Buffer.from(result[k].picture.split(',')[1], 'base64')); delete result[k].picture; }
result.engine = engine;
result.scriptBytes = sizes;
writeFileSync(`${out}/${engine}.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result));
await browser.close();
process.exit(0);

// Visible clipping and contact sheets for the Wardrobe's garments, drawn by the Wardrobe's own viewer.
//
//   gta6-hq --serve --port 4664 &
//   node scripts/wardrobe_fit.mjs http://127.0.0.1:4664 <out folder> [webkit|chromium]
//
// For every stand-in garment part, on each character, worn over the character's default outfit:
//   * Clipping, measured on the picture rather than on the geometry. Three pictures are drawn with
//     each pixel's distance from the camera: the garment alone (its outside only, so its inside seen
//     through a neckline does not count), the body as the Wardrobe draws it, and the garments worn
//     under it. A pixel of the garment's outline where the body, or a lower layer, lies 2 mm to 4 cm
//     in front of the cloth is something breaking through it (further in front is something passing
//     in front, as an arm passes a vest). Measured from the front, the side and the back, standing still and with the
//     arms raised (the "Arms up" motion at its highest), so a sleeve that tears open as the arm moves
//     is caught too.
//   * Layer pairs: each jacket over three tops, each top over its bottoms, measured the same way.
//   * Contact sheets: the garment on the figure, lit as in the Wardrobe, front, side and back.
// Writes <out>/fit.json, <out>/sheet-<who>-<view>.jpg; scripts/wardrobe_fit_report.py turns the
// JSON into docs/wardrobe/WARDROBE-COMPATIBILITY-REPORT.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import { webkit, chromium } from 'playwright';

const [base, out = 'fit', engine = 'webkit'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await (engine === 'chromium' ? chromium : webkit).launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto(`${base}#/outfits`, { waitUntil: 'load' });
await page.waitForFunction(() => document.getElementById('outfits-studio')?.wardrobe && window.Wardrobe3D, null, { timeout: 60000 });
await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });

const result = { engine, at: new Date().toISOString(), characters: {} };
for (const who of ['jason', 'lucia']) {
  const started = Date.now();
  const r = await page.evaluate(async (who) => {
    const sleep = (ms) => new Promise((z) => setTimeout(z, ms));
    const W = window.Wardrobe3D, w = document.getElementById('outfits-studio').wardrobe;
    const m = await W.loadManifest(who);
    // A measuring viewer of its own, off screen, 200 x 320.
    const c = document.createElement('canvas');
    c.style.cssText = 'position:fixed;left:-600px;top:0;width:200px;height:320px;pointer-events:none';
    document.body.append(c);
    const v = W.createView(c, { interactive: false });
    v.shadow = false;
    v.rig(m.skeleton.bones);
    v.target.focus = v.focus = m.height * 0.5; v.target.dist = v.dist = m.height * 2.55; v.target.pitch = v.pitch = 0.02;
    // What is worn under what: only a garment from a lower layer showing on a higher one is a fault
    // (a jacket in front of a shirt is meant to hide it).
    const RANK = { base: 0, bottom: 1, top: 2, outer: 3 };
    const under = (slot, tested) => slot in RANK && tested in RANK && RANK[slot] < RANK[tested];
    const VIEWS = { front: 0, side: Math.PI / 2, back: Math.PI };
    const POSES = { still: null, armsUp: 2.244 };
    const setPose = (t) => { if (t === null) v.move(null); else { v.move('reach'); v.motionStart = performance.now() - t * 1000; } };
    const setView = (yaw) => { v.yaw = v.target.yaw = yaw; };
    const defaults = structuredClone(window.WARDROBE.defaults[who]); // the catalogue's own outfit, not a saved one
    // Every garment part this character can wear, once, through the first item that uses it.
    const byPart = new Map();
    for (const it of window.WARDROBE.items) {
      if (!it.part || !m.parts[it.part] || (it.who && it.who !== 'both' && it.who !== who)) continue;
      if (!byPart.has(it.part)) byPart.set(it.part, it);
    }
    // Waits for every piece's skin and picture, so nothing is measured half-loaded.
    const ready = async (parts) => {
      await v.partsReady(parts);
      for (let k = 0; k < 60 && parts.some((p) => p.mesh.p.length > 300 && !p.mesh.skin && !p.bone); k++) await sleep(50);
    };
    const count = (px, test) => { let n = 0; for (let k = 0; k < px.data.length; k += 4) if (test(px.data, k)) n++; return n; };
    async function measure(look, slot) {
      const parts = await w.scene(who, look);
      await ready(parts);
      const tested = parts.filter((p) => p.slot === slot);
      const rows = {};
      for (const [pose, t] of Object.entries(POSES)) {
        setPose(t);
        for (const [view, yaw] of Object.entries(VIEWS)) {
          setView(yaw);
          // Three distance pictures: the garment's outside, the body as drawn, and the layers worn under it.
          const depthOf = (list, frontOnly) => { v.scene = list.map((p) => ({ ...p, depth: true, frontOnly, born: 0 })); return v.pixels(); };
          const own = depthOf(tested, true);
          const body = depthOf(parts.filter((p) => p.slot === 'body'), false);
          const lower = depthOf(parts.filter((p) => under(p.slot, slot)), false);
          const metres = (px, k) => (px.data[k] / 255 + px.data[k + 1] / 65025 + px.data[k + 2] / 16581375) * 10;
          // Breaking through: in front of the garment's outside by more than 2 mm, but by less than
          // 4 cm (further in front is something passing in front of it, as an arm passes a vest).
          const through = (px, k, g) => px.data[k + 3] > 128 && (() => { const d = metres(px, k); return d < g - 0.002 && d > g - 0.04; })();
          let outline = 0, skin = 0, layer = 0;
          for (let k = 0; k < own.data.length; k += 4) {
            if (own.data[k + 3] < 128) continue;
            outline++;
            const g = metres(own, k);
            if (through(body, k, g)) skin++; else if (through(lower, k, g)) layer++;
          }
          rows[`${pose}-${view}`] = { outline, skin, layer };
        }
      }
      setPose(null);
      return rows;
    }
    // Contact sheets: one tile per part and view, lit.
    const TILE = [200, 320], COLS = 12;
    const sheets = {};
    const tiles = { front: [], side: [], back: [] };
    async function photograph(look, label, box) {
      const parts = await w.scene(who, look);
      await ready(parts);
      v.scene = parts.map((p) => ({ ...p, born: 0 }));
      // Framed on the garment (its box, with room round it), not the whole figure.
      const keep = { focus: v.focus, dist: v.dist };
      if (box) {
        const size = Math.max(box[1][1] - box[0][1], (box[1][0] - box[0][0]) * 1.6, 0.25) * 1.35;
        v.focus = v.target.focus = (box[0][1] + box[1][1]) / 2;
        v.dist = v.target.dist = size / (2 * Math.tan(0.25));
      }
      for (const [view, yaw] of Object.entries(VIEWS)) {
        setView(yaw);
        v.drawNow();
        const img = new Image(); img.src = c.toDataURL('image/png'); await img.decode();
        tiles[view].push([img, label]);
      }
      Object.assign(v, keep); Object.assign(v.target, keep);
    }
    const garments = {};
    for (const [part, it] of byPart) {
      if (['eyes', 'lashes', 'brows', 'base-top', 'base-bottom'].includes(part)) continue;
      const look = { ...defaults, [it.slot]: [it.id, 0] };
      garments[part] = { item: it.id, slot: it.slot, rows: await measure(look, it.slot) };
      await photograph(look, part, m.parts[part].box);
    }
    // Layer pairs: each jacket over three tops; each top over the bottoms it is tucked into.
    const pick = (slot, ids) => ids.map((id) => window.WARDROBE.items.find((x) => x.id === id || x.part === id)).filter((x) => x && x.slot === slot && (x.who === 'both' || !x.who || x.who === who));
    const tops = pick('top', who === 'jason' ? ['tee-crew', 'shirt-button', 'sweater-knit'] : ['tank-fitted', 'blouse-office', 'sweater-knit']);
    const pairs = {};
    for (const [part, it] of byPart) {
      if (it.slot !== 'outer') continue;
      for (const top of tops) pairs[`${part} over ${top.part}`] = (await measure({ ...defaults, top: [top.id, 0], outer: [it.id, 0] }, 'outer'));
    }
    for (const [view, list] of Object.entries(tiles)) {
      const s = document.createElement('canvas');
      const rows = Math.ceil(list.length / COLS);
      s.width = COLS * TILE[0]; s.height = rows * (TILE[1] + 18);
      const g = s.getContext('2d');
      g.fillStyle = '#26222e'; g.fillRect(0, 0, s.width, s.height);
      g.font = '12px sans-serif'; g.fillStyle = '#e8e4ee'; g.textAlign = 'center';
      list.forEach(([img, label], k) => {
        const x = (k % COLS) * TILE[0], y = Math.floor(k / COLS) * (TILE[1] + 18);
        g.drawImage(img, x, y, TILE[0], TILE[1]);
        g.fillText(label, x + TILE[0] / 2, y + TILE[1] + 13);
      });
      sheets[view] = s.toDataURL('image/jpeg', 0.78);
    }
    v.destroy(); c.remove();
    return { garments, pairs, sheets, skinning: v.skinning };
  }, who);
  for (const [view, url] of Object.entries(r.sheets)) writeFileSync(`${out}/sheet-${who}-${view}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  delete r.sheets;
  result.characters[who] = r;
  console.log(`${who}: ${Object.keys(r.garments).length} garments, ${Object.keys(r.pairs).length} layer pairs, ${Math.round((Date.now() - started) / 1000)} s`);
}
writeFileSync(`${out}/fit.json`, JSON.stringify(result));
await browser.close();
process.exit(0);

// GTA 6 HQ: the Wardrobe, at the top of the Outfits page (#/outfits).
//
// Dress Jason or Lucia one piece at a time on a 3D figure, and keep the looks you make. Each
// character has their own current look, saved outfits and collections, kept with the reader's
// saved data (the 'wardrobe' part of /api/userdata), so they outlast restarts and updates, and
// Jason's never touch Lucia's.
//
// Picking an item tries it on at once; Keep (or Enter) adds it to the look, Put back (or Esc)
// returns what was worn before. Rules keep the figure whole: one item per slot, pieces made for
// one character are refused for the other, and pieces that would sit in the same place (gloves
// over a watch) take each other off, saying so.
//
// The figure and clothes are drawn by ui/wardrobe3d.js; the catalogue is ui/wardrobe-items.js.
// The "Statue" view shows a fan sculpt of each character (ui/models): it cannot be re-dressed,
// and the page says so rather than pretending.
(function () {
  const W3 = () => window.Wardrobe3D;
  const CAT = () => window.WARDROBE;
  const WHO = { jason: 'Jason Duval', lucia: 'Lucia Caminos' };
  const PART = 'wardrobe';
  // Pieces that sit in the same place on the body: wearing one takes the other off.
  const CLASH = [['hands', 'watch', 'Gloves cover the wrist, so the watch comes off.']];
  const MAX_OUTFITS = 60;
  /** Where an item comes from, as its card says it. */
  const KIND = {
    game: ['In the game', 'Named in the released game, read from its menus, stores or collectible lists by the source shown'],
    reported: ['Reported, unverified', 'Named in a published outfit guide, but not from a capture of the game’s menus'],
    hq: ['Wardrobe piece', 'A 3D garment from MakeHuman’s open clothing, offered as it is: not from the game'],
  };
  const kind = (it) => (it.source === 'game' ? (it.confidence === 'confirmed' ? 'game' : 'reported') : 'hq');

  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rgb = (hex) => { const n = parseInt(String(hex || '#888888').slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((c) => c ** 2.2 * 1.0); };
  const darker = (c, f = 0.7) => c.map((x) => x * f);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const item = (id) => CAT().items.find((it) => it.id === id) || null;

  // ---------- saved data ----------
  /** { jason: { look, outfits, collections, active }, lucia: {...} }, always whole. */
  function loadAll() {
    const saved = (typeof UserStore !== 'undefined' && UserStore.get(PART, null)) || {};
    const out = {};
    for (const who of Object.keys(WHO)) {
      const s = saved[who] || {};
      out[who] = {
        look: clean(who, s.look) || structuredClone(CAT().defaults[who]),
        outfits: (Array.isArray(s.outfits) ? s.outfits : []).filter((o) => o && o.id && o.look).map((o) => ({ ...o, look: clean(who, o.look) || {} })).slice(0, MAX_OUTFITS),
        collections: (Array.isArray(s.collections) ? s.collections : []).filter((c) => typeof c === 'string').slice(0, 30),
        active: typeof s.active === 'string' ? s.active : null,
      };
    }
    return out;
  }
  /** A look with anything unknown, misplaced or meant for the other character taken out. */
  function clean(who, look) {
    if (!look || typeof look !== 'object') return null;
    const out = {};
    for (const [slot, pick] of Object.entries(look)) {
      const it = Array.isArray(pick) && item(pick[0]);
      if (!it || it.slot !== slot || (it.who !== 'both' && it.who !== who)) continue;
      out[slot] = [it.id, Math.min(Math.max(Number(pick[1]) || 0, 0), it.variants.length - 1)];
    }
    return out;
  }

  // ---------- where to buy it ----------
  // The game's own icons: pocket cash beside a price, and each store's map icon beside its name.
  const CASH_ICON = '/images/ui/hud/pocket-cash.png';
  const SELLS = [[/sportswear/i, 'map-sportswear'], [/formal/i, 'map-formal'], [/thrift/i, 'map-thrift'], [/souvenir|swimwear/i, 'map-souvenir-swimwear'], [/casual|street/i, 'map-casual-street']];
  let storeIndex = null;
  /** The encyclopedia's stores, longest name first, each with the icon the game's map gives its kind. */
  function stores() {
    if (storeIndex) return storeIndex;
    const list = (typeof state !== 'undefined' && state.wiki?.businesses) || [];
    storeIndex = list.map((e) => {
      const type = String(e.facts?.type || '').toLowerCase();
      let icon = null;
      if (/footwear/.test(type)) icon = 'map-footwear';
      else if (/salon|barber/.test(type)) icon = 'barber';
      else if (/jewel/.test(type)) icon = 'map-high-end-jewelry-store';
      else if (/tattoo/.test(type)) icon = 'map-tattoos';
      else if (/cloth/.test(type)) icon = (SELLS.find(([re]) => re.test(e.summary || '')) || [null, 'clothing-store'])[1];
      return icon && { name: e.name, slug: e.slug, icon };
    }).filter(Boolean).sort((a, b) => b.name.length - a.name.length);
    return storeIndex;
  }
  /** The stores a "store" note names (it may name two: "Nola / Ferruccio Tucci"), in its order. */
  function storesIn(text) {
    let rest = String(text || '');
    const found = [];
    for (const st of stores()) {
      const at = rest.toLowerCase().indexOf(st.name.toLowerCase());
      if (at < 0) continue;
      found.push([at, st]);
      rest = rest.slice(0, at) + ' '.repeat(st.name.length) + rest.slice(at + st.name.length);
    }
    return found.sort((a, b) => a[0] - b[0]).map(([, st]) => st);
  }
  /** A card's "where": store chips with the game's icons, or the note as written, and the price. */
  function buyLine(it) {
    if (!it.store && !it.price) return '';
    const named = storesIn(it.store);
    const where = named.length
      ? named.map((st) => `<a class="wd-store" href="${typeof entryLink === 'function' ? entryLink('businesses', st.slug) : '#/outfits'}" translate="no"><img src="/images/ui/hud/${st.icon}.png" alt="">${esc(st.name)}</a>`).join('')
      : (it.store ? `<span class="wd-store is-note" translate="no">${esc(it.store)}</span>` : '');
    const price = it.price ? `<span class="wd-price" title="Price in the game"><img src="${CASH_ICON}" alt="Price">${esc(String(it.price).replace(/^\$?/, '$'))}</span>` : '';
    return `<div class="wd-buy">${price}${where}</div>`;
  }

  // ---------- building the figure ----------
  // The bodies and clothes are MakeHuman's open models fitted to Jason's and Lucia's builds
  // (ui/models/wardrobe, scripts/make_wardrobe_models.py). Each item names its 3D `part`; the body
  // under a worn part is hidden where the part covers it. Small metal pieces (a watch, a chain,
  // earrings, a belt buckle) have no model of their own: they are drawn here, sized to the body.
  const TEX = (file) => `${W3().MODEL_DIR}/tex/${file}`;
  // Always worn underneath, so taking everything off never leaves the figure undressed.
  const BASE = { top: 'base-top', bottom: 'base-bottom' };
  // How far each slot is pushed out over the body, in metres (see scene()).
  const LAYER = { bottom: 0.002, top: 0.0075, outer: 0.014, shoes: 0.001, hands: 0.003, glasses: 0.002, hat: 0.004 };
  const memo = new Map();
  const once = (key, make) => { if (!memo.has(key)) memo.set(key, Promise.resolve().then(make)); return memo.get(key); };
  const manifest = (who) => W3().loadManifest(who);
  const partMesh = (who, id) => manifest(who).then((m) => (m.parts[id] ? W3().loadPart(who, m.parts[id].mesh) : null));

  /** The body's half-width and half-depth at a height, from its own points (arms left out). */
  function section(mesh, y, band = 0.012, reach = 0.24) {
    let xs = 0, zlo = Infinity, zhi = -Infinity, n = 0, zsum = 0;
    for (let k = 0; k < mesh.p.length; k += 3) {
      const py = mesh.p[k + 1];
      if (Math.abs(py - y) > band) continue;
      const px = Math.abs(mesh.p[k]);
      if (px > reach) continue;
      xs = Math.max(xs, px); zlo = Math.min(zlo, mesh.p[k + 2]); zhi = Math.max(zhi, mesh.p[k + 2]); zsum += mesh.p[k + 2]; n++;
    }
    return n ? { rx: xs, rz: (zhi - zlo) / 2, cz: (zhi + zlo) / 2 } : { rx: 0.15, rz: 0.1, cz: 0 };
  }
  /** How far from the neck's axis a mesh reaches at height y, in direction (dx, dz) (within a narrow wedge). */
  function reachAt(mesh, y, dx, dz, cz, limit = 0.2) {
    let best = 0;
    for (let k = 0; k < mesh.p.length; k += 3) {
      if (Math.abs(mesh.p[k + 1] - y) > 0.02) continue;
      const x = mesh.p[k], z = mesh.p[k + 2] - cz;
      const along = x * dx + z * dz;
      if (along <= 0) continue;
      const across = Math.abs(x * dz - z * dx);
      if (across > 0.022 || along > limit) continue;
      if (along > best) best = along;
    }
    return best;
  }
  /** A round cord along a closed path of points. */
  function cord(path, r) {
    const p = [], i = [], seg = 6, n = path.length;
    for (let k = 0; k < n; k++) {
      const a = path[k], b = path[(k + 1) % n], prev = path[(k - 1 + n) % n];
      let t = [b[0] - prev[0], b[1] - prev[1], b[2] - prev[2]];
      const tl = Math.hypot(...t) || 1; t = t.map((x) => x / tl);
      let u = [t[1] * 0 - t[2] * 1, t[2] * 0 - t[0] * 0, t[0] * 1 - t[1] * 0];
      const ul = Math.hypot(...u) || 1; u = u.map((x) => x / ul);
      const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      for (let j = 0; j < seg; j++) {
        const ang = (j / seg) * Math.PI * 2, c = Math.cos(ang) * r, s2 = Math.sin(ang) * r;
        p.push(a[0] + u[0] * c + v[0] * s2, a[1] + u[1] * c + v[1] * s2, a[2] + u[2] * c + v[2] * s2);
      }
    }
    for (let k = 0; k < n; k++) for (let j = 0; j < seg; j++) {
      const a = k * seg + j, b = k * seg + ((j + 1) % seg), c = ((k + 1) % n) * seg + j, d = ((k + 1) % n) * seg + ((j + 1) % seg);
      i.push(a, c, b, b, c, d);
    }
    return { p, i };
  }
  /** Where a belt sits: on the waistband of the bottoms worn, or at the hips. */
  const beltY = (m, under) => (under ? under.hi[1] - 0.022 : m.joints.pelvis[1] + 0.06 * (m.height / 1.8));
  /** Accessories drawn in code, as { role: mesh } (roles take the variant's colours). */
  function accessory(kind, m, body, under) {
    const W = W3(), J = m.joints;
    const fin = (mesh) => W.finish(mesh);
    if (kind === 'watch') {
      const hand = J['l-hand'], elbow = J['l-elbow'];
      const d = [hand[0] - elbow[0], hand[1] - elbow[1], hand[2] - elbow[2]];
      const len = Math.hypot(...d); const dir = d.map((x) => x / len);
      const at = hand.map((x, k) => x - dir[k] * 0.045);
      const u = [dir[1], -dir[0], 0].map((x) => x / Math.hypot(dir[1], dir[0]));
      const v = [dir[1] * u[2] - dir[2] * u[1], dir[2] * u[0] - dir[0] * u[2], dir[0] * u[1] - dir[1] * u[0]];
      const r = 0.031 * (m.height / 1.8);
      return { main: fin(W.torus(at, u, v, r, r * 0.86, 0.0065, 22, 6)), metal: fin(W.ellipsoid(at.map((x, k) => x + v[k] * r * 0.95 + u[k] * 0), [0.016, 0.016, 0.006], 12, 6)) };
    }
    if (kind === 'necklace') {
      // A chain that lies on the skin at the back of the neck and dips to the chest at the front,
      // always just outside the body or the top worn there, whichever is further out.
      const k = m.height / 1.8;
      const yb = J.neck[1] - 0.012 * k, dip = 0.1 * k;
      const meshes = [body, under].filter(Boolean);
      const path = [];
      for (let s = 0; s < 72; s++) {
        const a = (s / 72) * Math.PI * 2;
        const dx = Math.sin(a), dz = Math.cos(a);
        const y = yb - dip * Math.max(dz, 0) ** 1.6;
        let r = 0.04 * k;
        for (const mesh of meshes) r = Math.max(r, reachAt(mesh, y, dx, dz, J.neck[2], 0.1 * k));
        path.push([dx * (r + 0.006), y, J.neck[2] + dz * (r + 0.006)]);
      }
      const front = path[0];
      const pend = W.ellipsoid([front[0], front[1] - 0.014, front[2] + 0.004], [0.009, 0.012, 0.004], 10, 6);
      return { metal: fin(W.merge(cord(path, 0.0026), pend)) };
    }
    if (kind === 'earrings') {
      const ey = (J['l-eye'][1] + J['r-eye'][1]) / 2 - 0.045 * (m.height / 1.8);
      const sec = section(body, ey, 0.01, 0.12);
      const z = J.head[2] - 0.015;
      const hoop = (side) => W.torus([side * (sec.rx + 0.004), ey - 0.018, z], [0, 1, 0], [0, 0, 1], 0.012, 0.012, 0.0022, 16, 6);
      return { metal: fin(W.merge(hoop(1), hoop(-1))) };
    }
    if (kind === 'belt') {
      const y = beltY(m, under);
      const sec = section(under || body, y, 0.015, 0.22);
      const buckle = W.box([0, y, sec.cz + sec.rz + 0.01], [0.022, 0.018, 0.004]);
      return { main: fin(beltBand(W, y, sec)), metal: fin(buckle) };
    }
    return {};
  }
  function beltBand(W, y, sec) {
    // The belt's width as a short open tube round the waist.
    const rings = [];
    for (const dy of [-0.017, 0.017]) {
      const ring = [];
      for (let k = 0; k <= 36; k++) {
        const a = (k / 36) * Math.PI * 2;
        ring.push([Math.cos(a) * (sec.rx + 0.01), y + dy, sec.cz + Math.sin(a) * (sec.rz + 0.01)]);
      }
      rings.push(ring);
    }
    const p = [], i = [];
    for (const ring of rings) for (const q of ring) p.push(...q);
    for (let k = 0; k < 36; k++) { const a = k, b = k + 1, c = k + 37, d = k + 38; i.push(a, c, b, b, c, d); }
    return { p, i };
  }
  const variantOf = (it, v) => it.variants[v] || it.variants[0];
  /** How a part is coloured: its own picture, or the picture's light and shade in the variant's colour. */
  async function paint(it, v, entry) {
    const vv = variantOf(it, v);
    const out = { shine: /leather|satin|latex|vinyl|patent/i.test(`${it.name} ${vv.name}`) ? 0.35 : 0.08 };
    if (entry.tex) {
      out.tex = TEX(entry.tex);
      if (vv.main) { out.texMode = 2; out.color = rgb(vv.main); out.lum = await W3().pictureLum(out.tex); }
      else { out.texMode = 1; out.color = [1, 1, 1]; }
    } else out.color = vv.main ? rgb(vv.main) : entry.color;
    if (entry.alpha) out.cut = 0.45;
    return out;
  }
  /** Which parts a look puts on the body, by slot: worn items, then the base layers for empty slots. */
  function wornParts(look) {
    const out = [];
    for (const [slot] of CAT().slots) {
      const pick = look[slot];
      const it = pick && item(pick[0]);
      if (it) out.push({ slot, it, v: pick[1] });
    }
    return out;
  }
  /** The scene for a look: the body with what is covered hidden, the face, then each piece. */
  async function scene(who, look, born = {}) {
    const W = W3();
    const m = await manifest(who);
    const body = await W.loadPart(who, m.body.mesh);
    const worn = wornParts(look);
    const parts = [];
    const covers = [];
    const has = (slot) => worn.some((w) => w.slot === slot);
    // Base layers for empty slots (a vest top and shorts; never left undressed).
    const base = [];
    if (!has('top') && !has('outer')) base.push(BASE.top);
    if (!has('bottom')) base.push(BASE.bottom);
    for (const id of base) {
      const entry = m.parts[`${id}-${who}`] || m.parts[id];
      if (!entry) continue;
      parts.push({ mesh: await W.loadPart(who, entry.mesh), tex: entry.tex ? TEX(entry.tex) : null, texMode: 2, color: rgb('#2b2930'), lum: entry.tex ? await W.pictureLum(TEX(entry.tex)) : 0.5, shine: 0.06, slot: 'base' });
      if (entry.hide) covers.push(entry.hide);
    }
    let bottomMesh = null, topMesh = null;
    for (const { slot, it, v } of worn) {
      const t = born[slot] ? performance.now() : 0;
      if (it.acc) continue;
      const entry = m.parts[it.part];
      if (!entry) continue;
      const mesh = await W.loadPart(who, entry.mesh);
      if (slot === 'bottom') bottomMesh = mesh;
      if (slot === 'top') topMesh = mesh;
      // A hat sits over the hair: the hair is drawn, the hat's own shape covers its top.
      // Layers: each sits a little further out than what it is worn over (bottoms, then a top over
      // their waistband, then a jacket over the top), so the one beneath never shows through.
      // Boots that reach up the leg go over the trousers (tucked in), not under them.
      const puff = slot === 'shoes' && entry.box && entry.box[1][1] > 0.2 ? 0.006 : (LAYER[slot] || 0);
      parts.push({ mesh, ...(await paint(it, v, entry)), puff, slot, born: t });
      if (entry.hide && slot !== 'hair') covers.push(entry.hide);
    }
    for (const { slot, it, v } of worn) {
      if (!it.acc) continue;
      const t = born[slot] ? performance.now() : 0;
      const under = it.acc === 'belt' ? bottomMesh : it.acc === 'necklace' ? topMesh : null;
      const pieces = await once(`acc:${who}:${it.acc}:${under ? (it.acc === 'belt' ? look.bottom?.[0] : look.top?.[0]) : ''}`, () => accessory(it.acc, m, body, under));
      const vv = variantOf(it, v);
      for (const [role, mesh] of Object.entries(pieces)) {
        parts.push({ mesh, color: rgb(role === 'metal' ? (vv.metal || vv.main) : vv.main), shine: role === 'metal' ? 0.9 : 0.2, slot, born: t });
      }
    }
    // A top is tucked into the bottoms: cut off just below their waistband, so its hem never breaks
    // through the waistband in patches. (Jackets and coats hang over, as they should.)
    const bottomPick = look.bottom && item(look.bottom[0]);
    const bottomEntry = bottomPick && m.parts[bottomPick.part];
    if (bottomEntry?.box) for (const p of parts) if (p.slot === 'top') p.clipLow = bottomEntry.box[1][1] - (look.belt ? 0.011 : 0.025);
    // Under a hat the hair is cut off at the hat's lower edge, so none of it shows through the crown.
    const hatPick = look.hat && item(look.hat[0]);
    const hatEntry = hatPick && hatPick.part && m.parts[hatPick.part];
    if (hatEntry?.box && !hatPick.keepHair) for (const p of parts) if (p.slot === 'hair') p.clip = hatEntry.box[0][1] + 0.02;
    // The body, less what the clothes cover, and the face's own small parts.
    const key = `${who}:${covers.map((c) => c.length + ':' + c[0]).join('|')}`;
    const indices = covers.length ? W.bodyIndices(body, covers, key) : null;
    parts.unshift({ mesh: body, indices, tex: TEX(m.body.tex), texMode: 1, color: m.body.tint, shine: 0.12, slot: 'body' });
    for (const id of ['eyes', 'brows', 'lashes']) {
      const entry = m.parts[id];
      if (!entry) continue;
      parts.splice(1, 0, { mesh: await W.loadPart(who, entry.mesh), tex: entry.tex ? TEX(entry.tex) : null, texMode: 1, color: [1, 1, 1], cut: entry.alpha && id !== 'eyes' ? 0.45 : 0, shine: id === 'eyes' ? 0.6 : 0.05, slot: 'face' });
    }
    return parts;
  }
  /** A card's picture: the piece on its own, drawn once per character and colour. */
  async function thumb(it, v, who) {
    const W = W3();
    const m = await manifest(who);
    const key = `${who}:${it.id}:${v}`;
    if (it.acc) {
      const body = await W.loadPart(who, m.body.mesh);
      const pieces = await once(`acc:${who}:${it.acc}:`, () => accessory(it.acc, m, body, null));
      const vv = variantOf(it, v);
      return W.thumbnail(key, Object.entries(pieces).map(([role, mesh]) => ({ mesh, color: rgb(role === 'metal' ? (vv.metal || vv.main) : vv.main), shine: role === 'metal' ? 0.9 : 0.2 })));
    }
    const entry = m.parts[it.part];
    if (!entry) return '';
    const mesh = await W.loadPart(who, entry.mesh);
    return W.thumbnail(key, [{ mesh, ...(await paint(it, v, entry)) }]);
  }

  // ---------- the page ----------
  function mount(root) {
    if (!W3() || !CAT()) { root.innerHTML = ''; return; }
    const all = loadAll();
    const st = {
      who: (typeof prefs !== 'undefined' && prefs.get('wardrobe-who') === 'lucia') ? 'lucia' : 'jason',
      group: 'upper', cat: 'tees', trial: null, mode: 'build', note: '', editing: null, confirm: null, filter: 'all',
    };
    const me = () => all[st.who];
    let saveTimer = 0;
    const persist = () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { if (typeof UserStore !== 'undefined') UserStore.set(PART, structuredClone(all)); }, 250);
    };
    /** The look as shown: the kept look with the piece being tried on, if any. */
    const shown = () => {
      const look = { ...me().look };
      if (st.trial) {
        if (st.trial.v === null) delete look[st.trial.slot]; else look[st.trial.slot] = [st.trial.id, st.trial.v];
        for (const s of st.trial.off || []) delete look[s];
      }
      return look;
    };

    root.innerHTML = `<div class="wd" data-who="${st.who}">
      <header class="wd-head">
        <div><span class="kicker">Wardrobe</span><h2>Dress Jason and Lucia</h2>
          <p>Build a look one piece at a time on a 3D figure, then save it. Each of them keeps their own wardrobe.</p></div>
        <div class="wd-who" role="tablist" aria-label="Character">${Object.entries(WHO).map(([k, name]) => `<button type="button" role="tab" data-who="${k}" aria-selected="${k === st.who}">
          <img src="/images/characters/${k === 'jason' ? 'jason-duval' : 'lucia-caminos'}.jpg" alt=""><span>${name.split(' ')[0]}</span></button>`).join('')}</div>
      </header>
      <div class="wd-body">
        <nav class="wd-cats" aria-label="Clothing categories"></nav>
        <div class="wd-stage">
          <canvas class="wd-canvas" tabindex="0" aria-label="The figure. Drag or use the arrow keys to turn it, scroll or press + and - to zoom."></canvas>
          <div class="wd-stage-top">
            <div class="wd-modes" role="group" aria-label="View">
              <button type="button" data-mode="build" aria-pressed="true">Wardrobe</button>
              <button type="button" data-mode="statue" aria-pressed="false">Statue</button>
            </div>
            <div class="wd-cams" role="group" aria-label="Camera">${['front', 'left', 'back', 'right'].map((v) => `<button type="button" data-look="${v}">${v === 'left' || v === 'right' ? `Side ${v === 'left' ? 'L' : 'R'}` : v[0].toUpperCase() + v.slice(1)}</button>`).join('')}
              <button type="button" data-zoom="0.85" aria-label="Zoom in">+</button><button type="button" data-zoom="1.18" aria-label="Zoom out">−</button>
              <button type="button" data-look="reset">Reset camera</button></div>
          </div>
          <p class="wd-nogl" hidden>This window cannot draw 3D (WebGL is switched off or not available), so the figure cannot be shown. Everything else here still works, and your looks are saved.</p>
          <div class="wd-trial" hidden></div>
          <p class="wd-statue-note" hidden></p>
          <p class="wd-note" role="status" aria-live="polite"></p>
        </div>
        <aside class="wd-items" aria-label="Items"></aside>
      </div>
      <div class="wd-foot">
        <div class="wd-equipped" aria-label="Worn now"></div>
        <div class="wd-outfits"></div>
      </div>
      <ul class="wd-about muted">
        <li>In the game: named in the released game, read from its menus or shops by the source shown. Reported, unverified: named with a price in a published guide that shows no capture of the game. Wardrobe piece: a 3D garment offered as it is, not from the game.</li>
        <li>Bodies and clothes are MakeHuman's open models (CC0 and CC-BY), fitted to Jason's and Lucia's builds: realistic stand-ins, not the game's characters. Items from the game are worn on the nearest garment, in the colour their source gives. The statues are fan sculpts by PAECM (CC BY-SA).</li>
      </ul>
    </div>`;
    const $ = (sel) => root.querySelector(sel);
    const canvas = $('.wd-canvas');
    const view = W3().createView(canvas);
    window.wardrobeView = view; // read by the page tests
    if (!view.ok) $('.wd-nogl').hidden = false;
    if (typeof onLeave === 'function') onLeave(() => { view.destroy(); clearTimeout(saveTimer); if (typeof UserStore !== 'undefined') UserStore.set(PART, structuredClone(all)); window.wardrobeView = null; });

    const note = (text, name = '') => { st.note = name ? `${text} ${name}` : text; $('.wd-note').innerHTML = text ? `<span>${esc(text)}</span>${name ? ` <b translate="no">${esc(name)}</b>` : ''}` : ''; };
    let lastShown = {}, drawing = 0;
    /** Dress the figure in what is shown. Models load as needed; a newer call wins over an older one. */
    async function draw() {
      if (st.mode === 'statue') return;
      const look = shown();
      const born = {};
      for (const [slot] of CAT().slots) if (JSON.stringify(look[slot] || null) !== JSON.stringify(lastShown[slot] || null)) born[slot] = true;
      lastShown = look;
      root.querySelector('.wd').dataset.worn = Object.keys(look).sort().join(' ');
      const ticket = ++drawing;
      root.querySelector('.wd').classList.add('is-loading');
      try {
        const parts = await scene(st.who, look, born);
        if (ticket !== drawing || st.mode === 'statue') return;
        view.set(parts);
        root.querySelector('.wd').dataset.drawn = Object.keys(look).sort().join(' ');
      } catch (err) {
        if (ticket === drawing) note('The 3D figure could not be loaded.');
        console.warn('wardrobe:', err);
      } finally {
        if (ticket === drawing) root.querySelector('.wd').classList.remove('is-loading');
      }
    }
    async function showStatue() {
      const tall = (await W3().loadManifest(st.who)).height;
      $('.wd-statue-note').hidden = false;
      $('.wd-statue-note').textContent = 'Loading the statue…';
      try {
        const mesh = await W3().loadStatue(st.who, tall);
        if (st.mode !== 'statue') return;
        view.set([{ mesh, color: [0.62, 0.6, 0.66], shine: 0.25 }]);
        $('.wd-statue-note').textContent = `A fan sculpt of ${WHO[st.who]} by PAECM (Thingiverse, CC BY-SA), simplified for this page. Its clothes are part of the sculpture, so it cannot be dressed: use Wardrobe for that.`;
      } catch {
        $('.wd-statue-note').textContent = 'The statue could not be loaded.';
      }
    }

    // ----- the left column: groups and categories -----
    function drawCats() {
      const counts = (cat) => CAT().items.filter((it) => it.cat === cat && (it.who === 'both' || it.who === st.who)).length;
      $('.wd-cats').innerHTML = CAT().groups.map(([g, label, cats]) => `<div class="wd-group${g === st.group ? ' is-open' : ''}">
          <h3>${esc(label)}</h3>
          <ul>${cats.map(([c, name]) => `<li><button type="button" data-cat="${c}" data-group="${g}" aria-pressed="${c === st.cat}">${esc(name)} <em>${counts(c)}</em></button></li>`).join('')}</ul>
        </div>`).join('');
    }
    // ----- the right column: the items in the chosen category -----
    function drawItems() {
      const look = shown();
      // Only what this character can wear: the other's own pieces are in their wardrobe.
      const wearable = (it) => it.who === 'both' || it.who === st.who;
      const list = CAT().items.filter((it) => it.cat === st.cat && wearable(it) && (st.filter === 'all' || kind(it) === st.filter));
      const catName = CAT().groups.flatMap(([, , cats]) => cats).find(([c]) => c === st.cat)?.[1] || '';
      const has = (k) => CAT().items.some((it) => it.cat === st.cat && wearable(it) && kind(it) === k);
      $('.wd-items').innerHTML = `<div class="wd-items-head"><h3>${esc(catName)}</h3>
          <div class="wd-filter" role="group" aria-label="Show">${[['all', 'All'], ...Object.entries(KIND).map(([k, [l]]) => [k, l])].map(([k, l]) => `<button type="button" data-filter="${k}" aria-pressed="${st.filter === k}"${k !== 'all' && !has(k) ? ' disabled' : ''}>${l}</button>`).join('')}</div></div>
        ${list.length ? `<ul class="wd-grid">${list.map((it) => {
          const pick = look[it.slot];
          const on = pick && pick[0] === it.id;
          const fits = it.who === 'both' || it.who === st.who;
          const v = on ? pick[1] : 0;
          return `<li class="wd-card${on ? ' is-on' : ''}${fits ? '' : ' is-other'}" data-id="${it.id}">
            <button type="button" class="wd-card-btn" data-try="${it.id}" aria-pressed="${Boolean(on)}"${fits ? '' : ` aria-disabled="true" title="Made for ${esc(WHO[it.who])} only"`}>
              <img class="wd-thumb" alt="" data-thumb="${it.id}:${v}">
              <b translate="no">${esc(it.name)}</b>
              <span class="wd-tags"><span class="wd-src wd-src-${kind(it)}" title="${esc(KIND[kind(it)][1])}">${KIND[kind(it)][0]}</span><span>${it.wearerUnstated ? 'Wearer not stated' : it.who === 'both' ? 'Jason and Lucia' : esc(WHO[it.who].split(' ')[0]) + ' only'}</span></span>
            </button>
            ${it.variants.length > 1 ? `<span class="wd-swatches" role="group" aria-label="Colours" translate="no">${it.variants.map((vv, k) => `<button type="button" data-try="${it.id}" data-v="${k}" style="--sw:${vv.main || 'conic-gradient(#e25 0 25%, #fb3 0 50%, #3be 0 75%, #8d5 0)'}" aria-label="${esc(vv.name)}" title="${esc(vv.name)}" aria-pressed="${on && pick[1] === k}"></button>`).join('')}</span>` : ''}
            ${buyLine(it)}
            ${it.ref ? `<a class="wd-ref" href="${esc(it.ref.url)}" target="_blank" rel="noopener noreferrer"><span>Source:</span> <span translate="no">${esc(it.ref.publisher)}</span></a>` : ''}
          </li>`;
        }).join('')}</ul>` : '<p class="muted">Nothing here for this filter.</p>'}`;
      // Pictures are drawn after the list is on screen, a few at a time.
      const who = st.who;
      for (const img of $('.wd-items').querySelectorAll('[data-thumb]')) {
        const [id, v] = img.dataset.thumb.split(':');
        const it = item(id);
        if (!it) { img.classList.add('is-blank'); continue; }
        thumb(it, Number(v), who).then((url) => {
          if (!img.isConnected) return;
          if (url) img.src = url; else img.classList.add('is-blank');
        }).catch(() => img.classList.add('is-blank'));
      }
    }
    // ----- the bottom: what is worn, and the saved outfits -----
    function drawEquipped() {
      const look = shown();
      $('.wd-equipped').innerHTML = `<h3>Worn now</h3><ul>${CAT().slots.map(([slot, label]) => {
        const pick = look[slot];
        const it = pick && item(pick[0]);
        const trial = st.trial && st.trial.slot === slot;
        return `<li class="${it ? 'is-worn' : ''}${trial ? ' is-trial' : ''}" data-slot="${slot}"><span class="wd-slot">${esc(label)}</span>
          ${it ? `<button type="button" class="wd-worn" data-goto="${it.id}"><span translate="no">${esc(it.name)}<small>${esc(it.variants[pick[1]]?.name || '')}</small></span></button>
            <button type="button" class="wd-x" data-remove="${slot}" aria-label="Take off" title="Take off">×</button>` : '<span class="muted">None</span>'}</li>`;
      }).join('')}</ul>`;
    }
    function drawOutfits() {
      const m = me();
      const active = m.outfits.find((o) => o.id === m.active) || null;
      const changed = active && JSON.stringify(active.look) !== JSON.stringify(m.look);
      const groups = [['', 'All'], ['*', 'Favourites'], ...m.collections.map((c) => [c, c])];
      const filter = st.outfitFilter ?? '';
      const list = m.outfits.filter((o) => (filter === '' ? true : filter === '*' ? o.fav : o.collection === filter));
      $('.wd-outfits').innerHTML = `<div class="wd-out-head"><h3>${esc(WHO[st.who].split(' ')[0])}'s outfits <span class="muted">${m.outfits.length}</span></h3>
          <div class="wd-actions">
            <button type="button" class="btn btn-primary" data-act="save">${active ? (changed ? 'Save changes' : 'Saved') : 'Save outfit'}</button>
            ${active ? '<button type="button" class="btn" data-act="save-new">Save as new</button>' : ''}
            <button type="button" class="btn" data-act="random">Random outfit</button>
            <button type="button" class="btn" data-act="reset">Reset to default</button>
          </div></div>
        ${st.editing ? `<form class="wd-name" data-form="${st.editing.kind}"><label>${st.editing.kind === 'collection' ? 'New collection' : 'Name'} <input name="name" maxlength="40" value="${esc(st.editing.value)}" required></label><button class="btn btn-primary">${st.editing.kind === 'rename' ? 'Rename' : st.editing.kind === 'collection' ? 'Add' : 'Save'}</button><button type="button" class="btn" data-act="cancel">Cancel</button></form>` : ''}
        ${st.confirm ? `<div class="wd-confirm" role="alertdialog" aria-label="Delete outfit"><span>Delete this outfit? This cannot be undone.</span> <b translate="no">${esc(m.outfits.find((o) => o.id === st.confirm)?.name)}</b><button type="button" class="btn btn-danger" data-act="delete-yes">Delete</button><button type="button" class="btn" data-act="cancel">Keep it</button></div>` : ''}
        <div class="wd-out-filter" role="group" aria-label="Show outfits">${groups.map(([k, l]) => `<button type="button" data-ofilter="${esc(k)}" aria-pressed="${filter === k}">${k === '*' ? '★ ' : ''}${esc(l)}</button>`).join('')}<button type="button" data-act="new-collection">+ Collection</button></div>
        ${list.length ? `<ul class="wd-out-list">${list.map((o) => `<li class="${o.id === m.active ? 'is-active' : ''}" data-outfit="${o.id}">
            <button type="button" class="wd-out-open" data-open="${o.id}"><b translate="no">${esc(o.name)}</b><small>${Object.keys(o.look).length} pieces${o.collection ? ` · ${esc(o.collection)}` : ''}</small></button>
            <button type="button" class="wd-star" data-fav="${o.id}" aria-pressed="${Boolean(o.fav)}" aria-label="${o.fav ? 'Remove from favourites' : 'Add to favourites'}" title="Favourite">★</button>
            <span class="wd-out-tools">
              <button type="button" data-rename="${o.id}">Rename</button>
              <button type="button" data-dup="${o.id}">Duplicate</button>
              ${m.collections.length ? `<select data-coll="${o.id}" aria-label="Collection"><option value="">No collection</option>${m.collections.map((c) => `<option${o.collection === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
              <button type="button" data-del="${o.id}">Delete</button>
            </span></li>`).join('')}</ul>` : `<p class="muted">${m.outfits.length ? 'No outfits in this list.' : 'No saved outfits yet. Build a look and press Save outfit.'}</p>`}`;
    }
    function drawTrial() {
      const box = $('.wd-trial');
      if (!st.trial) { box.hidden = true; return; }
      const it = item(st.trial.id);
      box.hidden = false;
      box.innerHTML = `<span><span>${st.trial.v === null ? 'Taking off' : 'Trying on'}</span> <b translate="no">${esc(it?.name || '')}</b>${it && st.trial.v !== null ? ` <span translate="no">· ${esc(it.variants[st.trial.v]?.name)}</span>` : ''}${st.trial.why ? `<small>${esc(st.trial.why)}</small>` : ''}</span>
        <button type="button" class="btn btn-primary" data-act="keep">Keep</button><button type="button" class="btn" data-act="putback">Put back</button>`;
    }
    const all4 = () => { drawCats(); drawItems(); drawEquipped(); drawOutfits(); drawTrial(); draw(); };

    // ----- actions -----
    function tryOn(id, v) {
      const it = item(id);
      if (!it) return;
      if (it.who !== 'both' && it.who !== st.who) { note(`Made for ${WHO[it.who]} only:`, it.name); return; }
      const off = [];
      let why = '';
      for (const [a, b, text] of CLASH) {
        if (it.slot === a && me().look[b]) { off.push(b); why = text; }
        if (it.slot === b && me().look[a]) { off.push(a); why = text.replace('the watch comes off', 'the gloves come off'); }
      }
      st.trial = { slot: it.slot, id, v: v ?? 0, off, why };
      note('');
      drawItems(); drawEquipped(); drawTrial(); draw();
    }
    function keep() {
      if (!st.trial) return;
      const m = me();
      if (st.trial.v === null) delete m.look[st.trial.slot]; else m.look[st.trial.slot] = [st.trial.id, st.trial.v];
      for (const s of st.trial.off || []) delete m.look[s];
      const it = item(st.trial.id);
      note(st.trial.v === null ? 'Took off' : 'Now wearing', it?.name);
      st.trial = null;
      persist();
      drawItems(); drawEquipped(); drawOutfits(); drawTrial(); draw();
    }
    function putBack() {
      if (!st.trial) return;
      st.trial = null;
      note('Put back.');
      drawItems(); drawEquipped(); drawTrial(); draw();
    }
    function takeOff(slot) {
      const m = me();
      if (st.trial && st.trial.slot === slot) { putBack(); return; }
      const it = item(m.look[slot]?.[0]);
      delete m.look[slot];
      note(it ? 'Took off' : '', it?.name);
      persist();
      drawItems(); drawEquipped(); drawOutfits(); draw();
    }
    function randomLook() {
      const pickFrom = (slot, chance = 1) => {
        const list = CAT().items.filter((it) => it.slot === slot && (it.who === 'both' || it.who === st.who));
        if (!list.length || Math.random() > chance) return null;
        const it = list[Math.floor(Math.random() * list.length)];
        return [it.id, Math.floor(Math.random() * it.variants.length)];
      };
      const look = {};
      const set = (slot, chance) => { const p = pickFrom(slot, chance); if (p) look[slot] = p; };
      set('hair'); set('top'); set('bottom'); set('shoes');
      set('outer', 0.55); set('hat', 0.3); set('glasses', 0.3); set('watch', 0.4); set('neck', 0.35); set('ears', st.who === 'lucia' ? 0.7 : 0.15); set('belt', 0.35);
      if (!look.watch) set('hands', 0.12);
      return clean(st.who, look);
    }
    function act(name) {
      const m = me();
      const active = m.outfits.find((o) => o.id === m.active);
      if (name === 'keep') keep();
      else if (name === 'putback') putBack();
      else if (name === 'save') {
        if (st.trial) keep();
        if (active) { active.look = structuredClone(m.look); active.at = Date.now(); persist(); note('Saved', active.name); drawOutfits(); }
        else { st.editing = { kind: 'save', value: `${WHO[st.who].split(' ')[0]}'s look ${m.outfits.length + 1}` }; drawOutfits(); $('.wd-name input')?.select(); }
      } else if (name === 'save-new') { st.editing = { kind: 'save', value: `${active?.name || 'Look'} (new)` }; drawOutfits(); $('.wd-name input')?.select(); }
      else if (name === 'random') { st.trial = null; m.look = randomLook(); m.active = null; persist(); note('A random outfit. Save it if you like it.'); all4(); }
      else if (name === 'reset') { st.trial = null; m.look = structuredClone(CAT().defaults[st.who]); m.active = null; persist(); note(`Back to ${WHO[st.who].split(' ')[0]}'s default outfit.`); all4(); }
      else if (name === 'cancel') { st.editing = null; st.confirm = null; drawOutfits(); }
      else if (name === 'new-collection') { st.editing = { kind: 'collection', value: '' }; drawOutfits(); $('.wd-name input')?.focus(); }
      else if (name === 'delete-yes') {
        const gone = m.outfits.find((o) => o.id === st.confirm);
        m.outfits = m.outfits.filter((o) => o.id !== st.confirm);
        if (m.active === st.confirm) m.active = null;
        st.confirm = null; persist(); note(gone ? 'Deleted' : '', gone?.name); drawOutfits();
      }
    }
    function submitName(kind, value) {
      const m = me();
      const name = value.trim().slice(0, 40);
      if (!name) return;
      if (kind === 'save') {
        if (st.trial) keep();
        if (m.outfits.length >= MAX_OUTFITS) { note(`This wardrobe is full (${MAX_OUTFITS} outfits): delete one to save another.`); return; }
        const o = { id: uid(), name, look: structuredClone(m.look), fav: false, collection: (st.outfitFilter && st.outfitFilter !== '*') ? st.outfitFilter : null, at: Date.now() };
        m.outfits.unshift(o); m.active = o.id; note('Saved', name);
      } else if (kind === 'rename') {
        const o = m.outfits.find((x) => x.id === st.editing.id);
        if (o) { o.name = name; note('Renamed to', name); }
      } else if (kind === 'collection') {
        if (!m.collections.includes(name)) m.collections.push(name);
        st.outfitFilter = name; note('Collection added. Pick it on an outfit to put the outfit in it:', name);
      }
      st.editing = null; persist(); drawOutfits();
    }
    function chooseWho(who) {
      if (who === st.who) return;
      st.who = who; st.trial = null; st.editing = null; st.confirm = null; st.outfitFilter = '';
      if (typeof prefs !== 'undefined') prefs.set('wardrobe-who', who);
      root.querySelector('.wd').dataset.who = who;
      root.querySelectorAll('.wd-who [data-who]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.who === who)));
      lastShown = {};
      if (st.mode === 'statue') showStatue();
      all4();
      note('Dressing', WHO[who]);
    }

    root.addEventListener('click', (e) => {
      const t = e.target.closest('button, a');
      if (!t || !root.contains(t)) return;
      const d = t.dataset;
      if (d.who && t.closest('.wd-who')) chooseWho(d.who);
      else if (d.cat) { st.cat = d.cat; st.group = d.group; drawCats(); drawItems(); }
      else if (d.filter) { st.filter = d.filter; drawItems(); }
      else if (d.try) {
        if (t.getAttribute('aria-disabled') === 'true') { const it = item(d.try); note(`Made for ${WHO[it.who]} only:`, it.name); return; }
        tryOn(d.try, d.v !== undefined ? Number(d.v) : undefined);
      } else if (d.remove) takeOff(d.remove);
      else if (d.goto) { const it = item(d.goto); if (it) { st.cat = it.cat; st.group = CAT().groups.find(([, , cats]) => cats.some(([c]) => c === it.cat))?.[0] || st.group; drawCats(); drawItems(); } }
      else if (d.look) view.look(d.look);
      else if (d.zoom) view.zoom(Number(d.zoom));
      else if (d.mode) {
        st.mode = d.mode;
        root.querySelectorAll('.wd-modes [data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === st.mode)));
        root.querySelector('.wd').classList.toggle('is-statue', st.mode === 'statue');
        if (st.mode === 'statue') showStatue(); else { $('.wd-statue-note').hidden = true; lastShown = {}; draw(); }
      } else if (d.act) act(d.act);
      else if (d.ofilter !== undefined) { st.outfitFilter = d.ofilter; drawOutfits(); }
      else if (d.open) {
        const o = me().outfits.find((x) => x.id === d.open);
        if (o) { st.trial = null; me().look = structuredClone(o.look); me().active = o.id; persist(); note('Wearing', o.name); drawItems(); drawEquipped(); drawOutfits(); drawTrial(); draw(); }
      } else if (d.fav) { const o = me().outfits.find((x) => x.id === d.fav); if (o) { o.fav = !o.fav; persist(); drawOutfits(); } }
      else if (d.rename) { const o = me().outfits.find((x) => x.id === d.rename); if (o) { st.editing = { kind: 'rename', id: o.id, value: o.name }; drawOutfits(); $('.wd-name input')?.select(); } }
      else if (d.dup) {
        const m = me(), o = m.outfits.find((x) => x.id === d.dup);
        if (o && m.outfits.length < MAX_OUTFITS) { const copy = { ...structuredClone(o), id: uid(), name: `${o.name} (copy)`.slice(0, 40), at: Date.now() }; m.outfits.splice(m.outfits.indexOf(o) + 1, 0, copy); persist(); note('Duplicated as', copy.name); drawOutfits(); }
      } else if (d.del) { st.confirm = d.del; drawOutfits(); }
    });
    root.addEventListener('change', (e) => {
      const sel = e.target.closest('select[data-coll]');
      if (!sel) return;
      const o = me().outfits.find((x) => x.id === sel.dataset.coll);
      if (o) { o.collection = sel.value || null; persist(); drawOutfits(); }
    });
    root.addEventListener('submit', (e) => {
      const form = e.target.closest('form[data-form]');
      if (!form) return;
      e.preventDefault();
      submitName(form.dataset.form, form.querySelector('input').value);
    });
    root.addEventListener('keydown', (e) => {
      if (e.target.closest('input, select, textarea')) return;
      if (st.trial && e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); keep(); }
      if (st.trial && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); putBack(); }
    });
    all4();
    // The Escape key also opens the pause menu: while something is being tried on, it puts it back instead.
    const onEsc = (e) => { if (e.key === 'Escape' && st.trial && document.body.contains(root)) { e.stopImmediatePropagation(); e.preventDefault(); putBack(); } };
    window.addEventListener('keydown', onEsc, true);
    if (typeof onLeave === 'function') onLeave(() => window.removeEventListener('keydown', onEsc, true));
    // For the tests: the state of the wardrobe, read-only.
    root.wardrobe = { state: st, all, shown, keep, putBack, tryOn, chooseWho, takeOff, act, scene: (who, look) => scene(who, look) };
  }

  window.Wardrobe = { mount };
}());

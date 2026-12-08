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
    hq: ['GTA 6 HQ design', 'Designed for this app to fill out the category: not in the game'],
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

  // ---------- building the figure ----------
  const meshCache = new Map();
  const cached = (key, make) => { if (!meshCache.has(key)) meshCache.set(key, make()); return meshCache.get(key); };
  const roleColor = (it, v, role) => {
    const vv = it.variants[v] || it.variants[0];
    const main = rgb(vv.main);
    if (role === 'main') return main;
    if (role === 'trim') return vv.trim ? rgb(vv.trim) : darker(main);
    if (role === 'sole') return vv.sole ? rgb(vv.sole) : [0.85, 0.84, 0.8];
    if (role === 'metal') return vv.metal ? rgb(vv.metal) : main;
    if (role === 'lens') return vv.lens ? rgb(vv.lens) : [0.08, 0.09, 0.12];
    if (role === 'glass') return vv.glass ? rgb(vv.glass) : [0.8, 0.9, 0.95];
    return main;
  };
  const SHINE = { metal: 0.9, lens: 0.8, glass: 0.9, sole: 0.05 };
  /** What the look needs to know about itself to dress the figure without pieces going through
      each other: how thick the top is, whether a belt tucks it in, whether a hat covers the hair. */
  function context(look) {
    const top = look.top && item(look.top[0]);
    const thick = top ? (W3().THICK[top.shape] || 0.016) : 0.004;
    return { top: thick, over: thick, tuck: Boolean(look.belt) && top && top.shape !== 'hoodie' };
  }
  /** The scene for a look: the figure, then each piece in its colours. born: slots just changed. */
  function scene(who, look, born = {}) {
    const W = W3();
    const b = cached(`body:${who}`, () => W.body(who));
    const parts = cached(`figure:${who}`, () => W.figure(b)).map((p) => ({ ...p }));
    const ctx = context(look);
    const ctxKey = `${ctx.top}:${ctx.tuck ? 1 : 0}`;
    for (const [slot] of CAT().slots) {
      const pick = look[slot];
      const it = pick && item(pick[0]);
      if (!it) continue;
      const t = born[slot] ? performance.now() : 0;
      if (it.shape.startsWith('hair:')) {
        const style = it.shape.slice(5), hat = Boolean(look.hat);
        const mesh = cached(`hair:${who}:${style}:${hat}`, () => W.hair(b, style, hat));
        parts.push({ mesh, color: rgb(it.variants[pick[1]]?.main), shine: 0.22, slot, born: t });
        continue;
      }
      const pieces = cached(`g:${who}:${it.shape}:${ctxKey}`, () => W.garment(b, it.shape, ctx));
      for (const piece of pieces) {
        parts.push({ mesh: piece.mesh, color: roleColor(it, pick[1], piece.role), shine: SHINE[piece.role] ?? (/leather|satin|puffer/i.test(it.name) ? 0.35 : 0.1), alpha: piece.role === 'glass' ? 0.28 : 1, slot, born: t });
      }
    }
    return parts;
  }
  /** A card's picture: the piece on its own, drawn once per variant. */
  function thumb(it, v, who) {
    const W = W3();
    const b = cached(`body:${who}`, () => W.body(who));
    const key = `${who}:${it.id}:${v}`;
    if (it.shape.startsWith('hair:')) {
      const mesh = cached(`hair:${who}:${it.shape.slice(5)}:false`, () => W.hair(b, it.shape.slice(5), false));
      const head = cached(`head:${who}`, () => W.finish({ p: [], i: [] }));
      void head;
      return W.thumbnail(key, [{ mesh, color: rgb(it.variants[v]?.main), shine: 0.22 }]);
    }
    const pieces = cached(`g:${who}:${it.shape}:0.016:0`, () => W.garment(b, it.shape, { top: 0.016, over: 0.016, tuck: false }));
    return W.thumbnail(key, pieces.map((p) => ({ mesh: p.mesh, color: roleColor(it, v, p.role), shine: SHINE[p.role] ?? 0.12, alpha: p.role === 'glass' ? 0.28 : 1 })));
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
        <li>The figure and every piece are drawn by this app. They are stand-ins in each item's colours, not Rockstar's models, which are not published.</li>
        <li>In the game: named in the released game, with the source that names it. Reported, unverified: named in a published guide, but not from a capture of the game. GTA 6 HQ design: made for this app, not in the game.</li>
        <li>Hairstyles from the game use the nearest of the wardrobe's six hair shapes. The statues are fan sculpts by PAECM (CC BY-SA).</li>
      </ul>
    </div>`;
    const $ = (sel) => root.querySelector(sel);
    const canvas = $('.wd-canvas');
    const view = W3().createView(canvas);
    window.wardrobeView = view; // read by the page tests
    if (!view.ok) $('.wd-nogl').hidden = false;
    if (typeof onLeave === 'function') onLeave(() => { view.destroy(); clearTimeout(saveTimer); if (typeof UserStore !== 'undefined') UserStore.set(PART, structuredClone(all)); window.wardrobeView = null; });

    const note = (text, name = '') => { st.note = name ? `${text} ${name}` : text; $('.wd-note').innerHTML = text ? `<span>${esc(text)}</span>${name ? ` <b translate="no">${esc(name)}</b>` : ''}` : ''; };
    let lastShown = {};
    function draw() {
      if (st.mode === 'statue') return;
      const look = shown();
      const born = {};
      for (const [slot] of CAT().slots) if (JSON.stringify(look[slot] || null) !== JSON.stringify(lastShown[slot] || null)) born[slot] = true;
      lastShown = look;
      view.set(scene(st.who, look, born));
      root.querySelector('.wd').dataset.worn = Object.keys(look).sort().join(' ');
    }
    async function showStatue() {
      const tall = W3().body(st.who).B.height;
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
      const list = CAT().items.filter((it) => it.cat === st.cat && (st.filter === 'all' || kind(it) === st.filter));
      const catName = CAT().groups.flatMap(([, , cats]) => cats).find(([c]) => c === st.cat)?.[1] || '';
      const has = (k) => CAT().items.some((it) => it.cat === st.cat && kind(it) === k);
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
            ${it.variants.length > 1 ? `<span class="wd-swatches" role="group" aria-label="Colours" translate="no">${it.variants.map((vv, k) => `<button type="button" data-try="${it.id}" data-v="${k}" style="--sw:${vv.main}" aria-label="${esc(vv.name)}" title="${esc(vv.name)}" aria-pressed="${on && pick[1] === k}"></button>`).join('')}</span>` : ''}
            ${it.ref ? `<a class="wd-ref" translate="no" href="${esc(it.ref.url)}" target="_blank" rel="noopener noreferrer">${esc(it.ref.publisher)}${it.store ? ` · ${esc(it.store)}` : ''}${it.price ? ` · ${esc(it.price)}` : ''}</a>` : ''}
          </li>`;
        }).join('')}</ul>` : '<p class="muted">Nothing here for this filter.</p>'}`;
      // Pictures are drawn after the list is on screen, a few at a time.
      const imgs = [...$('.wd-items').querySelectorAll('[data-thumb]')];
      let k = 0;
      const step = () => {
        const until = performance.now() + 12;
        while (k < imgs.length && performance.now() < until) {
          const img = imgs[k++];
          const [id, v] = img.dataset.thumb.split(':');
          const it = item(id);
          const url = it && thumb(it, Number(v), st.who);
          if (url) img.src = url; else img.classList.add('is-blank');
        }
        if (k < imgs.length && img0Alive()) requestAnimationFrame(step);
      };
      const img0Alive = () => document.body.contains(root);
      requestAnimationFrame(step);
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
      if (it.shape.startsWith('hair:') === false && it.slot === 'hat' && me().look.hair) why = why || 'The hat covers the top of the hair.';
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
    root.wardrobe = { state: st, all, shown, keep, putBack, tryOn, chooseWho, takeOff, act };
  }

  window.Wardrobe = { mount };
}());

// GTA 6 HQ — menus drawn like the game's own:
//   the pause menu   Esc (or the menu button in the top bar) over a blurred page: the VI mark, a
//                    list on the left and, for the highlighted item, its pages on the right
//   #/controls       Settings / Control scheme: a controller with each action pointed at its button,
//                    for PlayStation or Xbox, Default or Classic, one group of controls at a time
//   #/help           Help: the Field Manual's chapters as tabs, each topic on the left, its text on the right
//
// Every button and every line of help comes from the encyclopedia's controls entry and the Field
// Manual (data/wiki, data/manual.json). The controller pictures (DualSense, Xbox Series) were supplied by the owner.
// Loaded after research.js; uses its helpers (window.ResearchTools) and app.js globals.

(function () {
  const RT = window.ResearchTools;
  const { plain, shell, wireTabs, listDetail } = RT;

  // ---------- button glyphs ----------

  const PS_FACE = { Cross: '✕', Circle: '○', Square: '□', Triangle: '△' };
  const XB_FACE = { A: '#5fbf3f', B: '#e0453a', X: '#3a7be0', Y: '#f2c02e' };
  /** "Hold D-pad Right, then R1" → the same words with each button drawn as a glyph. */
  function glyphs(text, pad) {
    let html = esc(plain(text));
    html = html.replace(/D-pad (Up|Down|Left|Right)/g, (m, d) => RT.dpad(d));
    if (pad === 'ps') {
      html = html.replace(/\b(Cross|Circle|Square|Triangle)\b/g, (m, b) => `<kbd class="gl gl-face" title="${b}">${PS_FACE[b]}</kbd>`)
        .replace(/\b([LR][123])\b/g, '<kbd class="gl gl-bump">$1</kbd>')
        .replace(/\b(Touch Pad|Options|Create)\b/g, '<kbd class="gl gl-wide">$1</kbd>');
    } else {
      html = html.replace(/\b(LB|RB|LT|RT|LS|RS|View|Menu)\b/g, '<kbd class="gl gl-bump">$1</kbd>')
        .replace(/(^|[^\w>])([ABXY])(?![\w<])/g, (m, pre, b) => `${pre}<kbd class="gl gl-xb" style="--c:${XB_FACE[b]}" title="${b}">${b}</kbd>`);
    }
    return html.replace(/\b(Left stick|Right stick)\b/gi, (m) => `<kbd class="gl gl-stick">${m.toLowerCase().startsWith('left') ? 'L' : 'R'}</kbd>`);
  }

  /*
   * The controllers, front on as the game's control screen shows them: a DualSense (PlayStation 5) and an
   * Xbox Series controller, as pictures cut out on a 3:2 canvas (images/ui/controller-ps.webp,
   * controller-xbox.webp). ANCHOR gives where each button sits in a 600 x 400 box over that canvas, so every
   * action can draw a line to its button.
   */
  const ANCHOR = {
    ps: {
      L2: [121, 35], L1: [132, 51], R1: [468, 51], R2: [479, 35], LS: [211, 196], RS: [389, 196],
      Up: [134, 93], Down: [134, 154], Left: [104, 123], Right: [164, 123],
      Triangle: [469, 84], Circle: [506, 123], Cross: [469, 157], Square: [433, 123],
      TouchPad: [299, 84], Create: [173, 70], Options: [426, 70], PS: [299, 190],
    },
    xbox: {
      LT: [144, 21], LB: [162, 36], RB: [449, 36], RT: [466, 21], LS: [157, 117], RS: [369, 194],
      Up: [223, 177], Down: [223, 226], Left: [198, 201], Right: [248, 201],
      Y: [437, 81], B: [471, 117], A: [437, 151], X: [401, 117],
      View: [256, 116], Menu: [336, 116], Share: [296, 144], Xbox: [297, 60],
    },
  };
  const controllerSvg = (pad) => `<img class="pad-art" src="/images/ui/controller-${pad === 'ps' ? 'ps' : 'xbox'}.webp" alt="" width="1200" height="800">`;

  /** Which button a control's text names first, as a key into ANCHOR (null if it names none we draw). */
  function anchorOf(text, pad) {
    const t = plain(text);
    const d = /D-pad (Up|Down|Left|Right)/.exec(t);
    const words = pad === 'ps'
      ? [[/\bL3\b|left stick/i, 'LS'], [/\bR3\b|right stick|^R\b/i, 'RS'], [/\bL2\b/, 'L2'], [/\bL1\b/, 'L1'], [/\bR2\b/, 'R2'], [/\bR1\b/, 'R1'],
          [/\bCross\b/, 'Cross'], [/\bCircle\b/, 'Circle'], [/\bSquare\b/, 'Square'], [/\bTriangle\b/, 'Triangle'], [/Touch Pad/i, 'TouchPad'], [/\bOptions\b/, 'Options'], [/\bCreate\b/, 'Create']]
      : [[/\bLS\b|left stick/i, 'LS'], [/\bRS\b|right stick/i, 'RS'], [/\bLT\b/, 'LT'], [/\bLB\b/, 'LB'], [/\bRT\b/, 'RT'], [/\bRB\b/, 'RB'], [/\bView\b/, 'View'], [/\bMenu\b/, 'Menu'],
          [/(^|[^\w])A(?!\w)/, 'A'], [/(^|[^\w])B(?!\w)/, 'B'], [/(^|[^\w])X(?!\w)/, 'X'], [/(^|[^\w])Y(?!\w)/, 'Y']];
    // The button named first in the text wins (so "Hold L2, then R3" points at L2).
    let best = null;
    for (const [re, key] of words) { const m = re.exec(t); if (m && (!best || m.index < best.i)) best = { i: m.index, key }; }
    if (d && (!best || d.index < best.i)) return d[1];
    return best ? best.key : null;
  }

  /** Draw a leader line from each action to its button, over the board; redrawn when the board resizes. */
  function drawLeaders(board, pad) {
    const art = board.querySelector('.pad-art');
    if (!art) return;
    let layer = board.querySelector('.cs-leaders');
    if (!layer) { layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); layer.setAttribute('class', 'cs-leaders'); layer.setAttribute('aria-hidden', 'true'); board.appendChild(layer); }
    const draw = () => {
      if (!board.isConnected) return;
      const b = board.getBoundingClientRect();
      const a = art.getBoundingClientRect();
      layer.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
      const sx = a.width / 600, sy = a.height / 400;
      layer.innerHTML = [...board.querySelectorAll('li[data-anchor]')].map((li) => {
        const pt = ANCHOR[pad][li.dataset.anchor];
        if (!pt) return '';
        const end = [a.left - b.left + pt[0] * sx, a.top - b.top + pt[1] * sy];
        const r = li.querySelector('.cs-btn').getBoundingClientRect();
        const left = li.closest('.is-left');
        const start = [left ? r.right - b.left + 8 : r.left - b.left - 8, r.top - b.top + r.height / 2];
        const elbow = left ? Math.max(start[0] + 10, a.left - b.left + 10) : Math.min(start[0] - 10, a.right - b.left - 10);
        return `<polyline points="${start.join(',')} ${elbow},${start[1]} ${end.join(',')}"/><circle cx="${end[0]}" cy="${end[1]}" r="3.5"/>`;
      }).join('');
    };
    draw();
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => { if (!board.isConnected) { ro.disconnect(); return; } draw(); });
      ro.observe(board);
    }
  }

  // ---------- the controls, read from the encyclopedia's controls entry ----------

  /** Lines "Group — Action: PlayStation / Xbox" and "Scheme — Name: text". */
  function readControls() {
    const g = state.wiki.gameplay || [];
    const entries = ['controls', 'assist-toggles-and-control-options'].map((s) => g.find((e) => e.slug === s)).filter(Boolean);
    const groups = new Map();
    const schemes = [];
    const notes = [];
    for (const e of entries) {
      for (const raw of e.body || []) {
        const line = plain(raw);
        const sc = /^Scheme — ([^:]+): (.+)$/.exec(line);
        const m = /^(.+?) — (.+?): (.+?) \/ (.+)$/.exec(line);
        if (sc) schemes.push({ name: sc[1], text: sc[2] });
        else if (m) { if (!groups.has(m[1])) groups.set(m[1], []); groups.get(m[1]).push({ action: m[2], ps: m[3], xbox: m[4] }); } else notes.push(line);
      }
    }
    return { entries, groups, schemes, notes };
  }
  /** The Classic scheme, as its entry describes it: on foot only, four actions move (Run, Jump/Climb, Melee, Crouch). */
  function classic(rows, group) {
    if (!/on foot/i.test(group)) return rows;
    const swap = [[/^(run|sprint)/i, 'Cross', 'A'], [/^(jump|climb)/i, 'Square', 'X'], [/^melee/i, 'Circle', 'B'], [/^crouch/i, 'L3', 'LS']];
    return rows.map((r) => { const s = swap.find(([re]) => re.test(r.action)); return s ? { ...r, ps: s[1], xbox: s[2], changed: true } : r; });
  }

  EXTRA_PAGES.controls = function renderControls() {
    const { entries, groups, schemes, notes } = readControls();
    const names = [...groups.keys()];
    const schemeNames = ['Default', 'Classic', 'Left-Handed'];
    let scheme = 0;
    let pad = prefs.get('pad') === 'xbox' ? 'xbox' : 'ps';
    let sel = 0;
    view.innerHTML = shell({ crumbs: ['Controls'], tabs: ['Control scheme', 'Schemes and options'], theme: 'settings', body: '<div class="gm-pane"></div>' });
    const root = view.querySelector('.gm');
    const pane = root.querySelector('.gm-pane');
    const picker = (label, value, i, n, key) => `<div class="cs-pick"><span class="cs-pick-label">${esc(label)}</span><div class="cs-pick-row"><span>${esc(value)}</span><em>${i + 1} / ${n}</em>
      <button type="button" data-step="${key}" data-by="-1" aria-label="Previous ${esc(label)}">‹</button><button type="button" data-step="${key}" data-by="1" aria-label="Next ${esc(label)}">›</button></div></div>`;
    const drawScheme = () => {
      const group = names[sel];
      let rows = groups.get(group) || [];
      if (scheme === 1) rows = classic(rows, group);
      // Each action sits on the side of the pad its button is on (as the game lays it out), top to bottom in
      // the order its buttons sit; centre buttons and actions with no drawn button fill the shorter side.
      const placed = rows.map((r) => { const key = anchorOf(pad === 'ps' ? r.ps : r.xbox, pad); return { ...r, key, pt: key ? ANCHOR[pad][key] : null }; });
      const left = [], right = [], middle = [];
      placed.forEach((r) => (!r.pt || (r.pt[0] > 270 && r.pt[0] < 330) ? middle : r.pt[0] < 300 ? left : right).push(r));
      middle.forEach((r) => (left.length <= right.length ? left : right).push(r));
      const byHeight = (x, y) => (x.pt ? x.pt[1] : 999) - (y.pt ? y.pt[1] : 999);
      left.sort(byHeight); right.sort(byHeight);
      const side = (list, cls) => `<ul class="cs-col ${cls}">${list.map((r) => `<li class="${r.changed ? 'is-changed' : ''}"${r.key ? ` data-anchor="${r.key}"` : ''}><span class="cs-act">${esc(r.action)}</span><span class="cs-btn">${glyphs(pad === 'ps' ? r.ps : r.xbox, pad)}</span></li>`).join('')}</ul>`;
      pane.innerHTML = `<div class="cs">
        <div class="cs-left">
          <h2 class="cs-h">Control scheme</h2>
          ${picker('Scheme', schemeNames[scheme], scheme, schemeNames.length, 'scheme')}
          ${picker('Controller', pad === 'ps' ? 'PlayStation' : 'Xbox', pad === 'ps' ? 0 : 1, 2, 'pad')}
          <h2 class="cs-h">Preview</h2>
          <ul class="cs-groups" role="listbox" aria-label="Group of controls" tabindex="0">${names.map((n, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}"><span>${esc(n)}</span><i aria-hidden="true"></i></li>`).join('')}</ul>
          <p class="gm-count"><b>${sel + 1}</b> / ${names.length}</p>
        </div>
        <div class="cs-main">
          <h2 class="cs-title">${esc(group || '')}</h2>
          ${scheme === 2 ? `<p class="gm-locked">${esc(schemes.find((x) => x.name === 'Left-Handed')?.text || 'No source we use spells out the Left-Handed layout yet.')}</p>` : `
          <div class="cs-board">${side(left, 'is-left')}<div class="cs-pad">${controllerSvg(pad)}</div>${side(right, 'is-right')}</div>
          ${scheme === 1 ? `<p class="gm-note">${esc(schemes.find((x) => x.name === 'Classic')?.text || '')}</p>` : ''}
          <p class="gm-note">A "?" means no source we use gives that button yet. <a href="${entryLink('gameplay', 'controls')}">Sources</a></p>`}
        </div></div>`;
      const board = pane.querySelector('.cs-board');
      if (board) requestAnimationFrame(() => drawLeaders(board, pad));
    };
    const drawOptions = () => {
      pane.innerHTML = `<div class="gm-split"><div class="gm-left"><ul class="gm-list">${schemes.map((s) => `<li><span>${esc(s.name)}</span></li>`).join('')}</ul></div>
        <section class="gm-detail"><h2 class="gm-title">Schemes and options</h2>${schemes.map((s) => `<p><span class="gm-label">${esc(s.name)}</span>${esc(s.text)}</p>`).join('')}${notes.map((n) => `<p>${esc(n)}</p>`).join('')}
        <p class="gm-note">${entries.map((e) => `<a href="${entryLink('gameplay', e.slug)}">${esc(e.name)}: sources</a>`).join(' · ')}</p></section></div>`;
    };
    let tab = 0;
    const draw = () => (tab === 0 ? drawScheme() : drawOptions());
    wireTabs(root, 2, (t) => { tab = t; draw(); });
    draw();
    pane.addEventListener('click', (e) => {
      const li = e.target.closest('.cs-groups [data-i]');
      if (li) { sel = Number(li.dataset.i); draw(); pane.querySelector('.cs-groups')?.focus(); return; }
      const b = e.target.closest('[data-step]');
      if (!b) return;
      const by = Number(b.dataset.by);
      if (b.dataset.step === 'scheme') scheme = (scheme + by + schemeNames.length) % schemeNames.length;
      else { pad = pad === 'ps' ? 'xbox' : 'ps'; prefs.set('pad', pad); }
      draw();
      pane.querySelector(`[data-step="${b.dataset.step}"][data-by="${by}"]`)?.focus();
    });
    pane.addEventListener('keydown', (e) => {
      if (!e.target.closest('.cs-groups') || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      e.preventDefault();
      sel = Math.min(names.length - 1, Math.max(0, sel + (e.key === 'ArrowDown' ? 1 : -1)));
      draw();
      pane.querySelector('.cs-groups')?.focus();
    });
  };

  // ---------- Help: the Field Manual as the game's Help menu ----------

  let manualData = null;
  const loadManual = () => manualData || (manualData = fetch('/api/manual').then((r) => r.json()));
  const SKIP_CHAPTERS = /how to read|reference/i;

  EXTRA_PAGES.help = async function renderHelp(chapterId) {
    view.innerHTML = shell({ crumbs: ['Help'], theme: 'help', body: '<p class="gm-note">Opening the Field Manual…</p>' });
    let manual;
    try { manual = await loadManual(); } catch { view.querySelector('.gm-body').innerHTML = '<p class="gm-locked">The Field Manual could not be read.</p>'; return; }
    if (!view.querySelector('.gm-help')) { /* still this page */ }
    const chapters = manual.chapters.filter((c) => !SKIP_CHAPTERS.test(c.title));
    const start = Math.max(0, chapters.findIndex((c) => c.id === chapterId));
    view.innerHTML = shell({ crumbs: ['Help'], tabs: chapters.map((c) => c.title), active: start, theme: 'help', body: '<div class="gm-pane"></div>' });
    const root = view.querySelector('.gm');
    const pane = root.querySelector('.gm-pane');
    const show = (t) => {
      const ch = chapters[t];
      // Topics: each numbered block (a titled point) under its page's heading, as the game groups its help.
      const items = [];
      for (const page of ch.pages || []) {
        const topics = (page.blocks || []).filter((b) => b.type === 'numbered' && b.title);
        if (!topics.length) continue;
        items.push({ head: page.title });
        for (const b of topics) items.push({ topic: b, page });
      }
      const topics = items.filter((x) => x.topic);
      if (!topics.length) { pane.innerHTML = `<p class="gm-locked">This chapter has no short help topics. <a href="#/manual/${esc(ch.id)}">Read it in the Field Manual</a>.</p>`; return; }
      const rows = topics.map((x) => ({ html: esc(plain(x.topic.title)) }));
      listDetail(pane, rows, (i) => {
        const { topic, page } = topics[i];
        const spoiler = /\|\|/.test(topic.text || '') && !showSpoilers;
        return `<h2 class="gm-title">${esc(plain(topic.title))}</h2>
          ${spoiler ? '<p class="gm-locked">A post-launch discovery: switch spoilers on (the eye in the top bar) to read it.</p>' : `<p>${esc(plain(topic.text))}</p>`}
          <p class="gm-note">From the Field Manual, ${esc(ch.title)}: ${esc(plain(page.title))}. <a href="#/manual/${esc(ch.id)}">Read the whole chapter</a></p>`;
      });
      // Section names above their topics, like the game's Help lists.
      const list = pane.querySelector('.gm-list');
      const heads = new Map();
      let n = 0;
      for (const x of items) { if (x.head) heads.set(n, x.head); else n += 1; }
      const label = () => list.querySelectorAll('li[data-i]').forEach((li) => {
        const h = heads.get(Number(li.dataset.i));
        if (h && !(li.previousElementSibling?.classList.contains('gm-sect'))) li.insertAdjacentHTML('beforebegin', `<li class="gm-sect" role="presentation">${esc(plain(h))}</li>`);
      });
      label();
      new MutationObserver(label).observe(list, { childList: true });
    };
    wireTabs(root, chapters.length, show);
    show(start);
  };

  // ---------- the pause menu ----------

  const PAUSE = [
    ['Map', 'map', [['Open the map', '#/map'], ['Plan a gang operations run', '#/map?plan=gang-operations'], ['Collectible Tracker', '#/tracker']]],
    ['Encyclopedia', 'book', [['All sections', '#/wiki'], ['Characters', '#/characters'], ['Locations', '#/locations'], ['Vehicles', '#/vehicles'], ['Missions', '#/wiki/missions'], ['Businesses', '#/wiki/businesses']]],
    ['Progress', 'trophy', [['Progress', '#/progress'], ['100% Checklist', '#/hundred'], ['Card Collections', '#/cards'], ['Trophy Guides', '#/trophies'], ['Cheats', '#/cheats'], ['Discovery Journal', '#/journal']]],
    ['Garage and locker', 'car', [['Garage', '#/garage'], ['Weapon Locker', '#/arsenal'], ['Saved places', '#/saved']]],
    ['Field Manual', 'guide', [['Open the Field Manual', '#/manual'], ['Help topics', '#/help']]],
    ['Help', 'compass', [['Help', '#/help'], ['Controls', '#/controls'], ['Questions', '#/intel?show=faq']]],
    ['Settings', 'settings', [['Settings', '#/settings'], ['Control scheme', '#/controls']]],
  ];
  let pauseEl = null;
  let pauseKeys = null;
  let returnFocus = null;
  function closePause() {
    if (!pauseEl) return;
    pauseEl.remove();
    pauseEl = null;
    if (pauseKeys) document.removeEventListener('keydown', pauseKeys, true);
    pauseKeys = null;
    document.body.classList.remove('is-paused');
    returnFocus?.focus?.();
  }
  function openPause() {
    if (pauseEl) return;
    returnFocus = document.activeElement;
    const where = (document.title.split(' | ')[0] || 'GTA 6 HQ').replace(/ \/ .*/, '');
    let sel = 0;
    pauseEl = document.createElement('div');
    pauseEl.className = 'pause';
    pauseEl.setAttribute('role', 'dialog');
    pauseEl.setAttribute('aria-modal', 'true');
    pauseEl.setAttribute('aria-label', 'Pause menu');
    pauseEl.innerHTML = `<div class="pause-side">
        <div class="pause-logo" aria-hidden="true"><div class="logo-coin"><img src="/images/gta6.png" alt=""><img src="/images/gta6.png" alt=""></div></div>
        <ul class="pause-list" role="menu" aria-label="Menu">${PAUSE.map(([label, ic], i) => `<li role="none"><button type="button" role="menuitem" data-i="${i}" aria-current="${i === sel}">${icon(ic)}<span>${esc(label)}</span></button></li>`).join('')}</ul>
      </div>
      <div class="pause-right"><h2 class="pause-where">${esc(where)}</h2><ul class="pause-sub" role="menu" aria-label="Pages"></ul></div>
      <div class="pause-hints"><button type="button" data-hint="select" tabindex="-1">Select <kbd>Enter</kbd></button><button type="button" data-hint="back" tabindex="-1">Back <kbd>Esc</kbd></button></div>`;
    const sub = pauseEl.querySelector('.pause-sub');
    const drawSub = () => {
      pauseEl.querySelectorAll('.pause-list [data-i]').forEach((b) => b.setAttribute('aria-current', String(Number(b.dataset.i) === sel)));
      sub.innerHTML = PAUSE[sel][2].map(([label, href]) => `<li role="none"><a role="menuitem" href="${href}">${esc(label)}</a></li>`).join('');
    };
    drawSub();
    document.body.append(pauseEl);
    document.body.classList.add('is-paused');
    pauseEl.querySelector('.pause-list [data-i="0"]').focus();
    pauseEl.addEventListener('click', (e) => {
      const b = e.target.closest('.pause-list [data-i]');
      if (b) { sel = Number(b.dataset.i); drawSub(); sub.querySelector('a')?.focus(); return; }
      if (e.target.closest('.pause-sub a')) closePause();
      else if (e.target === pauseEl) closePause();
    });
    pauseEl.addEventListener('focusin', (e) => {
      const b = e.target.closest('.pause-list [data-i]');
      if (b && Number(b.dataset.i) !== sel) { sel = Number(b.dataset.i); drawSub(); }
    });
    // Keys are read on the whole document while the menu is open, so they work wherever focus is
    // (after a click on the menu's background, its title or the hints, focus is no longer on an item).
    const items = (box) => [...box.querySelectorAll('[role="menuitem"]')];
    const listBox = pauseEl.querySelector('.pause-list');
    const focusMain = () => pauseEl.querySelector(`.pause-list [data-i="${sel}"]`).focus();
    pauseKeys = (e) => {
      if (!pauseEl) return;
      const inSub = e.target.closest?.('.pause-sub');
      const inList = !inSub; // anything that is not the right-hand list counts as the main list
      if (e.key === 'Escape' || e.key === 'Backspace') {
        if (e.key === 'Backspace' && e.target.closest?.('input, textarea')) return;
        e.preventDefault(); e.stopPropagation();
        if (inSub) focusMain(); else closePause();
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const box = inSub ? sub : listBox;
        const all = items(box);
        const i = all.indexOf(e.target);
        const from = i < 0 ? (inSub ? -1 : sel) : i;
        all[(from + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
        return;
      }
      if ((e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') && inList) {
        e.preventDefault(); e.stopPropagation();
        sub.querySelector('a')?.focus();
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && inSub) {
        e.preventDefault(); e.stopPropagation();
        const a = e.target.closest('a') || sub.querySelector('a');
        if (a) { closePause(); location.hash = a.getAttribute('href'); }
        return;
      }
      if (e.key === 'ArrowLeft' && inSub) { e.preventDefault(); focusMain(); return; }
      if (e.key === 'Tab') { // keep focus inside the menu
        const all = items(pauseEl);
        const i = all.indexOf(e.target);
        if (i < 0) { e.preventDefault(); focusMain(); } else if (e.shiftKey && i === 0) { e.preventDefault(); all[all.length - 1].focus(); } else if (!e.shiftKey && i === all.length - 1) { e.preventDefault(); all[0].focus(); }
      }
    };
    document.addEventListener('keydown', pauseKeys, true);
    // Pointing at an item selects it, as a controller's cursor would.
    pauseEl.addEventListener('mouseover', (e) => {
      const b = e.target.closest('.pause-list [data-i], .pause-sub a');
      if (b && document.activeElement !== b) b.focus({ preventScroll: true });
    });
    // The hints are buttons too.
    pauseEl.querySelector('.pause-hints').addEventListener('click', (e) => {
      const h = e.target.closest('[data-hint]');
      if (h) pauseKeys(new KeyboardEvent('keydown', { key: h.dataset.hint === 'back' ? 'Escape' : 'Enter' }));
    });
  }
  window.PauseMenu = { open: openPause, close: closePause };
  // Esc opens it, unless something else on the page is using Esc (a dialog, a card, the intro, a field).
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || pauseEl || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const busy = [...document.querySelectorAll('dialog[open], .leaflet-popup, .maplibregl-popup, .splash, .intro-pick, .map-page.is-immersive, .lightbox, .m-zoom, .confirm, .picker[open]')]
      .some((el) => !el.hidden && el.getClientRects().length > 0); // only what is actually on screen
    if (busy) return;
    e.preventDefault();
    openPause();
  });
  document.addEventListener('click', (e) => { if (e.target.closest('#pause-open')) openPause(); });
  window.addEventListener('hashchange', closePause);
})();

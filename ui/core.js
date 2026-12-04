// GTA 6 HQ front end: splash screen, hash router, and one render function per page.
// All content comes from the Rust server (/api/wiki, /api/search, /api/media, /api/health).
// Part of the app's main script, split by subject. The parts share one global scope and load in this
// order (ui/index.html): core.js, splash.js, home.js, encyclopedia.js, media.js, map.js, search.js, app.js.

/** The Microsoft Store edition ships none of the game's pictures or clips and draws its own
    (store-art.js). scripts/package_store.py marks the page; everywhere else this is false. */
const STORE = document.documentElement.dataset.edition === 'store';

/** A character's picture for profile badges: the cut-out in the full edition. Editions without the game's
    pictures (Microsoft Store, public GitHub build) draw their own: a coloured disc with a figure
    and the character's initial. */
function walkerPicture(who) {
  if (!STORE) return `/images/map/walker-${who}.png`;
  const [from, to, letter] = who === 'lucia' ? ['#f17ab5', '#b93b8f', 'L'] : ['#4fd1e8', '#2f7fae', 'J'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>`
    + '<circle cx="48" cy="48" r="46" fill="url(#g)"/><circle cx="48" cy="34" r="13" fill="#190d27" opacity=".85"/>'
    + '<path d="M22 80c3-16 13-25 26-25s23 9 26 25" fill="#190d27" opacity=".85"/>'
    + `<text x="48" y="40" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="15" fill="#fff">${letter}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
window.walkerPicture = walkerPicture;

const view = document.getElementById('view');
const state = { wiki: null, map: null };

const FIXED_LABELS = { news: 'News', editions: 'Edition', faq: 'FAQ' };
const CONFIDENCE = {
  official: ['Official', 'Stated by Rockstar Games in its own published material'],
  corroborated: ['Community', 'From guides, reviews and other published reporting, not from Rockstar itself'],
  community: ['Community', 'Community research, not confirmed by Rockstar'],
  rumor: ['Rumor', 'Unconfirmed rumor'],
  unknown: ['Unverified', 'No source has been recorded for this yet'],
};

// ---------- helpers ----------

const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

const category = (key) => state.wiki.categories.find((c) => c.key === key);
const sectionLabel = (key) => category(key)?.label || FIXED_LABELS[key] || key;
/** Each section's line icon, shown where an entry has no picture of its own. */
const SECTION_ICONS = {
  characters: 'people', locations: 'pin', vehicles: 'car', gameplay: 'gamepad', activities: 'globe',
  wildlife: 'paw', businesses: 'store', factions: 'shield', music: 'music', weapons: 'target',
  missions: 'flag', collectibles: 'gem', achievements: 'trophy', news: 'note', editions: 'collection', faq: 'guide',
};
/** A small picture for an entry in a list: its own picture, or its section's icon on a plain tile. */
const entryThumb = (section, entry, cls = 'az-thumb') => (entry.image && !isHidden(section, entry)
  ? `<img class="${cls}" src="${esc(entry.image)}" alt="" loading="lazy">`
  : `<span class="${cls} is-glyph" aria-hidden="true">${icon(SECTION_ICONS[section] || 'book')}</span>`);

/** Sends saved changes to the app one request at a time, so an older save can never land after a
    newer one. Changes that arrive while a save is on its way wait and go together in the next
    request, newest value per name. A request on its way is kept (`sending`) until the app confirms
    it, so if the window closes first, the last send carries it too. That last send uses keepalive,
    which browsers allow only up to 64 KB, so it is measured in bytes; ordinary saves don't use
    keepalive and have no such limit. A failed save is kept and tried again on a timer and with the
    next change, and the reader is told. `gate` holds every send until it resolves (saved data is
    never written before it has been read). */
function makeSaver(url, what, gate = Promise.resolve()) {
  const waiting = new Map();
  let sending = {};
  let busy = false;
  let retry = null;
  let delay = 2000;
  let open = false;
  gate.then(() => { open = true; });
  async function pump() {
    if (busy) return;
    busy = true;
    await gate;
    clearTimeout(retry);
    while (waiting.size) {
      sending = Object.fromEntries(waiting);
      waiting.clear();
      try {
        const answer = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sending) });
        if (!answer.ok) throw new Error(await answer.text().catch(() => '') || `HTTP ${answer.status}`);
        sending = {};
        delay = 2000;
        saveTrouble(what, '');
      } catch (e) {
        for (const [k, v] of Object.entries(sending)) if (!waiting.has(k)) waiting.set(k, v);
        sending = {};
        saveTrouble(what, e.message || 'the app did not answer');
        // Tried again with the next change, or on its own after a short wait (longer each time).
        retry = setTimeout(pump, delay);
        delay = Math.min(delay * 2, 60000);
        break;
      }
    }
    busy = false;
  }
  addEventListener('pagehide', () => {
    if (!open) return; // the saved data was never read: sending now could overwrite it
    const all = { ...sending, ...Object.fromEntries(waiting) };
    if (!Object.keys(all).length) return;
    const body = JSON.stringify(all);
    if (new TextEncoder().encode(body).length < 60000) fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  });
  return (changes) => { for (const [k, v] of Object.entries(changes)) waiting.set(k, v); pump(); };
}

/** Notices about saving, one per kind ("settings", "saved data", a damaged or unreadable file), so
    one kind working again never hides a problem with another. Each can be dismissed. A failure
    notice goes away by itself once that kind saves again; the others stay until dismissed. */
function saveTrouble(kind, reason, lasting = false) {
  const show = () => {
    let note = document.querySelector(`.save-note[data-kind="${kind}"]`);
    if (!reason) { if (note && !note.dataset.lasting) note.remove(); return; }
    let stack = document.querySelector('.save-notes');
    if (!stack) { stack = document.createElement('div'); stack.className = 'save-notes'; document.body.append(stack); }
    if (!note) {
      note = document.createElement('div');
      note.className = 'save-note';
      note.dataset.kind = kind;
      note.setAttribute('role', 'alert');
      stack.append(note);
    }
    if (lasting) note.dataset.lasting = '1';
    note.innerHTML = `${lasting
      ? `<p>${esc(reason)}.</p>`
      : `<p><strong>Your ${esc(kind)} could not be saved.</strong> ${esc(String(reason).slice(0, 160))}. It is kept until the app closes and saving is tried again.</p>`}
      <button type="button" class="btn btn-small btn-outline">Dismiss</button>`;
    note.querySelector('button').addEventListener('click', () => note.remove());
  };
  if (document.body) show(); else addEventListener('DOMContentLoaded', show, { once: true });
}

/** The reader's own choices. The app keeps them in a file in the user's settings folder
    (/api/settings), so they are still there after a restart or an update. The web view's own
    storage would not do: the window opens on a different port each time, and it forgets with it. */
const prefs = {
  saved: {},
  /** Read once, before the first page is drawn. */
  async load() { try { this.saved = await getJson('/api/settings'); } catch { /* start with none */ } },
  get(key) { return Object.hasOwn(this.saved, key) ? this.saved[key] : null; },
  set(key, value) { this.save({ [key]: String(value) }); },
  send: makeSaver('/api/settings', 'settings'),
  save(changes) {
    Object.assign(this.saved, changes);
    this.send(changes);
  },
};
window.hqPrefs = prefs; // the Field Manual keeps its theme and last page here too

/** The reader's collections: favourites, named collections, ticked collectibles, places marked
    as discovered, saved routes, map views and street starts, recent searches. One JSON document
    in the user's settings folder (/api/userdata), read once at start and saved a part at a time.
    Everything goes through get/set here, so another backing store (a sync service) could replace
    the fetch calls without touching the pages. */
/** Parts kept separately for Jason and for Lucia when the reader picks a character profile
    (Settings). The "Shared" profile keeps the plain names, so nothing saved earlier moves. */
const PROFILE_PARTS = new Set(['favourites', 'favourite-pins', 'collections', 'discovered', 'collectible-ticks',
  'guide-checks', 'routes', 'map-views', 'street-starts', 'journal', 'weapon-locker', 'garage', 'trophies-earned', 'cheats-done', 'challenges-done', 'map-markers']);
const UserStore = {
  data: {},
  listeners: new Set(),
  /** Read once, before the first page is drawn. If the app can't read the file (it is locked by
      antivirus or another program, say), it is asked again a few times. If it still can't, nothing
      is saved this session: saving a part over data that was never read would replace it. */
  async load() {
    for (const wait of [0, 500, 1500, 3000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      try {
        const answer = await fetch('/api/userdata', { cache: 'no-store' });
        if (!answer.ok) continue;
        this.data = await answer.json();
        const aside = answer.headers.get('x-userdata-set-aside');
        if (aside) saveTrouble('damaged', `Your saved data could not be read: the file was damaged, so it was kept as ${aside} in your settings folder and the app started with nothing saved`, true);
        this.opened();
        return;
      } catch { /* asked again */ }
    }
    saveTrouble('unreadable', 'Your saved data could not be read, so nothing you change will be saved until the app is restarted (saving now could overwrite it)', true);
  },
  // Sends wait until the saved data has been read (load() opens the gate).
  gate: null,
  opened: null,
  send: null,
  /** '' (shared), 'jason' or 'lucia'. */
  profile() { const p = prefs.get('profile'); return p === 'jason' || p === 'lucia' ? p : ''; },
  /** The stored name of a part for the current profile: "favourites" or "jason-favourites". */
  key(part) { const p = this.profile(); return p && PROFILE_PARTS.has(part) ? `${p}-${part}` : part; },
  get(part, fallback) { const k = this.key(part); return Object.hasOwn(this.data, k) ? this.data[k] : fallback; },
  set(part, value) {
    const k = this.key(part);
    if (value === null || value === undefined) delete this.data[k]; else this.data[k] = value;
    this.send({ [k]: value ?? null });
    this.listeners.forEach((fn) => fn(part));
  },
  /** After the profile changes: everything listening redraws from the other profile's parts. */
  switched() { this.listeners.forEach((fn) => fn('*')); document.documentElement.dataset.hqProfile = this.profile() || 'shared'; },
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  // Small helpers for the common shapes: a list of keys (favourites, discovered) and a set of ticks.
  has(part, key) { return this.get(part, []).includes(key); },
  toggle(part, key) {
    const list = this.get(part, []);
    const on = !list.includes(key);
    this.set(part, on ? [...list, key] : list.filter((k) => k !== key));
    return on;
  },
  ticked(part, key) { return this.get(part, {})[key] === 1; },
  tick(part, key, on) {
    const ticks = { ...this.get(part, {}) };
    if (on) ticks[key] = 1; else delete ticks[key];
    this.set(part, ticks);
  },
};
UserStore.gate = new Promise((resolve) => { UserStore.opened = resolve; });
UserStore.send = makeSaver('/api/userdata', 'saved data', UserStore.gate);
window.UserStore = UserStore;

/**
 * Ask before something that cannot be undone, in the app's own dialog (not the browser's).
 * Resolves true when the reader confirms. hqConfirm({ title, text, ok: 'Delete', danger: true }).
 */
function hqConfirm({ title, text, ok = 'Confirm', cancel = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'confirm-dialog';
    dialog.setAttribute('aria-labelledby', 'confirm-title');
    dialog.innerHTML = `<div class="confirm-body"><h2 id="confirm-title">${esc(title)}</h2><p>${esc(text)}</p></div>
      <div class="confirm-foot"><button type="button" class="btn btn-small btn-outline" data-cancel>${esc(cancel)}</button>
      <button type="button" class="btn btn-small ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(ok)}</button></div>`;
    document.body.append(dialog);
    const done = (answer) => { dialog.close(); dialog.remove(); resolve(answer); };
    dialog.addEventListener('click', (e) => {
      if (e.target.closest('[data-ok]')) done(true);
      else if (e.target.closest('[data-cancel]') || e.target === dialog) done(false);
    });
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
    dialog.showModal();
    dialog.querySelector('[data-cancel]').focus();
  });
}
window.hqConfirm = hqConfirm;

/** Pages added by ui/explore.js (saved places, the collectible tracker, progress, settings). */
const EXTRA_PAGES = {};
/** Called after every page is drawn, with (page, a, b, params): ui/explore.js adds entry actions here. */
const AFTER_RENDER = [];
// Each verification panel fills its Evidence line from the picture's media record once the page is drawn.
AFTER_RENDER.push(() => fillEvidence(view));

// ---------- spoilers ----------

// Entries marked `spoiler` stay blurred until the reader presses the eye on them: one at a
// time (for this session) or all at once with the remembered switch in the top bar. On first
// opening, the app says so and asks which the reader wants (askAboutSpoilers).
let showSpoilers = false; // set from the saved choice at boot
const revealed = new Set();
const SPOILER_HINT = 'Spoiler hidden. Open the entry and press the eye to show it.';

const isHidden = (section, entry) => entry.spoiler === true && !showSpoilers && !revealed.has(`${section}/${entry.slug}`);
const hasSpoilers = () => [...state.wiki.categories.map((c) => c.key), ...Object.keys(FIXED_LABELS)]
  .some((key) => (state.wiki[key] || []).some((e) => e.spoiler === true));
const spoilerLabel = '<span class="conf conf-spoiler" title="Contains story or late-game details">Spoiler</span>';
const EYE = '<svg class="eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.2 12S5.8 5.6 12 5.6 21.8 12 21.8 12 18.2 18.4 12 18.4 2.2 12 2.2 12z"/><circle cx="12" cy="12" r="3.1"/></svg>';
const EYE_SHUT = EYE.replace('</svg>', '<path d="M4.2 3.8l15.6 16.4"/></svg>');

/** The global switch. Shown only once the wiki actually holds spoiler entries. */
const spoilerToggle = () => (hasSpoilers()
  ? `<button type="button" class="toggle${showSpoilers ? ' is-active' : ''}" data-spoilers="${showSpoilers ? 'off' : 'on'}" aria-pressed="${showSpoilers}">Spoilers: ${showSpoilers ? 'shown' : 'hidden'}</button>`
  : '');

/** The eye in the top bar: open when spoilers are shown, struck through when they are blurred. */
function syncSpoilerSwitch() {
  const button = document.getElementById('spoiler-switch');
  if (!button) return;
  const label = showSpoilers ? 'Spoilers are shown. Press to blur them.' : 'Spoilers are blurred. Press to show them.';
  button.dataset.spoilers = showSpoilers ? 'off' : 'on';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.classList.toggle('is-active', showSpoilers);
  button.innerHTML = showSpoilers ? EYE : EYE_SHUT;
  button.hidden = false;
}

/** Show or blur every spoiler, and remember it. */
function setSpoilers(on, alsoSave = {}) {
  showSpoilers = on;
  if (!on) revealed.clear();
  prefs.save({ 'show-spoilers': on ? '1' : '0', ...alsoSave });
  syncSpoilerSwitch();
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-spoilers], [data-reveal]');
  if (!button || !state.wiki) return;
  if (button.dataset.reveal) revealed.add(button.dataset.reveal);
  else setSpoilers(button.dataset.spoilers === 'on');
  const top = window.scrollY;
  route();
  window.scrollTo(0, top);
});

/** A closed spoiler: what would be shown, blurred and out of reach, under an eye that opens it. */
function veil(section, entry, html, kind = '') {
  return `<div class="veil${kind ? ` veil-${kind}` : ''}">
    <div class="veil-content" inert aria-hidden="true">${html}</div>
    <button type="button" class="veil-eye" data-reveal="${esc(`${section}/${entry.slug}`)}" title="Contains story or late-game details">${EYE}<span>Show spoiler</span></button>
  </div>`;
}

/** `html` as it is, or blurred under an eye while the entry is a closed spoiler. */
const closable = (section, entry, html) => (isHidden(section, entry) ? veil(section, entry, html) : html);

/** Asked once, the first time the app is opened. The answer is saved, so an update does not ask again. */
function askAboutSpoilers() {
  const box = document.createElement('dialog');
  box.className = 'spoiler-ask';
  box.setAttribute('aria-labelledby', 'spoiler-ask-title');
  // The Store edition carries none of the game's pictures, so there the box is text only.
  // It also asks for the two choices a reader makes once: the language (the box changes as soon as one
  // is picked) and which intro plays at start-up (not in the Store edition, which has one).
  const lang = prefs.get('language') || '';
  const intro = prefs.get('intro') || 'entry';
  const INTROS = [['entry', 'Entry screen', 'The artwork loop'], ['classic', 'Classic', 'Character clips and the VI logo'], ['official', 'Official', 'The game’s own start-up, with music']];
  box.innerHTML = `${STORE ? '' : '<img class="spoiler-ask-art" src="/images/artwork/vice-city-sunset.jpg" alt="">'}<form method="dialog">
    <div class="setup-ask">
      ${window.I18n ? `<label class="setup-ask-lang"><span class="setup-ask-label">Language</span>
        <select name="language" translate="no">
          <option value="" ${lang === '' ? 'selected' : ''}>${esc(window.I18n.t('Same as the system'))}</option>
          ${window.I18n.LANGS.map(([c, own, english]) => `<option value="${c}" lang="${c}" ${lang === c ? 'selected' : ''}>${esc(own === english ? own : `${own} (${english})`)}</option>`).join('')}
        </select></label>` : ''}
      ${STORE ? '' : `<fieldset class="setup-ask-intro"><legend class="setup-ask-label">Start-up</legend>
        ${INTROS.map(([v, name, note]) => `<label><input type="radio" name="intro" value="${v}" ${intro === v ? 'checked' : ''}><b>${name}</b><small>${note}</small></label>`).join('')}
      </fieldset>`}
    </div>
    <h2 id="spoiler-ask-title">This app can contain spoilers</h2>
    <p>It covers the story, people and places of Grand Theft Auto VI. Anything marked as a spoiler is blurred, with an eye on it. Press the eye to show it.</p>
    <label class="spoiler-ask-check"><input type="checkbox" name="spoilers" ${prefs.get('spoiler-notice') === '1' && showSpoilers ? 'checked' : ''}><span>I don't mind spoilers. Show everything.</span></label>
    <p class="muted">You can change all of this at any time in Settings, and spoilers with the eye in the top bar.</p>
    <button class="btn btn-primary">Continue</button>
  </form>`;
  box.querySelector('select[name="language"]')?.addEventListener('change', (e) => {
    prefs.set('language', e.target.value);
    window.I18n.use(e.target.value);
  });
  // Closing it any way (the button, Enter, Escape) is an answer: spoilers stay blurred unless the box is ticked.
  box.addEventListener('close', () => {
    const picked = box.querySelector('input[name="intro"]:checked');
    if (picked) prefs.set('intro', picked.value);
    setSpoilers(box.querySelector('input[name="spoilers"]').checked, { 'spoiler-notice': '1', 'setup-seen': '1' });
    box.remove();
    const top = window.scrollY;
    route();
    window.scrollTo(0, top);
    showCollaborator(); // the next thing a first opening shows
  });
  document.body.append(box);
  box.showModal();
}

/** The collaborator the app introduces when it opens. A new one gets a new `id`, so it is shown once
    to everybody, including readers who closed the note about the one before. */
const COLLABORATOR = {
  id: 'the-gta-wiki',
  name: 'The GTA Wiki',
  url: 'https://thegtawiki.com',
  site: 'TheGTAWiki.com',
  what: 'A directory of Grand Theft Auto facts for every game in the series, each one with its source. It is built to be read two ways: browsed by people, and queried by AI assistants such as ChatGPT and Claude, so that what they say about the games is correct and up to date.',
  who: 'It is run by Inertia, a moderator of r/grandtheftauto.',
  together: 'GTA 6 HQ and The GTA Wiki now work together, starting with a guide to this app on the wiki.',
};

/** Shown once, when the app opens (after the intro and the spoiler notice): who the app is working with. */
function showCollaborator() {
  if (prefs.get('collab-seen') === COLLABORATOR.id || document.documentElement.classList.contains('is-stream')) return;
  if (document.querySelector('dialog.collab-note, dialog.spoiler-ask')) return;
  const c = COLLABORATOR;
  const box = document.createElement('dialog');
  box.className = 'collab-note';
  box.setAttribute('aria-labelledby', 'collab-note-title');
  box.innerHTML = `<div class="collab-art" aria-hidden="true"><span class="collab-side"><img src="/images/gta6.png" alt=""><b>GTA 6 HQ</b></span><i>&times;</i><span class="collab-side"><b class="collab-mark">${esc(c.name)}</b></span></div>
    <form method="dialog">
      <span class="collab-kicker">New collaborator</span>
      <h2 id="collab-note-title">${esc(c.name)}</h2>
      <p>${esc(c.what)}</p>
      <p>${esc(c.who)} ${esc(c.together)}</p>
      <div class="collab-actions">
        <a class="btn btn-primary" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">Visit ${esc(c.site)}</a>
        <button class="btn">Continue</button>
      </div>
      <p class="muted">${esc(c.name)} is its own site. Like this app, it is not affiliated with Rockstar Games.</p>
    </form>`;
  // Closing it any way (Continue, Enter, Escape) is enough: it is not shown again.
  box.addEventListener('close', () => { prefs.set('collab-seen', c.id); box.remove(); });
  document.body.append(box);
  box.showModal();
  box.querySelector('button').focus();
}

/** The line above an open spoiler entry, with the way to close it again. */
const spoilerNote = (entry) => (entry.spoiler === true
  ? `<p class="spoiler-note">${spoilerLabel} <button type="button" class="toggle" data-spoilers="off">Hide spoilers</button></p>`
  : '');

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

/** Where an entry lives in the app. */
function entryLink(section, slug) {
  if (section === 'characters' || section === 'locations') return `#/${section}/${slug}`;
  if (section in FIXED_LABELS) return '#/intel';
  return `#/wiki/${section}/${slug}`;
}

/** "characters/jason-duval" -> { section, entry } (or null if it does not exist). */
function resolve(ref) {
  const [section, slug] = String(ref).split('/');
  const entry = (state.wiki[section] || []).find((e) => e.slug === slug);
  return entry ? { section, entry } : null;
}

function artKind(section, entry) {
  if (section === 'characters') return 'portrait';
  return entry.art || category(section)?.art || 'city';
}

/** A wallpaper as a tile. With a poster on file the video itself is not fetched until it is played;
    without one, its own frame four seconds in stands as the picture. */
function videoTile(item, extra = '') {
  return item.poster
    ? `<video src="${esc(item.src)}" poster="${esc(item.poster)}" muted ${extra} playsinline preload="none" aria-hidden="true"></video>`
    : `<video src="${esc(item.src)}#t=4" muted ${extra} playsinline preload="metadata" aria-hidden="true"></video>`;
}

/** A photo if the entry has one, otherwise a picture the app can make for it (autoArt), otherwise the
    "no artwork on file" panel. `section` lets the made picture find the entry's map spot and family. */
function picture(entry, kind, section = '') {
  if (entry.image) {
    return `<img src="${esc(entry.image)}" alt="" loading="lazy" data-fallback="${esc(entry.slug || entry.name)}|${esc(kind)}">`;
  }
  return autoArt(section, entry) || postcard(entry.slug || entry.name, kind);
}

// ---------- pictures for entries without a photo ----------
// Made from what the app already holds, so nothing is invented: a collectible card shows its set's
// cover; anything with a known spot shows that spot on Rockstar's official map with its game blip; a
// collectible with no spot shows its family's blip; a radio station shows a radio dial with its name.
// Names are compared without accents, 'the', a trailing ' - Place', brackets, or the family words a
// pin and an entry put in different places ('Under the Bridge: X' / 'X (Under the Bridge)').
const NORM_CACHE = new Map();
const normName = (s) => {
  if (NORM_CACHE.has(s)) return NORM_CACHE.get(s);
  const v = normNameRaw(s);
  NORM_CACHE.set(s, v);
  return v;
};
const normNameRaw = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/\s+-\s+[^-]+$/, '').replace(/\(.*?\)/g, ' ').replace(/under the bridge|street art/g, ' ')
  .replace(/\b(the|card|set|b a m)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
// A collectible's "type" fact -> the map kind whose blip stands for its family.
const FAMILY_KIND = [
  [/under the bridge/i, 'Under the Bridge'], [/stunt jump/i, 'Stunt Jumps'], [/base jump/i, 'BASE Jumps'], [/knife flight/i, 'Knife Flights'],
  [/kenton/i, "Kenton's Treasure"], [/waink curiosit/i, 'WAiNK Curiosities'], [/waink landmark/i, 'WAiNK Landmarks'], [/waink sculpture/i, 'Sculptures'],
  [/no flusher/i, 'WAiNK No Flusher Tags'], [/pee-?wee/i, 'WAiNK Pee-Wee Billboards'], [/waink/i, 'WAiNK Curiosities'], [/ahol/i, 'AHOL Street Art'],
  [/magazine|book|comic/i, 'Magazines and Books'], [/meditation/i, 'Meditation Spots'], [/flamingo/i, 'Cocaine Flamingos'], [/playlist/i, 'Unique Playlists'],
  [/mural/i, '1010 Murals'], [/watch/i, 'Luxury Watches'], [/meteorite/i, 'Meteorites'], [/hidden package/i, 'Hidden Packages'], [/scoop/i, 'SCOOP Containers'],
  [/bottle/i, 'Messages in a Bottle'], [/shipwreck/i, 'Shipwrecks'], [/underwater/i, 'Underwater Discoveries'], [/treasure/i, 'Treasures'],
  [/loot box/i, 'Yellow Loot Boxes'], [/safe\b/i, 'Safes'], [/collectible card/i, 'Vice City Flamingos cards'],
];
let artIndex = null;
let artIndexFor = null;
function artLookup() {
  if (artIndexFor === state.wiki && artIndex) return artIndex;
  const byRef = new Map();
  const byName = new Map();
  for (const m of state.wiki.map?.markers || []) {
    if (!validPosition(m)) continue;
    const ref = m.location ? `locations/${m.location}` : m.entry;
    if (ref && !byRef.has(ref)) byRef.set(ref, m);
    const key = normName(m.name);
    byName.set(key, byName.has(key) ? null : m); // a name on two pins is not a safe match
  }
  const sets = (state.wiki.collectibles || []).filter((e) => e.slug.startsWith('card-set-') && e.image)
    .map((e) => ({ words: normName(e.name).split(' '), image: e.image }));
  // The map's own place labels (regions, districts, towns): where an area sits, for entries with no pin.
  const places = new Map((state.wiki.map?.places || []).filter(validPosition).map((p) => [normName(p.name), p]));
  artIndex = { byRef, byName, sets, places, centres: new Map() };
  artIndexFor = state.wiki;
  return artIndex;
}

/** Where an entry sits on the map, if known: its own x/y, a pin pointing at it, or the one pin with its name. */
function spotOf(section, entry) {
  if (validPosition(entry)) return { x: entry.x, y: entry.y, kind: '' };
  const { byRef, byName, places } = artLookup();
  const label = section === 'locations' ? places.get(normName(entry.name)) : null;
  return byRef.get(`${section}/${entry.slug}`) || byName.get(normName(entry.name)) || (label ? { x: label.x, y: label.y, kind: '' } : null);
}

/**
 * The middle of a named area that has no pin or label of its own (a county, say): the average of
 * where the locations filed under it sit. Null when fewer than two of them have a known place.
 */
function regionCentre(name) {
  const key = normName(name);
  if (!key) return null;
  const { centres } = artLookup();
  if (centres.has(key)) return centres.get(key);
  centres.set(key, null); // while it is worked out, so a region that names itself cannot loop
  const inside = (state.wiki.locations || []).filter((l) => normName(l.name) !== key
    && String(l.facts?.region || l.region || '').split(/[,;/]| and /).some((part) => normName(part) === key))
    .map((l) => spotOf('locations', l)).filter(Boolean);
  const centre = inside.length >= 2 ? { x: inside.reduce((t, s) => t + s.x, 0) / inside.length, y: inside.reduce((t, s) => t + s.y, 0) / inside.length } : null;
  centres.set(key, centre);
  return centre;
}

function familyKind(entry) {
  const type = String(entry.facts?.type || '');
  return (FAMILY_KIND.find(([re]) => re.test(type)) || [])[1] || '';
}

/** The cover of the card set a collectible card belongs to ("Collectible card (Liberty Swingers)"). */
function cardSetCover(entry) {
  const m = String(entry.facts?.type || '').match(/collectible card \((.+)\)/i);
  if (!m) return '';
  const want = normName(m[1]).split(' ');
  let best = null;
  let score = 0;
  for (const s of artLookup().sets) {
    const shared = want.filter((w) => s.words.includes(w)).length / Math.max(want.length, s.words.length);
    if (shared > score) { score = shared; best = s; }
  }
  return score >= 0.5 ? best.image : '';
}

/** A made picture for an entry without a photo, or '' when there is nothing honest to show. Kept per
    entry until the data or the spoiler setting changes. */
let autoArtCache = new WeakMap();
function autoArt(section, entry) {
  if (!entry || entry.image) return '';
  const key = `${section}|${showSpoilers}`;
  if (artIndexFor !== state.wiki) { autoArtCache = new WeakMap(); artLookup(); }
  const hit = autoArtCache.get(entry);
  if (hit && hit.key === key) return hit.html;
  const html = makeAutoArt(section, entry);
  autoArtCache.set(entry, { key, html });
  return html;
}

function makeAutoArt(section, entry) {
  if (section === 'music') {
    const band = /talk/i.test(entry.facts?.type || entry.summary || '') ? 'Talk' : 'FM';
    const hue = [...String(entry.name)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
    return `<div class="auto-art auto-radio" role="img" aria-label="${esc(entry.name)} radio station" style="--h:${hue}"><span class="auto-radio-band">${band}</span><b>${esc(entry.name)}</b><span class="auto-radio-dial" aria-hidden="true"></span></div>`;
  }
  if (STORE) return '';
  if (section === 'collectibles') {
    const cover = cardSetCover(entry);
    if (cover) return `<div class="auto-art auto-card"><img src="${esc(cover)}" alt="" loading="lazy"><span class="auto-tag">Set cover</span></div>`;
  }
  const spot = spotOf(section, entry);
  const kind = spot?.kind || (section === 'collectibles' ? familyKind(entry) : '');
  const blip = kind ? blipOf({ kind, category: '' }) : '';
  if (spot && state.wiki.map?.image) {
    const x = (spot.x * 100).toFixed(2);
    const y = (spot.y * 100).toFixed(2);
    return `<div class="auto-art auto-map" role="img" aria-label="Where it is on the map" style="--x:${x}%;--y:${y}%;background-image:url('${esc(state.wiki.map.image)}')">
      ${blip ? `<img class="auto-map-blip" src="${blip}" alt="">` : '<i class="auto-map-dot"></i>'}<span class="auto-tag">On the map</span></div>`;
  }
  if (blip) return `<div class="auto-art auto-blip"><img src="${blip}" alt=""><span class="auto-tag">${esc(kind)}</span></div>`;
  // A variant (a unique weapon, a police or taxi version) shows its base model's picture.
  if (section === 'weapons' || section === 'vehicles') {
    const base = baseModelOf(section, entry);
    if (base) return `<div class="auto-art auto-card auto-base"><img src="${esc(base.image)}" alt="" loading="lazy"><span class="auto-tag">Base: ${esc(base.name)}</span></div>`;
  }
  // An activity shows the blip of its kind ("Top Fun Drones: Hamlet" -> the drone race blip).
  const actKind = section === 'activities' ? activityKind(entry) : section === 'businesses' ? businessKind(entry) : '';
  if (actKind) return `<div class="auto-art auto-blip"><img src="${blipOf({ kind: actKind, category: '' })}" alt=""><span class="auto-tag">${esc(actKind)}</span></div>`;
  // Last: the area it is in, marked on the map (the region's own pin, so the spot is approximate).
  const area = areaSpot(entry);
  if (area && state.wiki.map?.image) {
    return `<div class="auto-art auto-map auto-area" role="img" aria-label="${esc(area.name)} on the map" style="--x:${(area.x * 100).toFixed(2)}%;--y:${(area.y * 100).toFixed(2)}%;background-image:url('${esc(state.wiki.map.image)}')">
      <i class="auto-map-ring"></i><span class="auto-tag">In ${esc(area.name)}</span></div>`;
  }
  // A place with no pin, label or located region still goes on the map rather than a drawn postcard:
  // an area that other places are filed under is ringed at their middle; anything else is shown
  // on the whole of Leonida, which is all that is known of where it is.
  if (section === 'locations' && state.wiki.map?.image) {
    const own = regionCentre(entry.name);
    if (own) {
      return `<div class="auto-art auto-map auto-area" role="img" aria-label="${esc(entry.name)} on the map" style="--x:${(own.x * 100).toFixed(2)}%;--y:${(own.y * 100).toFixed(2)}%;background-image:url('${esc(state.wiki.map.image)}')">
      <i class="auto-map-ring"></i><span class="auto-tag">${esc(entry.name)}</span></div>`;
    }
    return `<div class="auto-art auto-map auto-state" role="img" aria-label="The State of Leonida" style="background-image:url('${esc(state.wiki.map.image)}')"><span class="auto-tag">In Leonida</span></div>`;
  }
  return '';
}

/** The entry in the same section whose name this one's ends with or contains (longest such name wins). */
function baseModelOf(section, entry) {
  const mine = ` ${normName(entry.name)} `;
  let best = null;
  for (const e of state.wiki[section] || []) {
    if (!e.image || e === entry || isHidden(section, e)) continue;
    const n = normName(e.name);
    if (n.length < 4 || n === mine.trim()) continue;
    if (mine.includes(` ${n} `) && (!best || n.length > normName(best.name).length)) best = e;
  }
  if (!best && section === 'vehicles') {
    // A service version ("Interstate Stockade Police '99", "Bravado Sojourn Taxi") is its stock model with a job word added.
    const stock = normName(entry.name).replace(/\b(police|taxi|news|cruiser|ambulance|fire|sheriff|vcia|lspd|park ranger|security|prison|swat|unmarked|g2)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (stock && stock !== normName(entry.name)) {
      const words = stock.split(' ');
      best = (state.wiki.vehicles || []).find((e) => e.image && e !== entry && normName(e.name) === stock)
        || (state.wiki.vehicles || []).find((e) => e.image && e !== entry && words.length > 1 && words.slice(-2).every((w) => normName(e.name).split(' ').includes(w)))
        || null;
    }
  }
  if (best || section !== 'weapons') return best;
  // A named weapon variant shares its model code with the stock gun ("Raul's 1992" -> the 1992 pistol).
  const codes = String(entry.name).match(/\b[A-Z]*-?\d[\w.-]*/gi) || [];
  for (const code of codes.reverse()) {
    const re = new RegExp(`(^|[\\s'])${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|\\s)`, 'i');
    const donors = (state.wiki.weapons || []).filter((e) => e.image && e !== entry && !isHidden('weapons', e) && re.test(e.name));
    if (donors.length) return donors.sort((a, b) => a.name.length - b.name.length)[0];
  }
  return null;
}

const ACTIVITY_KIND = [
  [/drone/i, 'Drones'], [/mini.?golf/i, 'Mini Golf'], [/golf/i, 'Golf'], [/basketball|hoop/i, 'Basketball Hoops'], [/pool|billiard/i, 'Pool Tables'],
  [/arcade/i, 'Arcade Machines'], [/fishing|fish\b/i, 'Fishing Spots'], [/hunt/i, 'Hunting Spots'], [/race|racing/i, 'Races'], [/shooting|range/i, 'Shooting Range Challenges'],
  [/gym|fitness|workout/i, 'Fitness'], [/darts?\b/i, 'Darts'], [/car meet/i, 'Car Meets'], [/bowling/i, 'Fitness'], [/tattoo/i, 'Tattoo Parlors'],
  [/strip|club|dance/i, 'Nightclubs'], [/meditat/i, 'Meditation Spots'], [/stunt/i, 'Stunt Jumps'], [/base jump/i, 'BASE Jumps'],
];
const BUSINESS_KIND = [
  [/^garage/i, 'Garages'], [/mod shop/i, 'Mod Shops'], [/gun store/i, 'Standard Gun Shops'], [/tattoo/i, 'Tattoo Parlors'], [/salon|barber/i, 'Barbers and Salons'],
  [/^bank/i, 'Bank Jobs'], [/payday/i, 'Payday Loan Stores'], [/pawn/i, 'Pawn Shops'], [/jewel/i, 'Jewelry Stores'], [/electronics/i, 'Electronics'],
  [/liquor/i, 'Liquor Stores'], [/fast food/i, 'Fast Food'], [/clothing/i, 'Streetwear'], [/footwear/i, 'Shoe Shops'], [/car wash/i, 'Car Washes'],
  [/gas station/i, 'Gas Stations'], [/convenience/i, 'Convenience Stores'], [/respray|repair/i, 'Paint Shops'], [/\bbar\b/i, 'Bars'],
  [/rac(e|ing)/i, 'Races'], [/shooting range/i, 'Shooting Range Challenges'], [/mini golf/i, 'Mini Golf'], [/golf/i, 'Golf'], [/stunt/i, 'Stunt Jumps'],
  [/gang operation|drug lab/i, 'Gang Operations'], [/book swap/i, 'Book Swaps'], [/dealership/i, 'Vehicle Dealers'],
];
function businessKind(entry) {
  const type = String(entry.facts?.type || '');
  return (BUSINESS_KIND.find(([re]) => re.test(type)) || [])[1] || '';
}

function activityKind(entry) {
  const text = `${entry.facts?.type || ''} ${entry.name}`;
  return (ACTIVITY_KIND.find(([re]) => re.test(text)) || [])[1] || '';
}

/** The region pin of the place an entry names in its region fact ("Little Cuba, Vice City" -> Little Cuba). */
function areaSpot(entry, depth = 0) {
  const region = String(entry.facts?.region || entry.region || '');
  if (!region) return null;
  const { byName, places } = artLookup();
  const parts = region.split(/[,;/]| and /);
  for (const part of parts) {
    const m = byName.get(normName(part)) || places.get(normName(part));
    if (m) return { x: m.x, y: m.y, name: part.trim() };
    const place = (state.wiki.locations || []).find((l) => normName(l.name) === normName(part));
    const s = place && spotOf('locations', place);
    if (s) return { x: s.x, y: s.y, name: place.name };
  }
  // No pin or label for the region itself: the middle of the places known to be in it.
  for (const part of parts) {
    const c = regionCentre(part);
    if (c) return { x: c.x, y: c.y, name: part.trim() };
  }
  // Still nothing: the region is itself an entry (North Kelly County) filed under a larger one that is
  // located (Kelly County), so climb to that. The picture then names the larger area it shows.
  if (depth < 3) {
    for (const part of parts) {
      const parent = (state.wiki.locations || []).find((l) => l !== entry && normName(l.name) === normName(part));
      const up = parent && areaSpot(parent, depth + 1);
      if (up) return up;
    }
  }
  return null;
}

/** The R and star of the top evidence tag, drawn as a single mark. The star's outline is the tag's own colour. */
const R_STAR = '<svg viewBox="0 0 20 16" aria-hidden="true"><text x="0.5" y="13.2" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="15.5" fill="currentColor">R</text><polygon points="14,5.6 15.3,9.2 19.1,9.3 16.1,11.7 17.2,15.4 14,13.2 10.8,15.4 11.9,11.7 8.9,9.3 12.7,9.2" fill="currentColor" stroke="#b79df0" stroke-width="1.3" stroke-linejoin="round" paint-order="stroke"/></svg>';

function badge(confidence) {
  const key = confidence in CONFIDENCE ? confidence : 'unknown';
  const [label, meaning] = CONFIDENCE[key];
  // The top label reads "R★ Verified": an R with a star set into its corner, drawn here as one mark.
  const mark = key === 'official' && !STORE ? `<b class="conf-mark">${R_STAR}</b><span class="sr-only">Rockstar </span>` : '';
  return `<span class="conf conf-${key}" title="${esc(meaning)}">${mark}${label}</span>`;
}

function formatDate(iso) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

/** Entries that lead with a picture: anything with artwork, and all people and places. */
const illustrated = (section, entry) => section !== 'achievements' && Boolean(entry.image || autoArt(section, entry));

/** FeatureTile: image-led card, or a text-only note when there is no artwork to lead with. */
function card(section, entry, kicker) {
  const tile = cardTile(section, entry, kicker);
  return isHidden(section, entry) ? veil(section, entry, tile) : tile;
}

/** A trophy: its icon beside its grade, name and requirement. Without the icon (the Store edition
    carries none) a plain disc in the grade's colour stands in. */
function trophyTile(entry) {
  const grade = String(entry.facts?.grade || 'Trophy');
  return `<a class="trophy trophy-${esc(grade.toLowerCase())}" href="${entryLink('achievements', entry.slug)}">
    ${entry.image && !STORE ? `<img src="${esc(entry.image)}" alt="" loading="lazy" width="64" height="64">` : '<span class="trophy-disc" aria-hidden="true"></span>'}
    <div><span class="kicker">${esc(grade)}${entry.facts?.secret === 'Yes' ? ', secret' : ''}${entry.facts?.gamerscore ? `, ${esc(entry.facts.gamerscore)}G` : ''}</span>
      <h3>${esc(entry.name)}</h3><p>${esc(entry.summary)}</p></div>
  </a>`;
}

function cardTile(section, entry, kicker) {
  if (section === 'achievements') return trophyTile(entry);
  if (!illustrated(section, entry)) {
    return `<a class="note" href="${entryLink(section, entry.slug)}">
      <div class="card-meta"><span class="kicker">${esc(kicker || sectionLabel(section))}</span>${badge(entry.confidence)}</div>
      <h3>${esc(entry.name)}</h3>
      <p>${esc(entry.summary)}</p>
    </a>`;
  }
  return `<a class="card" href="${entryLink(section, entry.slug)}">
    <div class="card-media">${picture(entry, artKind(section, entry), section)}
      <div class="card-over">${kicker ? `<span class="kicker">${esc(kicker)}</span>` : ''}<h3>${esc(entry.name)}</h3></div>
    </div>
    <div class="card-body"><p>${esc(entry.summary)}</p>${badge(entry.confidence)}</div>
  </a>`;
}

/** Image-led entries first in a feature grid, then the rest as text notes. */
function entryGrid(section, entries, kicker, gridClass) {
  const leads = (e) => illustrated(section, e);
  const lead = entries.filter(leads);
  const rest = entries.filter((e) => !leads(e));
  return `${lead.length ? `<div class="grid ${gridClass}">${lead.map((e) => card(section, e, kicker(e))).join('')}</div>` : ''}
    ${rest.length ? `<div class="grid grid-notes"${lead.length ? ' style="margin-top: var(--s7)"' : ''}>${rest.map((e) => card(section, e, kicker(e))).join('')}</div>` : ''}`;
}

/** Pictures for a page header's cards: the section's own entries first, then the rest of the encyclopedia. */
function headPool(section) {
  const wiki = state.wiki;
  if (!wiki?.categories) return [];
  const of = (key) => (wiki[key] || []).filter((e) => e.image && !isHidden(key, e)).map((e) => e.image);
  const own = section ? of(section) : [];
  // Without a section, take the categories in turn so the cards mix people, places and things.
  const lists = wiki.categories.map((c) => of(c.key)).filter((l) => l.length);
  const mixed = [];
  for (let i = 0; lists.some((l) => i < l.length); i += 1) lists.forEach((l) => { if (i < l.length) mixed.push(l[i]); });
  return [...new Set([...own, ...mixed])].slice(0, Math.max(own.length, 12));
}

/** A strip of three picture panels divided by slanted cuts, for the empty side of a page header. Decorative. */
function headCards(section) {
  const pool = headPool(section);
  if (pool.length < 3) return '';
  return `<div class="head-cards" aria-hidden="true" data-pool="${esc(JSON.stringify(pool))}" data-next="3">
    <div class="head-strip">${pool.slice(0, 3).map((src) => `<div class="head-card"><img class="is-on" src="${esc(src)}" alt=""><img alt=""></div>`).join('')}</div>
  </div>`;
}

// A title and one line. With `art` (a picture path) the head becomes a banner: the picture behind,
// darkened toward the text. The picture collage is kept for Home.
// Which picture each page's banner shows: the 1080p loading-screen set in images/loading/ (official GTA VI
// artwork graded as one series by scripts/make_loading_art.py; records in data/media.json).
// Pages not listed (Search, Settings, the error pages) keep the plain head.
const HEAD_ART = {
  Characters: 'muscle-car-couple', Locations: 'skyline-at-night', Intel: 'canal-police-raid', Media: 'car-meet', Saved: 'hilltop-sunset',
  'Collectible Tracker': 'gas-station', Progress: 'hot-pursuit', '100% Checklist': 'bank-job',
  'Discovery Journal': 'night-drive', 'Strangers and Freaks': 'biker-standoff', Properties: 'ocean-view', More: 'the-duffel',
};
const pageHead = (title, lede, section, art) => {
  const pic = STORE ? '' : art || (title === 'Compare Vehicles' ? '/images/vehicles/showroom-gts.jpg' : HEAD_ART[title] ? `/images/loading/${HEAD_ART[title]}.jpg` : '');
  return `<header class="page-head${pic ? ' page-head-art' : ''}"${pic ? ` style="--art:url('${esc(pic)}')"` : ''}>
  <div class="page-head-text"><h1>${esc(title)}</h1>${lede ? `<p>${esc(lede)}</p>` : ''}</div>
</header>`;
};

// The header panels are live: every few seconds the next picture slides down into one of them.
setInterval(() => {
  const cards = document.querySelector('.head-cards');
  if (!cards || document.hidden) return;
  let pool;
  try { pool = JSON.parse(cards.dataset.pool); } catch { return; }
  if (pool.length <= 3) return;
  const panels = cards.querySelectorAll('.head-card');
  const turn = Number(cards.dataset.turn || 0);
  const next = Number(cards.dataset.next || 3);
  const card = panels[turn % panels.length];
  const first = card.children[0], second = card.children[1];
  const shown = first.classList.contains('is-on') ? first : second;
  const waiting = shown === first ? second : first;
  waiting.onload = () => {
    // Park the incoming picture above the panel without animating, then let both slide down.
    waiting.classList.remove('is-out');
    waiting.classList.add('is-above');
    void waiting.offsetWidth;
    waiting.classList.remove('is-above');
    waiting.classList.add('is-on');
    shown.classList.remove('is-on');
    shown.classList.add('is-out');
  };
  waiting.src = pool[next % pool.length];
  cards.dataset.turn = String(turn + 1);
  cards.dataset.next = String((next + 1) % pool.length);
}, 3600);

/** The section whose pictures suit the page that is open, from its address. */
function railSection() {
  const [first, second] = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
  if (first === 'wiki') return second || '';
  return ['characters', 'locations', 'vehicles'].includes(first) ? first : '';
}

/** The back layer's pictures: the GTA VI loading-screen artwork (images/artwork/, records in data/media.json). */
const BACK_ART = ['jason-lucia-car-window', 'cal-hampton-boat', 'couple-on-muscle-car', 'brian-heder-boat-yard', 'seaplane-dock-man',
  'real-dimez-ocean-view', 'raul-bautista-duffel', 'boobie-ike-club', 'hotel-promenade-man', 'jason-motorbike-police', 'drequan-priest-jack-of-hearts',
  'jason-lucia-gas-station', 'hilltop-sunset', 'vice-city-skyline-night', 'jason-lucia-convertible-night', 'car-meet-selfie', 'canal-police-raid',
  'jason-lucia-nightclub', 'ricardo-gas-station', 'rusty-anchor-bar'].map((n) => `/images/artwork/${n}.webp`);

/**
 * The back layer: artwork rain down both sides of the window. Each side is a set of lanes. In a lane,
 * small cut-edge tiles fall slowly in runs: a run is one strip of one GTA VI artwork, chopped into
 * tiles, its leading (lowest) tile lit and the tiles behind it fading out, then a gap, then the next
 * run from another picture. Lanes differ in tile size and speed (larger tiles fall a little faster),
 * so the sides read as rain with depth while each bit is still plainly a piece of a picture.
 * A lane's tiles are written twice and the lane moves by half its height, so the fall has no seam;
 * only the lanes move (14 moving layers), not each tile. Everything comes from the tile's number, so
 * the rain is the same each time.
 */
const RAIN_LANES = [46, 34, 54, 38, 48, 32, 42]; // tile widths in px, from the window's edge inward
const RAIN_GAP = 6;
const RAIN_PIC_W = 640, RAIN_PIC_H = 360; // the size each picture is drawn at behind its tiles (shell.css .rain-bit)
function syncRails() {
  // The Store edition has no artwork folder; it keeps the section's own pictures.
  const pool = STORE ? headPool(railSection()) : BACK_ART;
  const key = pool.join('|');
  document.querySelectorAll('.rail').forEach((rail, side) => {
    rail.hidden = false;
    if (rail.dataset.key === key) return;
    rail.dataset.key = key;
    rail.classList.remove('rain');
    rail.classList.add('rain-col');
    if (pool.length < 4) { rail.innerHTML = ''; return; }
    const rnd = (n) => { const x = Math.sin((n + 1) * 12.9898 + side * 78.233) * 43758.5453; return x - Math.floor(x); };
    let n = 0;
    let offset = 0;
    rail.innerHTML = RAIN_LANES.map((w, lane) => {
      const h = Math.round(w * 1.14);
      const slots = Math.ceil(1500 / (h + RAIN_GAP));
      const cells = [];
      while (cells.length < slots) {
        // a gap of one to three empty places, then a run of three to seven tiles from one picture
        for (let g = 1 + Math.floor(rnd(n++) * 3); g > 0 && cells.length < slots; g--) cells.push(`<i class="rain-gap" style="height:${h}px"></i>`);
        // a run never outruns its picture: the strip (run x tile height) fits inside the picture's height
        const run = Math.min(3 + Math.floor(rnd(n++) * 5), slots - cells.length, Math.floor(RAIN_PIC_H / h));
        const src = pool[Math.floor(rnd(n++) * pool.length)];
        // where in the picture the strip is cut: the tiles of a run are one strip, top to bottom
        const x = Math.round(rnd(n++) * (RAIN_PIC_W - w));
        const y = Math.round(rnd(n++) * Math.max(0, RAIN_PIC_H - run * h));
        for (let j = 0; j < run; j++) {
          const head = j === run - 1;
          const fade = head ? 1 : Math.max(0.18, 0.85 - (run - 2 - j) * 0.17);
          cells.push(`<i class="rain-bit${head ? ' is-head' : ''}" style="height:${h}px;opacity:${fade.toFixed(2)};background-image:url('${esc(src)}');background-position:-${x}px -${y + j * h}px"></i>`);
        }
      }
      const speed = 13 + w * 0.34;                          // px a second: larger tiles a little faster
      const time = ((slots * (h + RAIN_GAP)) / speed).toFixed(1);
      const delay = (-rnd(n++) * Number(time)).toFixed(1);  // each lane already part-way through its fall
      const html = `<div class="rain-lane" style="--x:${offset}px;width:${w}px"><div class="rain-track" style="--t:${time}s;--d:${delay}s">${cells.join('')}${cells.join('')}</div></div>`;
      offset += w + RAIN_GAP + 2;
      return html;
    }).join('');
  });
}
window.addEventListener('hashchange', () => setTimeout(syncRails, 0));

// Home and the location pages open on a full-width picture with their title on it. The side columns
// stay hidden until that picture has scrolled out from under them, so they never cover it.
function markPastHero() {
  const hero = document.querySelector('#view .hero, #view .place-hero');
  const bar = document.querySelector('.topbar');
  document.body.classList.toggle('has-hero', Boolean(hero));
  document.body.classList.toggle('past-hero', !hero || hero.getBoundingClientRect().bottom <= (bar ? bar.getBoundingClientRect().bottom : 0) + 24);
}
// Scrolling fires many events a frame; the check reads layout, so it runs at most once a frame.
let pastHeroQueued = false;
window.addEventListener('scroll', () => {
  if (pastHeroQueued) return;
  pastHeroQueued = true;
  requestAnimationFrame(() => { pastHeroQueued = false; markPastHero(); });
}, { passive: true });
window.addEventListener('resize', markPastHero);


/**
 * How far an entry can be trusted, worked out from its own record (nothing here is a judgement of
 * this page's own): which sources it names, whether they are Rockstar's or independent of each other,
 * when it was last checked, the evidence behind its picture, and the game version it applies to.
 *   Confirmed            a Rockstar source, or two or more independent publishers
 *   Partially confirmed  one publisher, or sources that say they disagree on a detail
 *   Unverified           no source recorded
 */
function verification(entry) {
  const sources = (entry.sources || []).map((id) => state.wiki.sources?.[id]).filter(Boolean);
  const publishers = [...new Set(sources.map((s) => String(s.publisher || '').split(/[,(;]/)[0].trim().toLowerCase()).filter(Boolean))];
  const official = sources.some((s) => s.type === 'official') || entry.confidence === 'official';
  const disagree = (entry.body || []).some((b) => /\bdisagree(ment|s)?\b/i.test(b));
  // A theory stays a theory however many outlets repeat it (GTA Online's "theory" entries).
  const theory = (entry.tags || []).includes('theory');
  const level = !sources.length ? 'unverified' : (official || publishers.length >= 2) && !disagree && !theory ? 'confirmed' : 'partial';
  const label = { confirmed: 'Confirmed', partial: 'Partially confirmed', unverified: 'Unverified' }[level];
  const why = level === 'unverified' ? 'No source has been recorded for this entry yet.'
    : theory ? 'A theory, datamine or leak: outlets have reported it, but Rockstar has not confirmed it.'
    : official && !disagree ? 'Stated in Rockstar\'s own material.'
      : disagree ? `Its sources disagree on at least one detail; the text names both sides.`
        : publishers.length >= 2 ? `${publishers.length} independent publishers agree.` : 'Only one publisher has been found for it so far.';
  const days = entry.verified ? Math.floor((Date.now() - Date.parse(entry.verified)) / 86400000) : null;
  const key = entry.confidence in CONFIDENCE ? entry.confidence : 'unknown';
  return `<section class="verify verify-${level}" aria-label="Verification">
    <h2>Verification</h2>
    <dl class="verify-grid">
      <div><dt>Status</dt><dd><b class="verify-level">${label}</b> <span class="muted">${esc(why)}</span></dd></div>
      <div><dt>Confidence</dt><dd>${badge(entry.confidence)} <span class="muted">${esc(CONFIDENCE[key][1])}</span></dd></div>
      <div><dt>Source</dt><dd>${sources.length ? `${sources.length} ${sources.length === 1 ? 'source' : 'sources'} from ${publishers.length} ${publishers.length === 1 ? 'publisher' : 'publishers'}${official ? ', including Rockstar' : ''} (listed below)` : '<span class="muted">None recorded</span>'}</dd></div>
      <div><dt>Last checked</dt><dd>${entry.verified ? `${esc(formatDate(entry.verified))}${days !== null && days >= 0 ? ` <span class="muted">(${days === 0 ? 'today' : `${days} ${days === 1 ? 'day' : 'days'} ago`})</span>` : ''}` : '<span class="muted">Not recorded</span>'}</dd></div>
      <div><dt>Evidence</dt><dd data-evidence="${esc(entry.image || '')}">${entry.image ? '<span class="muted">Checking the picture\'s record…</span>' : '<span class="muted">The written sources below; no picture on file</span>'}</dd></div>
      <div><dt>Game version</dt><dd>${entry.version ? esc(entry.version) : `<span class="muted">Not recorded${entry.verified ? `; checked against the released game as of ${esc(formatDate(entry.verified))}` : ''}</span>`}</dd></div>
    </dl>
  </section>`;
}
let mediaRecords = null;
/** Fills each verification panel's Evidence line from the picture's media record (who made it, where it came from). */
function fillEvidence(root = document) {
  const cells = [...root.querySelectorAll('[data-evidence]')].filter((c) => c.dataset.evidence);
  if (!cells.length) return;
  (mediaRecords ||= getJson('/api/media').catch(() => null)).then((media) => {
    const all = media ? [...(media.images || []), ...(media.pictures || []), ...(media.videos || [])] : [];
    for (const cell of cells) {
      const src = cell.dataset.evidence.replace(/^\//, '');
      const rec = all.find((m) => String(m.src || m.file || '').replace(/^\//, '') === src);
      const credit = String(rec?.credit || rec?.creator || '').split(' · ')[0].trim();
      cell.innerHTML = rec ? `Picture: ${esc(credit || 'credit not recorded')} <span class="muted">(its full record is in the media list)</span>` : '<span class="muted">The written sources below; the picture\'s record was not found</span>';
    }
  });
}

/** Confidence, sources and last-checked date for an entry. */
function provenance(entry) {
  const sources = (entry.sources || []).map((id) => state.wiki.sources?.[id]).filter(Boolean);
  const key = entry.confidence in CONFIDENCE ? entry.confidence : 'unknown';
  return `${verification(entry)}<section class="provenance">
    <h2>Sources</h2>
    ${sources.length
      ? `<ul>${sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>
          <span class="muted">${esc(s.publisher)} · ${esc(s.type)}</span></li>`).join('')}</ul>`
      : '<p class="muted">No source has been recorded for this entry yet, so treat it as unverified.</p>'}
  </section>`;
}

/** A step-by-step guide ([{ text, picture?, spoiler? }]) as numbered steps, each picture opening full size. */
function entrySteps(key, entry) {
  const steps = Array.isArray(entry.steps) ? entry.steps : [];
  if (key === 'missions' && !steps.length) return missionStepsSlot(entry); // the Field Manual's walkthrough, as steps
  if (!steps.length || key === 'achievements') return ''; // trophies show theirs on the Trophies screen
  return `<section class="entry-steps-wrap"><h2>Step by step</h2><ol class="entry-steps">${steps.map((st, n) => {
    const body = `${st.picture ? `<button type="button" class="entry-step-pic" data-step-pic="${esc(st.picture)}" data-step-n="${n + 1}" aria-label="Show the step ${n + 1} picture full size"><img src="${esc(st.picture)}" alt="" loading="lazy"></button>` : ''}
      <div><span class="entry-step-n">Step ${n + 1}</span><p>${esc(String(st.text || '').replace(/\|\|/g, '').trim())}</p></div>`;
    return `<li class="entry-step${st.picture ? '' : ' entry-step-text'}">${st.spoiler && !showSpoilers ? veil(key, entry, body) : body}</li>`;
  }).join('')}</ol></section>`;
}
// ---------- missions as step-by-step guides (the Trophies screen's layout) ----------
// A mission's steps are the Field Manual's own walkthrough of it (data/manual.json, chapter "Missions":
// one numbered paragraph per mission), cut into its sentences. Nothing is written here. A step's picture
// is the mission's own for the first step, then the picture of a place, business, person, vehicle or
// weapon the step names, where the encyclopedia has one.
const isMission = (entry) => /mission$/i.test(String(entry?.facts?.type || ''));
let missionGuides = null;
function loadMissionGuides() {
  missionGuides ||= getJson('/api/manual').then((manual) => {
    const index = new Map();
    for (const chapter of manual.chapters || []) {
      if (chapter.title !== 'Missions') continue;
      for (const page of chapter.pages || []) {
        for (const block of page.blocks || []) {
          if (block.type !== 'numbered' || !block.title || !block.text) continue;
          // "Swamped (Meet Brian)": found by either name.
          const inner = (String(block.title).match(/\((.*?)\)/) || [])[1];
          for (const key of [normName(block.title), inner && normName(inner)]) if (key && !index.has(key)) index.set(key, { block, page: page.title });
        }
      }
    }
    return index;
  }).catch(() => new Map());
  return missionGuides;
}
/** { page, steps: [{ text, picture, spoiler }] } for a mission, or null when the manual has no walkthrough of it. */
function missionSteps(entry, index) {
  const names = [entry.name, ...(entry.aliases || []), entry.name.includes(':') ? entry.name.split(':').slice(1).join(':') : ''];
  const hit = names.map((n) => index.get(normName(n))).find(Boolean);
  if (!hit) return null;
  const raw = String(hit.block.text);
  const spoiler = raw.includes('||') || entry.spoiler === true;
  const steps = [];
  for (const part of raw.replace(/\|\|/g, '').trim().split(/(?<=[.!?])\s+(?=[\p{Lu}\d"'“(])/u)) {
    // A short fragment ("Reward: $1,200.") stays with the sentence before it.
    if (steps.length && (part.length < 30 || steps.at(-1).length < 30)) steps[steps.length - 1] += ` ${part}`; else steps.push(part);
  }
  const used = new Set();
  const pictureFor = (text, first) => {
    if (first && entry.image) { used.add(entry.image); return entry.image; }
    for (const section of ['locations', 'businesses', 'characters', 'vehicles', 'weapons']) {
      for (const h of namesIn(text, state.wiki[section])) {
        if (h.l.image && !used.has(h.l.image) && !isHidden(section, h.l)) { used.add(h.l.image); return h.l.image; }
      }
    }
    return '';
  };
  return { page: hit.page, steps: steps.map((text, i) => ({ text, picture: pictureFor(text, i === 0), spoiler })) };
}
function missionStepsHtml(entry, guide) {
  if (!guide) return '<p class="gm-locked">No step-by-step guide yet: the Field Manual has no walkthrough of this one.</p>';
  return `<h3 class="gm-sub">Step by step</h3><ol class="gm-steps">${guide.steps.map((st, n) => {
    const body = `<div class="gm-step-pic">${st.picture ? `<button type="button" class="gm-pic" data-gm-pic="${esc(st.picture)}" data-step-n="${n + 1}" aria-label="Show the step ${n + 1} picture full screen"><img src="${esc(st.picture)}" alt="" loading="lazy"></button>` : `<span>${icon('route')}</span>`}</div><div><span class="gm-step-n">Step ${n + 1}</span><p>${esc(st.text)}</p></div>`;
    return `<li class="gm-step">${st.spoiler && !showSpoilers ? veil('missions', entry, body) : body}</li>`;
  }).join('')}</ol>
  <p class="gm-note">The Field Manual's walkthrough (${esc(guide.page)}), step by step.</p>`;
}
/** Where a mission's steps go: filled once the manual has been read (it loads on first use and is kept). */
const missionStepsSlot = (entry) => (isMission(entry) ? `<div class="mission-steps" data-mission-steps="${esc(entry.slug)}"></div>` : '');
function fillMissionSteps(root = view) {
  const slots = [...root.querySelectorAll('[data-mission-steps]')].filter((slot) => !slot.dataset.filled);
  if (!slots.length) return;
  loadMissionGuides().then((index) => {
    for (const slot of slots) {
      if (!slot.isConnected || slot.dataset.filled) continue;
      const entry = (state.wiki.missions || []).find((m) => m.slug === slot.dataset.missionSteps);
      if (!entry) continue;
      slot.dataset.filled = '1';
      slot.innerHTML = missionStepsHtml(entry, missionSteps(entry, index));
    }
  });
}

/** Opens a step picture in the lightbox with its media record (credit, rights) when it has one. */
function wireStepPictures(entry) {
  view.querySelectorAll('[data-step-pic]').forEach((btn) => btn.addEventListener('click', async () => {
    const src = btn.dataset.stepPic;
    const media = await (mediaRecords ||= getJson('/api/media').catch(() => null));
    const rec = (media?.images || []).find((m) => String(m.src || '').replace(/^\//, '') === src.replace(/^\//, ''));
    openLightbox({ ...(rec || { rights: 'unknown', credit: '' }), type: 'image', src, alt: rec?.alt || '', title: `${entry.name}: step ${btn.dataset.stepN}`, related: [] }, btn);
  }));
}

/** Step pictures in the game-style guides (Trophy Guides, mission steps) open full screen when clicked,
    with their media record (credit, rights) when they have one. */
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('button.gm-pic[data-gm-pic]');
  if (!btn || typeof openLightbox !== 'function') return;
  const src = btn.dataset.gmPic;
  const media = await (mediaRecords ||= getJson('/api/media').catch(() => null));
  const rec = (media?.images || []).find((m) => String(m.src || '').replace(/^\//, '') === src.replace(/^\//, ''));
  const name = btn.closest('.gm-detail, .mission-steps, article')?.querySelector('.gm-title, h1, h2')?.textContent.trim() || 'Step';
  openLightbox({ ...(rec || { rights: 'unknown', credit: '' }), type: 'image', src, alt: rec?.alt || '', title: `${name}: step ${btn.dataset.stepN}`, related: [] }, btn);
});

function related(entry) {
  // Spoiler entries the reader hasn't opened are left out; with none left there is no section at all.
  const links = (entry.related || []).map(resolve).filter(Boolean).filter(({ section, entry: e }) => !isHidden(section, e));
  if (!links.length) return '';
  return `<section><h2>Related</h2><div class="related">
    ${links.map(({ section, entry: e }) => `<a href="${entryLink(section, e.slug)}"><span class="kicker">${esc(sectionLabel(section))}</span>${esc(e.name)}</a>`).join('')}
  </div></section>`;
}

/** Search tags under an entry, leaving out the ones that only repeat a word the page already shows
    in its name, type or facts ("taco" and "bomb" on Taco Bomb). */
const tags = (entry) => {
  const words = (text) => String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const said = ` ${words([entry.name, kickerOf(entry), ...Object.values(entry.facts || {}).flat()].join(' '))} `;
  const shown = [...new Set(entry.tags || [])].filter((t) => words(t) && !said.includes(` ${words(t)} `));
  return shown.length
    ? `<div class="tags">${shown.map((t) => `<a href="#/search?q=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>`
    : '';
};

/** An entry's paragraphs, with the first mention of each character, place, business and gang linked to
    its own page. The entry itself, and spoilers the reader has not opened, stay plain text. */
function paragraphs(entry) {
  const linked = new Set([entry.slug]);
  const people = (state.wiki.characters || []).map((c) => [c, giverName(c, 'gu')]).filter(([c, re]) => re && !isHidden('characters', c));
  return (entry.body || []).map((p) => {
    const hits = [];
    for (const [c, re] of people) {
      for (const m of p.matchAll(re)) {
        const start = m.index + m[1].length;
        hits.push({ start, end: start + m[2].length, section: 'characters', e: c });
      }
    }
    for (const section of ['locations', 'businesses', 'factions']) {
      for (const h of namesIn(p, state.wiki[section])) {
        if (!isHidden(section, h.l)) hits.push({ start: h.start, end: h.end, section, e: h.l });
      }
    }
    hits.sort((a, b) => a.start - b.start || b.end - a.end);
    let out = '';
    let at = 0;
    for (const h of hits) {
      if (h.start < at || linked.has(h.e.slug)) continue;
      linked.add(h.e.slug);
      out += esc(p.slice(at, h.start)) + `<a href="${entryLink(h.section, h.e.slug)}">${esc(p.slice(h.start, h.end))}</a>`;
      at = h.end;
    }
    return `<p>${out}${esc(p.slice(at))}</p>`;
  }).join('');
}

/** The label above a card or entry title: its class or type, where one is recorded. */
const kickerOf = (entry) => entry.class || entry.facts?.class || entry.facts?.type || '';

function factValue(field, value) {
  if (field.type === 'boolean') return value ? 'Yes' : 'No';
  if (field.type === 'list') return esc(value.join(', '));
  if (field.type === 'entry') {
    const target = resolve(value);
    return target ? `<a href="${entryLink(target.section, target.entry.slug)}">${esc(target.entry.name)}</a>` : esc(value);
  }
  // A type written all in lower case ("fast food") starts with a capital in the table.
  if (field.key === 'type' && typeof value === 'string') return esc(value.replace(/^\p{Ll}/u, (c) => c.toUpperCase()));
  return esc(value);
}

/** The facts table: the fields the entry's category declares, where a value is recorded. */
/** A mission's giver, with each character it names linked to their page (the same rule as "Missions from"). */
function giverLinks(text) {
  const hits = [];
  for (const c of state.wiki.characters || []) {
    const re = giverName(c, 'gu');
    if (!re) continue;
    for (const m of text.matchAll(re)) {
      const start = m.index + m[1].length;
      hits.push({ start, end: start + m[2].length, c });
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  let out = '';
  let at = 0;
  for (const h of hits) {
    if (h.start < at) continue; // overlaps a longer name already linked
    out += esc(text.slice(at, h.start)) + `<a href="${entryLink('characters', h.c.slug)}">${esc(text.slice(h.start, h.end))}</a>`;
    at = h.end;
  }
  return out + esc(text.slice(at));
}

/** Where some text names an entry (a place in Locations, a faction): each one found, by whole name. A place
    named inside a longer one that is also found ("Gellhorn" in "Port Gellhorn") does not count, nor one
    that runs straight into another capitalised word, a longer name of its own ("Gellhorn Outfitters"). */
const namesCache = new WeakMap(); // entries list -> { patterns, found: text -> hits }
function namesIn(text, entries) {
  if (!entries) return [];
  let cache = namesCache.get(entries);
  if (!cache) {
    cache = { patterns: [], found: new Map() };
    for (const l of entries) {
      // Two-letter names only with a digit ("M7"), so short words do not match by accident.
      if (!l.name || l.name.length < 2 || (l.name.length === 2 && !/\d/.test(l.name))) continue;
      const re = new RegExp(`(^|[^\\p{L}])(${l.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\p{L}]| \\p{Lu})`, 'gu');
      cache.patterns.push([l, re]);
    }
    namesCache.set(entries, cache);
  }
  const key = String(text);
  if (cache.found.has(key)) return cache.found.get(key);
  const hits = [];
  for (const [l, re] of cache.patterns) {
    re.lastIndex = 0;
    for (const m of String(text).matchAll(re)) {
      const start = m.index + m[1].length;
      hits.push({ start, end: start + m[2].length, l });
    }
  }
  const result = hits.filter((h) => !hits.some((o) => o !== h && o.start <= h.start && o.end >= h.end && o.end - o.start > h.end - h.start))
    .sort((a, b) => a.start - b.start);
  cache.found.set(key, result);
  return result;
}
const placesIn = (text) => namesIn(text, state.wiki.locations);
/** Text with each entry of a section it names linked to that entry's page (a mission's location, a character's affiliation). */
function nameLinks(text, section) {
  let out = '';
  let at = 0;
  for (const h of namesIn(text, state.wiki[section])) {
    if (h.start < at) continue;
    out += esc(text.slice(at, h.start)) + `<a href="${entryLink(section, h.l.slug)}">${esc(text.slice(h.start, h.end))}</a>`;
    at = h.end;
  }
  return out + esc(text.slice(at));
}
/** On a place's page, everything found there in one panel: a row of counts that jump to each list
    (missions, people, collectibles, businesses, activities), then the lists themselves. */
function placeHere(l) {
  let n = 0;
  const html = (missionsHere(l) + placeContents(l))
    .replace(/<(\/?)h2>/g, '<$1h3>')
    .replace(/<section class="maker-more">/g, () => `<section class="maker-more" id="here-${n++}">`);
  if (!n) return '';
  const jumps = [...html.matchAll(/<h3>([^<]+?) <span class="type-count">(\d+)<\/span>/g)]
    .map((m, i) => `<button type="button" class="chip-btn" data-here="${i}">${esc(m[1].replace(/ here$| who live here$/, ''))} <span class="chip-count">${m[2]}</span></button>`);
  return `<section class="place-here" aria-labelledby="place-here-h"><h2 id="place-here-h">What's here</h2>
    ${n > 1 ? `<nav class="tl-jump" aria-label="Jump to">${jumps.join('')}</nav>` : ''}${html}</section>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-here]');
  if (b) document.getElementById(`here-${b.dataset.here}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

/** On a place's page: the collectibles (family by family, each opening the tracker there), businesses and
    activities whose own place field names it, by the same whole-name rule as "Missions here". */
function placeContents(l) {
  const at = (text) => typeof text === 'string' && placesIn(text).some((h) => h.l.slug === l.slug);
  const SHOWN = 12;
  const chips = (title, section, list) => (list.length ? `<section class="maker-more"><h2>${title} <span class="type-count">${list.length}</span></h2>
    <ul>${list.sort(byName).map((e, i) => `<li${i >= SHOWN ? ' hidden' : ''}><a href="${entryLink(section, e.slug)}">${esc(isHidden(section, e) ? 'Spoiler' : e.name)}</a></li>`).join('')}
    ${list.length > SHOWN ? `<li class="maker-all"><button type="button" class="chip-btn" data-maker-all>Show all ${list.length}</button></li>` : ''}</ul></section>` : '');
  const finds = (window.trackerItems?.() || []).filter((it) => at(it.entry.facts?.region));
  const families = new Map();
  finds.forEach((it) => families.set(it.family, (families.get(it.family) || 0) + 1));
  const found = finds.length ? `<section class="maker-more"><h2>Collectibles here <span class="type-count">${finds.length}</span></h2>
    <ul>${[...families].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([f, n]) => `<li><a href="#/tracker?family=${encodeURIComponent(f)}&amp;place=${encodeURIComponent(l.slug)}">${esc(f)} <span class="chip-count">${n}</span></a></li>`).join('')}</ul></section>` : '';
  return chips('People who live here', 'characters', (state.wiki.characters || []).filter((e) => at(e.facts?.home)))
    + found
    + chips('Businesses here', 'businesses', (state.wiki.businesses || []).filter((e) => at(e.facts?.location)))
    + chips('Activities here', 'activities', (state.wiki.activities || []).filter((e) => at(e.facts?.location)));
}

/** A business owner: a faction by its name, otherwise a character by the giver rule ("Moses", "Kenton"). */
const ownerLinks = (text) => (namesIn(text, state.wiki.factions).length ? nameLinks(text, 'factions') : giverLinks(text));

/** On a faction's page: the characters whose affiliation names it, and the businesses it owns. */
function factionMembers(section, entry) {
  if (section !== 'factions') return '';
  const only = [entry]; // one list, so namesIn builds its pattern once for this page
  const list = (state.wiki.characters || [])
    .filter((c) => typeof c.facts?.affiliation === 'string' && namesIn(c.facts.affiliation, only).length).sort(byName);
  const run = (state.wiki.businesses || [])
    .filter((b) => typeof b.facts?.owner === 'string' && namesIn(b.facts.owner, only).length).sort(byName);
  const chips = (title, sec, items) => (items.length ? `<section class="maker-more"><h2>${title} <span class="type-count">${items.length}</span></h2>
    <ul>${items.map((e) => `<li><a href="${entryLink(sec, e.slug)}">${esc(isHidden(sec, e) ? 'Spoiler' : e.name)}</a></li>`).join('')}</ul></section>` : '');
  return chips('Members', 'characters', list) + chips('Businesses run', 'businesses', run);
}

/** On a place's page: the missions whose location names it, in story order. */
function missionsHere(l) {
  const list = (state.wiki.missions || [])
    .filter((m) => typeof m.facts?.location === 'string' && placesIn(m.facts.location).some((h) => h.l.slug === l.slug))
    .sort(storyCompare);
  if (!list.length) return '';
  const SHOWN = 12;
  return `<section class="maker-more"><h2>Missions here <span class="type-count">${list.length}</span></h2>
    <ul>${list.map((m, i) => `<li${i >= SHOWN ? ' hidden' : ''}><a href="${entryLink('missions', m.slug)}">${esc(isHidden('missions', m) ? 'Spoiler' : m.name)}</a></li>`).join('')}
    ${list.length > SHOWN ? `<li class="maker-all"><button type="button" class="chip-btn" data-maker-all>Show all ${list.length}</button></li>` : ''}</ul></section>`;
}

/** Facts whose text names other entries, linked to them: section.field -> how to link it. Each one is a
    whole-name match (see namesIn and giverName), so a name that is not an entry stays plain text. */
const FACT_LINKS = {
  'missions.giver': (text) => giverLinks(text),
  'missions.location': (text) => nameLinks(text, 'locations'),
  'characters.home': (text) => nameLinks(text, 'locations'),
  'characters.affiliation': (text) => nameLinks(text, 'factions'),
  'businesses.owner': (text) => ownerLinks(text),
  'factions.leader': (text) => giverLinks(text),
};

const FACT_HIDDEN = new Set(['menu_picture']);
function facts(section, entry) {
  const known = (value) => value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && !value.length);
  // FACT_HIDDEN: facts that feed a tool page rather than the table (a vehicle's menu picture is a file path).
  const rows = (category(section)?.fields || [])
    .filter((field) => !FACT_HIDDEN.has(field.key) && known(entry.facts?.[field.key]) && (field.type === 'list') === Array.isArray(entry.facts[field.key]));
  if (!rows.length) return '';
  const value = (field) => {
    const v = entry.facts[field.key];
    const link = FACT_LINKS[`${section}.${field.key}`];
    return link && typeof v === 'string' ? link(v) : factValue(field, v);
  };
  return `<section><h2>Facts</h2><dl class="fact-table">
    ${rows.map((field) => `<div><dt>${esc(field.label || field.key)}</dt><dd>${value(field)}</dd></div>`).join('')}
  </dl></section>`;
}

// ---------- long lists: filter, sort, show more ----------

const LIST_PAGE = 60;
/** Lists this short are shown whole, without the filter and sort controls. */
const LIST_TOOLS_FROM = 12;
const CONFIDENCE_ORDER = Object.keys(CONFIDENCE);
const sortName = (entry) => String(entry.name || '').replace(/^[^\p{L}\p{N}]+/u, '');
const byName = (a, b) => sortName(a).localeCompare(sortName(b), 'en', { numeric: true, sensitivity: 'base' });
const confidenceRank = (entry) => {
  const rank = CONFIDENCE_ORDER.indexOf(entry.confidence);
  return rank < 0 ? CONFIDENCE_ORDER.length : rank;
};
const ENTRY_SORTS = [
  { key: 'default', label: 'Featured' },
  { key: 'name', label: 'Name A–Z', compare: byName },
  { key: 'name-desc', label: 'Name Z–A', compare: (a, b) => byName(b, a) },
  { key: 'confidence', label: 'Best sourced', compare: (a, b) => confidenceRank(a) - confidenceRank(b) || byName(a, b) },
  { key: 'verified', label: 'Recently checked', compare: (a, b) => String(b.verified || '').localeCompare(String(a.verified || '')) || byName(a, b) },
];

/** Lower-case text an entry can be filtered by. A closed spoiler is findable by its title and tags only. */
function filterText(section, entry) {
  const open = !isHidden(section, entry);
  return [
    entry.name, ...(entry.aliases || []), ...(entry.tags || []), sectionLabel(section),
    ...(open ? [entry.summary, entry.class, entry.role, entry.region,
      ...Object.values(entry.facts || {}).flat().filter((v) => typeof v === 'string')] : []),
  ].filter(Boolean).join(' ').toLowerCase();
}

const listShell = (label) => `<div class="list" data-list>
  <div class="list-tools" hidden>
    <div class="field-search list-search">${icon('search')}<input type="search" class="list-filter" placeholder="Filter ${esc(label.toLowerCase())}" aria-label="Filter ${esc(label.toLowerCase())}" autocomplete="off"></div>
    <label class="list-sort"><span>Sort</span> <select aria-label="Sort ${esc(label)}"></select></label>
    ${spoilerToggle()}
    <span class="list-count muted" role="status"></span>
  </div>
  <div class="list-body"></div>
  <button type="button" class="btn list-more" hidden></button>
</div>`;

/**
 * Drive one list: filter as you type, sort, and render a page at a time so a
 * category with thousands of entries stays quick.
 *   items   everything in the list
 *   text    (item) => lower-case text the filter box searches
 *   sorts   [{ key, label, compare? }]; the first is the starting order
 *   render  (visibleItems, sortKey) => HTML
 * Returns { show(predicate) } to bring a particular item onto the page.
 */
/** "Official only": kept while the app is open, so it carries from list to list. */
let officialOnly = false;
/** The sort each list was last shown in (by page address), kept while the app is open: coming back
    to Collectibles "By county" finds it by county again. */
const listSorts = new Map();

function mountList(root, { items, text, sorts, render, page: basePage = LIST_PAGE, pageFor = () => null, official = null }) {
  const listKey = location.hash.split('?')[0];
  const tools = root.querySelector('.list-tools');
  const input = root.querySelector('.list-filter');
  const select = root.querySelector('.list-sort select');
  const count = root.querySelector('.list-count');
  const body = root.querySelector('.list-body');
  const more = root.querySelector('.list-more');
  const haystack = new Map(items.map((item) => [item, text(item)]));
  let page = pageFor(sorts[0].key) || basePage;
  let shown = page;
  let current = items;

  // A short list needs no filter or sort, but keeps the spoiler switch if there is one.
  const short = items.length <= LIST_TOOLS_FROM;
  tools.hidden = short && !tools.querySelector('.toggle');
  input.hidden = short;
  count.hidden = short;
  select.innerHTML = sorts.map((s) => `<option value="${esc(s.key)}">${esc(s.label)}</option>`).join('');
  root.querySelector('.list-sort').hidden = short || sorts.length < 2;
  const remembered = listSorts.get(listKey);
  if (!short && remembered && sorts.some((s) => s.key === remembered)) {
    select.value = remembered;
    page = pageFor(remembered) || basePage;
    shown = page;
  }
  // "Official only": just what Rockstar itself has published. Offered where a list has any.
  const officialCount = official ? items.filter(official).length : 0;
  let officialBtn = null;
  if (officialCount) {
    officialBtn = document.createElement('button');
    officialBtn.type = 'button';
    officialBtn.className = 'toggle official-toggle';
    officialBtn.title = 'Show only what Rockstar Games itself has published';
    const sync = () => { officialBtn.setAttribute('aria-pressed', String(officialOnly)); officialBtn.classList.toggle('is-on', officialOnly); officialBtn.textContent = `Official only (${officialCount})`; };
    officialBtn.addEventListener('click', () => { officialOnly = !officialOnly; sync(); shown = page; draw(); });
    sync();
    count.before(officialBtn);
    tools.hidden = false;
  }

  const draw = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    const pool = officialBtn && officialOnly ? items.filter(official) : items;
    current = words.length ? pool.filter((item) => words.every((w) => haystack.get(item).includes(w))) : pool.slice();
    const sort = sorts.find((s) => s.key === select.value) || sorts[0];
    if (sort.compare) current.sort(sort.compare);
    const visible = current.slice(0, shown);
    body.innerHTML = current.length
      ? render(visible, sort.key, current)
      : `<p class="muted">${input.value.trim() ? `Nothing here matches “${esc(input.value.trim())}”.` : 'Nothing here.'}</p>`;
    count.textContent = current.length === items.length && visible.length === items.length
      ? `${items.length} ${items.length === 1 ? 'entry' : 'entries'}`
      : `Showing ${visible.length} of ${current.length}${current.length === items.length ? '' : ` (${items.length} in all)`}`;
    const left = current.length - visible.length;
    more.hidden = left <= 0;
    more.textContent = `Show ${Math.min(page, left)} more (${left} left)`;
  };

  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { shown = page; draw(); }, 120);
  });
  select.addEventListener('change', () => { listSorts.set(listKey, select.value); page = pageFor(select.value) || basePage; shown = page; draw(); });
  more.addEventListener('click', () => { shown += page; draw(); });
  draw();

  return {
    show(predicate) {
      const index = current.findIndex(predicate);
      if (index >= shown) {
        shown = (Math.floor(index / page) + 1) * page;
        draw();
      }
      return index >= 0;
    },
  };
}

const GRADES = ['Platinum', 'Gold', 'Silver', 'Bronze'];

/** Who a mission is played as, from its "protagonist" fact, in a fixed order; '' when not given. */
const LEADS = ['Jason', 'Lucia', 'Either or both', ''];
function leadOf(mission) {
  const p = String(mission.facts?.protagonist || '').trim();
  if (p === 'Jason' || p === 'Lucia') return p;
  return /either|both| and | or /i.test(p) ? 'Either or both' : '';
}

/** Where an animal lives, in four plain groups read from its "habitat" fact as written: saltwater
    ("Saltwater: …", sea, reefs), freshwater ("Freshwater: …", inland waters), land and wetland (land,
    forest, swamp, coast, town, a home). A habitat that says none of these clearly is '' (not listed). */
const HABITATS = ['Saltwater', 'Freshwater', 'Land and wetland', ''];
function habitatOf(entry) {
  const h = String(entry.facts?.habitat || '').trim();
  if (/^saltwater\b|^sea$|^open sea|\breefs?\b|oceanarium/i.test(h)) return 'Saltwater';
  if (/^freshwater\b|^inland waters/i.test(h)) return 'Freshwater';
  if (/\b(land|forest|wetlands?|swamp|marsh|coastal|urban|mount|house|home|farm)\b/i.test(h)) return 'Land and wetland';
  return '';
}

/** Sections that name where each entry is, and the fact that holds it. */
const COUNTY_FIELD = { businesses: 'location', activities: 'location', collectibles: 'region', missions: 'location' };
/** The county a place text lies in: a county it names, or else the county of a place it names. */
function countyFor(text) {
  const hits = typeof text === 'string' ? placesIn(text) : [];
  return (hits.find((h) => h.l.facts?.type === 'county')?.l.name) || (hits.find((h) => h.l.facts?.county)?.l.facts.county) || '';
}

/** Sections whose entries name a manufacturer. */
const MAKER_SECTIONS = new Set(['vehicles', 'weapons']);
const makerKey = (entry) => String(entry.facts?.manufacturer || '').trim().toLowerCase();
/** Each maker once, whatever the case it was written in ("JoBuilt", "Jobuilt"), under its commonest spelling. */
function makerTable(entries) {
  const spellings = new Map();
  for (const e of entries) {
    const k = makerKey(e);
    if (!k) continue;
    const seen = spellings.get(k) || new Map();
    const v = e.facts.manufacturer.trim();
    seen.set(v, (seen.get(v) || 0) + 1);
    spellings.set(k, seen);
  }
  const name = new Map();
  const count = new Map();
  for (const [k, seen] of spellings) {
    name.set(k, [...seen].sort((a, b) => b[1] - a[1])[0][0]);
    count.set(k, [...seen.values()].reduce((a, b) => a + b, 0));
  }
  return { name, count };
}

/** On a vehicle or weapon page: the others from the same maker. */
function moreFromMaker(section, entry) {
  const k = MAKER_SECTIONS.has(section) ? makerKey(entry) : '';
  if (!k) return '';
  const list = state.wiki[section] || [];
  const others = list.filter((e) => e.slug !== entry.slug && makerKey(e) === k).sort(byName);
  if (!others.length) return '';
  const maker = makerTable(list).name.get(k);
  const SHOWN = 12;
  return `<section class="maker-more"><h2>More from ${esc(maker)} <span class="type-count">${others.length}</span></h2>
    <ul>${others.map((e, i) => `<li${i >= SHOWN ? ' hidden' : ''}><a href="${entryLink(section, e.slug)}">${esc(isHidden(section, e) ? 'Spoiler' : e.name)}</a></li>`).join('')}
    ${others.length > SHOWN ? `<li class="maker-all"><button type="button" class="chip-btn" data-maker-all>Show all ${others.length}</button></li>` : ''}</ul></section>`;
}
/** Sections better browsed by type than by maker or story order. */
const KIND_SECTIONS = new Set(['businesses', 'activities', 'locations', 'gameplay', 'wildlife', 'collectibles', 'music', 'factions']);
/** On an entry page: the others of the same type in its section ("Fast food": the other chains). */
function moreOfKind(section, entry) {
  if (!KIND_SECTIONS.has(section)) return '';
  const k = typeKey(kickerOf(entry));
  if (!k) return '';
  const others = (state.wiki[section] || []).filter((e) => e.slug !== entry.slug && typeKey(kickerOf(e)) === k).sort(byName);
  // A type shared by hundreds (one collectible family) is browsed on its list page instead.
  if (!others.length || others.length > 300) return '';
  const SHOWN = 12;
  return `<section class="maker-more kind-more"><h2>More of this type <span class="type-count">${others.length}</span></h2>
    <p class="kind-name">${esc(typeTitle(k))}</p>
    <ul>${others.map((e, i) => `<li${i >= SHOWN ? ' hidden' : ''}><a href="${entryLink(section, e.slug)}">${esc(isHidden(section, e) ? 'Spoiler' : e.name)}</a></li>`).join('')}
    ${others.length > SHOWN ? `<li class="maker-all"><button type="button" class="chip-btn" data-maker-all>Show all ${others.length}</button></li>` : ''}</ul></section>`;
}
// "Show all" under More from <maker> or More of this type: the rest of the list is already there, hidden.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-maker-all]');
  if (!b) return;
  const list = b.closest('ul');
  const rest = [...list.querySelectorAll('li[hidden]')];
  rest.forEach((li) => { li.hidden = false; });
  b.closest('li').remove();
  rest[0]?.querySelector('a')?.focus(); // keyboard users carry on from the first one that appeared
});

/** A grid of entry cards with the list controls. */
function mountEntryList(root, section, entries, kicker, gridClass) {
  // Missions open in story order, chapter by chapter, shown whole.
  const story = section === 'missions';
  // Where the entries carry a type (pistol, sedan, gun store…), they can also be listed type by type.
  // A type only one entry has is filed under "Other types", so the page is not a run of one-card headings.
  const typeCount = new Map();
  if (!story && kicker) entries.forEach((e) => { const k = typeKey(kicker(e)); typeCount.set(k, (typeCount.get(k) || 0) + 1); });
  const groupOf = (e) => { const k = typeKey(kicker(e)); return typeCount.get(k) > 1 ? k : ''; };
  const typed = [...typeCount.entries()].filter(([k, n]) => k && n > 1).length > 1;
  const byType = (a, b) => typeCompare(groupOf(a), groupOf(b)) || byName(a, b);
  // Achievements carry a grade (Platinum, Gold, Silver, Bronze), so they can be listed grade by grade, rarest first.
  const graded = section === 'achievements' && entries.filter((e) => GRADES.includes(e.facts?.grade)).length > 1;
  const gradeOf = (e) => (GRADES.includes(e.facts?.grade) ? e.facts.grade : '');
  const gradeRank = (e) => { const i = GRADES.indexOf(gradeOf(e)); return i < 0 ? GRADES.length : i; };
  const byGrade = (a, b) => gradeRank(a) - gradeRank(b) || byName(a, b);
  // Vehicles and weapons carry a manufacturer, so they can be listed maker by maker.
  const makers = MAKER_SECTIONS.has(section) ? makerTable(entries) : null;
  const makerOf = (e) => { const k = makerKey(e); return k && makers.count.get(k) > 1 ? makers.name.get(k) : ''; };
  const byMaker = (a, b) => typeCompare(makerOf(a), makerOf(b)) || byName(a, b);
  // Businesses and activities name where they are, so they can be listed county by county.
  const counties = COUNTY_FIELD[section] ? new Map(entries.map((e) => [e, countyFor(e.facts?.[COUNTY_FIELD[section]])])) : null;
  const countyIn = (e) => counties.get(e) ?? '';
  const byCounty = (a, b) => countyRank(countyIn(a) || null) - countyRank(countyIn(b) || null) || byName(a, b);
  const grouped = [
    ...(typed ? [{ key: 'type', label: 'By type', compare: byType }] : []),
    ...(counties && new Set(counties.values()).size > 2 ? [{ key: 'county', label: 'By county', compare: byCounty }] : []),
    ...(section === 'wildlife' && new Set(entries.map(habitatOf)).size > 2 ? [{ key: 'habitat', label: 'By habitat', compare: (a, b) => HABITATS.indexOf(habitatOf(a)) - HABITATS.indexOf(habitatOf(b)) || byName(a, b) }] : []),
    ...(graded ? [{ key: 'grade', label: 'By grade', compare: byGrade }] : []),
    ...(makers && [...makers.count.values()].filter((n) => n > 1).length > 1 ? [{ key: 'maker', label: 'By manufacturer', compare: byMaker }] : []),
  ];
  const byLead = (a, b) => LEADS.indexOf(leadOf(a)) - LEADS.indexOf(leadOf(b)) || storyCompare(a, b);
  const sorts = story ? [{ key: 'story', label: 'Story order', compare: storyCompare }, { key: 'lead', label: 'By lead', compare: byLead },
    ...grouped.filter((g) => g.key === 'county'), ...ENTRY_SORTS.filter((s) => s.key !== 'default')]
    : [ENTRY_SORTS[0], ...grouped, ...ENTRY_SORTS.slice(1)];
  return mountList(root, {
    items: entries,
    text: (entry) => filterText(section, entry),
    sorts,
    page: story ? 1000 : LIST_PAGE,
    // Grouped (by type, grade or maker), a list is shown whole, so no heading's count stops part-way through its group.
    pageFor: (sort) => (['type', 'grade', 'maker', 'county', 'lead', 'habitat'].includes(sort) ? 2000 : null),
    official: (entry) => entry.confidence === 'official',
    // The large "feature" tiles only make sense in the curated order.
    render: (visible, sort) => (sort === 'story' ? missionStory(visible)
      : sort === 'type' ? typeGroups(section, visible, kicker, groupOf)
        : sort === 'grade' ? groupedGrid(section, visible, kicker, gradeOf, 'No grade listed')
        : sort === 'maker' ? groupedGrid(section, visible, kicker, makerOf, 'Other or unlisted makers')
        : sort === 'county' ? groupedGrid(section, visible, kicker, countyIn, 'Place not listed')
        : sort === 'lead' ? groupedGrid(section, visible, kicker, (e) => leadOf(e), 'Lead not listed')
        : sort === 'habitat' ? groupedGrid(section, visible, kicker, habitatOf, 'Habitat not listed')
        : entryGrid(section, visible, kicker, sort === 'default' ? gridClass : '')),
  });
}

/** Types that are the same kind of thing under another name, filed together. */
const TYPE_SAME = {
  'tattoo parlor': 'tattoo studio', 'vehicle mod shop': 'mod shop', 'illegal gang operation': 'gang operation',
  'bar with pool table': 'bar', 'unisex salon': 'salon', 'beauty salon': 'salon', 'melee weapon': 'melee',
  boat: 'boats', motorcycle: 'motorcycles', plane: 'planes', helicopter: 'helicopters', muscle: 'muscle cars',
  'muscle car': 'muscle cars', sports: 'sports cars', 'sports car': 'sports cars', standout: 'standout vehicle',
  races: 'race', 'off-road vehicles': 'off-road', 'shooting range course': 'shooting range',
};
/** One spelling per type, whatever the case it was written in: "Explosive" and "explosive" are one.
    Detail after the type ("Race (Salton)", "Service - trucks") is left to the card, not the heading. */
const typeKey = (text) => {
  const k = String(text || '').trim().toLowerCase().replace(/\s*\(.*\)$/, '').replace(/\s+-\s+.*$/, '');
  return TYPE_SAME[k] || k;
};
/** Named types in alphabetical order; entries without one come last. */
const typeCompare = (a, b) => (!a - !b) || a.localeCompare(b, 'en');
const TYPE_SHORT = { smg: 'SMG', lmg: 'LMG', suv: 'SUV', suvs: 'SUVs', atv: 'ATV', rv: 'RV', dj: 'DJ', ahol: 'AHOL', waink: 'WAiNK' };
const typeTitle = (key) => (!key ? 'Other types'
  : key.replace(/\b[\p{L}]+/gu, (w) => (TYPE_SHORT[w] || w)).replace(/^\p{L}/u, (c) => c.toUpperCase()));

/** Cards filed under a heading per type, each heading with its count. */
function typeGroups(section, entries, kicker, groupOf) {
  return groupedGrid(section, entries, kicker, (e) => { const k = groupOf(e); return k && typeTitle(k); }, typeTitle(''));
}

// A picture that fails to load is swapped for generated art instead of a broken icon.
document.addEventListener('error', (event) => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (img.dataset.fallback) {
    const [seed, kind, label] = img.dataset.fallback.split('|');
    img.outerHTML = postcard(seed, kind, label);
  } else if (img.closest('.tile, .lightbox-stage, .media-teaser, .map-card')) {
    img.replaceWith(Object.assign(document.createElement('span'), { className: 'broken', textContent: 'Image unavailable' }));
  }
}, true);

// Nothing should keep decoding video while the window is hidden or minimised.
document.addEventListener('visibilitychange', () => {
  document.querySelectorAll('video').forEach((video) => {
    if (document.hidden) {
      video.dataset.resume = video.paused ? '' : '1';
      video.pause();
    } else if (video.dataset.resume) {
      video.play().catch(() => {});
    }
  });
});

// Pictures on cards drift slowly (the owner's choice). One that is off screen has nothing to show,
// so its drift rests until it scrolls back; a long page was animating every picture on it all the time.
const driftWatch = new IntersectionObserver((entries) => {
  entries.forEach((entry) => entry.target.classList.toggle('is-resting', !entry.isIntersecting));
}, { rootMargin: '200px' });
let driftQueued = false;
function watchDrift() {
  driftWatch.disconnect();
  document.querySelectorAll('.card-media img, .topic-media img, .tile img, .place-hero > img, .profile-portrait img').forEach((img) => driftWatch.observe(img));
}
new MutationObserver(() => {
  if (driftQueued) return;
  driftQueued = true;
  setTimeout(() => { driftQueued = false; watchDrift(); }, 250);
}).observe(document.getElementById('view'), { childList: true, subtree: true });

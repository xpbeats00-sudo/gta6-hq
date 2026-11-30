// GTA 6 HQ: the router, the title bar and menu, inline spoilers, updating, the desktop window
// and start-up. This file runs last of the app's own: everything it calls is already loaded.
// Part of the app's main script, split by subject. The parts share one global scope and load in this
// order (ui/index.html): core.js, splash.js, home.js, encyclopedia.js, media.js, map.js, search.js, app.js.

// ---------- router ----------

/** The window's title follows the page (its main heading), so the page is named for screen readers,
    the taskbar and history. Some pages finish drawing a moment later, so it is read again then. */
function nameWindow(page) {
  const apply = () => {
    const heading = page === 'home' ? '' : (view.querySelector('h1')?.textContent || '').replace(/\s+/g, ' ').trim();
    document.title = heading ? `${heading} | GTA 6 HQ` : 'GTA 6 HQ';
  };
  apply();
  const at = location.hash;
  setTimeout(() => { if (location.hash === at) apply(); }, 700);
}

/** Things a page set up outside its own elements (key listeners, timers), undone when the page changes. */
const leaving = [];
const onLeave = (fn) => leaving.push(fn);

function route() {
  leaving.splice(0).forEach((fn) => { try { fn(); } catch { /* the page is going anyway */ } });
  document.body.classList.remove('map-immersive');
  if (state.map) { state.map.remove(); state.map = null; }
  if (state.map3d) { try { state.map3d.destroy(); } catch { /* already gone */ } state.map3d = null; }
  const [path, queryString] = location.hash.replace(/^#\/?/, '').split('?');
  // The names on the menu work as addresses too: #/encyclopedia is the encyclopedia, #/guides the guides.
  const ALIASES = { encyclopedia: 'wiki', guides: 'manual', missions: 'wiki/missions' };
  const head = path.split('/')[0];
  if (ALIASES[head]) {
    location.replace(`#/${[ALIASES[head], ...path.split('/').slice(1)].join('/')}${queryString ? `?${queryString}` : ''}`);
    return;
  }
  const [section, a, b] = path.split('/').map(decodeURIComponent);
  const params = new URLSearchParams(queryString || '');
  const name = section || 'home';
  // A retired list address goes to that kind's one screen; with a row picked (?e=), to that entry.
  if (name === 'wiki' && a && !b && CATEGORY_HOME[a]) {
    const picked = params.get('e');
    location.replace(!picked ? CATEGORY_HOME[a] : a === 'achievements' ? `#/trophies/${encodeURIComponent(picked)}` : entryLink(a, picked));
    return;
  }

  document.body.dataset.page = name;
  const navName = name === 'wiki' && a === 'vehicles' ? 'vehicles' : name === 'wiki' && a === 'collectibles' ? 'tracker' : name;
  // A category with its own place in the sidebar (Businesses, Activities) lights that, not Encyclopedia.
  const own = name === 'wiki' && a && document.querySelector(`#sidebar a[data-route="wiki/${CSS.escape(a)}"]`) ? `wiki/${a}` : null;
  document.querySelectorAll('#nav a, #sidebar a').forEach((link) => {
    const active = link.dataset.route === (link.closest('#sidebar') && own ? own : navName);
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });

  const pages = {
    home: renderHome,
    wiki: () => (b ? renderEntry(a, b) : a ? renderCategory(a) : renderEncyclopedia()),
    characters: () => (a ? renderCharacter(a) : renderCharacters()),
    locations: () => (a ? renderLocation(a) : renderLocations()),
    vehicles: renderVehicles,
    media: renderMedia,
    map: () => renderMap(params),
    intel: () => renderIntel(params),
    search: () => renderSearch(params),
    // The Field Manual is its own reader (ui/manual.js).
    manual: () => Manual.render(view, a, b, params, state.wiki),
  };
  (pages[name] || (EXTRA_PAGES[name] && (() => EXTRA_PAGES[name](a, b, params))) || renderNotFound)();
  // Entry pages sit in the Encyclopedia's menu frame too.
  if (name === 'wiki' && b) frameEntryPage(a);
  else if ((name === 'characters' || name === 'locations') && a) frameEntryPage(name);
  // The game-style menu screens (research.js .gm) use the whole width, so the side picture columns stand down;
  // the Encyclopedia's own (gm-wiki) keep to the page width and leave them.
  document.body.classList.toggle('is-full-menu', Boolean(view.querySelector('.gm:not(.gm-wiki)')));
  AFTER_RENDER.forEach((fn) => fn(name, a, b, params));
  nameWindow(name);

  if (state.wiki._loadError) {
    view.insertAdjacentHTML('afterbegin', `<p class="load-error" role="alert">${esc(state.wiki._loadError)}</p>`);
  }
  if (name !== 'search') window.scrollTo(0, 0);
  reportPresence(name);
}

const LEAVE_MS = 190;
let navigation = 0;
let shownSection = null;

/** Start the new page faded out and slightly raised, then let it settle into place. */
function enterView() {
  shownSection = document.body.dataset.page;
  markPastHero();
  view.classList.remove('is-leaving');
  view.classList.add('is-entering');
  // Reading a layout value makes the browser apply the starting state now, so removing the class
  // animates from it. This does not wait for a frame, so the page can never be left invisible.
  void view.offsetWidth;
  view.classList.remove('is-entering');
}

/** The top bar's GTA VI logo turns once, like the loading screen's coin, while a page loads. */
let logoTimer = 0;
function spinLogo(ms = 1100) {
  document.body.classList.add('is-loading-page');
  clearTimeout(logoTimer);
  logoTimer = setTimeout(() => document.body.classList.remove('is-loading-page'), ms);
}

/** Change page with a fade: the old page fades out, the new one is drawn, then fades in. */
function navigate() {
  const next = location.hash.replace(/^#\/?/, '').split('?')[0].split('/')[0] || 'home';
  // Typing in Search and moving around the Map redraw the same page; fading those would flicker.
  if (next === shownSection && (next === 'search' || next === 'map')) { route(); return; }
  const mine = ++navigation;
  spinLogo();
  view.classList.add('is-leaving');
  setTimeout(() => {
    // A newer click has taken over: let that one draw the page.
    if (mine !== navigation) return;
    route();
    enterView();
  }, LEAVE_MS);
}

const PRESENCE_SECTIONS = {
  home: 'Home', wiki: 'Encyclopedia', characters: 'Characters', locations: 'Locations', vehicles: 'Vehicles',
  map: 'Interactive map', media: 'Media gallery', intel: 'Intel', search: 'Search', manual: 'Field Manual',
};

/** Tell the app which page is open, for Discord Rich Presence. Search terms are never sent. */
function reportPresence(name) {
  const section = PRESENCE_SECTIONS[name] || 'Encyclopedia';
  const title = view.querySelector('h1')?.textContent.trim() || '';
  let details = `Browsing ${section}`;
  if (name === 'home') details = 'On the home page';
  else if (name === 'search') details = 'Searching the wiki';
  else if (name === 'map') details = 'Exploring the map of Leonida';
  else if (title && title.toLowerCase() !== section.toLowerCase()) details = `Reading: ${title}`;
  fetch('/api/presence', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ details, state: section }),
  }).catch(() => {});
}

document.getElementById('nav-search').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = e.target.elements.q;
  location.hash = `#/search?q=${encodeURIComponent(input.value)}`;
  input.value = '';
});

// ---------- shell: announcement bar and menu ----------

/** One line above the header, derived from the configured release date (never hard-coded). */
// The live wallpapers shown on Home, in the order they play.
const HERO_WALLPAPERS = [
  '/wallpapers/gta-vi-couple-on-muscle-car-pastel-palms.mp4',
  '/wallpapers/jason-and-lucia-vice-city-sunset-gta-vi.mp4',
  '/wallpapers/gta-vi-pier-showdown-jason-lucia.mp4',
  '/wallpapers/gta-6-dawn-of-the-heist.mp4',
  '/wallpapers/gta-vi-pink-neon-logo-reflection.mp4',
  '/wallpapers/gta-vi-jason-lucia-gas-station.mp4',
  '/wallpapers/gta-vi-cal-hampton-boat.mp4',
  '/wallpapers/gta-vi-boobie-ike-club.mp4',
  '/wallpapers/gta-vi-drequan-priest-jack-of-hearts.mp4',
  '/wallpapers/gta-vi-real-dimez-ocean-view.mp4',
  '/wallpapers/gta-vi-raul-bautista-duffel.mp4',
  '/wallpapers/gta-vi-brian-heder-boat-yard.mp4',
  '/wallpapers/gta-vi-jason-lucia-nightclub.mp4',
  '/wallpapers/gta-vi-jason-lucia-bank-robbery.mp4',
  '/wallpapers/gta-vi-hilltop-sunset.mp4',
  '/wallpapers/gta-vi-jason-lucia-car-window.mp4',
  '/wallpapers/gta-vi-rusty-anchor-bar.mp4',
  '/wallpapers/gta-vi-lucia-shootout-convertible.mp4',
  '/wallpapers/gta-vi-jason-lucia-convertible-night.mp4',
  '/wallpapers/gta-vi-jason-motorbike-police.mp4',
  '/wallpapers/gta-vi-jason-biker-standoff.mp4',
  '/wallpapers/gta-vi-dirt-bikes-hallway.mp4',
  '/wallpapers/gta-vi-canal-police-raid.mp4',
  '/wallpapers/gta-vi-dancer-money.mp4',
  '/wallpapers/gta-vi-dog-and-owner.mp4',
  '/wallpapers/gta-vi-trap-house-crew.mp4',
  '/wallpapers/gta-vi-tattooed-crew.mp4',
  '/wallpapers/gta-vi-ricardo-gas-station.mp4',
  '/wallpapers/gta-vi-dressing-room.mp4',
  '/wallpapers/gta-vi-car-meet-selfie.mp4',
  '/wallpapers/gta-vi-club-vip.mp4',
  '/wallpapers/gta-vi-delights-cabaret.mp4',
  '/wallpapers/gta-vi-vice-city-skyline-night.mp4',
  '/wallpapers/gta-vi-vice-city-skyline-night.mp4',
  '/wallpapers/gta-vi-delights-cabaret.mp4',
];
/** Where each wallpaper's subject sits, from the top (0%) to the bottom (100%). The banner is much wider
    than the videos, so only part of each frame's height shows; this keeps faces in it, and the pier
    showdown's logo out from behind the title. Anything not listed is centred. */
const HERO_FOCUS = {
  'couple-on-muscle-car-pastel-palms': 50,
  'jason-and-lucia-vice-city-sunset-gta-vi': 0,
  'pier-showdown-jason-lucia': 100,
  'dawn-of-the-heist': 0,
  'pink-neon-logo-reflection': 50,
  'jason-lucia-gas-station': 25,
  'cal-hampton-boat': 0,
  'boobie-ike-club': 0,
  'drequan-priest-jack-of-hearts': 10,
  'real-dimez-ocean-view': 0,
  'raul-bautista-duffel': 0,
  'brian-heder-boat-yard': 0,
  'jason-lucia-nightclub': 30,
  'jason-lucia-bank-robbery': 10,
  'hilltop-sunset': 50,
  'jason-lucia-car-window': 20,
  'rusty-anchor-bar': 20,
  'lucia-shootout-convertible': 40,
  'jason-lucia-convertible-night': 10,
  'jason-motorbike-police': 10,
  'jason-biker-standoff': 25,
  'dirt-bikes-hallway': 10,
  'canal-police-raid': 50,
  'dancer-money': 50,
  'dog-and-owner': 30,
  'trap-house-crew': 10,
  'tattooed-crew': 10,
  'ricardo-gas-station': 50,
  'dressing-room': 30,
  'car-meet-selfie': 30,
  'club-vip': 30,
  'delights-cabaret': 30,
  'vice-city-skyline-night': 60,
};
const heroFocus = (src) => `50% ${HERO_FOCUS[String(src).replace(/^.*\/(gta-6-|gta-vi-)?|\.mp4$/g, '')] ?? 50}%`;
const HERO_FADE_MS = 1400;
// ---------- inline spoilers ----------
// Whole entries marked `spoiler` are handled at the top of this file. This covers single
// phrases. Any text in the data files written as ||like this|| is a spoiler: it is covered until the
// reader clicks it (or presses Enter or Space on it), and a second click covers it again.
// It works wherever the text appears, because it is applied to whatever the page draws.
const SPOILER = /\|\|([^|]+?)\|\|/g;
function hideSpoilers(root) {
  if (root.closest && root.closest('.spoiler')) return; // the cover's own parts, just added
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const found = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.nodeValue.includes('||') && !node.parentElement.closest('.spoiler, script, style, textarea, input')) found.push(node);
  }
  for (const node of found) {
    const parts = node.nodeValue.split(SPOILER);
    if (parts.length < 3) continue;
    const piece = document.createDocumentFragment();
    parts.forEach((text, i) => {
      // With spoilers switched on the phrase is ordinary text.
      if (i % 2 === 0 || showSpoilers) { piece.append(text); return; }
      const cover = document.createElement('span');
      cover.className = 'spoiler';
      cover.tabIndex = 0;
      cover.setAttribute('role', 'button');
      cover.setAttribute('aria-label', 'Spoiler, hidden. Activate to show.');
      cover.innerHTML = `${EYE}<span class="spoiler-text"></span>`;
      cover.lastChild.textContent = text;
      piece.append(cover);
    });
    node.replaceWith(piece);
  }
}
const toggleSpoiler = (e) => {
  const cover = e.target.closest && e.target.closest('.spoiler');
  if (!cover || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  e.stopPropagation();
  const open = cover.classList.toggle('is-open');
  cover.setAttribute('aria-label', open ? 'Spoiler, shown. Activate to hide.' : 'Spoiler, hidden. Activate to show.');
};
document.addEventListener('click', toggleSpoiler, true);
document.addEventListener('keydown', toggleSpoiler, true);
new MutationObserver((changes) => {
  for (const change of changes) for (const node of change.addedNodes) {
    if (node.nodeType === Node.ELEMENT_NODE) hideSpoilers(node);
    else if (node.nodeType === Node.TEXT_NODE && node.parentElement && node.nodeValue.includes('||')) hideSpoilers(node.parentElement);
  }
}).observe(document.body, { childList: true, subtree: true });

/** Discord's logo mark, and the wallpapers that take turns behind the invitation on Home. */
const DISCORD_MARK = '<svg class="discord-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>';
const PROMO_WALLS = ['/images/artwork/vice-city-sunset.jpg', '/images/artwork/muscle-car-pastel-palms.jpg', '/images/artwork/pier-showdown.jpg',
  '/images/artwork/dawn-of-the-heist.jpg', '/images/artwork/pink-neon-logo.jpg'];
const PROMO_EVERY_MS = 7000;
/** Cross-fade the invitation's wallpaper to the next one, for as long as the card is on the page. */
function startPromoWalls(card) {
  if (!card) return;
  const layers = [...card.querySelectorAll('.promo-walls img')];
  if (layers.length < 2) return; // the Store edition has a drawn background instead
  let front = 0, showing = 0;
  const timer = setInterval(() => {
    if (!card.isConnected) { clearInterval(timer); return; }
    showing = (showing + 1) % PROMO_WALLS.length;
    const next = layers[1 - front];
    next.src = PROMO_WALLS[showing];
    next.decode().catch(() => {}).then(() => {
      next.classList.add('is-on');
      layers[front].classList.remove('is-on');
      front = 1 - front;
    });
  }, PROMO_EVERY_MS);
}

/** The community server's permanent invite. Also written in index.html (top bar and footer). */
const DISCORD_INVITE = 'https://discord.gg/YhMHr8N4an';

/** The version the notice on screen offers, or 'busy' once an update has started. */
let updateOffered = '';
/** How often an open app asks again. The app itself asks GitHub at most once every half hour. */
const UPDATE_RECHECK_MS = 30 * 60 * 1000;

/** Offer a newer release if GitHub has one. Dismissing it is remembered for that version. */
async function checkForUpdate() {
  if (updateOffered === 'busy') return;
  let status;
  try { status = await getJson('/api/update'); } catch { return; }
  const link = status.url || status.download;
  if (!status.available || !link) return;
  const key = 'update-dismissed';
  if (prefs.get(key) === status.latest) return;
  // Asked again while the app stays open: keep the notice that is already up, replace an older one.
  if (updateOffered === status.latest && document.querySelector('.update-toast')) return;
  document.querySelector('.update-toast')?.remove();
  updateOffered = status.latest;
  const toast = document.createElement('aside');
  toast.className = 'update-toast';
  toast.setAttribute('role', 'status');
  toast.innerHTML = `<div><strong>Version ${esc(status.latest)} is available</strong>
      <span>You have ${esc(status.current)}.</span></div>
    ${status.can_install
      ? '<button type="button" class="btn btn-primary" data-update>Update now</button>'
      : `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Get the update</a>`}
    <button type="button" aria-label="Dismiss update notice">${icon('close')}</button>`;
  toast.querySelector('button[aria-label]').addEventListener('click', () => {
    prefs.set(key, status.latest);
    toast.remove();
  });
  toast.querySelector('[data-update]')?.addEventListener('click', () => { toast.remove(); updateOffered = 'busy'; beginUpdate(status); });
  document.body.append(toast);
}

// ---------- updating ----------
// Two parts. The core (`updater`) does the work and knows nothing about the page: it asks
// the app to download the new version's setup program from the release on GitHub, follows
// the download, and then asks the app to hand over to Setup, which closes the app, replaces
// it and opens it again. The stage (`mountUpdateStage`) is how Home shows it: the hero's
// own wallpaper stays and its title and countdown give way to the progress ring.
const megabytes = (bytes) => (bytes / 1048576).toFixed(1);
async function postJson(url) {
  const response = await fetch(url, { method: 'POST' });
  return response.json();
}

const updater = {
  /** idle, downloading, checking, ready or failed. */
  phase: 'idle',
  /** How far along, from 0 to 1. The download is the first 92%; checking and handing over are the rest. */
  share: 0,
  text: '',
  status: null,
  listeners: new Set(),
  get active() { return this.phase !== 'idle'; },
  /** Call `listener(updater)` on every change. Returns a function that stops it. */
  subscribe(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); },
  set(change) { Object.assign(this, change); this.listeners.forEach((listener) => listener(this)); },
  fail(reason) { this.set({ phase: 'failed', text: reason || 'The update could not be downloaded.' }); },
  /** Put the update aside. A download already running in the app is left to finish quietly. */
  dismiss() { this.set({ phase: 'idle', share: 0, text: '' }); },
  async start(status) {
    if (this.phase === 'downloading' || this.phase === 'checking' || this.phase === 'ready') return;
    this.set({ status, phase: 'downloading', share: 0, text: 'Starting the download…' });
    let now;
    try { now = await postJson('/api/update/download'); } catch { this.fail('The app stopped answering.'); return; }
    if (now.state === 'failed') { this.fail(now.error); return; }
    this.follow();
  },
  async follow() {
    while (this.active && this.phase !== 'failed') {
      let now;
      try { now = await getJson('/api/update/progress'); } catch { this.fail('The app stopped answering.'); return; }
      if (now.state === 'failed') { this.fail(now.error); return; }
      if (now.state === 'downloading') {
        this.set({
          phase: 'downloading',
          share: now.total ? 0.92 * now.received / now.total : 0,
          text: now.total ? `Downloading: ${megabytes(now.received)} of ${megabytes(now.total)} MB` : 'Downloading…',
        });
      } else if (now.state === 'checking') {
        this.set({ phase: 'checking', share: 0.96, text: 'Checking the download against the release…' });
      } else if (now.state === 'ready') {
        this.set({ phase: 'ready', share: 1, text: 'Ready. The app will close, update and open again.' });
        await new Promise((r) => setTimeout(r, 1200));
        if (this.phase !== 'ready') return;
        let started;
        try { started = await postJson('/api/update/install'); } catch { started = { started: true }; }
        if (started.started === false) this.fail(started.error);
        return;
      }
      await new Promise((r) => setTimeout(r, 250));
    }
  },
};

// Police lights down both sides of the window for as long as an update is running, as if the
// cops are on you. There is nothing to see but the light itself, as a background: red and blue
// thrown in from each side, by turns, each flashing about 1.4 times a second (the 1 to 2 Hz
// that SAE recommends for emergency lamps) and washing over the page beside it. They belong to the update, not to Home, so they stay on whichever page
// is open, and go out when it finishes, fails or is put aside.
const policeLights = document.createElement('div');
policeLights.className = 'police-lights';
policeLights.setAttribute('aria-hidden', 'true');
policeLights.innerHTML = ['left', 'right'].map((side) => `<div class="copside copside-${side}">
    <i class="wash wash-a"></i><i class="wash wash-b"></i>
    <i class="edge edge-a"></i><i class="edge edge-b"></i>
  </div>`).join('');
document.body.append(policeLights);
updater.subscribe((now) => {
  document.body.classList.toggle('is-wanted', ['downloading', 'checking', 'ready'].includes(now.phase));
});

/** Begin an update and show it where it lives: on Home. */
function beginUpdate(status) {
  updater.start(status);
  if (location.hash === '#/' || location.hash === '' || location.hash === '#') navigate();
  else location.hash = '#/';
}

/** Home's hero as the update stage. Does nothing unless an update is under way. */
function mountUpdateStage(view) {
  const hero = view.querySelector('.hero');
  if (!hero || !updater.active) return;
  const status = updater.status || {};
  const RING = 2 * Math.PI * 46;
  hero.classList.add('is-updating');
  hero.querySelector('.hero-content').innerHTML = `
    <div class="update-stage" role="status" aria-live="polite">
      <div class="update-dial">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <defs><linearGradient id="update-sunset" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#ffc46b"/><stop offset="0.55" stop-color="#ee3f7c"/><stop offset="1" stop-color="#8b3fd9"/>
          </linearGradient></defs>
          <circle class="ring-track" cx="50" cy="50" r="46"/>
          <circle class="update-ring" cx="50" cy="50" r="46"/>
        </svg>
        <div class="update-coin"><img src="/images/gta6.png" alt=""><img src="/images/gta6.png" alt=""></div>
      </div>
      <div class="update-copy">
        <span class="kicker">Version ${esc(status.current || '')} to ${esc(status.latest || '')}</span>
        <h1 class="hero-title">Updating GTA 6 HQ</h1>
        <p class="update-percent">0%</p>
        <p class="update-step"></p>
        <div class="hero-actions update-actions"></div>
      </div>
    </div>`;
  const cue = hero.querySelector('.scroll-cue');
  if (cue) cue.hidden = true;
  const ring = hero.querySelector('.update-ring');
  const percent = hero.querySelector('.update-percent');
  const step = hero.querySelector('.update-step');
  const actions = hero.querySelector('.update-actions');
  ring.style.strokeDasharray = RING;
  let shown = '';
  const draw = () => {
    if (!hero.isConnected) { stop(); return; }
    if (!updater.active) { stop(); navigate(); return; }  // put aside: Home returns to normal
    ring.style.strokeDashoffset = RING * (1 - updater.share);
    percent.textContent = Math.round(updater.share * 100) + '%';
    step.textContent = updater.text;
    hero.classList.toggle('is-failed', updater.phase === 'failed');
    // The buttons change only when the phase does, so a click is never lost to a redraw.
    if (shown === updater.phase) return;
    shown = updater.phase;
    const link = status.url || status.download;
    actions.innerHTML = updater.phase === 'failed'
      ? `${link ? `<a class="btn btn-primary" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open the release page</a>` : ''}
         <button type="button" class="btn" data-dismiss>Back to Home</button>`
      : updater.phase === 'ready' ? '' : '<button type="button" class="btn" data-dismiss>Not now</button>';
    actions.querySelector('[data-dismiss]')?.addEventListener('click', () => updater.dismiss());
  };
  const stop = updater.subscribe(draw);
  draw();
}

function setupAnnouncement(game) {
  const bar = document.getElementById('announce');
  if (!bar) return; // the simpler top has no announcement strip
  // Out once the first region has launched (launchedAt); before that, this computer's own midnight.
  const release = new Date(game.launchedAt || `${game.releaseDate}T00:00:00`);
  if (Number.isNaN(release.getTime()) && !game.announcement) return;
  // "GTA VI • Leonida • Vice City", then the release state the data supports (date or "out now").
  const status = Number.isNaN(release.getTime()) ? '' : Date.now() < release ? `Coming ${formatDate(game.releaseDate)}` : 'Out now';
  const text = game.announcement || ['GTA VI', 'Leonida', 'Vice City', status].filter(Boolean).join('  •  ');

  let dismissed = false;
  try { dismissed = sessionStorage.getItem('announce-dismissed') === text; } catch { /* storage unavailable */ }
  const show = (visible) => {
    bar.hidden = !visible;
    document.documentElement.style.setProperty('--announce', `${visible ? bar.offsetHeight : 0}px`);
  };
  document.getElementById('announce-text').textContent = text;
  show(!dismissed);
  document.getElementById('announce-close').addEventListener('click', () => {
    try { sessionStorage.setItem('announce-dismissed', text); } catch { /* storage unavailable */ }
    show(false);
  });
}

// ---------- the desktop window ----------
// The desktop app has no title bar: these are its buttons, and the bars are what you drag.
// In a browser there is no `window.ipc`, so none of this is switched on.
// On macOS the window keeps the system's own buttons and edges, so only dragging is ours.
if (window.ipc?.postMessage) {
  const send = (message) => window.ipc.postMessage(message);
  const mac = window.__OS__ === 'macos';
  const controls = document.getElementById('window-controls');
  controls.hidden = mac;
  document.documentElement.classList.add('is-desktop');
  document.documentElement.dataset.os = window.__OS__ || 'windows';
  controls.addEventListener('click', (e) => {
    const button = e.target.closest('[data-window]');
    if (button) send(button.dataset.window);
  });

  // Drag the window by any empty part of the two bars, or anywhere on the splash screen while it
  // is showing (it covers the bars); double-click to maximise or restore.
  const onBar = (e) => e.target.closest('.topbar, .announce, #splash') && !e.target.closest('a, button, input, form, .window-controls');
  document.addEventListener('mousedown', (e) => { if (e.button === 0 && e.detail === 1 && onBar(e)) send('drag'); });
  document.addEventListener('dblclick', (e) => { if (onBar(e)) send('maximize'); });

  // Thin strips along the edges and corners stand in for the frame you would normally resize by.
  for (const edge of mac ? [] : ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
    const strip = document.createElement('div');
    strip.className = `resize-edge resize-${edge}`;
    strip.addEventListener('mousedown', (e) => { if (e.button === 0) { e.preventDefault(); send(`resize:${edge}`); } });
    document.body.append(strip);
  }

  // Called by the app whenever the window changes size.
  window.setWindowState = (maximized) => {
    document.documentElement.classList.toggle('is-maximized', maximized);
    const button = controls.querySelector('[data-window="maximize"]');
    button.setAttribute('aria-label', maximized ? 'Restore' : 'Maximise');
    button.title = maximized ? 'Restore' : 'Maximise';
  };
}

const menuToggle = document.getElementById('menu-toggle');
const nav = document.getElementById('nav');
const setMenu = (open) => {
  nav.classList.toggle('is-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
};
menuToggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); menuToggle.focus(); }
});

// ---------- boot ----------

const prefsReady = prefs.load();
// The interface language is set before the first page is drawn, so it never shows in English first.
const languageReady = prefsReady.then(() => window.I18n?.use(prefs.get('language'))).catch(() => {});
const ready = Promise.all([getJson('/api/wiki'), prefsReady, UserStore.load(), languageReady])
  .then(([wiki]) => {
    showSpoilers = prefs.get('show-spoilers') === '1';
    window.Appearance?.apply();
    syncSpoilerSwitch();
    wiki.categories ||= [
      { key: 'characters', label: 'Characters', blurb: '', art: 'portrait' },
      { key: 'locations', label: 'Locations', blurb: '', art: 'city' },
      { key: 'vehicles', label: 'Vehicles', blurb: '', art: 'port' },
    ];
    // News comes from several files, each in its own order: newest first everywhere (undated last).
    wiki.news?.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    state.wiki = wiki;
    setupAnnouncement(wiki.game);
    checkForUpdate();
    // Keep asking while the app stays open, and when its window comes back into view, so a
    // release published in the meantime is offered without closing and reopening the app.
    setInterval(checkForUpdate, UPDATE_RECHECK_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
    syncRails();
    window.addEventListener('hashchange', navigate);
    route();
    enterView();
    // First opening: say that there are spoilers and ask. It waits for the intro to finish.
    // Readers from before the language choice see it once too (`setup-seen`).
    if (prefs.get('spoiler-notice') !== '1' || prefs.get('setup-seen') !== '1') {
      if (document.getElementById('splash')) document.addEventListener('app-arrived', askAboutSpoilers, { once: true });
      else askAboutSpoilers();
    } else if (document.getElementById('splash')) {
      // Readers who have answered that already get the collaborator note once the intro is over.
      document.addEventListener('app-arrived', showCollaborator, { once: true });
    } else {
      showCollaborator();
    }
  })
  .catch((error) => {
    view.innerHTML = `${pageHead('Busted', 'The wiki data could not be loaded.')}<p class="block muted">${esc(error.message)}</p>`;
  });

// `?nosplash` opens straight on the app (used for screenshots and testing).
if (new URLSearchParams(location.search).has('nosplash')) {
  document.getElementById('splash').remove();
  document.body.classList.remove('is-loading');
} else {
  runSplash(ready, prefsReady);
}

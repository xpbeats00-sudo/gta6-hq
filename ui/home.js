// GTA 6 HQ: the Home page.
// Part of the app's main script, split by subject. The parts share one global scope and load in this
// order (ui/index.html): core.js, splash.js, home.js, encyclopedia.js, media.js, map.js, search.js, app.js.

// ---------- home ----------

/**
 * Home's "Jump back in" row: the entries you opened last, from your own Discovery Journal (kept on
 * this computer). Nothing is shown until there is something to go back to, and closed spoilers are
 * left out.
 */
function jumpBackIn() {
  const seen = new Set();
  const recent = [];
  for (const event of UserStore.get('journal', [])) {
    if (event.t !== 'viewed' || !event.ref || seen.has(event.ref)) continue;
    seen.add(event.ref);
    const target = resolve(event.ref);
    if (!target || isHidden(target.section, target.entry)) continue;
    recent.push(target);
    if (recent.length === 6) break;
  }
  if (!recent.length) return '';
  return `<section class="editorial jump-back">
      <header class="editorial-head">
        <span class="kicker">Jump back in</span>
        <h2>Recently opened</h2>
        <a class="more" href="#/journal">Your journal${icon('next')}</a>
      </header>
      <div class="jump-row">
        ${recent.map(({ section, entry }) => `<a class="jump-card" href="${entryLink(section, entry.slug)}">
          ${entryThumb(section, entry, 'jump-thumb') || `<span class="jump-thumb jump-thumb-none">${icon('book')}</span>`}
          <span class="jump-text"><b>${esc(entry.name)}</b><span>${esc(sectionLabel(section))}</span></span></a>`).join('')}
      </div>
    </section>`;
}

/** Home's "Play along" row: the tools for playing the game, with your own counts where there are some. */
function playAlong() {
  const items = window.trackerItems?.() || [];
  const ticks = UserStore.get('collectible-ticks', {});
  const found = items.filter((it) => ticks[it.entry.slug]).length;
  const tile = (href, ic, title, text, cta) => `<a class="stat-card stat-link" href="${href}"><b>${icon(ic)}${esc(title)}</b><span>${text}</span><em>${esc(cta)}</em></a>`;
  return `<section class="editorial play-along">
      <header class="editorial-head">
        <span class="kicker">Play along</span>
        <h2>Track and plan</h2>
        <p>Tick off collectibles, follow the 100% list, plan robbery runs along the roads and read the guides. Your progress stays on this computer.</p>
        <a class="more" href="#/progress">Your progress${icon('next')}</a>
      </header>
      <div class="stat-grid">
        ${tile('#/tracker', 'gem', 'Collectible Tracker', items.length ? `${found} of ${items.length} ticked` : 'Every collectible, family by family', found ? 'Carry on' : 'Start ticking')}
        ${tile('#/hundred', 'check-circle', '100% Checklist', 'Every line the game counts toward 100%, with your counts', 'Open the checklist')}
        ${tile('#/map?plan=small-banks', 'route', 'Robbery runs', 'Banks, ATMs or stores in a short order by road', 'Plan a run')}
        ${tile('#/manual', 'guide', 'Field Manual', 'Walkthroughs, the 100% Guide and how every system works', 'Read the guides')}
      </div>
    </section>`;
}

function renderHome() {
  const { game, characters, locations, vehicles, news } = state.wiki;
  const leads = characters.filter((c) => c.group === 'main');
  const supporting = characters.filter((c) => c.group !== 'main');
  const lead = locations.find((l) => l.image && !isHidden('locations', l)) || locations.find((l) => !isHidden('locations', l)) || locations[0];
  const rides = vehicles.filter((v) => v.image).slice(0, 3);

  view.innerHTML = `
    <section class="hero" aria-label="${esc(game.title)}">
      ${STORE ? heroScene() : `<video class="hero-video is-on" src="${HERO_WALLPAPERS[0]}" style="object-position: ${heroFocus(HERO_WALLPAPERS[0])}"
        poster="/images/artwork/muscle-car-pastel-palms.jpg" muted playsinline preload="metadata" aria-hidden="true"></video>
      <video class="hero-video" muted playsinline preload="none" aria-hidden="true"></video>`}
      <div class="hero-shade"></div>
      <div class="hero-content">
        <span class="kicker">Unofficial fan encyclopedia</span>
        <h1 class="hero-title">${esc(game.title)}</h1>
        <p class="hero-tagline">${esc(game.tagline)}</p>
        <div id="countdown" class="countdown" role="timer" aria-live="off"></div>
        <div class="hero-actions">
          <a class="btn btn-primary" href="#/map">Explore the map</a>
          <a class="btn" href="#/wiki">Open the encyclopedia</a>
          <a class="btn" href="${DISCORD_INVITE}" target="_blank" rel="noopener noreferrer">Join the Discord</a>
        </div>
      </div>
      <button class="hero-pause" type="button" aria-pressed="false" aria-label="${STORE ? 'Pause the moving picture' : 'Pause background video'}">${icon('pause')}</button>
      <a class="scroll-cue" href="#/">Scroll</a>
    </section>

    <dl class="facts" id="facts">
      ${game.facts.map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}
    </dl>

    ${jumpBackIn()}

    ${playAlong()}

    <section class="editorial">
      <header class="editorial-head">
        <span class="kicker">People</span>
        <h2>The Cast</h2>
        <p>The two leads and the supporting characters Rockstar introduced before launch. The full cast is in the encyclopedia.</p>
        <a class="more" href="#/characters">All characters${icon('next')}</a>
      </header>
      <div class="cast">
        ${leads.map((c) => card('characters', c, c.role)).join('')}
        <div class="roster">
          ${supporting.filter((c) => c.image && !isHidden('characters', c)).slice(0, 9).map((c) => `<a href="#/characters/${c.slug}"><b>${esc(c.name)}</b><span>${esc(c.role)}</span><i aria-hidden="true">${icon('next')}</i></a>`).join('')}
        </div>
      </div>
    </section>

    <aside class="promo" aria-label="Community">
      <div class="promo-walls" aria-hidden="true">
        ${STORE ? '' : `<img class="is-on" src="${PROMO_WALLS[0]}" alt=""><img src="${PROMO_WALLS[1]}" alt="">`}
      </div>
      <img class="promo-server" src="${STORE ? '/brand.png' : '/images/community/server-icon.png'}" alt="">
      <div class="promo-copy">
        <span class="kicker">${DISCORD_MARK} Discord community</span>
        <h2>Grand Theft Auto VI HQ</h2>
        <p>News and trailers as they land, new versions of this app announced the moment they are out, and other players to talk Leonida with.</p>
      </div>
      <a class="btn btn-discord" href="${DISCORD_INVITE}" target="_blank" rel="noopener noreferrer">${DISCORD_MARK} Join the server</a>
    </aside>

    <section class="editorial">
      <header class="editorial-head">
        <span class="kicker">Places</span>
        <h2>Vice City and Beyond</h2>
        <p>The regions of the State of Leonida. Open any of them, or find them on the map.</p>
        <a class="more" href="#/map">Open the map${icon('next')}</a>
      </header>
      <div class="feature">
        <a class="feature-media" href="#/locations/${lead.slug}">
          ${picture(lead, artKind('locations', lead), 'locations')}
          <span><span class="kicker">${esc(lead.region)}</span><h3>${esc(lead.name)}</h3></span>
        </a>
        <div class="roster">
          ${locations.filter((l) => l.image && !isHidden('locations', l)).slice(0, 9).map((l) => `<a href="#/locations/${l.slug}"><b>${esc(l.name)}</b><span>${esc(l.region)}</span><i aria-hidden="true">${icon('next')}</i></a>`).join('')}
        </div>
      </div>
    </section>

    ${rides.length ? `<section class="editorial">
      <header class="editorial-head">
        <span class="kicker">Garage</span>
        <h2>Vehicles</h2>
        <p>Vehicle types seen in official material. Model names are listed only where Rockstar has published them.</p>
        <a class="more" href="#/vehicles">All vehicles${icon('next')}</a>
      </header>
      <div class="trio">${rides.map((v) => card('vehicles', v, kickerOf(v))).join('')}</div>
    </section>` : ''}

    ${STORE ? '' : `<section class="editorial">
      <header class="editorial-head">
        <span class="kicker">Gallery</span>
        <h2>Media</h2>
        <p>Artwork and live wallpapers, each with its origin and rights status.</p>
        <a class="more" href="#/media">Open the gallery${icon('next')}</a>
      </header>
      <div class="trio" id="home-media"></div>
    </section>`}

    <section class="editorial">
      <header class="editorial-head">
        <span class="kicker">Intel</span>
        <h2>Latest</h2>
        <p>Dated announcements, each labelled with how well it is sourced.</p>
        <a class="more" href="#/intel">Full timeline${icon('next')}</a>
      </header>
      <ol class="timeline">${news.slice(0, 4).map(timelineItem).join('')}</ol>
    </section>`;

  startCountdown(game.launchedAt || game.releaseDate);

  // Hero: every live wallpaper in turn, for as long as the page is open. Two video layers sit on
  // top of each other; shortly before one clip ends the next starts underneath and they cross-fade,
  // so there is never a cut or a black frame.
  const pause = view.querySelector('.hero-pause');
  if (STORE) {
    // The drawn scene has no clips to load: the button just holds it still.
    const scene = view.querySelector('.hero-scene');
    pause.addEventListener('click', () => {
      const paused = scene.classList.toggle('is-paused');
      pause.setAttribute('aria-pressed', String(paused));
      pause.setAttribute('aria-label', paused ? 'Play the moving picture' : 'Pause the moving picture');
      pause.innerHTML = icon(paused ? 'play' : 'pause');
    });
  }
  const layers = STORE ? [] : [...view.querySelectorAll('.hero-video')];
  if (!STORE) {
  let front = 0;     // which layer is showing
  let playing = 0;   // which wallpaper it is playing
  let switching = false;
  const upNext = () => {
    if (!layers[0].isConnected) return; // the page has been left; load nothing more
    const next = layers[1 - front];
    // Loaded and ready, but not playing until its turn.
    next.autoplay = false;
    next.src = HERO_WALLPAPERS[(playing + 1) % HERO_WALLPAPERS.length];
    next.style.objectPosition = heroFocus(next.src);
    next.load();
  };
  const crossFade = () => {
    if (switching || !layers[0].isConnected) return;
    switching = true;
    const from = layers[front], to = layers[1 - front];
    to.currentTime = 0;
    to.play().catch(() => {});
    to.classList.add('is-on');
    from.classList.remove('is-on');
    front = 1 - front;
    playing = (playing + 1) % HERO_WALLPAPERS.length;
    setTimeout(() => { from.pause(); switching = false; upNext(); }, HERO_FADE_MS + 100);
  };
  layers.forEach((layer) => {
    layer.addEventListener('timeupdate', () => {
      if (layer === layers[front] && layer.duration && layer.duration - layer.currentTime <= HERO_FADE_MS / 1000 + 0.3) crossFade();
    });
    layer.addEventListener('ended', () => { if (layer === layers[front]) crossFade(); });
    // A wallpaper that will not play is skipped, never left as a black screen.
    layer.addEventListener('error', () => { if (layer === layers[front]) crossFade(); });
  });
  // The wallpaper starts once the intro is over, not underneath it, where it would decode unseen
  // beside the intro's own clips.
  const begin = () => { if (!layers[0].isConnected) return; layers[front].play().catch(() => {}); upNext(); };
  if (document.body.classList.contains('is-loading')) document.addEventListener('app-arrived', begin, { once: true });
  else begin();
  // Scrolled out of sight, the wallpaper stops decoding; it picks up again when it comes back,
  // unless the reader paused it themselves.
  const heroEl = view.querySelector('.hero');
  let away = false;
  new IntersectionObserver(([entry]) => {
    if (!layers[0].isConnected) return;
    const video = layers[front];
    if (!entry.isIntersecting) { away = !video.paused; if (away) video.pause(); }
    else if (away && !document.hidden) { away = false; video.play().catch(() => {}); }
  }, { threshold: 0.02 }).observe(heroEl);
  const setPaused = (paused) => {
    const video = layers[front];
    if (paused) video.pause(); else video.play().catch(() => {});
    pause.setAttribute('aria-pressed', String(paused));
    pause.setAttribute('aria-label', paused ? 'Play background video' : 'Pause background video');
    pause.innerHTML = icon(paused ? 'play' : 'pause');
  };
  // The live wallpapers always play on arrival (the owner's choice); the
  // button is how anyone who prefers a still picture stops them.
  pause.addEventListener('click', () => setPaused(!layers[front].paused));
  }
  startPromoWalls(view.querySelector('.promo'));
  mountUpdateStage(view);
  view.querySelector('.scroll-cue').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('facts').scrollIntoView({ behavior: 'smooth' });
  });

  getJson('/api/media').then((media) => {
    const strip = document.getElementById('home-media');
    if (!strip) return;
    strip.innerHTML = media.videos.slice(0, 3).map((v) => `
      <a class="tile tile-video" href="#/media" aria-label="${esc(v.title)}, in the gallery">
        ${videoTile(v)}
        <span class="play" aria-hidden="true"></span><span class="tile-title">${esc(v.title)}</span>
      </a>`).join('');
  }).catch(() => {});
}

function timelineItem(item, full = false, open = false) {
  // The Intel page passes full = true to show the further detail under each item, folded unless open.
  const lines = full === true ? (item.body || []).map((line) => `<p>${esc(line)}</p>`).join('') : '';
  const more = lines ? `<details class="tl-more"${open ? ' open' : ''}><summary>More detail</summary>${lines}</details>` : '';
  return `<li>${closable('news', item, `<time datetime="${esc(item.date)}">${esc(formatDate(item.date))}</time> ${badge(item.confidence)}
    <h3>${esc(item.name)}</h3><p>${esc(item.summary)}</p>${full === true && item.image && !STORE ? `<img class="timeline-pic" src="${esc(item.image)}" alt="" loading="lazy">` : ''}${more}`)}</li>`;
}

let countdownTimer;
function startCountdown(releaseDate) {
  clearInterval(countdownTimer);
  // Midnight at the start of release day, in this computer's time zone.
  const target = new Date(String(releaseDate).includes('T') ? releaseDate : `${releaseDate}T00:00:00`).getTime();
  const tick = () => {
    const el = document.getElementById('countdown');
    if (!el) return clearInterval(countdownTimer);
    if (Number.isNaN(target)) { // no usable release date configured: show nothing rather than nonsense
      el.hidden = true;
      return clearInterval(countdownTimer);
    }
    const left = target - Date.now();
    if (left <= 0) {
      el.innerHTML = '<strong class="out-now">Out now</strong>';
      return clearInterval(countdownTimer);
    }
    const parts = [
      [Math.floor(left / 86400000), 'days'],
      [Math.floor(left / 3600000) % 24, 'hours'],
      [Math.floor(left / 60000) % 60, 'min'],
      [Math.floor(left / 1000) % 60, 'sec'],
    ];
    el.innerHTML = parts.map(([n, label]) => `<div><b>${String(n).padStart(2, '0')}</b><span>${label}</span></div>`).join('');
  };
  tick();
  countdownTimer = setInterval(tick, 1000);
}

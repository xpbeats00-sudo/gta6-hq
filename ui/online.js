// GTA 6 HQ: the Library and GTA Online.
//
// The Library (#/library) is the app's game picker, like a launcher's: Story Mode (the game that is
// out, and everything else in the app) or GTA Online (not out yet). The choice is kept with the
// settings ('game'). In Online the sidebar shows the Online pages in place of Story Mode's, and Home
// and the title-bar logo lead to the Online page. The sidebar's top row always says which game is
// open and goes back to the Library.
//
// GTA Online's page (#/online) is drawn from the encyclopedia's "online" section (data/wiki/
// online.json): what Rockstar has said, what outlets have reported, and the theories, each entry
// with its confidence label and its sources, kept apart by how well it is sourced.
(function () {
  const GAMES = {
    story: { name: 'Grand Theft Auto VI', mode: 'Story Mode', logo: STORE ? '/brand.png' : '/images/gta6.png', art: '/images/loading/vice-city-sunset.jpg', home: '#/' },
    online: { name: 'Grand Theft Auto VI', mode: 'GTA Online', logo: STORE ? '/brand.png' : '/images/gta6-online.png', art: '/images/loading/skyline-at-night.jpg', home: '#/online' },
  };
  const GROUPS = [
    ['official', 'What Rockstar has said', 'From Rockstar Games and Take-Two themselves: announcements, earnings calls and named staff.', (e) => e.confidence === 'official'],
    ['reported', "What's been reported", 'From established outlets and reporters. Not confirmed by Rockstar.', (e) => e.confidence === 'corroborated'],
    ['theories', 'Theories and leaks', 'Fan theories, datamining and leaks. Unconfirmed: treat each one as a guess until Rockstar says otherwise.', (e) => e.confidence !== 'official' && e.confidence !== 'corroborated'],
  ];
  const current = () => (typeof prefs !== 'undefined' && prefs.get('game') === 'online' ? 'online' : 'story');
  const entries = () => (state.wiki?.online || []).filter((e) => !isHidden('online', e))
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  /** The sidebar and links follow the game that is open. */
  function applyGame() {
    const game = current();
    document.body.classList.toggle('game-online', game === 'online');
    document.body.dataset.game = game;
    const brand = document.querySelector('.topbar .brand');
    if (brand) brand.setAttribute('href', GAMES[game].home);
    const top = document.querySelector('#sidebar .side-game');
    if (top) {
      top.querySelector('img').src = GAMES[game].logo;
      top.querySelector('.side-game-mode').textContent = GAMES[game].mode;
    }
  }

  function choose(game) {
    if (typeof prefs !== 'undefined') prefs.set('game', game);
    applyGame();
    location.hash = GAMES[game].home;
  }

  // The sidebar: a "which game" row on top, and the Online pages as their own group.
  const side = document.getElementById('sidebar');
  if (side) {
    const scroll = side.querySelector('.side-scroll');
    scroll.insertAdjacentHTML('afterbegin', `<div class="side-group side-online" data-group="GTA Online">
        <div class="side-links">
          <a href="#/online" data-route="online" title="GTA Online">${icon('globe', 'side-ico')}<span>GTA Online</span></a>
          ${GROUPS.map(([key, title]) => `<a href="#/online?show=${key}" data-route="online-${key}" title="${title}">${icon(key === 'official' ? 'shield' : key === 'reported' ? 'note' : 'eye', 'side-ico')}<span>${title}</span></a>`).join('')}
        </div>
      </div>`);
    side.querySelector('.side-body').insertAdjacentHTML('beforebegin', `<a class="side-game" href="#/library" data-route="library" title="Library: choose Story Mode or GTA Online">
        <img src="${GAMES.story.logo}" alt="">
        <span class="side-game-text"><span class="side-game-kicker">Library</span><span class="side-game-mode">${GAMES.story.mode}</span></span>
        ${icon('layers', 'side-ico side-game-switch')}
      </a>`);
  }
  document.addEventListener('DOMContentLoaded', () => {
    if (typeof prefsReady === 'undefined') return;
    prefsReady.then(() => {
      applyGame();
      // Opening the app in Online goes to Online's page, not Story Mode's Home.
      if (current() === 'online' && /^#?\/?$/.test(location.hash)) location.replace('#/online');
    }).catch(() => {});
  });
  // Home in Online is Online's page; the Online links light up for the part shown.
  AFTER_RENDER.push((page, a, b, params) => {
    if (page === 'home' && current() === 'online') { location.replace('#/online'); return; }
    if (page !== 'online') return;
    const show = params?.get('show');
    document.querySelectorAll('#sidebar .side-online a').forEach((link) => {
      const on = link.dataset.route === (show ? `online-${show}` : 'online');
      link.classList.toggle('is-active', on);
      if (on) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
  });

  const tile = (key) => {
    const g = GAMES[key];
    const on = current() === key;
    const status = key === 'story'
      ? `<span class="lib-status is-out">Out now</span><span>Released November 19, 2026 on PlayStation 5 and Xbox Series X|S</span>`
      : `<span class="lib-status">Not out yet</span><span>${entries().length} things known so far: what Rockstar has said, what's been reported and the theories</span>`;
    return `<button type="button" class="lib-tile${on ? ' is-current' : ''}" data-game="${key}" style="--art:url('${g.art}')" aria-pressed="${on}">
        <span class="lib-art" aria-hidden="true"></span>
        <span class="lib-shade" aria-hidden="true"></span>
        <img class="lib-logo" src="${g.logo}" alt="${esc(g.name)}${key === 'online' ? ' Online' : ''}">
        <span class="lib-info">
          <span class="lib-mode">${esc(g.mode)}</span>
          <span class="lib-meta">${status}</span>
          <span class="lib-open"><span>${on ? 'Open now' : 'Switch to'}</span> <span>${esc(g.mode)}</span>${icon('next')}</span>
        </span>
        ${on ? '<span class="lib-badge">Selected</span>' : ''}
      </button>`;
  };

  EXTRA_PAGES.library = function renderLibrary() {
    view.innerHTML = `<section class="library">
        <header class="lib-head">
          <span class="kicker">Library</span>
          <h1>Choose a game</h1>
          <p>Story Mode is everything in the app about the game that is out. GTA Online gathers what is known about the online game before it arrives. Switch any time from the top of the sidebar.</p>
        </header>
        <div class="lib-grid">${tile('story')}${tile('online')}</div>
      </section>`;
    view.querySelector('.lib-grid').addEventListener('click', (e) => {
      const t = e.target.closest('.lib-tile');
      if (!t) return;
      choose(t.dataset.game);
    });
  };

  // The app's badge, with the words this page uses: reporting and theories must not look alike.
  const OL_LABEL = { corroborated: ['Reported', 'Reported by established outlets, not confirmed by Rockstar'], community: ['Theory', 'A fan theory, datamine or leak: unconfirmed'], rumor: ['Theory', 'A fan theory, datamine or leak: unconfirmed'] };
  const olBadge = (c) => (OL_LABEL[c] ? `<span class="conf conf-${c}" title="${OL_LABEL[c][1]}">${OL_LABEL[c][0]}</span>` : badge(c));

  const card = (e) => `<a class="ol-card" href="${entryLink('online', e.slug)}">
      <span class="ol-card-top">${e.date ? `<time datetime="${esc(e.date)}">${esc(formatDate(e.date))}</time>` : ''}${olBadge(e.confidence)}</span>
      <b>${esc(e.name)}</b>
      <span class="ol-card-text">${esc(e.summary || '')}</span>
    </a>`;

  EXTRA_PAGES.online = function renderOnline(a, b, params) {
    const all = entries();
    const show = params?.get('show');
    const groups = GROUPS.filter(([key]) => !show || key === show)
      .map(([key, title, blurb, test]) => [key, title, blurb, all.filter(test)]);
    view.innerHTML = `<section class="ol-hero" style="--art:url('${GAMES.online.art}')">
        <div class="ol-hero-shade" aria-hidden="true"></div>
        <img class="ol-hero-logo" src="${GAMES.online.logo}" alt="Grand Theft Auto VI Online">
        <div class="ol-hero-text">
          <span class="kicker">Getting ready for GTA Online</span>
          <h1>GTA Online</h1>
          <p>The online game for GTA VI is not out yet. Here is what is known so far, kept apart by how well it is sourced: Rockstar's own word first, then reporting, then the theories.</p>
          <div class="hero-actions">
            <span class="lib-status">Not out yet</span>
            <a class="btn" href="#/library">${icon('layers')}Library</a>
          </div>
        </div>
      </section>
      <nav class="ol-tabs" aria-label="GTA Online">
        <a href="#/online"${!show ? ' aria-current="page"' : ''}>Everything <em>${all.length}</em></a>
        ${GROUPS.map(([key, title, , test]) => `<a href="#/online?show=${key}"${show === key ? ' aria-current="page"' : ''}>${title} <em>${all.filter(test).length}</em></a>`).join('')}
      </nav>
      ${groups.map(([key, title, blurb, list]) => `<section class="editorial ol-group" id="ol-${key}">
          <header class="editorial-head"><h2>${title}</h2><p>${blurb}</p></header>
          ${list.length ? `<div class="ol-grid">${list.map(card).join('')}</div>` : '<p class="muted">Nothing here yet.</p>'}
        </section>`).join('')}`;
  };
}());

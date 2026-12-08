// GTA 6 HQ: the "More" pages, laid out like the encyclopedia.
//   #/more        every tool and page in More, as picture tiles in groups (the encyclopedia's index)
//   #/compare     vehicles side by side, and the fastest and best by stat or class
//   #/strangers   Strangers and Freaks, side and optional missions, by who gives them
//   #/properties  garages and other places you can own or stay in, cheapest first
//   #/outfits     clothing and shoe stores, salons, tattoos and magazine styles, and player outfits
//   #/icons       the game's HUD, map, vehicle and weapon icons and what each means
// The top bar's More menu is drawn from the same list, with the same pictures, so the two always match.
(() => {
  const img = (src) => (STORE ? '' : src);
  const vehicleArt = () => (state.wiki.vehicles || []).find((e) => e.facts?.menu_picture && !isHidden('vehicles', e))?.facts.menu_picture;
  const MORE = [
    { title: 'Browse', items: [
      { route: 'characters', label: 'Characters', blurb: 'Jason, Lucia and everyone around them.', art: '/images/manual/jason-and-lucia-waterfront.jpg' },
      { route: 'locations', label: 'Locations', blurb: 'Counties, towns and districts of Leonida.', art: '/images/artwork/vice-city-skyline-night.webp' },
      { route: 'vehicles', label: 'Vehicles', blurb: 'Every car, bike, boat and aircraft.', art: '/images/artwork/car-meet-selfie.webp' },
      { route: 'wiki/businesses', label: 'Businesses', blurb: 'Shops, bars and services you can visit.', art: '/images/artwork/rusty-anchor-bar.webp' },
      { route: 'wiki/activities', label: 'Activities', blurb: 'Side activities, minigames and hobbies.', art: '/images/artwork/hilltop-sunset.webp' },
    ] },
    { title: 'Game menus', items: [
      { route: 'garage', label: 'Garage', blurb: 'Vehicles with the game\'s menu art and stat bars.', art: vehicleArt },
      { route: 'compare', label: 'Compare Vehicles', blurb: 'Up to three side by side, and the best of each class.', art: '/images/artwork/jason-lucia-convertible-night.webp' },
      { route: 'arsenal', label: 'Weapon Locker', blurb: 'Every weapon with its stats and attachments.', art: '/images/weapons/menu/duke-556.jpg' },
      { route: 'outfits', label: 'Outfits', blurb: 'Where to buy clothes, hair and tattoos, and player outfits.', art: '/images/artwork/dressing-room.webp' },
      { route: 'cards', label: 'Card Collections', blurb: 'All 18 card sets, card by card.', art: '/images/ui/menu-collections.jpg' },
      { route: 'trophies', label: 'Trophy Guides', blurb: 'Each trophy as a step-by-step guide.', art: '/images/artwork/dancer-money.webp' },
      { route: 'cheats', label: 'Cheats', blurb: 'Codes for PlayStation and Xbox, and the rules.', art: '/images/artwork/jason-motorbike-police.webp' },
    ] },
    { title: 'Story and places', items: [
      { route: 'strangers', label: 'Strangers and Freaks', blurb: 'Side and stranger missions by who gives them.', art: '/images/artwork/trap-house-crew.webp' },
      { route: 'properties', label: 'Properties', blurb: 'Garages, motels and safehouses, cheapest first.', art: '/images/artwork/brian-heder-boat-yard.webp' },
      { route: 'intel', label: 'Intel', blurb: 'News, editions and answers.', art: '/images/artwork/raul-bautista-duffel.webp' },
      { route: 'media', label: 'Media', blurb: 'Trailers, screenshots and wallpapers.', art: '/images/artwork/club-vip.webp' },
    ] },
    { title: 'Track your game', items: [
      { route: 'tracker', label: 'Collectible Tracker', blurb: 'Tick off every collectible, family by family.', art: '/images/collectibles/card-set-vice-city-flamingos.jpg' },
      { route: 'hundred', label: '100% Checklist', blurb: 'Everything the game counts toward 100%.', art: '/images/artwork/real-dimez-ocean-view.webp' },
      { route: 'progress', label: 'Progress', blurb: 'Your counts across the whole app.', art: '/images/artwork/jason-lucia-gas-station.webp' },
      { route: 'journal', label: 'Discovery Journal', blurb: 'Notes and finds, as you play.', art: '/images/artwork/dog-and-owner.webp' },
    ] },
    { title: 'Help and settings', items: [
      { route: 'icons', label: 'Icons Explained', blurb: 'What every HUD, map and vehicle icon means.', art: '/images/map-icons/safehouse.webp', icon: true },
      { route: 'controls', label: 'Controls', blurb: 'A real DualSense or Xbox pad, button by button.', art: '/images/ui/menu-palms.webp' },
      { route: 'help', label: 'Help', blurb: 'How the app works and where things are.', art: '/images/artwork/hilltop-sunset.webp' },
      { route: 'settings', label: 'Settings', blurb: 'Look, sound, spoilers and data.', art: '/images/ui/menu-palms.webp' },
    ] },
  ];
  window.MORE_GROUPS = MORE;
  const artOf = (it) => img(typeof it.art === 'function' ? it.art() : it.art);
  const MORE_ROUTES = new Set(MORE.flatMap((g) => g.items.map((it) => it.route)).filter((r) => !/^(characters|locations|vehicles|wiki\/)/.test(r)));

  // ---------- #/more: the hub ----------
  EXTRA_PAGES.more = function renderMore() {
    view.innerHTML = `${pageHead('More', 'Game menus, trackers, story extras and help, laid out like the encyclopedia.')}
      ${MORE.map((g) => `<section class="block hub-group"><h2 class="hub-title">${esc(g.title)}</h2><div class="index">
        ${g.items.map((it) => {
          const art = artOf(it);
          return `<a class="topic" href="#/${it.route}"><div class="topic-media${it.icon ? ' topic-media-icon' : ''}">${art ? `<img src="${esc(art)}" alt="" loading="lazy">` : postcard(it.route, 'city')}</div>
            <h3>${esc(it.label)}</h3><p>${esc(it.blurb)}</p></a>`;
        }).join('')}</div></section>`).join('')}`;
  };

  // ---------- the More menu in the top bar: the same groups, with the same pictures ----------
  function drawMenu() {
    const menu = document.getElementById('nav-more-menu');
    if (!menu) return;
    menu.classList.add('is-mega');
    menu.innerHTML = `<a class="mega-all" href="#/more" data-route="more">All of More <span aria-hidden="true">→</span></a>
      ${MORE.map((g) => `<div class="mega-col"><div class="menu-group" aria-hidden="true">${esc(g.title)}</div>
        ${g.items.map((it) => {
          const art = artOf(it);
          return `<a href="#/${it.route}" data-route="${esc(it.route)}">${art ? `<img class="mega-thumb${it.icon ? ' is-icon' : ''}" src="${esc(art)}" alt="" loading="lazy">` : '<span class="mega-thumb" aria-hidden="true"></span>'}<span>${esc(it.label)}</span></a>`;
        }).join('')}</div>`).join('')}`;
  }
  // The data (and with it the Garage's picture) arrives after start-up, so the menu is drawn on each page.
  let drawnFor = null;
  AFTER_RENDER.unshift(() => { if (drawnFor !== state.wiki) { drawMenu(); drawnFor = state.wiki; } });

  // Every More page starts with the way back, as encyclopedia pages do.
  AFTER_RENDER.push((page) => {
    if (!MORE_ROUTES.has(page) || view.querySelector('.back-more')) return;
    const back = document.createElement('a');
    back.href = '#/more';
    back.innerHTML = `${icon('back')}More`;
    // Inside the page's title block, where the encyclopedia puts its own way back; over a game menu's top otherwise.
    const head = view.querySelector('.page-head-text') || view.querySelector('.gm-head');
    back.className = `back back-more${view.querySelector('.gm-head') ? ' back-on-menu' : ''}`;
    if (head) head.prepend(back); else view.prepend(back);
  });

  // ---------- #/compare: vehicles side by side, and the best of each ----------
  const STATS = [['speed', 'Speed'], ['acceleration', 'Acceleration'], ['asphalt_handling', 'Asphalt handling'], ['offroad_handling', 'Off-road handling'], ['strength', 'Strength']];
  const num = (v) => (typeof v === 'number' ? v : NaN);
  const statted = () => (state.wiki.vehicles || []).filter((e) => STATS.every(([k]) => Number.isFinite(num(e.facts?.[k]))) && !isHidden('vehicles', e));
  const total = (e) => STATS.reduce((s, [k]) => s + e.facts[k], 0);
  const classOf = (e) => (window.vClass ? window.vClass(e) : String(e.facts?.class || '')) || 'Other';

  EXTRA_PAGES.compare = function renderCompare(a, b, params) {
    const all = statted().sort((x, y) => x.name.localeCompare(y.name));
    const bySlug = new Map(all.map((e) => [e.slug, e]));
    let picked = (params?.get('v') || UserStore.get('compare-vehicles', []).join(',')).split(',').filter((s) => bySlug.has(s)).slice(0, 3);
    const classes = [...new Set(all.map(classOf))].sort();
    view.innerHTML = `<div class="compare-page">${pageHead('Compare Vehicles', `${all.length} vehicles have the game's five stat bars. Pick up to three to set side by side, or see the best by stat and class.`)}
      <section class="block compare">
        <div class="compare-pick">
          <div class="field-search">${icon('search')}<input list="compare-list" class="compare-input" placeholder="Add a vehicle by name" aria-label="Add a vehicle to compare"></div>
          <datalist id="compare-list">${all.map((e) => `<option value="${esc(e.name)}">`).join('')}</datalist>
          <button type="button" class="btn btn-small compare-clear">Clear</button>
        </div>
        <div class="compare-table"></div>
      </section>
      <section class="block"><div class="block-head"><h2>Best of</h2>
        <label class="list-sort"><span>Stat</span> <select class="best-stat">${[['total', 'All five stats together'], ...STATS].map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
        <label class="list-sort"><span>Class</span> <select class="best-class"><option value="">Every class</option>${classes.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label></div>
        <ol class="best-list"></ol></section></div>`;
    const save = () => { UserStore.set('compare-vehicles', picked); history.replaceState(null, '', `#/compare${picked.length ? `?v=${picked.join(',')}` : ''}`); };
    const drawTable = () => {
      const box = view.querySelector('.compare-table');
      if (!picked.length) { box.innerHTML = '<p class="muted">Nothing picked yet. Add a vehicle above, or press Compare on any vehicle in the Best of list.</p>'; return; }
      const cars = picked.map((s) => bySlug.get(s));
      const best = Object.fromEntries(STATS.map(([k]) => [k, Math.max(...cars.map((c) => c.facts[k]))]));
      box.innerHTML = `<div class="compare-grid" style="--n:${cars.length}">
        ${cars.map((c) => `<article class="compare-car">
          <div class="compare-art">${picture(c, 'port', 'vehicles')}</div>
          <h3><a href="${entryLink('vehicles', c.slug)}">${esc(c.name)}</a></h3>
          <p class="muted">${esc(classOf(c))}${c.facts.price ? ` · ${esc(String(c.facts.price).split(' (')[0])}` : ''}</p>
          ${STATS.map(([k, l]) => `<div class="compare-stat${c.facts[k] === best[k] && cars.length > 1 ? ' is-best' : ''}"><span>${esc(l)}</span><b>${c.facts[k].toFixed(1)}</b><i style="--v:${c.facts[k] * 10}%"></i></div>`).join('')}
          <div class="compare-stat compare-total"><span>All five</span><b>${total(c).toFixed(1)}</b></div>
          <button type="button" class="chip-btn" data-drop="${esc(c.slug)}">Remove</button>
        </article>`).join('')}</div>`;
    };
    const drawBest = () => {
      const stat = view.querySelector('.best-stat').value;
      const cls = view.querySelector('.best-class').value;
      const score = (e) => (stat === 'total' ? total(e) : e.facts[stat]);
      const list = all.filter((e) => !cls || classOf(e) === cls).sort((x, y) => score(y) - score(x)).slice(0, 15);
      view.querySelector('.best-list').innerHTML = list.map((e) => `<li><a href="${entryLink('vehicles', e.slug)}">${esc(e.name)}</a>
        <span class="muted">${esc(classOf(e))}</span><b>${score(e).toFixed(1)}</b>
        <button type="button" class="chip-btn" data-add="${esc(e.slug)}"${picked.includes(e.slug) || picked.length >= 3 ? ' disabled' : ''}>Compare</button></li>`).join('');
    };
    const redraw = () => { drawTable(); drawBest(); };
    redraw();
    view.querySelector('.compare-input').addEventListener('change', (e) => {
      const hit = all.find((v) => v.name.toLowerCase() === e.target.value.trim().toLowerCase());
      if (hit && !picked.includes(hit.slug) && picked.length < 3) { picked.push(hit.slug); save(); redraw(); }
      e.target.value = '';
    });
    view.querySelector('.compare-clear').addEventListener('click', () => { picked = []; save(); redraw(); });
    view.querySelector('.best-stat').addEventListener('change', drawBest);
    view.querySelector('.best-class').addEventListener('change', drawBest);
    // The page's own wrapper takes the clicks, so nothing is left listening once the page is gone.
    view.querySelector('.compare-page').addEventListener('click', (e) => {
      const add = e.target.closest('[data-add]');
      const drop = e.target.closest('[data-drop]');
      if (add && picked.length < 3 && !picked.includes(add.dataset.add)) { picked.push(add.dataset.add); save(); redraw(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      if (drop) { picked = picked.filter((s) => s !== drop.dataset.drop); save(); redraw(); }
    });
  };

  // ---------- #/strangers: Strangers and Freaks and the other side missions ----------
  // Drawn like the Trophies screen: tabs for the three kinds, the missions listed under who gives
  // them, and the chosen one's picture, summary and step-by-step walkthrough beside the list.
  EXTRA_PAGES.strangers = function renderStrangers(slug) {
    const ms = (state.wiki.missions || []).filter((e) => /^(stranger|side|optional) mission$/i.test(e.facts?.type || ''));
    const kinds = [['Stranger mission', 'Strangers and Freaks'], ['Side mission', 'Side missions'], ['Optional mission', 'Optional missions']]
      .filter(([type]) => ms.some((e) => String(e.facts?.type).toLowerCase() === type.toLowerCase()));
    const giverOf = (e) => String(e.facts?.giver || 'Giver not yet known').split(/[;,(]/)[0].trim();
    const byGiver = (x, y) => (giverOf(x).startsWith('Giver not') - giverOf(y).startsWith('Giver not')) || giverOf(x).localeCompare(giverOf(y)) || x.name.localeCompare(y.name, 'en', { numeric: true });
    const lists = kinds.map(([type]) => ms.filter((e) => String(e.facts?.type).toLowerCase() === type.toLowerCase()).sort(byGiver));
    // A link to one mission opens on its tab.
    const startTab = Math.max(0, lists.findIndex((list) => list.some((e) => e.slug === slug)));
    view.innerHTML = ResearchTools.shell({ crumbs: ['Progress', 'Strangers and Freaks'], tabs: kinds.map(([, title]) => title), active: startTab,
      body: '<p class="gm-summary"></p><div class="gm-pane"></div>' });
    const root = view.querySelector('.gm');
    const pane = root.querySelector('.gm-pane');
    let shown = lists[startTab] || [];
    const esc2 = esc;
    const rows = () => shown.map((e) => ({ html: isHidden('missions', e) ? `<span class="gm-row-giver">${esc2(giverOf(e))}</span>Spoiler: open it to read` : `<span class="gm-row-giver">${esc2(giverOf(e))}</span>${esc2(e.name)}`, locked: isHidden('missions', e) }));
    const detail = (i) => {
      const e = shown[i];
      // The map pin for where the mission starts, if the map has one (data/wiki.json, kind "Strangers and Freaks").
      const pin = mapPins().find((p) => p.ref === `missions/${e.slug}`);
      const inner = `${e.image ? `<div class="gm-wiki-pic"><img src="${esc2(e.image)}" alt="" loading="lazy"></div>` : ''}
        <h2 class="gm-title">${esc2(e.name)}</h2>
        <p class="gm-tags"><span>${esc2(giverOf(e))}</span>${e.facts?.chapter ? `<span>${esc2(String(e.facts.chapter).replace(/^(?!chapter)/i, 'Chapter '))}</span>` : ''}${e.facts?.region ? `<span>${esc2(e.facts.region)}</span>` : ''}</p>
        <p>${esc2(e.summary || '')}</p>
        ${e.facts?.location ? `<p><span class="gm-label">Where it starts</span>${esc2(e.facts.location)}${pin?.summary ? `. ${esc2(pin.summary)}` : ''}</p>` : ''}
        ${missionStepsSlot(e)}
        <p class="gm-wiki-actions"><a class="gm-open" href="${entryLink('missions', e.slug)}">Open entry <kbd class="gm-key">Enter</kbd></a>${pin ? ` <a class="gm-open" href="#/map?focus=${encodeURIComponent(`missions/${e.slug}`)}">Show on map</a>` : ''}</p>`;
      return isHidden('missions', e) ? veil('missions', e, inner) : inner;
    };
    const summary = () => { root.querySelector('.gm-summary').textContent = `${shown.length} of ${ms.length} side, stranger and optional missions, listed by who gives them.`; };
    const show = (t) => {
      shown = lists[t] || [];
      let first = true;
      const start = slug && first ? Math.max(0, shown.findIndex((e) => e.slug === slug)) : 0;
      const ld = ResearchTools.listDetail(pane, rows(), detail, start, (i) => {
        fillMissionSteps(pane);
        if (first) { first = false; return; }
        const s = shown[i]?.slug;
        if (s && location.hash !== `#/strangers/${s}`) history.replaceState(null, '', `#/strangers/${s}`);
      });
      const list = pane.querySelector('.gm-list');
      const open = () => { const e = shown[ld.selected]; if (e) location.hash = entryLink('missions', e.slug); };
      list.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); open(); } });
      list.addEventListener('dblclick', open);
      summary();
    };
    ResearchTools.wireTabs(root, kinds.length, show);
    show(startTab);
  };

  // ---------- #/properties: what you can own or stay in ----------
  EXTRA_PAGES.properties = function renderProperties() {
    const priceOf = (e) => {
      const m = /\$([\d,]+)/.exec(`${e.facts?.price || ''} ${e.summary || ''}`);
      return m ? Number(m[1].replace(/,/g, '')) : Infinity;
    };
    const own = (state.wiki.businesses || []).filter((e) => /^(garage|motel|inn)$/i.test(String(e.facts?.type || '')) || /real estate/i.test(e.name));
    const safehouses = (state.wiki.map?.markers || []).filter((m) => m.kind === 'Safehouses');
    own.sort((x, y) => priceOf(x) - priceOf(y) || x.name.localeCompare(y.name));
    view.innerHTML = `${pageHead('Properties', 'Garages you can buy, places to stay, and the safehouses the story gives you. Cheapest first.')}
      <section class="block"><div class="block-head"><h2>To buy or rent <span class="muted">${own.length}</span></h2></div>
        <div class="grid grid-3">${own.map((e) => card('businesses', e, priceOf(e) < Infinity ? `$${priceOf(e).toLocaleString('en-US')}` : String(e.facts?.type || ''))).join('')}</div></section>
      <section class="block"><div class="block-head"><h2>Safehouses <span class="muted">${safehouses.length}</span></h2></div>
        <ul class="prop-list">${safehouses.map((m) => `<li><img src="/images/map-icons/safehouse.webp" alt=""><span>${esc(m.spoiler && !showSpoilers ? 'Spoiler' : m.name)}</span>
          <a class="chip-btn" href="#/map?focus=${encodeURIComponent(m.name)}">Map</a></li>`).join('')}</ul></section>`;
  };

  // ---------- #/outfits: clothes, looks and where to buy them ----------
  // Everything about dressing Jason and Lucia in one place, drawn from the encyclopedia: the clothing
  // and shoe stores by what they sell, salons and tattoo studios, the magazine styles you collect,
  // and how outfits are saved. Players' own outfits live on GTA 6 Fits, which this page links to (its
  // pictures are not copied here: the site asks AI tools to stay away, and they are players' own).
  const FITS_URL = 'https://gtafits.com';
  const STORE_KICKER = { casual: 'Casual and streetwear', sportswear: 'Sportswear', formal: 'Formal wear', thrift: 'Thrift store', souvenir: 'Souvenirs and swimwear', footwear: 'Shoe store' };
  EXTRA_PAGES.outfits = function renderOutfits() {
    const biz = state.wiki.businesses || [];
    const col = state.wiki.collectibles || [];
    const typeOf = (e) => String(e.facts?.type || '').toLowerCase();
    const byName = (x, y) => x.name.localeCompare(y.name);
    const find = (section, slug) => (state.wiki[section] || []).find((e) => e.slug === slug);
    const clothing = biz.filter((e) => typeOf(e) === 'clothing store');
    // What each store sells, as its summary says it ("A clothing store selling sportswear.").
    const selling = (word) => clothing.filter((e) => new RegExp(word, 'i').test(e.summary || '')).sort(byName);
    const groups = [
      ['casual', 'Casual and street', selling('casual and street')],
      ['sportswear', 'Sportswear', selling('sportswear')],
      ['formal', 'Formal', selling('formal clothing')],
      ['thrift', 'Thrift', selling('thrift')],
      ['souvenir', 'Souvenir and swimwear', selling('souvenir|swimwear')],
      ['footwear', 'Shoes', biz.filter((e) => typeOf(e) === 'footwear store').sort(byName)],
    ];
    const placed = new Set(groups.flatMap(([, , list]) => list));
    // Any clothing store none of the groups caught (Stock 305, the Ultimate Edition's) still shows.
    const otherStores = clothing.filter((e) => !placed.has(e)).sort(byName);
    if (otherStores.length) groups.push(['other', 'Other clothing stores', otherStores]);
    const salons = biz.filter((e) => /salon|barber/.test(typeOf(e))).sort(byName);
    const tattoos = biz.filter((e) => /tattoo/.test(typeOf(e))).sort(byName);
    const styles = (re) => col.filter((e) => re.test(typeOf(e))).sort(byName);
    const looks = [
      ['jason', "Jason's magazine styles", styles(/^jason's magazine style$/)],
      ['lucia', "Lucia's magazine styles", styles(/^lucia's magazine style$/)],
      ['magazine-other', 'Magazine styles for either lead', styles(/^magazine style \(/)],
      ['magazine-tattoos', 'Magazine tattoos', styles(/^magazine tattoo$/)],
    ].filter(([, , list]) => list.length);
    const guides = ['gameplay/clothing-stores-and-outfits', 'gameplay/discovered-styles', 'collectibles/styles-jasons-magazine-styles', 'collectibles/styles-lucias-magazine-styles', 'gameplay/arthur-morgan-cowboy-hat']
      .map((ref) => { const [s, slug] = ref.split('/'); const e = find(s, slug); return e && [s, e]; })
      .filter(Boolean);
    const fits = find('gameplay', 'gta-6-fits');
    const kicker = (e) => String(e.facts?.type || '').replace(/^./, (c) => c.toUpperCase());
    const section = (id, title, sec, list, kick = kicker) => `<section class="block" id="outfits-${id}"><div class="block-head"><h2>${esc(title)} <span class="muted">${list.length}</span></h2></div>
        ${entryGrid(sec, list, kick, 'grid-3')}</section>`;
    const jumps = [['studio', 'Wardrobe'], ['fits', 'Player outfits'], ['how', 'How outfits work'], ...groups.map(([id, title]) => [id, title]),
      ...(salons.length ? [['salons', 'Hair and makeup']] : []), ...(tattoos.length ? [['tattoos', 'Tattoos']] : []), ...looks.map(([id, title]) => [id, title])];
    view.innerHTML = `${pageHead('Outfits', 'Dress Jason and Lucia: where to buy clothes, shoes, hair and tattoos, the looks you collect from magazines, and how outfits are saved.', null, STORE ? '' : '/images/artwork/dressing-room.webp')}
      <nav class="block outfit-jumps" aria-label="On this page">${jumps.map(([id, title]) => `<a class="chip-btn" href="#/outfits" data-jump="outfits-${id}">${esc(title)}</a>`).join('')}</nav>
      <section class="block" id="outfits-studio"></section>
      <section class="block" id="outfits-fits"><div class="panel outfit-fits">
        <div><span class="kicker">Player outfits</span>
          <h2>Outfits other players have put together</h2>
          <p>GTA 6 Fits is a fan site where players share their outfits for Jason and Lucia. Each one lists every piece, the store that sells it and its price, with a map of those stores, so you can copy a look you like.</p>
          <p class="muted">It is a separate site run by its community, not by this app or by Rockstar Games.</p></div>
        <p class="outfit-fits-acts"><a class="btn btn-primary" href="${FITS_URL}" target="_blank" rel="noopener noreferrer">Browse player outfits on GTA 6 Fits</a>${fits ? `<a class="btn" href="${entryLink('gameplay', fits.slug)}">About the site</a>` : ''}</p>
      </div></section>
      ${guides.length ? `<section class="block" id="outfits-how"><div class="block-head"><h2>How outfits work</h2></div>
        <div class="grid grid-3">${guides.map(([s, e]) => card(s, e, sectionLabel(s))).join('')}</div></section>` : ''}
      ${groups.map(([id, title, list]) => section(id, title, 'businesses', list, () => STORE_KICKER[id] || 'Clothing store')).join('')}
      ${salons.length ? section('salons', 'Hair and makeup', 'businesses', salons) : ''}
      ${tattoos.length ? section('tattoos', 'Tattoos', 'businesses', tattoos) : ''}
      ${looks.map(([id, title, list]) => section(id, title, 'collectibles', list)).join('')}`;
    // The Wardrobe: a 3D dressing room for Jason and Lucia (wardrobe.js).
    window.Wardrobe?.mount(document.getElementById('outfits-studio'));
    // The chips scroll to their section without touching the address (it is a hash route).
    view.querySelector('.outfit-jumps').addEventListener('click', (e) => {
      const a = e.target.closest('[data-jump]');
      if (!a) return;
      e.preventDefault();
      document.getElementById(a.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // ---------- #/icons: Icons explained ----------
  // Pictures: the game's icons as GTABase cut them out (images/ui/hud, images/map-icons). Meanings in our words.
  const H = (f) => `/images/ui/hud/${f}.png`;
  const ICONS = [
    ['Health, stamina and focus', [
      [H('health'), 'Health', 'How much damage you can take.'], [H('health-buff'), 'Health boost', 'Extra health for a while, from food or drink.'],
      [H('stamina'), 'Stamina', 'Used up by sprinting, swimming and fighting.'], [H('stamina-buff'), 'Stamina boost', 'Extra stamina for a while.'],
      [H('focus'), 'Focus', 'Slows aim time in combat; drains while in use.'], [H('focus-buff'), 'Focus boost', 'Extra Focus for a while.'],
      [H('adrenaline'), 'Adrenaline', 'Every stat maxed for a short burst.'], [H('pocket-cash'), 'Pocket cash', 'Cash on you. You lose it if wasted or busted.'], [H('oxygen'), 'Oxygen', 'Air left while swimming underwater.']]],
    ['Wanted and heat', [
      [H('wanted-stars-flashing'), 'Cops responding', 'A crime was reported; police are on the way. The same flashing stars show while they search after losing sight of you.'],
      [H('wanted-stars-hollow'), 'Suspect unknown', 'The police do not yet know who you are.'], [H('wanted-stars-white'), 'In pursuit', 'The police can see you and know who you are.'],
      [H('wanted-stars-red'), 'Heat', 'You got away, but the area is still being watched.'], [H('wanted-heat-suspect-unknown'), 'Heat, suspect unknown', 'The area is watched, but nobody has your description.'],
      [H('recog-cloud-cctv'), 'Cloud CCTV', 'Footage you cannot destroy: an alarm will follow.'], [H('arrow-hidden'), 'Hidden', 'Your map arrow when the police cannot see you.'],
      [H('arrow-known'), 'Location known', 'Your map arrow when the police know where you are.'], [H('wanted-appearance'), 'Appearance recognized', 'The police know your face: change your look to shake it.'], [H('wanted-outfit'), 'Outfit recognized', 'Your clothes were seen: change outfit.'], [H('wanted-vehicle'), 'Vehicle recognized', 'Your car was seen: swap or respray it.'], [H('wanted-weapon'), 'Visible weapon', 'You are holding a weapon in plain sight.'], [H('wanted-couple'), 'Partner recognized', 'Jason and Lucia were seen together.'], [H('wanted-cctv'), 'CCTV recording', 'A camera caught the crime; destroy it or its footage.']]],
    ['Criminal profile', [
      [H('profile-professional'), 'Professional', 'Clean jobs with little force.'], [H('profile-hardened'), 'Hardened', 'You use force and kill enemies.'],
      [H('profile-violent'), 'Violent', 'You attack police and bystanders.'], [H('profile-psycho'), 'Psycho', 'Extreme violence.'],
      [H('profile-breaking-point'), 'Breaking point', 'The last warning before Irredeemable.'], [H('profile-irredeemable'), 'Irredeemable', 'Permanent once reached.']]],
    ['Jason and Lucia', [
      [H('rel-hot-together'), 'Hot Together', 'The best of the four relationship levels.'], [H('rel-crazy-in-love'), 'Crazy in Love', 'The second level.'],
      [H('rel-not-so-hot'), 'Not So Hot', 'Things are cooling off.'], [H('rel-running-on-empty'), 'Running on Empty', 'The lowest level.'],
      [H('relationship-up'), 'Relationship up', 'Something you did helped.'], [H('relationship-down'), 'Relationship down', 'Your partner was neglected or treated badly.']]],
    ['Vehicles', [
      [H('personal-vehicle'), 'Personal vehicle', 'Your registered car; you can always get it back.'], [H('unowned-vehicle'), 'Unowned vehicle', 'Any other car; gone if it is destroyed.'],
      [H('standout-vehicle'), 'Standout vehicle', 'A car with unique parts.'], [H('vehicle-destroyed'), 'Destroyed', 'It will not drive; call for your personal vehicle.'],
      [H('vehicle-impounded'), 'Impounded', 'The police took it after you were wasted or busted.'], [H('vehicle-stash'), 'Stash in the trunk', 'Loot is stored in the trunk.'],
      [H('vehicle-locked'), 'Locked', 'Break in and hotwire it.'], [H('vehicle-keyless'), 'Keyless', 'You need a key cloner.'], [H('vehicle-alarm'), 'Alarm', 'Breaking a window may set it off.'],
      [H('tracker-standard'), 'Standard tracker', 'It cannot be modified until registered.'], [H('tracker-advanced'), 'Advanced tracker', 'It reports you to the police unless you drive fast.'],
      [H('engine-good'), 'Engine fine', 'No engine damage.'], [H('engine-moderate'), 'Engine damaged', 'Get it repaired soon.'], [H('engine-critical'), 'Engine critical', 'It is about to fail.'],
      [H('engine-destroyed'), 'Engine destroyed', 'It cannot be driven.'], [H('fuel-gas-high'), 'Fuel or charge high', 'Plenty left.'], [H('fuel-gas-low'), 'Fuel or charge low', 'Fill up or charge soon.'],
      [H('fuel-gas-empty'), 'Fuel or charge empty', 'Refuel at a gas station or charge at a charger.'], [H('fuel-ev-high'), 'Charge high', 'An electric car with plenty of charge.'], [H('fuel-ev-low'), 'Charge low', 'Find a charger soon.'], [H('fuel-ev-empty'), 'Charge empty', 'It will not drive until charged.']]],
    ['Weapons', [
      [H('weapon-owned'), 'Owned weapon', 'Bought at Ammu-Nation; Jason and Lucia share it.'], [H('weapon-unowned'), 'Unowned weapon', 'Picked up; it cannot be modified.'],
      [H('weapon-unique'), 'Unique variant', 'A one-off weapon, unlocked for both.'], [H('attach-grip'), 'Grip', 'An attachment slot.'], [H('attach-magazine'), 'Magazine', 'An attachment slot.'],
      [H('attach-optic'), 'Optic', 'An attachment slot.']]],
    ['Phone apps', [
      [H('app-reminders'), 'Reminders', 'Missed calls and notifications.'], [H('app-contacts'), 'Contacts', 'Call people, a taxi or Joey.'], [H('app-waink'), 'WAiNK', 'Scan vehicles and finds.'],
      [H('rydeme'), 'RydeMe', 'Book a ride.'], [H('app-fitness'), 'Fitness', 'Workouts and body shape.'], [H('app-buckme'), 'BuckMe', 'Banking.'], [H('app-whatup'), 'WhatUp', 'Messages.'], [H('app-camera'), 'Camera', 'Take photos and selfies.'], [H('app-gallery'), 'Gallery', 'Your photos.'], [H('app-snapmatic'), 'Snapmatic', 'Share photos.'], [H('app-news'), 'News', 'Headlines from Leonida.'], [H('app-weather'), 'Weather', 'The forecast.'], [H('app-settings'), 'Settings', 'Phone settings.'], [H('app-scooter-bros'), 'Scooter Bros', 'Rent a scooter.'], [H('app-real-estate'), 'Vice City Real Estate', 'Buy property.']]],
    ['On the map', [
      [H('destination'), 'Destination', 'Your waypoint.'], [H('new'), 'New', 'Just discovered.'], [H('safehouse'), 'Safehouse', 'Sleep, shower and change.'],
      [H('wardrobe'), 'Wardrobe', 'Change and save outfits.'], [H('gym'), 'Gym', 'Strength and cardio.'], [H('grocery'), 'Grocery store', 'Food and drink.'],
      [H('ammunation'), 'Ammu-Nation', 'Weapons, armor and mods.'], [H('weapon-locker'), 'Weapon locker', 'Get owned weapons back and set your loadout.'],
      [H('clothing-store'), 'Clothing store', 'Stock differs for Jason and Lucia.'], [H('electronics-store'), 'Electronics store', 'Headphones and gear.'],
      [H('barber'), 'Salon or barber', 'Change your hair.'], [H('atm'), 'ATM', 'Deposit cash.'], [H('paynspray'), 'Pay \'n\' Spray', 'Repair, respray and register cars.'],
      [H('modshop-car'), 'Mod shop', 'Repairs and upgrades.'], [H('modshop-bike'), 'Bike mod shop', 'For motorcycles.'], [H('modshop-specialty'), 'Specialty mod shop', 'Specialises in one kind of vehicle.'],
      [H('gas-station'), 'Gas station', 'Fuel and small repairs.'], [H('ev-charging'), 'Charging station', 'Charge electric vehicles.'],
      [H('shooting-range'), 'Shooting range', 'Trains Focus.'], [H('golf'), 'Golf', 'Putting trains Focus.'], [H('pool'), 'Pool', 'Trains Focus.'], [H('fishing'), 'Fishing', 'Trains Focus.'],
      [H('cctv'), 'CCTV camera', 'Records crimes; the police can use the footage to find you.']]],
    ['Map index', [
      [H('index-personal'), 'Personal', 'Your safehouses, garages and vehicles.'],
      [H('index-story'), 'Story', 'Missions and contacts.'],
      [H('index-robberies'), 'Robberies', 'Stores, banks and jobs to rob, and fences.'],
      [H('index-activities'), 'Activities', 'Pastimes and side activities.'],
      [H('index-exploration'), 'Exploration', 'Landmarks, curiosities and collectibles.'],
      [H('index-vehicles'), 'Vehicles', 'Mod shops, Pay ’n’ Spray and transport.'],
      [H('index-ammunation'), 'Ammu-Nations', 'Gun shops.'],
      [H('index-style'), 'Style', 'Clothes, hair and tattoos.'],
      [H('index-food'), 'Food and drink', 'Places to eat and drink.']]],
    ['Map legend', [
      [H('map-bank'), 'Bank', 'A bank you can rob.'],
      [H('map-big-bank'), 'Big bank', 'One of the larger bank jobs.'],
      [H('map-payday-loans'), 'Payday loans', 'A loan store to rob.'],
      [H('map-low-end-jewelry-store'), 'Jewelry store', 'A cheaper jewelry store to rob.'],
      [H('map-high-end-jewelry-store'), 'High-end jewelry store', 'A luxury jewelry store to rob.'],
      [H('map-pawn-shop'), 'Pawn shop', 'Sell valuables, or rob it.'],
      [H('map-atm-towable'), 'Towable ATM', 'An ATM you can rip out and tow away.'],
      [H('map-convenience-store'), 'Convenience store', 'A store you can rob.'],
      [H('map-fast-food'), 'Fast food', 'A restaurant you can rob.'],
      [H('map-liquor-store'), 'Liquor store', 'A store you can rob.'],
      [H('map-safe'), 'Safe', 'A safe to crack.'],
      [H('map-kitty-litter-lab'), 'Kitty Litter Lab', 'A drug lab to raid.'],
      [H('map-criminals'), 'Criminals', 'An illegal operation.'],
      [H('map-kingfishers'), 'Kingfishers', 'A gang’s territory.'],
      [H('map-kolt-associates'), 'Kolt & Associates', 'A gang’s territory.'],
      [H('map-m7'), 'M7', 'A gang’s territory.'],
      [H('map-la-polilla-negra'), 'La Polilla Negra', 'A gang’s territory.'],
      [H('map-final-chapter'), 'Final Chapter', 'A gang’s territory.'],
      [H('map-san4san'), 'San4San', 'A gang’s territory.'],
      [H('map-ptt-youngin'), 'PTT Youngin$', 'A gang’s territory.'],
      [H('map-the-guardia-brothers'), 'The Guardia Brothers', 'A gang’s territory.'],
      [H('map-car-wash'), 'Car wash', 'Clean your car.'],
      [H('map-bus-stop'), 'Bus stop', 'Take the bus.'],
      [H('map-train-station'), 'Train station', 'Take the train.'],
      [H('map-ferry-terminal'), 'Ferry terminal', 'Take the ferry.'],
      [H('map-rental-vehicle'), 'Vehicle rental', 'Rent a vehicle.'],
      [H('map-purchasable-garage'), 'Garage for sale', 'A garage you can buy.'],
      [H('map-garage'), 'Garage', 'A garage you own.'],
      [H('map-standout-vehicle'), 'Standout vehicle', 'A car with unique parts parked here.'],
      [H('map-randy-vehicle'), 'Randy’s vehicle', 'A car on Randy’s wish list.'],
      [H('map-moses-vehicle'), 'Moses’ vehicle', 'A car to steal for Moses.'],
      [H('map-wyman-s-untowables'), 'Wyman’s Untowables', 'A classic car for Wyman.'],
      [H('map-casual-street'), 'Casual and street', 'A clothing store.'],
      [H('map-sportswear'), 'Sportswear', 'A clothing store.'],
      [H('map-formal'), 'Formal', 'A clothing store.'],
      [H('map-souvenir-swimwear'), 'Souvenir and swimwear', 'A clothing store.'],
      [H('map-thrift'), 'Thrift', 'A second-hand clothing store.'],
      [H('map-footwear'), 'Footwear', 'A shoe store.'],
      [H('map-tattoos'), 'Tattoos', 'A tattoo parlor.'],
      [H('map-cafes-takeout'), 'Cafés and takeout', 'Food and drink.'],
      [H('map-bar'), 'Bar', 'Have a drink.'],
      [H('map-street-food'), 'Street food', 'A food stand.'],
      [H('map-club'), 'Club', 'A nightclub.'],
      [H('map-landmark'), 'Landmark', 'A WAiNK landmark to scan.'],
      [H('map-curiosity'), 'Curiosity', 'A WAiNK curiosity to scan.'],
      [H('map-sculpture'), 'Sculpture', 'A WAiNK sculpture to scan.'],
      [H('map-book-swap'), 'Book swap', 'Swap a book.'],
      [H('map-magazine'), 'Magazine', 'A magazine to pick up.'],
      [H('map-unique-playlist'), 'Unique playlist', 'A playlist to collect.'],
      [H('map-1010-mural'), '1010 mural', 'A mural to photograph.'],
      [H('map-basketball-hoop'), 'Basketball hoop', 'Shoot hoops.'],
      [H('map-golf-course'), 'Golf course', 'Play golf.'],
      [H('map-mini-golf-course'), 'Mini golf', 'Play mini golf.'],
      [H('map-pool-table'), 'Pool table', 'Play pool.'],
      [H('map-meditation-spot'), 'Meditation spot', 'Meditate here.'],
      [H('map-arcade-machine'), 'Arcade machine', 'Play an arcade game.'],
      [H('map-stunt-jump'), 'Stunt jump', 'A ramp to jump.'],
      [H('map-base-jump'), 'BASE jump', 'A place to jump with a parachute.'],
      [H('map-knife-flight'), 'Knife flight', 'Fly through a narrow gap.'],
      [H('map-under-the-bridge'), 'Under the bridge', 'Fly under this bridge.'],
      [H('map-racing-introduction'), 'Racing introduction', 'Where racing starts.'],
      [H('map-racing-challenge'), 'Racing challenge', 'A race challenge.'],
      [H('map-thrillbilly-mud-club'), 'Thrillbilly Mud Club', 'Off-road races.'],
      [H('map-animal-crackers'), 'Animal Crackers', 'Races.'],
      [H('map-hit-n-run-vc'), 'Hit ’n’ Run VC', 'Races.'],
      [H('map-hamlet-boone-speedway'), 'Hamlet Boone Speedway', 'Races.'],
      [H('map-ambrosia-raceway'), 'Ambrosia Raceway', 'Races.'],
      [H('map-gellhorn-raceway'), 'Gellhorn Raceway', 'Races.'],
      [H('map-top-fun-drones'), 'Top Fun Drones', 'Drone races.'],
      [H('map-contact'), 'Contact', 'A person with work for you.']]],
  ];
  EXTRA_PAGES.icons = function renderIcons() {
    view.innerHTML = `${pageHead('Icons Explained', 'What the icons on the HUD, the map, your phone and your vehicles mean.')}
      ${STORE ? '<p class="block muted">The Store edition carries none of the game\'s pictures, so the icons are not shown here.</p>' : ''}
      ${ICONS.map(([title, rows]) => `<section class="block"><div class="block-head"><h2>${esc(title)}</h2></div>
        <ul class="icon-list">${rows.map(([src, name, means]) => `<li>${STORE ? '' : `<img src="${esc(src)}" alt="" loading="lazy">`}<b>${esc(name)}</b><span>${esc(means)}</span></li>`).join('')}</ul></section>`).join('')}
      <p class="block muted">Icon pictures: the game's own icons, Rockstar Games, as cut out by GTABase and GTA Bites. Map pins drawn with Material Symbols (Apache 2.0) and game-icons.net (CC BY 3.0) symbols.</p>`;
  };
})();

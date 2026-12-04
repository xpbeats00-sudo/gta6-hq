// GTA 6 HQ: the Encyclopedia: its menu, lists and entry pages, missions in story order, and the
// Characters, Locations and Vehicles pages.
// Part of the app's main script, split by subject. The parts share one global scope and load in this
// order (ui/index.html): core.js, splash.js, home.js, encyclopedia.js, media.js, map.js, search.js, app.js.

// ---------- encyclopedia ----------

const AZ_PAGE = 200;
/** The heading an entry is filed under in the A–Z list: its first letter, or # for digits and symbols. */
const letterOf = (entry) => {
  const first = sortName(entry).charAt(0).toUpperCase();
  return /\p{L}/u.test(first) ? first : '#';
};

/** The encyclopedia's categories, filed under a few headings so the page reads in parts.
    A category not named here goes under the last heading, so a new one is never lost. */
const HUB_GROUPS = [
  { title: 'Story and people', keys: ['characters', 'missions', 'factions'] },
  { title: 'The world', keys: ['locations', 'businesses', 'wildlife', 'music'] },
  { title: 'Playing', keys: ['gameplay', 'activities', 'vehicles', 'weapons'] },
  { title: 'Completion', keys: ['collectibles', 'achievements'] },
];
function hubGroups(categories) {
  const placed = new Set(HUB_GROUPS.flatMap((g) => g.keys));
  const groups = HUB_GROUPS.map(({ title, keys }) => ({
    title, list: keys.map((k) => categories.find((c) => c.key === k)).filter(Boolean),
  }));
  groups.at(-1).list.push(...categories.filter((c) => !placed.has(c.key)));
  return groups.filter((g) => g.list.length);
}

function renderEncyclopedia() {
  const { categories } = state.wiki;
  const all = categories.flatMap((c) => (state.wiki[c.key] || []).map((entry) => ({ section: c.key, entry })));
  const order = new Map(categories.map((c, i) => [c.key, i]));
  const nameOrder = (a, b) => byName(a.entry, b.entry);
  const sorts = [
    { key: 'name', label: 'Name A–Z', compare: nameOrder, group: ({ entry }) => letterOf(entry) },
    { key: 'category', label: 'Category', compare: (a, b) => order.get(a.section) - order.get(b.section) || nameOrder(a, b), group: ({ section }) => sectionLabel(section) },
    { key: 'verified', label: 'Recently checked', compare: (a, b) => String(b.entry.verified || '').localeCompare(String(a.entry.verified || '')) || nameOrder(a, b), group: ({ entry }) => (entry.verified ? formatDate(entry.verified) : 'Not checked') },
  ];
  const letters = [...new Set(all.slice().sort(nameOrder).map(({ entry }) => letterOf(entry)))];

  view.innerHTML = wikiShell({ crumbs: ['Encyclopedia'], body: `
    <p class="gm-summary">${all.length} entries in ${categories.length} categories. Every entry carries a confidence label and its sources.</p>
    <div class="gm-pane" data-cats></div>
    <details class="block az-fold" id="az">
      <summary><span class="btn">Browse all ${all.length} entries A to Z</span></summary>
      <nav class="letters" aria-label="Jump to letter">${letters.map((l) => `<a href="#/wiki" data-letter="${esc(l)}">${esc(l)}</a>`).join('')}</nav>
      ${listShell('all entries')}
    </details>
    <section class="block"><div class="block-head"><h2>Data health</h2></div><div id="health" class="panel muted">Checking the data…</div></section>` });
  wikiCategoryMenu(view.querySelector('.gm'));

  const lettersNav = view.querySelector('.letters');
  const list = mountList(view.querySelector('#az [data-list]'), {
    items: all,
    text: ({ section, entry }) => filterText(section, entry),
    sorts,
    page: AZ_PAGE,
    render: (visible, sortKey) => {
      const { group } = sorts.find((s) => s.key === sortKey);
      // The letter links only make sense while the list is in name order.
      lettersNav.hidden = sortKey !== 'name';
      const groups = [];
      for (const item of visible) {
        const title = group(item);
        if (groups.at(-1)?.title !== title) groups.push({ title, items: [] });
        groups.at(-1).items.push(item);
      }
      return `<div class="az">${groups.map(({ title, items }) => `<section data-group="${esc(title)}"><h3>${esc(title)}</h3><ul>
        ${items.map(({ section, entry }) => `
          <li>${entryThumb(section, entry)}<span class="az-name"><a href="${entryLink(section, entry.slug)}" title="${esc(entry.name)}">${esc(entry.name)}</a>
            <span class="muted">${esc(sectionLabel(section))}</span></span>${isHidden(section, entry) ? spoilerLabel : badge(entry.confidence)}</li>`).join('')}
      </ul></section>`).join('')}</div>`;
    },
  });

  lettersNav.addEventListener('click', (e) => {
    const letter = e.target.dataset.letter;
    if (!letter) return;
    e.preventDefault();
    // The letter may be further down than what is rendered so far (or filtered out).
    list.show(({ entry }) => letterOf(entry) === letter);
    [...view.querySelectorAll('.az section')].find((el) => el.dataset.group === letter)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  getJson('/api/health').then((report) => {
    const el = document.getElementById('health');
    if (!el) return;
    const shown = report.issues.filter((i) => i.severity !== 'info');
    const drafts = report.issues.filter((i) => i.code === 'draft').length;
    el.classList.remove('muted');
    el.innerHTML = `<p><strong>${report.errors} errors, ${report.warnings} warnings</strong>
        across ${report.entries} entries and ${report.media_files} media files.${drafts
          ? ` ${drafts} ${drafts === 1 ? 'entry is a draft' : 'entries are drafts'} and not shown.` : ''}</p>
      ${shown.length ? `<details><summary>Show details</summary><ul class="issues">
        ${shown.map((i) => `<li class="issue-${i.severity}"><code>${esc(i.code)}</code> <b>${esc(i.subject)}</b> ${esc(i.message)}</li>`).join('')}
      </ul></details>` : ''}`;
  }).catch(() => {
    const el = document.getElementById('health');
    if (el) el.textContent = 'The data check could not be run.';
  });
}

// ---------- missions in story order ----------
// Chapter by chapter, each mission numbered in the order PowerPyx's walkthrough plays them (the
// "order" fact), optional missions in their place, and each chapter's Strangers and Freaks jobs
// after the story, strand by strand.

const chapterRank = (chapter) => {
  if (chapter === 'Prologue') return 0;
  const m = /^Chapter (\d+)/.exec(chapter || '');
  return m ? Number(m[1]) : 99;
};
/** 0: the chapter's own list or overview, 1: the story (with optional missions), 2: strangers and side jobs. */
const missionPart = (entry) => {
  const type = entry.facts?.type || '';
  if (/list|overview/i.test(type)) return 0;
  if (/stranger|side mission/i.test(type)) return 2;
  return 1;
};
const orderOf = (entry) => (Number.isFinite(Number(entry.facts?.order)) && entry.facts?.order !== undefined ? Number(entry.facts.order) : Infinity);
function storyCompare(a, b) {
  return chapterRank(a.facts?.chapter) - chapterRank(b.facts?.chapter)
    || missionPart(a) - missionPart(b)
    || (missionPart(a) === 2 ? String(a.facts?.giver || '').localeCompare(String(b.facts?.giver || '')) : 0)
    || orderOf(a) - orderOf(b)
    || byName(a, b);
}

/** The main story from the Prologue to the last mission, optional missions left out: for Previous and Next. */
function storyLine() {
  return (state.wiki.missions || []).filter((e) => missionPart(e) === 1 && chapterRank(e.facts?.chapter) < 99
    && /main/i.test(e.facts?.type || '') && orderOf(e) !== Infinity).sort(storyCompare);
}

const PART_TITLES = ['About this chapter', 'The story, in order', 'Strangers and Freaks, side jobs'];
function missionStory(entries) {
  const chapters = [];
  for (const entry of entries.slice().sort(storyCompare)) {
    const title = chapterRank(entry.facts?.chapter) < 99 ? entry.facts.chapter : 'Across the game';
    let ch = chapters[chapters.length - 1];
    if (!ch || ch.title !== title) chapters.push(ch = { title, parts: [[], [], []] });
    ch.parts[missionPart(entry)].push(entry);
  }
  const row = (entry, n, kicker) => `<li class="story-row">
      <span class="story-n" aria-hidden="true">${n}</span>
      ${closable('missions', entry, `<a class="story-link${entry.image && !STORE ? ' has-thumb' : ''}" href="${entryLink('missions', entry.slug)}">
        ${entry.image && !STORE ? `<img class="story-thumb" src="${esc(entry.image)}" alt="" loading="lazy">` : ''}
        <span class="story-text"><span class="kicker">${esc(kicker)}</span><b>${esc(entry.name)}</b><span class="story-sum">${esc(entry.summary)}</span></span></a>`)}
    </li>`;
  const count = (ch) => ch.parts.reduce((n, items) => n + items.length, 0);
  const jump = chapters.length > 2 ? `<nav class="tl-jump story-jump" aria-label="Jump to a chapter">${chapters.map((ch, i) => `<button type="button" class="chip-btn" data-story-ch="${i}">${esc(ch.title)} <span class="chip-count">${count(ch)}</span></button>`).join('')}</nav>` : '';
  return jump + chapters.map((ch, i) => `<section class="story-chapter" id="story-ch-${i}">
    <h2>${esc(ch.title)} <span class="type-count">${count(ch)}</span></h2>
    ${ch.parts.map((items, part) => {
      if (!items.length) return '';
      let n = 0;
      return `<h3 class="story-part">${PART_TITLES[part]}</h3><ol class="story-list">${items.map((e) => {
        const type = e.facts?.type || 'Mission';
        if (part === 1) { n += 1; return row(e, orderOf(e) === Infinity ? '·' : n, type); }
        if (part === 2) return row(e, orderOf(e) === Infinity ? '·' : orderOf(e), [e.facts?.giver, type].filter(Boolean).join(', '));
        return row(e, '·', type);
      }).join('')}</ol>`;
    }).join('')}
  </section>`).join('');
}

// The chapter jump bar above the story list (the list redraws on every filter, so this listens once, here).
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-story-ch]');
  if (b) document.getElementById(`story-ch-${b.dataset.storyCh}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

/** Previous and next story missions, for a mission's own page. */
function storyNav(entry) {
  const line = storyLine();
  const i = line.findIndex((e) => e.slug === entry.slug);
  if (i < 0) return '';
  const link = (e, label) => (e ? `<a class="story-step" href="${entryLink('missions', e.slug)}"><span class="kicker">${label}${e.facts?.chapter !== entry.facts?.chapter ? `, ${esc(e.facts.chapter)}` : ''}</span><b>${esc(isHidden('missions', e) ? 'Spoiler' : e.name)}</b></a>` : '<span></span>');
  return `<nav class="story-nav" aria-label="Story order">${link(line[i - 1], 'Previous mission')}
    <span class="story-at muted">Story mission ${i + 1} of ${line.length}</span>${link(line[i + 1], 'Next mission')}</nav>`;
}

// ---------- Encyclopedia screens, drawn like the game's purple Progress menus ----------
// research.js's menu frame, kept to the page width (gm-wiki) so the side picture columns stay beside it.
const wikiShell = (opts) => ResearchTools.shell({ theme: 'progress gm-wiki', ...opts });
/** The breadcrumb title with each parent a link: [['Encyclopedia', '#/wiki'], ['Missions']]. */
const wikiCrumbs = (root, parts) => {
  const h = root.querySelector('.gm-crumbs');
  if (h) h.innerHTML = parts.map(([label, href], i) => (i < parts.length - 1 ? `<span><a href="${esc(href)}">${esc(label)}</a> / </span>` : esc(label))).join('');
};
/** Kinds of thing with one browsing screen of their own outside the Encyclopedia's lists. The
    Encyclopedia opens that screen, and the list address it used to have (#/wiki/characters) goes there. */
const CATEGORY_HOME = { vehicles: '#/vehicles', characters: '#/characters', locations: '#/locations', weapons: '#/arsenal', achievements: '#/trophies', online: '#/online' };
const categoryHref = (key) => CATEGORY_HOME[key] || `#/wiki/${key}`;
/** Enter (or a double click) on a menu list opens what its selected row points at. */
function wireOpen(pane, hrefOf) {
  const list = pane.querySelector('.gm-list');
  // The list takes the keyboard as the page opens, so the arrow keys and the Enter the screen shows
  // work at once, without a click first. Not while something is being typed, or a menu is open.
  if (!document.activeElement || document.activeElement === document.body || document.activeElement.closest('#sidebar, #nav, #view')) {
    if (!document.querySelector('.pause, #splash')) list.focus({ preventScroll: true });
  }
  const go = () => { const li = list.querySelector('[aria-selected="true"]'); const href = li && hrefOf(Number(li.dataset.i)); if (href) location.hash = href; };
  list.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  list.addEventListener('dblclick', go);
}
const selectedParam = () => new URLSearchParams(location.hash.split('?')[1] || '').get('e');

/** The Encyclopedia home: the categories as a menu list, each one's cover and blurb beside it. */
function wikiCategoryMenu(root) {
  const cats = hubGroups(state.wiki.categories).flatMap((g) => g.list.map((c) => ({ ...c, group: g.title })));
  const pane = root.querySelector('[data-cats]');
  const cover = (c) => (c.key === 'characters' && !STORE ? '/images/manual/jason-and-lucia-waterfront.jpg'
    : c.image && !STORE ? c.image : (state.wiki[c.key] || []).find((e) => e.image && !isHidden(c.key, e))?.image);
  const start = Math.max(0, cats.findIndex((c) => c.key === selectedParam()));
  ResearchTools.listDetail(pane, cats.map((c) => ({ html: `${esc(c.label)}<small class="gm-row-n">${(state.wiki[c.key] || []).length}</small>` })), (i) => {
    const c = cats[i];
    const list = (state.wiki[c.key] || []).filter((e) => !isHidden(c.key, e));
    const count = (state.wiki[c.key] || []).length;
    const img = cover(c);
    const some = list.filter((e) => e.image).slice(0, 6);
    return `<div class="gm-wiki-pic">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : postcard(c.key, c.art || 'city')}</div>
      <h2 class="gm-title">${esc(c.label)}</h2>
      <p class="gm-tags"><span>${esc(c.group)}</span><span>${count ? `${count} ${count === 1 ? 'entry' : 'entries'}` : 'Not yet documented'}</span></p>
      <p>${esc(c.blurb)}</p>
      ${some.length ? `<div class="gm-wiki-some${c.key === 'characters' ? ' is-portraits' : ''}">${some.map((e) => `<a href="${entryLink(c.key, e.slug)}" title="${esc(e.name)}"><img src="${esc(e.image)}" alt="" loading="lazy"><span>${esc(e.name)}</span></a>`).join('')}</div>` : ''}
      <p class="gm-wiki-actions"><a class="gm-open" href="${categoryHref(c.key)}">Open ${esc(c.label)} <kbd class="gm-key">Enter</kbd></a></p>`;
  }, start, (i) => { const k = cats[i]?.key; if (k) history.replaceState(null, '', `#/wiki?e=${k}`); });
  wireOpen(pane, (i) => categoryHref(cats[i].key));
}

/** A category as a menu: its entries listed on the left, the chosen one's picture and summary on the right. */
function renderCategory(key) {
  const cat = category(key);
  if (!cat) return renderNotFound();
  const entries = (state.wiki[key] || []).slice().sort(key === 'missions' ? storyCompare : byName);
  if (!entries.length) return renderCategoryEmpty(cat);
  // Tabs: All, then the category's commonest types (the game's menus file things the same way).
  const counts = new Map();
  entries.forEach((e) => { const k = typeKey(kickerOf(e)); if (k) counts.set(k, (counts.get(k) || 0) + 1); });
  const types = [...counts.entries()].filter(([, n]) => n > 1 && n < entries.length).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k);
  const tabs = ['All', ...types.map(typeTitle)];
  view.innerHTML = wikiShell({
    crumbs: ['Encyclopedia', cat.label], tabs,
    body: `<div class="gm-wiki-bar"><p class="gm-summary">${esc(cat.blurb)}</p>
      <div class="gm-wiki-filter">${icon('search')}<input type="search" placeholder="Filter ${esc(cat.label.toLowerCase())}" aria-label="Filter ${esc(cat.label.toLowerCase())}" autocomplete="off"></div></div>
      <div class="gm-pane"></div>`,
  });
  const root = view.querySelector('.gm');
  wikiCrumbs(root, [['Encyclopedia', '#/wiki'], [cat.label]]);
  const pane = root.querySelector('.gm-pane');
  const input = root.querySelector('.gm-wiki-filter input');
  let tab = 0;
  let shown = entries;
  const rows = () => shown.map((e) => ({ html: isHidden(key, e) ? 'Spoiler: open it to read' : esc(e.name), locked: isHidden(key, e) }));
  const detail = (i) => {
    const e = shown[i];
    const first = (e.body || [])[0];
    const inner = `<div class="gm-wiki-pic">${picture(e, artKind(key, e), key)}</div>
      <h2 class="gm-title">${esc(e.name)}</h2>
      <p class="gm-tags">${kickerOf(e) ? `<span>${esc(kickerOf(e))}</span>` : ''}${badge(e.confidence)}</p>
      <p>${esc(e.summary || '')}</p>
      ${first ? `<p class="gm-wiki-more">${esc(String(first).replace(/\|\|/g, ''))}</p>` : ''}
      ${key === 'missions' ? missionStepsSlot(e) : ''}
      <p class="gm-wiki-actions"><a class="gm-open" href="${entryLink(key, e.slug)}">Open entry <kbd class="gm-key">Enter</kbd></a>${mapLink(key, e).replace('class="btn"', 'class="gm-open gm-open-alt"').replace(/^<p>|<\/p>$/g, '')}</p>`;
    return isHidden(key, e) ? veil(key, e, inner) : inner;
  };
  const want = selectedParam();
  const ld = ResearchTools.listDetail(pane, rows(), detail, Math.max(0, entries.findIndex((e) => e.slug === want)),
    (i) => { const s = shown[i]?.slug; if (s) history.replaceState(null, '', `#/wiki/${key}?e=${encodeURIComponent(s)}`); fillMissionSteps(pane); });
  const apply = () => {
    const q = input.value.trim().toLowerCase();
    shown = entries.filter((e) => (!tab || typeKey(kickerOf(e)) === types[tab - 1]) && (!q || filterText(key, e).includes(q)));
    ld.redraw(rows());
  };
  input.addEventListener('input', apply);
  ResearchTools.wireTabs(root, tabs.length, (t) => { tab = t; apply(); });
  wireOpen(pane, (i) => entryLink(key, shown[i].slug));
}

/** Wraps an entry page that is already drawn in the Encyclopedia's menu frame, keeping its listeners. */
function frameEntryPage(section) {
  const cat = category(section);
  if (!cat || view.querySelector('.gm') || !view.querySelector('.profile, .place')) return;
  const holder = document.createElement('div');
  holder.innerHTML = wikiShell({ crumbs: ['Encyclopedia', cat.label], body: '' });
  const frame = holder.firstElementChild;
  frame.classList.add('gm-entry');
  wikiCrumbs(frame, [['Encyclopedia', '#/wiki'], [cat.label, categoryHref(section)]]);
  // The frame's title is the way back here, not the page's heading: the entry's own name is the one
  // h1, so the window title and screen readers name the entry and not "Encyclopedia / Weapons".
  const crumbs = document.createElement('p');
  crumbs.className = frame.querySelector('.gm-crumbs').className;
  crumbs.innerHTML = `<span><a href="#/wiki">Encyclopedia</a> / </span><a href="${categoryHref(section)}">${esc(cat.label)}</a>`;
  frame.querySelector('.gm-crumbs').replaceWith(crumbs);
  const body = frame.querySelector('.gm-body');
  while (view.firstChild) body.appendChild(view.firstChild);
  view.appendChild(frame);
}

function renderCategoryEmpty(cat) {
  const key = cat.key;
  const entries = [];
  view.innerHTML = `
    ${pageHead(cat.label, cat.blurb, key)}
    <section class="block">
      <a class="back" href="#/wiki">${icon('back')}Encyclopedia</a>
      ${entries.length
        ? listShell(cat.label)
        : `<div class="panel empty"><h3>Not yet documented</h3>
            <p class="muted">Nothing in this category has been checked against a source yet, so nothing is listed.
            Entries are added to the data files once there is evidence for them.</p></div>`}
    </section>`;
  if (entries.length) mountEntryList(view.querySelector('[data-list]'), key, entries, kickerOf, '');
}

/** "View on the map" for an entry that has a pin, either its own position or a marker pointing at it. */
function mapLink(section, entry) {
  const ref = `${section}/${entry.slug}`;
  const pinned = mapPins().some((pin) => pin.ref === ref);
  return pinned ? `<p><a class="btn" href="#/map?focus=${encodeURIComponent(ref)}">View on the map</a></p>` : '';
}

function renderEntry(key, slug) {
  const cat = category(key);
  const entry = (state.wiki[key] || []).find((e) => e.slug === slug);
  if (cat && !entry) {
    // A merged entry keeps its old addresses: saved bookmarks and old links open the entry it became.
    const moved = (state.wiki[key] || []).find((e) => (e.former_slugs || []).includes(slug));
    if (moved) { location.replace(`#/wiki/${key}/${encodeURIComponent(moved.slug)}`); return; }
  }
  if (!cat || !entry) return renderNotFound();
  const lead = illustrated(key, entry);
  const page = `
    <article class="profile ${lead ? 'profile-wide' : 'profile-text'}">
      ${lead ? `<a class="back back-top" href="${categoryHref(key)}">${icon('back')}${esc(cat.label)}</a><div class="profile-portrait">${picture(entry, artKind(key, entry), key)}</div>` : ''}
      <div class="profile-body">
        <a class="back${lead ? ' back-side' : ''}" href="${categoryHref(key)}">${icon('back')}${esc(cat.label)}</a>
        ${key === 'achievements' && entry.image && !STORE ? `<img class="trophy-icon" src="${esc(entry.image)}" alt="" width="96" height="96">` : ''}
        <span class="kicker">${esc(kickerOf(entry) || cat.label)}</span>
        <h1>${esc(entry.name)}</h1>
        ${spoilerNote(entry)}
        <p class="lede">${esc(entry.summary)}</p>
        ${lead ? '' : '<div class="entry-cols"><div class="entry-main">'}
        ${paragraphs(entry)}
        ${entrySteps(key, entry)}
        ${lead ? facts(key, entry) : ''}
        ${key === 'missions' ? storyNav(entry) : ''}
        ${mapLink(key, entry)}
        ${lead ? `${guideSlot(`#/wiki/${key}/${slug}`)}${related(entry)}${moreFromMaker(key, entry)}${moreOfKind(key, entry)}${factionMembers(key, entry)}` : ''}
        ${provenance(entry)}
        ${tags(entry)}
        ${lead ? '' : `</div><aside class="entry-side" aria-label="At a glance">
          ${facts(key, entry)}${guideSlot(`#/wiki/${key}/${slug}`)}${related(entry)}${moreFromMaker(key, entry)}${moreOfKind(key, entry)}${factionMembers(key, entry)}
        </aside></div>`}
      </div>
    </article>`;
  view.innerHTML = isHidden(key, entry) ? veil(key, entry, page, 'page') : page;
  wireStepPictures(entry);
  fillMissionSteps();
  fillGuideLinks();
}

// "In the 100% Guide": the Field Manual pages that walk through this entry, filled in once the
// manual has been read (it loads on first use and is kept).
const guideSlot = (href) => `<div class="guide-links" data-guide="${esc(href)}" hidden></div>`;
function fillGuideLinks() {
  if (typeof Manual === 'undefined' || !Manual.guideLinks) return;
  for (const slot of view.querySelectorAll('[data-guide]')) {
    Manual.guideLinks(slot.dataset.guide, state.wiki).then((found) => {
      if (!found.length || !slot.isConnected) return;
      slot.innerHTML = `<h2>In the 100% Guide</h2><ul class="guide-list">${found.slice(0, 6).map((f) => `<li><a href="${esc(f.href)}"><span>${esc(f.title)}</span><em>${esc(f.chapter)} · p. ${esc(f.number)}</em></a></li>`).join('')}</ul>`;
      slot.hidden = false;
    });
  }
}

// ---------- characters, locations, vehicles ----------

function renderCharacters() {
  const { characters } = state.wiki;
  const leads = characters.filter((c) => c.group === 'main');
  const others = characters.filter((c) => c.group !== 'main');
  view.innerHTML = `
    ${pageHead('Characters', 'The confirmed cast of Grand Theft Auto VI, from both leads to the supporting players.', 'characters')}
    <section class="block"><div class="block-head"><h2>Protagonists</h2></div>
      <div class="grid grid-portrait grid-lead">${leads.map((c) => card('characters', c, c.role)).join('')}</div>
    </section>
    <section class="block"><div class="block-head"><h2>Supporting cast</h2></div>
      ${listShell('characters')}
    </section>`;
  mountList(view.querySelector('[data-list]'), {
    items: others,
    text: (c) => filterText('characters', c),
    sorts: ENTRY_SORTS,
    render: (visible) => entryGrid('characters', visible, (c) => c.role, 'grid-portrait'),
  });
}

/** How a mission's giver field names a character: the full name, or the first name when no other
    character shares it (givers are mostly written as first names: "Cal", "Dre'Quan"). Jason and Lucia
    get none: for them the giver field sometimes names the playable lead, not who hands the mission out. */
function giverName(c, flags = 'u') {
  if (/protagonist/i.test(c.role || '')) return null;
  const first = (name) => String(name || '').trim().split(/\s+/)[0];
  const firstName = first(c.name);
  const shared = state.wiki.characters.some((x) => x.slug !== c.slug && first(x.name) === firstName);
  const names = [c.name, ...(shared ? [] : [firstName])].filter((n) => n && n.length > 2);
  if (!names.length) return null;
  const escRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // A possessive ("Moses's garage") still counts; a longer name with an apostrophe ("Dre'Quan") does not.
  return new RegExp(`(^|[^\\p{L}'])(${names.map(escRe).join('|')})(?!\\p{L})(?!['’](?!s(?!\\p{L}))\\p{L})`, flags);
}

/** On Jason's and Lucia's pages: the missions played as them alone, chapter by chapter, and how many
    more can be played as either or both. Read from each mission's "protagonist" fact. */
function missionsAs(c) {
  if (!/protagonist/i.test(c.role || '')) return '';
  const firstName = String(c.name || '').trim().split(/\s+/)[0];
  const missions = state.wiki.missions || [];
  const own = missions.filter((m) => m.facts?.protagonist === firstName).sort(storyCompare);
  if (!own.length) return '';
  const shared = missions.filter((m) => /either|both| and | or /i.test(m.facts?.protagonist || '')).length;
  const chapters = [];
  for (const m of own) {
    const title = chapterRank(m.facts?.chapter) < 99 ? m.facts.chapter : 'Across the game';
    if (chapters.at(-1)?.title !== title) chapters.push({ title, list: [] });
    chapters.at(-1).list.push(m);
  }
  return `<section class="maker-more lead-missions"><h2>Played as ${esc(firstName)} <span class="type-count">${own.length}</span></h2>
    ${chapters.map((ch) => `<h3 class="story-part">${esc(ch.title)}</h3>
      <ul>${ch.list.map((m) => `<li><a href="${entryLink('missions', m.slug)}">${esc(isHidden('missions', m) ? 'Spoiler' : m.name)}</a></li>`).join('')}</ul>`).join('')}
    ${shared ? `<p class="muted">Another ${shared} can be played as either lead, or need both. <a href="#/wiki/missions">All missions, in story order</a></p>` : ''}</section>`;
}

/** The missions whose giver names this character, in story order. */
function missionsFrom(c) {
  const re = giverName(c);
  if (!re) return '';
  const firstName = String(c.name || '').trim().split(/\s+/)[0];
  const list = (state.wiki.missions || []).filter((m) => m.facts?.giver && re.test(m.facts.giver)).sort(storyCompare);
  if (!list.length) return '';
  return `<section class="char-missions"><h2>Missions from ${esc(firstName)} <span class="type-count">${list.length}</span></h2>
    <ul>${list.map((m) => `<li><a href="${entryLink('missions', m.slug)}">${esc(isHidden('missions', m) ? 'Spoiler' : m.name)}</a>
      <span class="muted">${esc([m.facts?.chapter, m.facts?.type].filter(Boolean).join(', '))}</span></li>`).join('')}</ul></section>`;
}

function renderCharacter(slug) {
  const { characters } = state.wiki;
  const c = characters.find((x) => x.slug === slug);
  if (!c) return renderNotFound();
  const others = characters.filter((x) => x.slug !== slug).slice(0, 4);
  const page = `
    <article class="profile${c.image ? '' : ' profile-text'}">
      ${c.image ? `<a class="back back-top" href="#/characters">${icon('back')}Characters</a><div class="profile-portrait">${picture(c, 'portrait')}</div>` : ''}
      <div class="profile-body">
        <a class="back${c.image ? ' back-side' : ''}" href="#/characters">${icon('back')}Characters</a>
        <span class="kicker">${esc(c.role)}</span>
        <h1>${esc(c.name)}</h1>
        ${spoilerNote(c)}
        <p class="lede">${esc(c.summary)}</p>
        ${paragraphs(c)}
        ${c.ties?.length ? `<h2>Known ties</h2>
        <ul class="ties">${c.ties.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
        ${facts('characters', c)}
        ${missionsFrom(c)}
        ${missionsAs(c)}
        ${guideSlot(`#/characters/${slug}`)}
        ${related(c)}
        ${provenance(c)}
        ${tags(c)}
      </div>
    </article>`;
  view.innerHTML = `
    ${isHidden('characters', c) ? veil('characters', c, page, 'page') : page}
    <section class="block"><div class="block-head"><h2>More characters</h2></div>
      ${entryGrid('characters', others, (o) => o.role, 'grid-portrait')}
    </section>`;
  fillGuideLinks();
}

/** The county tab last chosen on Locations ('' is every region), kept while the app is open. */
let locationsCounty = '';
/** Places drawn at a time on Locations: the cards are large, so half the usual page. */
const LOCATIONS_PAGE = 30;
function renderLocations() {
  view.innerHTML = `
    ${pageHead('Locations', 'Vice City and the wider State of Leonida, region by region.', 'locations')}
    <section class="block"><div class="chips" id="loc-regions" role="group" aria-label="Region"></div><div id="loc-list"></div></section>`;
  const all = state.wiki.locations;
  const county = new Map(all.map((l) => [l, countyOf(l) || 'Other places']));
  const byRegion = (a, b) => countyRank(county.get(a)) - countyRank(county.get(b)) || county.get(a).localeCompare(county.get(b), 'en') || byName(a, b);
  const counties = [...new Set(all.map((l) => county.get(l)))]
    .sort((a, b) => (a === 'Other places') - (b === 'Other places') || countyRank(a) - countyRank(b) || a.localeCompare(b, 'en'));
  if (!counties.includes(locationsCounty)) locationsCounty = '';
  const chips = view.querySelector('#loc-regions');
  const holder = view.querySelector('#loc-list');
  // One tab per county, so a region is a page of its own instead of a stretch of one very long page.
  const mount = () => {
    const typed = holder.querySelector('.list-filter')?.value || '';
    chips.innerHTML = ['', ...counties].map((c) => `<button type="button" aria-pressed="${c === locationsCounty}" class="${c === locationsCounty ? 'is-active' : ''}" data-county="${esc(c)}">${esc(c || 'All regions')} <span class="chip-count">${c ? all.filter((l) => county.get(l) === c).length : all.length}</span></button>`).join('');
    holder.innerHTML = listShell('locations');
    holder.querySelector('.list-filter').value = typed;
    mountList(holder.querySelector('[data-list]'), {
      items: locationsCounty ? all.filter((l) => county.get(l) === locationsCounty) : all,
      text: (l) => filterText('locations', l),
      sorts: [{ key: 'region', label: 'By region', compare: byRegion }, ...ENTRY_SORTS],
      page: LOCATIONS_PAGE,
      render: (visible, sort, matching) => (sort === 'region' && !locationsCounty
        ? groupedGrid('locations', visible, (l) => l.region, (l) => county.get(l), 'Other places', matching)
        : entryGrid('locations', visible, (l) => l.region, sort === 'default' ? 'grid-feature' : '')),
    });
  };
  chips.addEventListener('click', (e) => {
    const button = e.target.closest('[data-county]');
    if (!button || button.dataset.county === locationsCounty) return;
    locationsCounty = button.dataset.county;
    mount();
    chips.querySelector('.is-active')?.focus();
  });
  mount();
}

/** The county a place is filed under: the last part of its region, without "North" or "South".
    Vice City and Vice Beach are in Vice-Dale County; "Leonida" covers the whole state. */
const COUNTY_ORDER = ['Vice-Dale County', 'Mariana County', 'Kelly County', 'Leonard County', 'Lummox County', 'Across Leonida'];
function countyOf(place) {
  const last = String(place.region || namedPlaceRegion(place)).split(',').pop().trim();
  if (!last) return '';
  if (/^(State of )?Leonida$/i.test(last)) return 'Across Leonida';
  if (/^Vice (City|Beach)$/i.test(last)) return 'Vice-Dale County';
  return last.replace(/^(North|South|East|West)\s+/i, '');
}
/** For a place with no region of its own, the region of a known place its name begins or ends with
    ("Key Lento Marina" is in Key Lento's county). Only for filing it under a heading; nothing is stored. */
let namedPlaces = null;
function namedPlaceRegion(place) {
  if (!namedPlaces || namedPlaces.source !== state.wiki.locations) {
    namedPlaces = { source: state.wiki.locations, list: state.wiki.locations.filter((l) => l.region && l.name.length > 3).sort((a, b) => b.name.length - a.name.length) };
  }
  const name = String(place.name || '');
  const hit = namedPlaces.list.find((l) => l !== place && (name.startsWith(`${l.name} `) || name.endsWith(` ${l.name}`) || name.includes(`(${l.name})`)));
  return hit ? hit.region : '';
}
const countyRank = (county) => { const i = COUNTY_ORDER.indexOf(county); return i < 0 ? (county ? COUNTY_ORDER.length : COUNTY_ORDER.length + 1) : i; };

/** Cards filed under a heading per group, each with its count. groupOf gives '' for the last, "Other" group. */
function groupedGrid(section, entries, kicker, groupOf, other = 'Other places', matching = entries) {
  const groups = [];
  for (const entry of entries) {
    const key = groupOf(entry);
    if (groups.at(-1)?.key !== key) groups.push({ key, items: [] });
    groups.at(-1).items.push(entry);
  }
  // A group the page cuts short still shows how many it holds in all ("12 of 40").
  const total = new Map();
  for (const entry of matching) total.set(groupOf(entry), (total.get(groupOf(entry)) || 0) + 1);
  const countOf = (key, n) => ((total.get(key) || n) > n ? `${n} of ${total.get(key)}` : n);
  return groups.map(({ key, items }) => `<section class="type-group">
    <h2 class="hub-title">${esc(key || other)} <span class="type-count">${countOf(key, items.length)}</span></h2>
    ${entryGrid(section, items, kicker, '')}
  </section>`).join('');
}

function renderLocation(slug) {
  const l = state.wiki.locations.find((x) => x.slug === slug);
  if (!l) return renderNotFound();
  const ref = `locations/${slug}`;
  const onMap = mapPins().some((pin) => pin.ref === ref);
  const page = `
    <article class="place">
      <div class="place-hero${l.image ? '' : ' is-bare'}">${l.image ? `${picture(l, artKind('locations', l), 'locations')}<div class="hero-shade"></div>` : ''}
        <div class="place-title">
          <a class="back" href="#/locations">${icon('back')}Locations</a>
          <span class="kicker">${esc(l.region)}</span>
          <h1>${esc(l.name)}</h1>
        </div>
      </div>
      <div class="place-body">
        <div>
          ${spoilerNote(l)}
          <p class="lede">${esc(l.summary)}</p>
          ${paragraphs(l)}
          ${facts('locations', l)}
          ${placeHere(l)}
          ${guideSlot(`#/locations/${slug}`)}
          ${related(l)}
          ${provenance(l)}
          ${tags(l)}
        </div>
        <aside class="panel">
          <dl>
            ${l.region ? `<dt>Region</dt><dd>${esc(l.region)}</dd>` : ''}
            ${l.basedOn ? `<dt>Based on</dt><dd>${esc(l.basedOn)}</dd>` : ''}
          </dl>
          ${onMap ? `<a class="btn btn-primary" href="#/map?focus=${encodeURIComponent(ref)}">View on the map</a>` : ''}
        </aside>
      </div>
    </article>`;
  view.innerHTML = isHidden('locations', l) ? veil('locations', l, page, 'page') : page;
  fillGuideLinks();
}

function renderVehicles() {
  const cat = category('vehicles');
  view.innerHTML = `
    ${pageHead('Vehicles', cat?.blurb, 'vehicles', STORE ? '' : cat?.image)}
    <p class="block page-links"><a class="btn" href="#/garage">Garage: stat bars and my vehicles</a><a class="btn" href="#/compare">Compare vehicles</a></p>
    <section class="block">${listShell('vehicles')}</section>`;
  mountEntryList(view.querySelector('[data-list]'), 'vehicles', state.wiki.vehicles, kickerOf, 'grid-feature by-three');
}

/** Timeline items drawn at a time on Intel. A busy day holds 45, so a batch can stop inside a group. */
const INTEL_BATCH = 12;
function renderIntel(params) {
  const { news, editions, faq } = state.wiki;
  const groups = newsGroups(news);
  view.innerHTML = `
    ${pageHead('Intel', 'Release timeline, editions and the questions people ask most.')}
    <section class="block split intel-split">
      <div>
        <div class="block-head"><h2>Timeline</h2></div>
        ${groups.length > 1 ? `<nav class="tl-jump" aria-label="Jump to">${groups.map((g, i) => `<button type="button" class="chip-btn" data-tl="${i}">${esc(g.short)} <span class="chip-count">${g.items.length}</span></button>`).join('')}</nav>` : ''}
        <div class="tl-groups"></div>
        <button type="button" class="btn list-more tl-older" hidden></button>
      </div>
      <div>
        <div class="block-head"><h2>Editions</h2></div>
        <div class="editions">${editions.map((e) => closable('editions', e, `
          <div class="panel">${e.image && !STORE ? `<img class="edition-cover" src="${esc(e.image)}" alt="${esc(e.name)} cover art" loading="lazy">` : ''}<span class="price">${esc(e.price)}</span><h3>${esc(e.name)}</h3>
            <p>${esc(e.summary)}</p><p class="muted">${esc((e.body || []).join(' '))}</p>${badge(e.confidence)}</div>`)).join('')}
        </div>
        <div class="block-head" id="intel-faq" tabindex="-1"><h2>FAQ</h2></div>
        <div class="faq">${faq.map((q) => closable('faq', q, `<details><summary>${esc(q.name)}</summary><p>${esc(q.summary)} ${badge(q.confidence)}</p></details>`)).join('')}</div>
      </div>
    </section>`;
  // The newest news first, and older news a batch at a time: the whole timeline is 25 screens long.
  const list = view.querySelector('.tl-groups');
  const older = view.querySelector('.tl-older');
  let g = 0; // the group being drawn, and how many of its items are drawn already
  let k = 0;
  const addBatch = (through = -1) => {
    let n = 0;
    let first = null;
    while (g < groups.length && (n < INTEL_BATCH || g < through || (g === through && k === 0))) {
      const group = groups[g];
      if (!k) {
        list.insertAdjacentHTML('beforeend', `<section class="tl-group" id="tl-${g}"><h3 class="hub-title">${esc(group.label)} <span class="type-count">${group.items.length}</span></h3>
          <ol class="timeline"></ol></section>`);
      }
      const ol = list.lastElementChild.querySelector('.timeline');
      const room = g < through ? group.items.length : (n < INTEL_BATCH ? INTEL_BATCH - n : INTEL_BATCH);
      const take = group.items.slice(k, k + room);
      ol.insertAdjacentHTML('beforeend', take.map((item) => timelineItem(item, true, g === 0)).join(''));
      first ??= ol.children[k];
      k += take.length;
      n += take.length;
      if (k >= group.items.length) { g += 1; k = 0; }
    }
    const left = groups.slice(g).reduce((sum, group) => sum + group.items.length, 0) - k;
    older.hidden = left <= 0;
    older.textContent = `Show ${Math.min(INTEL_BATCH, left)} earlier (${left} left)`;
    return first;
  };
  addBatch();
  older.addEventListener('click', () => {
    const first = addBatch();
    if (first) { first.tabIndex = -1; first.focus({ preventScroll: true }); }
  });
  view.querySelector('.tl-jump')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tl]');
    if (!b) return;
    if (!document.getElementById(`tl-${b.dataset.tl}`)) addBatch(Number(b.dataset.tl));
    document.getElementById(`tl-${b.dataset.tl}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  // #/intel?show=faq opens at the questions (the pause menu's Help, Questions). The router scrolls
  // to the top once the page is drawn, so this goes after it.
  if (params?.get('show') === 'faq') {
    setTimeout(() => {
      const faqHead = document.getElementById('intel-faq');
      if (!faqHead) return;
      window.scrollTo(0, faqHead.getBoundingClientRect().top + window.scrollY - 76);
      faqHead.focus({ preventScroll: true });
    }, 0);
  }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** The timeline in reading-sized groups, newest first: one per month, a busy month (more than 12 items)
    split into weeks of the month (1–7, 8–14, 15–21, 22 to the end), and a busy week into days.
    News is already sorted newest first. */
function newsGroups(news) {
  const byMonth = new Map();
  for (const item of news) {
    const k = String(item.date || '').slice(0, 7);
    if (!byMonth.has(k)) byMonth.set(k, []);
    byMonth.get(k).push(item);
  }
  const groups = [];
  for (const [k, items] of byMonth) {
    const [y, m] = k.split('-').map(Number);
    const month = MONTHS[m - 1];
    if (!month) { groups.push({ label: 'Undated', short: 'Undated', items }); continue; }
    if (items.length <= 12) { groups.push({ label: `${month} ${y}`, short: `${month.slice(0, 3)} ${y}`, items }); continue; }
    const last = new Date(y, m, 0).getDate();
    const weeks = new Map();
    for (const item of items) {
      const w = Math.min(3, Math.floor((Number(item.date.slice(8, 10)) - 1) / 7));
      if (!weeks.has(w)) weeks.set(w, []);
      weeks.get(w).push(item);
    }
    for (const [w, list] of weeks) {
      const from = w * 7 + 1;
      const to = w === 3 ? last : from + 6;
      if (list.length <= 12) { groups.push({ label: `${month} ${from}–${to}, ${y}`, short: `${month.slice(0, 3)} ${from}–${to}`, items: list }); continue; }
      // A busy week (launch week) goes day by day.
      const days = new Map();
      for (const item of list) {
        const d = Number(item.date.slice(8, 10));
        if (!days.has(d)) days.set(d, []);
        days.get(d).push(item);
      }
      for (const [d, dayList] of days) groups.push({ label: `${month} ${d}, ${y}`, short: `${month.slice(0, 3)} ${d}`, items: dayList });
    }
  }
  return groups;
}

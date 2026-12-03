// GTA 6 HQ: the Media gallery and its lightbox.
// Part of the app's main script, split by subject. The parts share one global scope and load in this
// order (ui/index.html): core.js, splash.js, home.js, encyclopedia.js, media.js, map.js, search.js, app.js.

// ---------- media ----------

const RIGHTS = {
  approved: 'Rights confirmed',
  permission_required: 'Permission needed',
  unknown: 'Rights not confirmed',
  unreviewed: 'Not reviewed',
};

/** Where a picture comes from, in two plain labels (and what each means). */
const ORIGIN = {
  official: ['Official', "From Rockstar Games' own site or accounts"],
  'official-via': ['Official', "Rockstar Games' own picture, as published by another site"],
  community: ['Community', 'Captured or made by another site, not by Rockstar'],
  owner: ['Community', "Added by this app's maker; its source is not recorded"],
};
const isOfficialPicture = (item) => item.origin === 'official' || item.origin === 'official-via';
const originLabel = (item) => {
  const o = ORIGIN[item.origin];
  return o ? `<span class="conf ${isOfficialPicture(item) ? 'conf-official' : 'conf-community'}" title="${esc(o[1])}">${o[0]}</span>` : '';
};

async function renderMedia() {
  view.innerHTML = `${pageHead('Media', "Artwork and live wallpapers. Each one is labelled Official (Rockstar's own) or Community, with where it came from.")}
    <div class="chips" id="media-filter"></div><p class="gallery-count muted" id="media-count" role="status"></p>
    <div class="gallery" id="gallery"><p class="muted">Loading the gallery…</p></div>
    <button type="button" class="btn list-more gallery-more" id="media-more" hidden></button>`;
  const filter = document.getElementById('media-filter');
  const gallery = document.getElementById('gallery');
  const count = document.getElementById('media-count');
  const more = document.getElementById('media-more');

  let media;
  try {
    media = await getJson('/api/media');
  } catch {
    gallery.innerHTML = '<p class="muted">The gallery could not be loaded. Try again in a moment.</p>';
    return;
  }
  if (!gallery.isConnected) return; // navigated away while loading

  const items = [
    ...media.videos.map((v) => ({ ...v, type: 'video', group: 'wallpapers' })),
    // Pictures taken from guide pages illustrate their entries only. They stay out of the gallery:
    // they are not artwork, and many show what the spoiler rule keeps covered.
    ...media.images.filter((i) => i.group !== 'web').map((i) => ({ ...i, type: 'image', group: i.group || 'artwork' })),
  ];
  // Wallpapers, the loading-screen set and artwork lead; the rest follow in alphabetical order.
  const LEAD = ['wallpapers', 'loading', 'artwork'];
  const found = [...new Set(items.map((i) => i.group))];
  const groups = ['all', ...LEAD.filter((g) => found.includes(g)), ...found.filter((g) => !LEAD.includes(g)).sort()];
  const groupName = (g) => (g === 'all' ? 'All' : g === 'loading' ? 'Loading screens' : sectionLabel(g) !== g ? sectionLabel(g)
    : g.replace(/[-_]+/g, ' ').replace(/^\p{L}/u, (c) => c.toUpperCase()));

  // A page of tiles at a time: the gallery holds some 2,600 pictures, and drawing them all made a
  // page over two hundred screens long.
  const indexOf = new Map(items.map((item, i) => [item, i]));
  const tileHtml = (item) => `
      <button type="button" class="tile ${item.type === 'video' ? 'tile-video' : ''}" data-index="${indexOf.get(item)}" aria-label="Open ${esc(item.title)}">
        ${item.type === 'video'
          ? `${videoTile(item, 'loop')}<span class="play" aria-hidden="true"></span>`
          : `<img src="${esc(item.src)}" alt="${esc(item.alt)}" loading="lazy">`}
        <span class="tile-title">${esc(item.title)}</span>${isOfficialPicture(item) ? '<span class="tile-origin">Official</span>' : ''}
      </button>`;
  let shown = [];
  let drawn = 0;
  const addPage = () => {
    const next = shown.slice(drawn, drawn + LIST_PAGE);
    gallery.insertAdjacentHTML('beforeend', next.map(tileHtml).join(''));
    const first = gallery.children[drawn];
    drawn += next.length;
    const left = shown.length - drawn;
    count.textContent = left > 0 ? `Showing ${drawn} of ${shown.length}` : `${shown.length} ${shown.length === 1 ? 'item' : 'items'}`;
    more.hidden = left <= 0;
    more.textContent = `Show ${Math.min(LIST_PAGE, left)} more (${left} left)`;
    return first;
  };
  more.addEventListener('click', () => addPage()?.focus({ preventScroll: true }));

  let group = 'all';
  const draw = (active) => {
    group = active;
    const officialCount = items.filter(isOfficialPicture).length;
    const pool = officialOnly ? items.filter(isOfficialPicture) : items;
    const countOf = (g) => (g === 'all' ? pool.length : pool.filter((i) => i.group === g).length);
    filter.innerHTML = groups.map((g) => `<button type="button" aria-pressed="${g === active}" class="${g === active ? 'is-active' : ''}" data-group="${esc(g)}">${esc(groupName(g))} <span class="chip-count">${countOf(g)}</span></button>`).join('')
      + `<button type="button" class="toggle official-toggle${officialOnly ? ' is-on' : ''}" data-official aria-pressed="${officialOnly}" title="Show only Rockstar Games' own pictures">Official only (${officialCount})</button>`;
    shown = items.filter((i) => (active === 'all' || i.group === active) && (!officialOnly || isOfficialPicture(i)));
    drawn = 0;
    gallery.innerHTML = shown.length ? '' : '<p class="muted">Nothing here yet.</p>';
    addPage();
  };
  draw('all');

  filter.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.official !== undefined) { officialOnly = !officialOnly; draw(group); return; }
    if (button.dataset.group) draw(button.dataset.group);
  });
  gallery.addEventListener('click', (e) => {
    const tile = e.target.closest('.tile');
    if (tile) openLightbox(items[Number(tile.dataset.index)], tile);
  });
  // Live wallpapers play only while hovered or focused.
  const preview = (on) => (e) => {
    const video = e.target.closest?.('.tile-video')?.querySelector('video');
    if (!video) return;
    if (on) video.play().catch(() => {}); else video.pause();
  };
  gallery.addEventListener('mouseover', preview(true));
  gallery.addEventListener('focusin', preview(true));
  gallery.addEventListener('mouseout', preview(false));
  gallery.addEventListener('focusout', preview(false));
}

const lightbox = document.getElementById('lightbox');
let lightboxOpener = null;
function openLightbox(item, opener) {
  lightboxOpener = opener || null;
  lightbox.querySelector('.lightbox-stage').innerHTML = item.type === 'video'
    ? `<video src="${esc(item.src)}" autoplay loop muted controls playsinline aria-label="${esc(item.alt)}"></video>`
    : `<img src="${esc(item.src)}" alt="${esc(item.alt)}">`;
  const links = (item.related || []).map(resolve).filter(Boolean);
  lightbox.querySelector('.lightbox-caption').innerHTML = `
    <b>${esc(item.title)}</b>
    ${originLabel(item)}
    <span class="rights rights-${esc(item.rights)}">${esc(RIGHTS[item.rights] || item.rights)}</span>
    ${item.credit ? `<span class="muted">${esc(item.credit)}</span>` : ''}
    ${links.map(({ section, entry }) => `<a href="${entryLink(section, entry.slug)}">${esc(entry.name)}</a>`).join('')}`;
  lightbox.hidden = false;
  lightbox.querySelector('.lightbox-close').focus();
}
function closeLightbox() {
  if (lightbox.hidden) return;
  lightbox.hidden = true;
  lightbox.querySelector('.lightbox-stage').innerHTML = ''; // also stops the video
  lightboxOpener?.focus();
}
lightbox.addEventListener('click', (e) => {
  if (e.target === lightbox || e.target.closest('.lightbox-close') || e.target.closest('.lightbox-caption a')) closeLightbox();
});
window.addEventListener('keydown', (e) => {
  if (lightbox.hidden) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'Tab') {
    // Keep keyboard focus inside the open lightbox.
    const stops = [...lightbox.querySelectorAll('button, a[href], video[controls]')];
    const next = stops.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
    e.preventDefault();
    stops[(next + stops.length) % stops.length].focus();
  }
});

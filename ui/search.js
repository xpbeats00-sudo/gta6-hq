// GTA 6 HQ: the Search page.
// Part of the app's main script, split by subject. The parts share one global scope and load in this
// order (ui/index.html): core.js, splash.js, home.js, encyclopedia.js, media.js, map.js, search.js, app.js.

// ---------- search ----------

const SEARCH_PAGE = 50;
let searchTimer;
function renderSearch(params) {
  const query = params.get('q') || '';
  let section = params.get('in') || '';
  // Filters in the Encyclopedia's own order (story and people, the world, playing, completion), then news.
  const searchable = [...hubGroups(state.wiki.categories).flatMap((g) => g.list.map((c) => c.key)), ...Object.keys(FIXED_LABELS)]
    .filter((key) => (state.wiki[key] || []).length);

  view.innerHTML = `
    ${pageHead('Search', 'Search every category at once, or pick one.')}
    <form class="search-big field-search" role="search">${icon('search')}<input type="search" value="${esc(query)}" placeholder="Try “Lucia”, “Keys” or “release date”" aria-label="Search" autofocus></form>
    <div class="chips" id="search-filter"></div>
    <div id="results" class="results">
      <div class="list-tools" hidden>
        <label class="list-sort"><span>Sort</span> <select aria-label="Sort results">
          <option value="">Best match</option><option value="name">Name A–Z</option></select></label>
        ${spoilerToggle()}
        <span class="list-count muted" role="status" aria-live="polite"></span>
      </div>
      <div class="list-body" aria-live="polite"></div>
      <button type="button" class="btn list-more" hidden></button>
    </div>`;
  const input = view.querySelector('.search-big input');
  const results = document.getElementById('results');
  const filter = document.getElementById('search-filter');
  const tools = results.querySelector('.list-tools');
  const sort = results.querySelector('select');
  const count = results.querySelector('.list-count');
  const body = results.querySelector('.list-body');
  const more = results.querySelector('.list-more');
  let loaded = 0; // results on the page for the current search

  const drawFilter = () => {
    filter.innerHTML = ['', ...searchable].map((key) => `<button type="button" aria-pressed="${key === section}" class="${key === section ? 'is-active' : ''}" data-section="${esc(key)}">${esc(key ? sectionLabel(key) : 'Everything')}<span class="chip-count" hidden></span></button>`).join('');
  };
  /** Each filter shows how many results it holds (the server counts every section, whichever is picked).
      Updated in place, so a filter pressed from the keyboard keeps its focus. No counts: the counts hide. */
  const showCounts = (sections) => {
    const all = sections ? Object.values(sections).reduce((a, b) => a + b, 0) : 0;
    filter.querySelectorAll('[data-section]').forEach((b) => {
      const n = sections ? (b.dataset.section ? sections[b.dataset.section] || 0 : all) : null;
      const span = b.querySelector('.chip-count');
      span.hidden = n === null;
      span.textContent = n === null ? '' : String(n);
      b.classList.toggle('is-none', n === 0);
      // A section with nothing for this search drops out of the row, unless it is the one picked.
      b.hidden = n === 0 && !!b.dataset.section && b.getAttribute('aria-pressed') !== 'true' && b !== document.activeElement;
    });
  };

  const row = (hit) => {
    const closed = hit.spoiler && !showSpoilers;
    // Every row has a picture slot, so the names line up; one without a picture shows its section's icon.
    return `<a class="result has-thumb" href="${entryLink(hit.section, hit.slug)}">
      ${hit.image ? `<div class="result-thumb"><img src="${esc(hit.image)}" alt="" loading="lazy"></div>`
        : `<div class="result-thumb is-glyph" aria-hidden="true">${icon(SECTION_ICONS[hit.section] || 'book')}</div>`}
      <div><div class="card-meta"><span class="kicker">${esc(sectionLabel(hit.section))}</span>${closed ? spoilerLabel : badge(hit.confidence)}</div>
        <h3>${esc(hit.name)}</h3><p>${closed ? SPOILER_HINT : esc(hit.summary)}</p></div>
    </a>`;
  };

  /** Fetch one page of results; `append` adds to what is already shown. */
  const run = async (append = false) => {
    const q = input.value;
    history.replaceState(null, '', `#/search?q=${encodeURIComponent(q)}${section ? `&in=${encodeURIComponent(section)}` : ''}`);
    if (!q.trim()) {
      tools.hidden = true;
      more.hidden = true;
      showCounts(null);
      body.innerHTML = '<p class="muted">Start typing to search the whole wiki.</p>';
      return;
    }
    const offset = append ? loaded : 0;
    let page;
    try {
      page = await getJson(`/api/search?q=${encodeURIComponent(q)}&section=${encodeURIComponent(section)}`
        + `&limit=${SEARCH_PAGE}&offset=${offset}${sort.value ? `&sort=${sort.value}` : ''}${showSpoilers ? '&spoilers=true' : ''}`);
    } catch {
      tools.hidden = true;
      more.hidden = true;
      showCounts(null);
      body.innerHTML = '<p class="muted">Search is not responding. Try again in a moment.</p>';
      return;
    }
    if (input.value !== q || !results.isConnected) return; // a newer search is already on its way
    loaded = offset + page.hits.length;
    if (!append) showCounts(page.sections || null);
    tools.hidden = page.total === 0;
    more.hidden = loaded >= page.total || page.hits.length === 0;
    more.textContent = `Show ${Math.min(SEARCH_PAGE, page.total - loaded)} more (${page.total - loaded} left)`;
    count.textContent = loaded < page.total
      ? `Showing ${loaded} of ${page.total} results`
      : `${page.total} ${page.total === 1 ? 'result' : 'results'}`;
    // No entry had every word, so these match all but one: say so rather than pass them off as exact.
    if (page.partial) count.textContent += ' · close matches (no entry has every word you typed)';
    if (append) {
      body.insertAdjacentHTML('beforeend', page.hits.map(row).join(''));
    } else {
      body.innerHTML = page.total
        ? page.hits.map(row).join('')
        : `<p class="muted">Nothing found for “${esc(q)}”${section ? ` in ${esc(sectionLabel(section))}` : ''}.
          Try a character, a place or “price”${section ? ', or search everything' : ''}.</p>`;
      if (!section) showGuides(q);
    }
  };

  /** Field Manual pages that answer the search ("how to rob a bank"), shown above the entries. */
  const showGuides = async (q) => {
    if (!window.Manual?.findPages) return;
    let found = [];
    try { found = await window.Manual.findPages(q, state.wiki); } catch { return; }
    if (input.value !== q || !results.isConnected || section || !found.length) return;
    body.querySelector('.search-guides')?.remove();
    body.insertAdjacentHTML('afterbegin', `<section class="search-guides" aria-label="Field Manual pages">
      <h2>In the Field Manual</h2>
      <ul>${found.map((g) => `<li><a href="${esc(g.href)}"><b>${esc(g.title)}</b><span>${esc(g.chapter)} · page ${g.number}</span></a></li>`).join('')}</ul>
    </section>`);
  };

  input.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(run, 150);
  });
  filter.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    section = button.dataset.section;
    filter.querySelectorAll('[data-section]').forEach((b) => {
      const on = b.dataset.section === section;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-active', on);
    });
    run();
  });
  sort.addEventListener('change', () => run());
  more.addEventListener('click', () => run(true));
  view.querySelector('.search-big').addEventListener('submit', (e) => e.preventDefault());
  drawFilter();
  run();
  input.setSelectionRange(query.length, query.length);
}

function renderNotFound() {
  view.innerHTML = `${pageHead('Wasted', 'That page does not exist.')}<p class="block"><a class="btn btn-primary" href="#/">Back to HQ</a></p>`;
}

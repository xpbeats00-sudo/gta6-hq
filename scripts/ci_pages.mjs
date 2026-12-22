// Opens the app's pages in WebKit (the engine behind the macOS and Linux windows) and fails if any
// page throws a script error, logs a console error, or does not show its own heading and content.
// Used by .github/workflows/build.yml.
//
//   gta6-hq --serve --port 4611 &
//   node scripts/ci_pages.mjs http://127.0.0.1:4611 shots
//
// Needs the `playwright` package and its WebKit browser (npx playwright install webkit).
import { mkdirSync } from 'node:fs';
import { webkit } from 'playwright';

const [base, out = 'shots'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
// Progress and a watchdog. Each stage is printed as it starts, so a log always shows how far the run
// got. A stage that runs past its limit (WebKit stops answering, a page never settles) ends the run
// with the stage's name, the Wardrobe's own last step and a picture of the page, instead of hanging
// until the CI runner cancels the job with nothing to show (Linux, December 2026).
const started = Date.now();
const secs = () => Math.round((Date.now() - started) / 1000);
let stage = 'starting WebKit', stageAt = Date.now(), stageLimit = 120000, stuck = false;
const begin = (name, limit = 120000) => { stage = name; stageAt = Date.now(); stageLimit = limit; console.log(`[${secs()}s] ${name}`); };
const within = (promise, ms, fallback) => Promise.race([promise.catch(() => fallback), new Promise((r) => setTimeout(() => r(fallback), ms))]);
const VIEWPORT = { width: 1440, height: 900 };
const problems = [];
let browser = null, page = null;
setInterval(async () => {
  if (stuck || Date.now() - stageAt < stageLimit) return;
  stuck = true;
  console.log(`
STUCK: "${stage}" did not finish in ${Math.round(stageLimit / 1000)} s (${secs()} s into the run).`);
  if (page) {
    const at = await within(page.evaluate(() => `Wardrobe step: ${window.__wdStep || 'none'}; hash ${location.hash}; loading ${document.body.classList.contains('is-loading')}`), 5000, 'the page did not answer');
    console.log(at);
    await within(page.screenshot({ path: `${out}/stuck.png`, timeout: 10000 }), 12000, null);
  }
  if (problems.length) { console.log('PROBLEMS before it stopped'); for (const p of problems) console.log(' -', p); }
  await within(browser?.close() ?? Promise.resolve(), 10000, null);
  process.exit(3);
}, 2000).unref();
begin('starting WebKit');
browser = await webkit.launch();
// Every page the test opens reports script errors, console errors and failed requests the same way.
const watch = (page) => {
  page.on('pageerror', (e) => problems.push(`script error: ${e.message}`));
  // Console errors fail the run. The one kind let through is the browser's own "Failed to load resource"
  // line for a request this script already allows below: a map tile (fetched from the internet and
  // missing offline) or a video that WebKit stops fetching part-way.
  const ALLOWED_LOAD_FAILURE = /\/tiles\/|\.(mp4|webm)(\?|$)/;
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const where = m.location()?.url || '';
    if (/^Failed to load resource/.test(m.text()) && ALLOWED_LOAD_FAILURE.test(where)) {
      console.log(`allowed console error (${m.text()}): ${where}`);
      return;
    }
    problems.push(`console error: ${m.text()}${where ? ` (${where})` : ''}`);
  });
  // WebKit cancels and re-asks for parts of a video as it plays, which shows up here as a failed
  // request; that is normal. Whether the video really plays is checked on Home below.
  page.on('requestfailed', (r) => {
    if (!r.url().startsWith(base)) return;
    const why = r.failure()?.errorText || '';
    if (/\.(mp4|webm)(\?|$)/.test(r.url())) console.log(`video request ended early (${why}): ${r.url()}`);
    else problems.push(`request failed (${why}): ${r.url()}`);
  });
  page.on('response', (r) => { if (r.url().startsWith(base) && r.status() >= 400 && !r.url().includes('/tiles/')) problems.push(`${r.status()}: ${r.url()}`); });
};
page = await browser.newPage({ viewport: VIEWPORT });
watch(page);
begin('first opening: entry screen, spoiler warning, collaborator note');

await page.goto(base, { waitUntil: 'load' });
// A first opening plays the entry screen (artwork cut into panels), with nothing to choose first.
const entry = page.locator('#splash .entry .entry-slide').first();
if (await entry.waitFor({ state: 'attached', timeout: 15000 }).then(() => true, () => false)) {
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/entry-screen.png` });
  if (await page.locator('.intro-pick').count()) problems.push('a first opening still asks which intro to play');
} else {
  problems.push('a first opening did not show the entry screen');
}
// The splash screen plays for a few seconds; wait for it to leave by itself, as a person would.
await page.waitForFunction(() => !document.body.classList.contains('is-loading'), null, { timeout: 30000 })
  .catch(() => problems.push('the splash screen never left'));
await page.waitForTimeout(1500);

// A first opening asks about spoilers once. Answer it as a person would (it covers the page until
// then), and check that the answer was saved, so the next opening does not ask again.
const ask = page.locator('dialog.spoiler-ask');
if (await ask.count()) {
  await ask.screenshot({ path: `${out}/spoiler-warning.png` });
  await ask.locator('button').click();
  await page.waitForTimeout(600);
  if (await ask.count()) problems.push('the spoiler warning did not close');
  const saved = await page.evaluate(async () => (await fetch('/api/settings')).json());
  if (saved['spoiler-notice'] !== '1') problems.push('the answer to the spoiler warning was not saved');
} else {
  const saved = await page.evaluate(async () => (await fetch('/api/settings')).json());
  if (saved['spoiler-notice'] !== '1') problems.push('a first opening did not show the spoiler warning');
}

// After the spoiler warning a first opening introduces the app's collaborator, once. Close it as a
// person would (it covers the page until then) and check that it is not shown again.
const collab = page.locator('dialog.collab-note');
if (await collab.waitFor({ timeout: 5000 }).then(() => true, () => false)) {
  // The whole page, not the note alone: photographing one element waits for it to hold still, and on
  // Linux WebKit the note never reports that it has (the build stopped here).
  await page.screenshot({ path: `${out}/collaborator-note.png` });
  if (!(await collab.locator('a[href^="https://thegtawiki.com"]').count())) problems.push('the collaborator note has no link to the collaborator');
  // Continue is pressed from inside the page: Playwright's click and press first wait for the note
  // to hold still, which it never reports on Linux WebKit (the build timed out here twice).
  await page.evaluate(() => document.querySelector('dialog.collab-note button')?.click());
  await page.waitForTimeout(600);
  if (await collab.count()) problems.push('the collaborator note did not close');
  const saved = await page.evaluate(async () => (await fetch('/api/settings')).json());
  if (saved['collab-seen'] !== 'the-gta-wiki') problems.push('closing the collaborator note was not saved');
} else {
  problems.push('a first opening did not show the collaborator note');
}

// Each page must show its own heading (`heading`: the exact text of #view h1, or null for a page
// whose heading is its entry's name) and an element only that page draws (`selector`). The not-found
// page ("Wasted") has a heading and text too, so neither alone proves the right page opened.
// Waits up to 15 s for both (a slow runner; the manual loads its own data).
const visit = async (hash, name, [heading, selector], check, limit) => {
  begin(`${hash} (${name})`, limit);
  await page.evaluate((h) => { location.hash = h; }, hash);
  const shown = await page.waitForFunction(([h, sel]) => {
    const title = (document.querySelector('#view h1')?.textContent || '').replace(/\s+/g, ' ').trim();
    return (h === null || title === h) && !!document.querySelector(sel);
  }, [heading, selector], { timeout: 15000 }).then(() => true, () => false);
  const title = await page.evaluate(() => (document.querySelector('#view h1')?.textContent || '').trim());
  if (!shown) problems.push(`${hash}: expected heading ${JSON.stringify(heading)} and ${selector}; got heading ${JSON.stringify(title)}`);
  if (check) await check();
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(`${hash}: ${shown ? 'shown' : 'NOT shown'} (${JSON.stringify(title)})`);
};

await visit('#/', 'home', ['Grand Theft Auto VI', 'section.hero .hero-title'], async () => {
  // The live wallpaper: report what the video element says, and fail only if it could not be fetched.
  const video = await page.evaluate(() => {
    const v = document.querySelector('.hero video, video.hero-video');
    return v ? { src: v.currentSrc, ready: v.readyState, time: v.currentTime, paused: v.paused, error: v.error && v.error.code } : null;
  });
  console.log('home video:', JSON.stringify(video));
  if (video && video.error === 2) problems.push('the home video could not be downloaded');
  // "What's new": the newest Intel items. "Next up": with no progress yet, one card per list, each a link.
  const home = await page.evaluate(() => ({
    news: document.querySelectorAll('.whats-new li a[href="#/intel"]').length,
    next: [...document.querySelectorAll('.next-up a.next-card')].map((a) => a.getAttribute('href')),
  }));
  if (home.news < 1) problems.push("Home has no What's new items");
  if (home.next.length < 3 || home.next.some((h) => !/^#\/(map|tracker|challenges|strangers)/.test(h))) problems.push(`Home's Next up cards are missing or link nowhere: ${JSON.stringify(home.next)}`);
});
await visit('#/wiki', 'encyclopedia', ['Encyclopedia', '.gm-wiki .gm-list li']);
await visit('#/characters', 'characters', ['Characters', '.grid-portrait a[href^="#/characters/"]']);
await visit('#/map', 'map', ['Leonida', '#leonida-map .leaflet-marker-icon']);
await visit('#/locations', 'locations', ['Locations', '.list a[href^="#/locations/"]']);
await visit('#/vehicles', 'vehicles', ['Vehicles', '.list a[href^="#/wiki/vehicles/"]']);
await visit('#/wiki/businesses', 'businesses', ['Encyclopedia / Businesses', '.gm-wiki .gm-list li']);
await visit('#/wiki/activities', 'activities', ['Encyclopedia / Activities', '.gm-wiki .gm-list li']);
await visit('#/tracker', 'tracker', ['Collectible Tracker', '.tracker'], async () => {
  if (!(await page.locator('.tracker input[type="checkbox"]').count())) problems.push('the collectible tracker lists nothing');
});
await visit('#/saved', 'saved', ['Saved', '.saved-page']);
await visit('#/journal', 'journal', ['Discovery Journal', '.journal'], async () => {
  if (!(await page.locator('.journal-note textarea').count())) problems.push('the journal has no note box');
});
await visit('#/progress', 'progress', ['Progress', '.progress-page .stat-grid']);
await visit('#/settings', 'settings', ['Settings', 'form.settings-page fieldset'], async () => {
  // Each theme must apply to the page (the reader's choice is put back afterwards).
  for (const theme of ['light', 'dark', 'vice']) {
    await page.locator(`.settings-page [name="theme-app"][value="${theme}"]`).check({ force: true });
    await page.waitForTimeout(200);
    const applied = await page.evaluate(() => document.documentElement.dataset.theme || 'vice');
    if (applied !== theme) problems.push(`the ${theme} theme did not apply (got ${applied})`);
  }
});
await visit('#/map?immersive=1', 'map-immersive', ['Leonida', '.map-page.is-immersive'], async () => {
  if (!(await page.evaluate(() => document.body.classList.contains('map-immersive')))) problems.push('immersive map mode did not open');
});
await visit('#/intel', 'intel', ['Intel', 'section.block.split']);
await visit('#/garage', 'garage', ['Garage', '.gm-garage .gm-list li']);
await visit('#/arsenal', 'weapon-locker', ['Weapon Locker', '.gm-locker .gm-list li']);
await visit('#/outfits', 'outfits', ['Outfits', '#outfits-fits a[href="https://gtafits.com"]']);
// The Wardrobe at the top of the Outfits page: both characters, try on, keep, take off, the rules
// that keep the figure whole, saving to disk, and Jason's and Lucia's wardrobes staying apart.
// Where the browser has no WebGL the figure is not drawn, but the wardrobe itself still works.
// The Wardrobe runs in a page of its own (the app's data is on the server, so it opens with the same
// settings), so a WebGL problem there cannot leave the rest of the run stuck on a busy page.
const mainPage = page;
begin('opening the Wardrobe in a page of its own');
page = await browser.newPage({ viewport: VIEWPORT });
watch(page);
// Not the browser's "load" event: it waits for every picture and video on the page, and with the
// first page still open that did not come within 30 s on a Linux runner. The page is ready when the
// app says so (the wait below).
await page.goto(`${base}#/outfits`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => !document.body.classList.contains('is-loading'), null, { timeout: 30000 })
  .catch(() => problems.push('wardrobe: the splash screen never left its own page'));
await visit('#/outfits', 'wardrobe', ['Outfits', '#outfits-studio .wd-card'], async () => {
  // The whole run has a time limit: a hang is reported with the step it stopped at, not left to the runner.
  const run = page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = [];
    const root = document.getElementById('outfits-studio');
    const w = root.wardrobe;
    w.chooseWho('jason'); // the wardrobe opens on whoever was dressed last
    const essentials = (look) => ['top', 'bottom', 'shoes', 'hair'].every((s) => look[s]);
    if (!essentials(w.shown())) out.push(`${w.state.who} starts without a full outfit`);
    // Picking a card tries the piece on, and the 3D figure is dressed in it (models load first).
    window.__wdStep = 'Picking a card tries the piece on, and the 3D figure is dres';
    const drawn = async (slot, on) => {
      for (let t = 0; t < 60; t++) {
        const worn = (root.querySelector('.wd').dataset.drawn || '').split(' ');
        if (worn.includes(slot) === on) return true;
        await sleep(250);
      }
      return false;
    };
    root.querySelector('[data-cat="jackets"]').click();
    root.querySelector('.wd-card-btn[data-try="hq-blazer-navy"]').click();
    if (w.shown().outer?.[0] !== 'hq-blazer-navy') out.push('clicking a jacket did not put it on');
    if (!(await drawn('outer', true))) out.push('the figure was not dressed in the jacket');
    if (window.wardrobeView.ok && !window.wardrobeView.scene.some((p) => p.slot === 'outer')) out.push('the jacket is not in the 3D scene');
    if (w.all.jason.look.outer) out.push('trying on kept the jacket before Keep was pressed');
    root.querySelector('[data-act="putback"]').click();
    if (w.shown().outer) out.push('Put back did not take the jacket off again');
    if (!(await drawn('outer', false))) out.push('the figure still wore the jacket after Put back');
    root.querySelector('.wd-card-btn[data-try="hq-blazer-navy"]').click();
    root.querySelector('[data-act="keep"]').click();
    if (w.all.jason.look.outer?.[0] !== 'hq-blazer-navy') out.push('Keep did not keep the jacket');
    // Taking a piece off leaves the slot empty and everything else as it was.
    window.__wdStep = 'Taking a piece off leaves the slot empty and everything else';
    const rest = JSON.stringify({ ...w.shown(), outer: undefined });
    root.querySelector('[data-remove="outer"]').click();
    if (w.shown().outer || JSON.stringify({ ...w.shown(), outer: undefined }) !== rest) out.push('taking off the jacket changed something else');
    // Taking off the top and bottoms leaves the base layer on, never an undressed figure.
    window.__wdStep = 'Taking off the top and bottoms leaves the base layer on, nev';
    w.takeOff('top'); w.takeOff('bottom');
    await drawn('top', false);
    if (window.wardrobeView.ok && !window.wardrobeView.scene.some((p) => p.slot === 'base')) out.push('with no top or bottoms the base layer was not drawn');
    root.querySelector('[data-act="reset"]').click();
    // The rules: a piece only Lucia wears is refused for Jason, and gloves take the watch off.
    window.__wdStep = 'The rules: a piece only Lucia wears is refused for Jason, an';
    const luciaOnly = window.WARDROBE.items.find((it) => it.who === 'lucia');
    if (luciaOnly) { w.tryOn(luciaOnly.id, 0); if (w.state.trial) out.push(`Jason could try on ${luciaOnly.name}, which only Lucia wears`); }
    w.tryOn('hq-gloves', 0);
    if (w.shown().watch) out.push('gloves went on over the watch');
    w.putBack();
    // Undo and redo step a change to the look back and forward.
    window.__wdStep = 'Undo and redo step a change to the look back and forward.';
    const lookBefore = JSON.stringify(w.all.jason.look);
    w.tryOn('hq-blazer-navy', 0); w.keep();
    w.act('undo');
    if (JSON.stringify(w.all.jason.look) !== lookBefore) out.push('Undo did not restore the look');
    w.act('redo');
    if (w.all.jason.look.outer?.[0] !== 'hq-blazer-navy') out.push('Redo did not put the jacket back');
    w.act('undo');
    // Search finds items in any category; every game item shows one of the four evidence statuses.
    window.__wdStep = 'Search finds items in any category; every game item shows on';
    const search = root.querySelector('.wd-search');
    search.value = 'jeans'; search.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(400);
    const found = [...root.querySelectorAll('.wd-card b')].map((b) => b.textContent.toLowerCase());
    if (!found.length || !found.every((n) => n.includes('jeans'))) out.push(`searching "jeans" listed ${found.length} items, not all jeans`);
    const statuses = new Set(['Rockstar Official', 'Gameplay Verified', 'Community Reported', 'Unverified', 'Wardrobe piece']);
    const odd = window.WARDROBE.items.map((it) => w.kind(it)).filter((k) => !['official', 'game', 'reported', 'unverified', 'hq'].includes(k));
    if (odd.length) out.push(`${odd.length} items have no evidence status`);
    if ([...root.querySelectorAll('.wd-src')].some((el) => !statuses.has(el.textContent))) out.push('a card shows an unknown evidence status');
    search.value = ''; search.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(300);
    // Choosing a store lists what is known of its clothing, with a link to it on the map.
    window.__wdStep = 'Choosing a store lists what is known of its clothing, with a';
    const pick = root.querySelector('.wd-store-pick');
    const store = [...pick.options].map((o) => o.value).find(Boolean);
    if (!store) out.push('no store to filter by');
    else {
      pick.value = store; pick.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(200);
      if (!root.querySelectorAll('.wd-card').length) out.push(`${store}: no items listed`);
      if (!/^#\/map\?focus=businesses/.test(root.querySelector('.wd-store-acts a')?.getAttribute('href') || '')) out.push(`${store}: no map link`);
      pick.value = ''; pick.dispatchEvent(new Event('change', { bubbles: true }));
    }
    // Close-up views, lighting and the turntable change the viewer; a picture can be made.
    window.__wdStep = 'Close-up views, lighting and the turntable change the viewer';
    root.querySelector('[data-inspect="face"]').click();
    await sleep(600);
    if (!(window.wardrobeView.target.dist < 1.5)) out.push('the Face view did not move in');
    root.querySelector('[data-inspect="full"]').click();
    const light = root.querySelector('[data-light]');
    light.value = 'sunset'; light.dispatchEvent(new Event('change', { bubbles: true }));
    if (window.wardrobeView.light !== 'sunset') out.push('the lighting did not change');
    light.value = 'studio'; light.dispatchEvent(new Event('change', { bubbles: true }));
    if (window.wardrobeView.ok && !window.wardrobeView.snapshot(1).startsWith('data:image/png')) out.push('no picture could be made of the figure');
    // The reader's own models: the list is read (empty on a fresh install, so the stand-ins are used),
    window.__wdStep = "The reader's own models: the list is read (empty on a fresh ";
    // and a file that is not a GLB is refused rather than drawn.
    const own = await (await fetch('/api/wardrobe-assets', { cache: 'no-store' })).json();
    if (!Array.isArray(own.assets)) out.push('the list of your own models did not come back as a list');
    let refused = false;
    try { window.Wardrobe3D.readGLB(new ArrayBuffer(64)); } catch { refused = true; }
    if (!refused) out.push('a file that is not a GLB was not refused');
    if (!own.assets.length && window.wardrobeView.scene.some((p) => p.native)) out.push('a stand-in garment is marked as your own model');
    // V3 store items: each has a store, a source, its in-game picture and a stand-in the figure can wear;
    // none shares an id with another item; trying one on dresses the figure in its stand-in.
    window.__wdStep = 'Store items (V3) have a source, a store, a picture and a stand-in';
    {
      const all = window.WARDROBE.items, store = all.filter((x) => x.id.startsWith('store-'));
      if (store.length < 100) out.push(`only ${store.length} store items loaded`);
      const ids = new Set(all.map((x) => x.id));
      if (ids.size !== all.length) out.push('two wardrobe items share an id');
      const m = await window.Wardrobe3D.loadManifest('jason');
      const bad = store.filter((x) => !x.ref?.url || !x.store || !x.image || x.evidence !== 'gameplay' || !(x.acc || (x.set ? Object.values(x.set).every((part) => m.parts[part]) : m.parts[x.part])) || !x.variants.length);
      if (bad.length) out.push(`store items missing a source, store, picture or stand-in: ${bad.slice(0, 3).map((x) => x.id).join(', ')}`);
      const boots = store.find((x) => x.slot === 'shoes' && x.who !== 'lucia');
      w.tryOn(boots.id, 0);
      await sleep(600);
      if (w.shown().shoes?.[0] !== boots.id) out.push('a store item could not be tried on');
      w.putBack();
      // V4 sets: one item worn as several pieces (a store outfit, a dress). Wearing one puts a piece in
      // each slot it covers and takes off what was there; wearing something in a covered slot takes the set off.
      window.__wdStep = 'Sets (V4): a store outfit covers its slots and comes off as one piece';
      const outfit = store.find((x) => x.set && x.set.bottom && x.who !== 'lucia');
      if (!outfit) out.push('no store outfit for Jason was loaded');
      else {
        const before = JSON.stringify(w.all.jason.look);
        w.tryOn(outfit.id, 0);
        await sleep(900);
        const look = w.shown();
        if (look.top?.[0] !== outfit.id || look.bottom) out.push('wearing a set did not take off what it covers');
        const drawn = window.wardrobeView.scene.filter((p) => ['top', 'bottom'].includes(p.slot)).map((p) => p.slot);
        if (window.wardrobeView.ok && !(drawn.includes('top') && drawn.includes('bottom'))) out.push(`a set did not draw all its pieces (drew ${drawn.join(', ') || 'none'})`);
        if (window.wardrobeView.scene.some((p) => p.slot === 'base')) out.push('a base layer was drawn under a set that covers it');
        root.querySelector('[data-act="keep"]').click();
        const jeans = all.find((x) => x.slot === 'bottom' && !x.set && x.who !== 'lucia');
        w.tryOn(jeans.id, 0);
        await sleep(600);
        if (w.shown().top?.[0] === outfit.id) out.push('putting on bottoms did not take the set off');
        w.putBack();
        w.all.jason.look = JSON.parse(before);
        w.chooseWho('lucia'); w.chooseWho('jason');
        await sleep(400);
      }
    }
    // Camera: the wheel zooms and the view buttons turn the figure.
    window.__wdStep = 'Camera: the wheel zooms and the view buttons turn the figure';
    const dist = window.wardrobeView.target.dist;
    root.querySelector('.wd-canvas').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    if (!(window.wardrobeView.target.dist < dist)) out.push('the wheel did not zoom');
    root.querySelector('[data-look="back"]').click();
    if (Math.abs(Math.abs(window.wardrobeView.target.yaw) - Math.PI) > 0.01) out.push('Back did not turn the figure round');
    // Motion: the figure has a skeleton; walking turns its bones, and what is worn carries skin weights,
    // so the clothes move with it. Materials are set per garment (roughness, metalness), not one shine.
    window.__wdStep = 'Motion: the figure and its clothes move with its bones';
    {
      const v = window.wardrobeView;
      if (v.ok && v.skinning) {
        if (v.boneIndex.size < 50) out.push(`the figure has ${v.boneIndex.size} bones, not the rig's 53`);
        const motion = root.querySelector('[data-motion]');
        motion.value = 'walk'; motion.dispatchEvent(new Event('change', { bubbles: true }));
        v.pose(0.3);
        const thigh = v.boneMatrix(v.boneIndex.get('thigh_l'));
        if (Math.abs(thigh[5] - 1) < 1e-4 && Math.abs(thigh[6]) < 1e-4) out.push('walking did not turn the left thigh');
        for (let k = 0; k < 40 && v.scene.some((p) => ['body', 'top', 'bottom', 'shoes'].includes(p.slot) && !p.mesh.skin); k++) await sleep(100);
        const bare = v.scene.filter((p) => ['body', 'top', 'bottom', 'shoes'].includes(p.slot) && !p.mesh.skin).map((p) => p.slot);
        if (bare.length) out.push(`no skin weights arrived for: ${bare.join(', ')}`);
        motion.value = ''; motion.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (!window.wardrobeView.scene.every((p) => typeof p.rough === 'number' || typeof p.shine === 'number')) out.push('a part has no material');
      const s = window.wardrobeView.stats?.();
      if (window.wardrobeView.ok && !(s && s.megabytes > 0)) out.push('the viewer does not report what it holds on the graphics card');
    }
    // Save an outfit for Jason, then one for Lucia; neither touches the other's.
    window.__wdStep = 'Save an outfit for Jason, then one for Lucia; neither touche';
    root.querySelector('[data-act="save"]').click();
    await sleep(50);
    const form = root.querySelector('.wd-name');
    form.querySelector('input').value = 'CI Jason';
    form.requestSubmit();
    root.querySelector('.wd-who [data-who="lucia"]').click();
    await sleep(50);
    if (!essentials(w.shown())) out.push('Lucia starts without a full outfit');
    if (w.all.lucia.outfits.length) out.push("Lucia's wardrobe shows Jason's outfit");
    root.querySelector('[data-act="random"]').click();
    if (!essentials(w.shown())) out.push('a random outfit left out a top, bottoms, shoes or hair');
    root.querySelector('[data-act="save"]').click();
    await sleep(50);
    const form2 = root.querySelector('.wd-name');
    form2.querySelector('input').value = 'CI Lucia';
    form2.requestSubmit();
    await sleep(100);
    // Tags and notes are kept; copying to the other character leaves out what they cannot wear.
    window.__wdStep = 'Tags and notes are kept; copying to the other character leav';
    root.querySelector('.wd-who [data-who="jason"]').click();
    await sleep(50);
    root.querySelector('[data-rename]').click();
    await sleep(50);
    const edit = root.querySelector('.wd-name');
    edit.querySelector('[name="tags"]').value = 'ci, night';
    edit.querySelector('[name="note"]').value = 'made by the page test';
    edit.requestSubmit();
    root.querySelector('[data-copy]').click();
    // Saving is batched (a quarter of a second) and sent in the background: wait up to 5 s for the
    // copy and the tags to reach the disk, rather than a fixed moment a slow runner can miss.
    let disk = {};
    for (let k = 0; k < 50; k++) {
      await sleep(100);
      disk = (await (await fetch('/api/userdata', { cache: 'no-store' })).json()).wardrobe || {};
      if ((disk.lucia?.outfits || []).length >= 2 && (disk.jason?.outfits?.[0]?.tags || []).length) break;
    }
    const names = (who) => (disk[who]?.outfits || []).map((o) => o.name).join(',');
    if (names('jason') !== 'CI Jason' || names('lucia') !== 'CI Jason,CI Lucia') out.push(`saved outfits on disk: Jason "${names('jason')}", Lucia "${names('lucia')}"`);
    if ((disk.jason?.outfits[0]?.tags || []).join() !== 'ci,night' || disk.jason?.outfits[0]?.note !== 'made by the page test') out.push('tags and notes were not saved');
    const copied = disk.lucia?.outfits[0]?.look || {};
    if (Object.values(copied).some(([id]) => { const it = window.WARDROBE.items.find((x) => x.id === id); return !it || it.who === 'jason'; })) out.push("the copy gave Lucia a piece only Jason wears");
    return { problems: out, webgl: window.wardrobeView.ok };
  });
  let limit;
  const result = await Promise.race([run, new Promise((done) => { limit = setTimeout(async () => {
    const at = await Promise.race([page.evaluate(() => `${window.__wdStep || 'the start'}; WebGL ${window.wardrobeView?.ok ? 'on' : 'off'}`).catch(() => 'unknown'),
      new Promise((r) => setTimeout(() => r('the page stopped answering'), 5000))]);
    done({ problems: [`timed out after 4 minutes at: ${at}`], webgl: false, timedOut: true });
  }, 240000); })]);
  clearTimeout(limit);
  if (result.timedOut) run.catch(() => {});
  console.log(`wardrobe: WebGL ${result.webgl ? 'on' : 'off (figure not drawn)'}`);
  for (const p of result.problems) problems.push(`wardrobe: ${p}`);
  // Leaving the page and coming back reads the saved outfits again.
  await page.evaluate(() => { location.hash = '#/'; });
  await page.waitForTimeout(500);
  await page.evaluate(() => { location.hash = '#/outfits'; });
  const back = await page.waitForFunction(() => document.getElementById('outfits-studio')?.wardrobe?.all.lucia.outfits.some((o) => o.name === 'CI Lucia'), null, { timeout: 10000 }).then(() => true, () => false);
  if (!back) problems.push('wardrobe: the saved outfit was gone after leaving the page and coming back');
}, 330000);
await within(page.close(), 10000, null);
page = mainPage;
// The Library: choosing GTA Online swaps the sidebar for Online's pages and sends Home there;
// choosing Story Mode puts everything back.
await visit('#/library', 'library', ['Choose a game', '.lib-tile[data-game="online"]'], async () => {
  await page.click('.lib-tile[data-game="online"]');
  const online = await page.waitForFunction(() => document.body.classList.contains('game-online') && location.hash === '#/online'
    && document.querySelectorAll('#view .ol-card').length > 0, null, { timeout: 15000 }).then(() => true, () => false);
  if (!online) problems.push('choosing GTA Online in the Library did not open the Online page with its entries');
  const sidebar = await page.evaluate(() => ({
    online: getComputedStyle(document.querySelector('#sidebar .side-online')).display !== 'none',
    story: [...document.querySelectorAll('#sidebar .side-group:not(.side-online)')].some((g) => getComputedStyle(g).display !== 'none'),
  }));
  if (!sidebar.online || sidebar.story) problems.push(`in GTA Online the sidebar should show only Online's pages (${JSON.stringify(sidebar)})`);
  await page.evaluate(() => { location.hash = '#/'; });
  const home = await page.waitForFunction(() => location.hash === '#/online', null, { timeout: 8000 }).then(() => true, () => false);
  if (!home) problems.push('Home did not lead to the Online page while GTA Online was chosen');
  await page.screenshot({ path: `${out}/online.png` });
  await page.evaluate(() => { location.hash = '#/library'; });
  await page.waitForSelector('.lib-tile[data-game="story"]');
  await page.click('.lib-tile[data-game="story"]');
  const story = await page.waitForFunction(() => !document.body.classList.contains('game-online') && document.querySelector('section.hero .hero-title'), null, { timeout: 15000 }).then(() => true, () => false);
  if (!story) problems.push('choosing Story Mode in the Library did not go back to Home');
});
await visit('#/cards', 'card-collections', ['Progress / Collections', '.gm-cover-grid li']);
await visit('#/cheats', 'cheats', ['Progress / Cheats', '.gm-tabs [role="tab"]']);
await visit('#/trophies', 'trophies', ['Progress / Trophies', '.gm-list li']);
await visit('#/controls', 'controls', ['Controls', '.cs-groups li']);
await visit('#/help', 'help', ['Help', '.gm-list li']);
await visit('#/media', 'media', ['Media', '#view .chips button']);
// Entry pages and the not-found page.
const firstSlug = (section) => page.evaluate(async (s) => (await (await fetch('/api/wiki')).json())[s].find((e) => !e.spoiler && e.status !== 'draft').slug, section);
await visit(`#/characters/${await firstSlug('characters')}`, 'character', [null, 'article.profile h1']);
await visit(`#/locations/${await firstSlug('locations')}`, 'location', [null, 'article.place h1']);
await visit('#/no-such-page', 'not-found', ['Wasted', '#view a[href="#/"]']);
await visit('#/manual', 'manual-contents', ['Field Manual', '.manual a[href^="#/manual/"]']);
const chapter = await page.locator('.manual a[href^="#/manual/"]').first().getAttribute('href');
await visit(chapter, 'manual-open', [null, '.manual .m-book'], async () => {
  if (!(await page.locator('.m-skyswitch').count())) problems.push('the day and night switch is missing');
});
// Night reading is the default. Press the switch: the manual must change to the other look (with or
// without the circle wipe), then change back.
const nightAtFirst = (await page.locator('.manual.manual-night').count()) > 0;
await page.locator('.m-skyswitch').click();
await page.waitForTimeout(2200);
if ((await page.locator('.manual.manual-night').count() > 0) === nightAtFirst) problems.push(`the manual did not switch to ${nightAtFirst ? 'day' : 'night'}`);
await page.screenshot({ path: `${out}/manual-${nightAtFirst ? 'day' : 'night'}.png` });
await page.locator('.m-skyswitch').click();
await page.waitForTimeout(1500);
if ((await page.locator('.manual.manual-night').count() > 0) !== nightAtFirst) problems.push(`the manual did not switch back to ${nightAtFirst ? 'night' : 'day'}`);

// The outfits saved in the Wardrobe's own page are still saved after this page, which opened the
// Outfits page earlier and has since moved on, left it: an idle window must not write over them.
begin('saved outfits kept by the other window');
const kept = await page.evaluate(async () => ((await (await fetch('/api/userdata', { cache: 'no-store' })).json()).wardrobe?.lucia?.outfits || []).map((o) => o.name));
if (!kept.includes('CI Lucia')) problems.push(`the outfits saved in the Wardrobe's page were written over by another window (saved now: ${kept.join(', ') || 'none'})`);

// Search answers.
begin('search');
const hits = await page.evaluate(async () => (await (await fetch('/api/search?q=vice')).json()).total);
if (!(hits > 0)) problems.push('search for "vice" found nothing');

begin('closing WebKit', 30000);
await browser.close();
console.log(`[${secs()}s] done`);
stuck = true; // finished: the watchdog has nothing left to watch
if (problems.length) {
  console.log('\nPROBLEMS');
  for (const p of problems) console.log(' -', p);
  process.exit(1);
}
console.log('\nEvery page opened without a script error.');
process.exit(0);

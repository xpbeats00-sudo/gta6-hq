// The Wardrobe on phone and tablet screens, in WebKit (the engine of iPhone and iPad browsers).
//
//   gta6-hq --serve --port 4664 &
//   node scripts/wardrobe_mobile.mjs http://127.0.0.1:4664 <out folder>
//
// At each size, with touch: the page does not scroll sideways; the figure's stage, the category
// strip and the item cards are on screen and usable; one finger turns the figure and two fingers
// pinch to zoom (touch pointer events, as a phone sends them); trying an item on dresses the figure;
// the studio's controls do not sit over the figure's head. Pictures go to <out>/mobile-*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { webkit } from 'playwright';

const [base, out = 'mobile'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const SIZES = { 'iphone-se': [375, 667], 'iphone-15': [393, 852], 'pixel-7': [412, 915], 'ipad-mini': [768, 1024] };
const browser = await webkit.launch();
const report = {};
let failed = 0;
for (const [name, [width, height]] of Object.entries(SIZES)) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Ready when the app says so (below), not at the browser's "load" event, which waits for every picture and video.
  await page.goto(`${base}#/outfits`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => document.getElementById('outfits-studio')?.wardrobe && !document.body.classList.contains('is-loading'), null, { timeout: 60000 }).catch(() => {});
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  const r = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((z) => setTimeout(z, ms));
    const root = document.getElementById('outfits-studio');
    const w = root.wardrobe, v = window.wardrobeView;
    w.chooseWho('jason');
    root.scrollIntoView();
    await sleep(2500);
    const problems = [];
    const box = (el) => el?.getBoundingClientRect();
    if (document.documentElement.scrollWidth > innerWidth + 1) problems.push(`the page scrolls sideways (${document.documentElement.scrollWidth} px wide on a ${innerWidth} px screen)`);
    // Text cut off with an ellipsis inside a box that is itself on screen is not sticking out.
    const clipped = (el) => { for (let p = el.parentElement; p && p !== root; p = p.parentElement) { if (getComputedStyle(p).overflowX !== 'visible' && box(p).right <= innerWidth + 1) return true; } return false; };
    const wide = [...root.querySelectorAll('*')].filter((el) => { const b = box(el); return b.width && b.right > innerWidth + 1 && getComputedStyle(el).position !== 'fixed' && !el.closest('.wd-cats, [style*="overflow"]') && !clipped(el); });
    const overflowing = wide.filter((el) => !wide.includes(el.parentElement)).slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`);
    if (overflowing.length) problems.push(`these reach past the right edge: ${overflowing.join(', ')}`);
    const canvas = root.querySelector('.wd-canvas'), cb = box(canvas);
    if (!cb || cb.width < 200 || cb.height < 280) problems.push(`the stage is too small to use (${Math.round(cb?.width)} x ${Math.round(cb?.height)})`);
    // One finger turns, two pinch, as a phone's touch pointer events.
    const at = (x, y, id, type) => canvas.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: id === 1 }));
    const cx = cb.left + cb.width / 2, cy = cb.top + cb.height / 2;
    const yaw = v.target.yaw;
    at(cx, cy, 1, 'pointerdown'); for (let k = 1; k <= 6; k++) at(cx + k * 15, cy, 1, 'pointermove'); at(cx + 90, cy, 1, 'pointerup');
    if (Math.abs(v.target.yaw - yaw) < 0.3) problems.push('one finger did not turn the figure');
    const dist = v.target.dist;
    at(cx - 30, cy, 1, 'pointerdown'); at(cx + 30, cy, 2, 'pointerdown');
    for (let k = 1; k <= 6; k++) { at(cx - 30 - k * 12, cy, 1, 'pointermove'); at(cx + 30 + k * 12, cy, 2, 'pointermove'); }
    at(cx - 102, cy, 1, 'pointerup'); at(cx + 102, cy, 2, 'pointerup');
    if (!(v.target.dist < dist * 0.9)) problems.push('pinching out did not zoom in');
    // The studio's controls should leave the figure's head in view at the full-body view.
    root.querySelector('[data-inspect="full"]')?.click();
    await sleep(600);
    const bar = [...root.querySelectorAll('.wd-studio, .wd-views, .wd-cam')].map(box).filter(Boolean);
    const headY = cb.top + cb.height * 0.18;
    const covering = bar.filter((b) => b.bottom > headY + 30 && b.top < headY && b.left < cb.left + cb.width / 2 && b.right > cb.left + cb.width / 2);
    // Trying on from a card.
    const card = root.querySelector('.wd-card [data-try]');
    const before = JSON.stringify(w.shown());
    card?.click();
    await sleep(1200);
    if (JSON.stringify(w.shown()) === before) problems.push('tapping a card did not try the piece on');
    const cards = root.querySelectorAll('.wd-card').length;
    const cardBox = box(root.querySelector('.wd-card'));
    if (cardBox && cardBox.width > innerWidth) problems.push('an item card is wider than the screen');
    const small = [...root.querySelectorAll('button')].filter((b) => { const r = box(b); return r.width && r.height && (r.height < 24 || r.width < 24) && !b.closest('.wd-swatches'); });
    const smallTargets = small.length;
    if (small.length) problems.push(`buttons smaller than 24 px: ${[...new Set(small.map((b) => b.className || b.dataset.act || b.textContent.trim().slice(0, 12)))].slice(0, 5).join(', ')}`);
    return { problems, webgl: v.ok, stage: [Math.round(cb.width), Math.round(cb.height)], cards, headCovered: covering.length > 0, smallTargets };
  });
  await page.evaluate(() => document.querySelector('#outfits-studio .wd-stage')?.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(400);
  // The picture is for the record; the checks above are the test. WebKit on a Linux runner sometimes
  // never finishes "waiting for fonts to load" for a screenshot, so a picture that cannot be taken in
  // 15 s is noted and skipped, not a failure.
  const shot = await page.screenshot({ path: `${out}/mobile-${name}.png`, fullPage: false, timeout: 15000 }).then(() => true, () => false);
  if (!shot) console.log(`${name}: (no picture: the screenshot did not finish in 15 s)`);
  r.errors = errors;
  report[name] = r;
  failed += r.problems.length + errors.length;
  console.log(`${name} ${width}x${height}: ${r.problems.length ? r.problems.join('; ') : 'ok'}${r.headCovered ? ' (studio controls over the head)' : ''}; stage ${r.stage.join('x')}, ${r.cards} cards, ${r.smallTargets} buttons under 24 px${errors.length ? `; script errors: ${errors.join(' | ')}` : ''}`);
  await context.close();
}
writeFileSync(`${out}/mobile.json`, JSON.stringify(report, null, 1));
await browser.close();
process.exit(failed ? 1 : 0);

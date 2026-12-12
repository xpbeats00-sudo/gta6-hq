// Switching through garments: time per change, graphics memory held by the viewer, and (in Chromium)
// the page's JavaScript memory, before, during and after. For docs/wardrobe/WARDROBE-PERFORMANCE-REPORT.md.
//
//   gta6-hq --serve --port 4664 &
//   node scripts/wardrobe_bench.mjs http://127.0.0.1:4664 <out folder> [count, default 120] [webkit|chromium]
//
// The same measurement runs in any page as window.__wardrobeBench(count) once this file's BENCH
// function is pasted in (used for the desktop app's Chromium engine, where performance.memory exists).
import { mkdirSync, writeFileSync } from 'node:fs';
import { webkit, chromium } from 'playwright';

export const BENCH = async (count) => {
  const sleep = (ms) => new Promise((z) => setTimeout(z, ms));
  const root = document.getElementById('outfits-studio');
  const w = root.wardrobe, v = window.wardrobeView;
  const heap = () => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : null);
  const settled = async () => { for (let k = 0; k < 150 && root.querySelector('.wd').classList.contains('is-loading'); k++) await sleep(20); await sleep(30); };
  w.chooseWho('jason');
  await settled();
  // Garments to switch through: every item Jason can wear that the figure shows, across all slots,
  // each in turn (the catalogue has far more than enough; items sharing a stand-in still re-dress).
  const pool = window.WARDROBE.items.filter((it) => (it.part || it.acc) && it.who !== 'lucia');
  const order = [];
  for (let k = 0; order.length < count; k++) order.push(pool[(k * 37) % pool.length]);
  const sample = (at) => ({ at, heapMB: heap(), ...v.stats() });
  const out = { count, before: sample(0), during: [], times: [] };
  for (let k = 0; k < order.length; k++) {
    const t = performance.now();
    w.tryOn(order[k].id, Math.floor(Math.random() * order[k].variants.length));
    await settled();
    v.drawNow?.();
    out.times.push(Math.round(performance.now() - t));
    if ((k + 1) % 10 === 0) out.during.push(sample(k + 1));
  }
  w.putBack();
  await settled();
  await sleep(1500);
  out.after = sample(count);
  const t = [...out.times].sort((a, b) => a - b);
  out.median = t[Math.floor(t.length / 2)]; out.p95 = t[Math.floor(t.length * 0.95)]; out.max = t[t.length - 1];
  return out;
};

if (import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const [base, out = 'bench', count = '120', engine = 'webkit'] = process.argv.slice(2);
  mkdirSync(out, { recursive: true });
  const browser = await (engine === 'chromium' ? chromium : webkit).launch(engine === 'chromium' ? { args: ['--enable-precise-memory-info'] } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(`${base}#/outfits`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('outfits-studio')?.wardrobe && !document.body.classList.contains('is-loading'), null, { timeout: 60000 });
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.getElementById('outfits-studio').scrollIntoView(); });
  const r = await page.evaluate(`(${BENCH.toString()})(${Number(count)})`);
  r.engine = engine;
  writeFileSync(`${out}/bench-${engine}.json`, JSON.stringify(r, null, 1));
  console.log(JSON.stringify({ engine, count: r.count, median: r.median, p95: r.p95, max: r.max, before: r.before, last: r.during.at(-1), after: r.after }));
  await browser.close();
  process.exit(0);
}

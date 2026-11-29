// The README's moving pictures, recorded from the running app in a headless browser.
//   msedge --headless=new --remote-debugging-port=9340 --window-size=1200,750 about:blank
//   gta6-hq --serve --port 4655   (throwaway settings: {"spoiler-notice": "1", "collab-seen": "the-gta-wiki"})
//   node scripts/readme_clips.mjs 9340 4655 <folder for the frames>
//   python scripts/readme_clips.py <folder for the frames>      (joins each clip's frames into docs/media/<name>.webp)
//
// Each clip is the browser's own screencast: a frame whenever the page changes, with the time it was
// drawn, so the finished clip plays at the speed it happened. Nothing here touches saved data except
// the update clip, which only pretends: it moves the update screen by hand and never downloads.
// Uses Node's built-in fetch and WebSocket (Node 22+).
import { mkdirSync, writeFileSync } from 'node:fs';

const [debugPort = '9340', appPort = '4655', out = 'clips'] = process.argv.slice(2);
const base = `http://127.0.0.1:${appPort}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const target = (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).find((t) => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
let frames = null;
const call = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (waiting.has(d.id)) { waiting.get(d.id)(d.result ?? {}); waiting.delete(d.id); }
  if (d.method === 'Page.screencastFrame') {
    if (frames) frames.push({ data: d.params.data, at: d.params.metadata.timestamp });
    call('Page.screencastFrameAck', { sessionId: d.params.sessionId });
  }
};
const run = (expression) => call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }).then((r) => r.result?.value);
const key = (k, code, vk) => call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk }).then(() => call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }));
await call('Page.enable');
await call('Emulation.setDeviceMetricsOverride', { width: 1200, height: 750, deviceScaleFactor: 1, mobile: false });

/** Record what `play` does into <out>/<name>/: numbered JPEGs and times.json (seconds from the first frame). */
async function record(name, play) {
  mkdirSync(`${out}/${name}`, { recursive: true });
  frames = [];
  await call('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 1200, maxHeight: 750, everyNthFrame: 1 });
  await play();
  await call('Page.stopScreencast');
  const got = frames;
  frames = null;
  got.forEach((f, i) => writeFileSync(`${out}/${name}/${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')));
  writeFileSync(`${out}/${name}/times.json`, JSON.stringify(got.map((f) => +(f.at - got[0].at).toFixed(3))));
  console.log('recorded', name, got.length, 'frames,', (got.at(-1).at - got[0].at).toFixed(1), 's');
}

// 1. Opening the app: the entry screen plays its pictures and gives way to Home.
await record('splash', async () => {
  await call('Page.navigate', { url: `${base}/#/` });
  for (let i = 0; i < 60 && (i < 4 || await run(`!!document.getElementById('splash')`)); i++) await sleep(500);
  await sleep(3500);
});

// 2. The Field Manual: its cover, a chapter, two page turns, then day and night reading.
await run(`location.hash = '#/manual'; 1`);
await sleep(2500);
await record('manual', async () => {
  await sleep(1200);
  await run(`document.querySelector('.manual a[href^="#/manual/"]')?.click(); 1`);
  await sleep(2600);
  await key('ArrowRight', 'ArrowRight', 39);
  await sleep(2000);
  await key('ArrowRight', 'ArrowRight', 39);
  await sleep(2000);
  await run(`document.querySelector('.m-skyswitch')?.click(); 1`);
  await sleep(2600);
  await run(`document.querySelector('.m-skyswitch')?.click(); 1`);
  await sleep(2200);
});

// 3. Updating from Home. The update screen is moved by hand through its real phases (nothing is
//    downloaded or installed): the ring fills while the police lights play down the sides.
await run(`location.hash = '#/'; 1`);
await sleep(2500);
await record('update', async () => {
  await sleep(800);
  await run(`(async () => {
    const total = 445;
    updater.set({ status: { current: '0.3.0', latest: '0.3.1' }, phase: 'downloading', share: 0, text: 'Starting the download…' });
    navigate();
    await new Promise((r) => setTimeout(r, 900));
    for (let i = 1; i <= 60; i++) {
      updater.set({ phase: 'downloading', share: 0.92 * i / 60, text: 'Downloading: ' + Math.round(total * i / 60) + ' of ' + total + ' MB' });
      await new Promise((r) => setTimeout(r, 110));
    }
    updater.set({ phase: 'checking', share: 0.96, text: 'Checking the download against the release…' });
    await new Promise((r) => setTimeout(r, 1500));
    updater.set({ phase: 'ready', share: 1, text: 'Ready. The app will close, update and open again.' });
    await new Promise((r) => setTimeout(r, 2200));
    updater.dismiss();
  })()`);
  await sleep(1200);
});
ws.close();

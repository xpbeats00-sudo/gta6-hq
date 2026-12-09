# Wardrobe performance report: memory and switching garments

Written 8 December 2026 for the V2.1–V2.4 work (spec phase 7). Measured with `scripts/wardrobe_bench.mjs` in WebKit 27.2 (Playwright) and in Chromium 156 (the desktop app's browser pane, which has `performance.memory`), on one Windows machine, against a local server with fresh data.

## The test

120 garment changes on Jason, one after another: every item the figure can show, taken in a spread order across all slots (hats, hair, tops, jackets, bottoms, shoes, glasses, watch, chain, earrings, belt), each in a random colour; each change waits until the figure is redrawn. Graphics memory and the viewer's counts are sampled every 10 changes, and JavaScript memory where the browser reports it. Then the outfit is put back and both are sampled again.

## Before: nothing was ever let go

The viewer kept every mesh and picture it had uploaded to the graphics card, and every GLB's pictures as object URLs, for as long as the page was open.

| | Start | After 120 changes |
|---|---:|---:|
| Graphics memory held (WebKit) | 17.2 MB | 81 MB, still growing |
| Meshes / pictures on the card | 12 / 9 | 54 / 50 |
| Freed | 0 | 0 |

## Now

| Limit | Where |
|---|---|
| Graphics memory: a budget of 64 MB for meshes and pictures together. After each change, past it, the ones used longest ago that are not on screen are deleted from the card, down to 80% of the budget. Also at most 160 meshes and 96 pictures. Counts in `view.stats()`. | `trim()` in `createView`, `ui/wardrobe3d.js` |
| Parsed garment meshes in memory: the 260 used most recently (more than both characters' 234 parts, so in practice all of them, each fetched once) | `partCache` |
| Supplied GLB models: the 24 used most recently; their pictures' object URLs are revoked when they are let go | `glbs` |
| A supplied model is read once even if listed twice under different names (same SHA-256), and refused if its SHA-256 is not the one its list records | `loadGLB` |
| Body and garment occlusion lists: the 40 and 60 most recent | `bodyCache`, `coverCache` |
| Nothing of the wardrobe is loaded at start: a character's list of parts (one small JSON) when the Wardrobe opens, then only the parts worn; skin weights only with a worn part; card pictures as cards scroll into view | `loadManifest`, `loadPart`, `thumb` |

### WebKit

| | Start | During (every 10 changes) | After 120 | After putting the outfit back |
|---|---:|---|---:|---:|
| Graphics memory | 17.2 MB | 28 → 37 → 43 → 47 → 57 → 63 → 56 → 57 → 60 → 56 → 61 → 62 | 62 MB | 62 MB |
| Meshes / pictures held | 12 / 9 | | 41 / 37 | 41 / 37 |
| Freed so far | 0 / 0 | | 17 / 17 | 17 / 17 |
| Time for a change (fetch, build, redraw) | | median 187 ms, 95% under 295 ms, slowest 318 ms | | |

### Chromium 156 (desktop app's engine)

| Round of 120 changes | JavaScript memory: start → highest → end | Graphics memory at the end | Median change |
|---|---|---:|---:|
| 1 | 20.6 → 55.1 → 55.1 MB | 62 MB | 75 ms (95% under 126, slowest 252) |
| 2 | 55.1 → 48.6 → 47.1 MB | 57.9 MB | 71 ms |
| 3 | 47.1 → 49.9 → 28.7 MB | 52 MB | 70 ms |

JavaScript memory rises and falls with the garbage collector and ends the third round lower than the first; it does not climb round after round, so nothing is leaking. Graphics memory stays at the budget.

## Drawing

From `WARDROBE-RENDERER-REPORT.md` (WebKit, six models, 33 draws): 4.8 ms a frame with every pixel lit by the new materials, a quarter of a frame at 60 per second. The viewer draws only when something moves (the camera, a garment easing in, a motion, the turntable); a still figure costs nothing.

## Startup

| | Size |
|---|---:|
| `ui/wardrobe3d.js` | 67 KB |
| A character's part list (with its skeleton) | 61 KB |
| The body: mesh 364 KB, picture 49 KB, weights 116 KB | 529 KB, once |
| Skin weights for all parts of both characters, if all were worn | 8.3 MB on disk; only worn parts' are fetched |

## Not measured

- Real graphics memory: browsers do not report it. The figures are what the viewer uploaded (buffer and picture bytes, mipmaps counted), which is what it controls.
- Mobile phones' GPUs: the layout was tested at phone sizes with touch in WebKit (`scripts/wardrobe_mobile.mjs`), not on a phone.
- WebKit's JavaScript memory (not reported by WebKit).

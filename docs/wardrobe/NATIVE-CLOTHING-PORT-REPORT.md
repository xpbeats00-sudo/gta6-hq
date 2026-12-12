# Native clothing port report

Written 8 December 2026. The aim was for the Wardrobe to show GTA VI's own clothing models. **No game garment was ported.** The reasons are in `NATIVE-ASSET-PIPELINE.md`: the game is console-only, the tools that read its files need a leaked build or files taken from a console whose security has been defeated, and this project uses neither. What was built is the part that is lawful to build: the Wardrobe can load a garment model the reader supplies.

## Counts

| Measure | Count |
|---|---:|
| Garments discovered in game files | 0 (no game files were opened) |
| Garments identified by original asset id | 0 |
| Geometry extracted | 0 |
| Textured | 0 |
| Rigged | 0 |
| Integrated in the viewer | 0 |
| Visually verified as native | 0 |
| Catalogue items still on a stand-in garment | 572 of 572 game items |
| Catalogue items at migration state 1 (generic approximation) | All |

No item is marked native. The card label for a reader's own model is "Your model", never "native" or "official".

## What was built

| Piece | Where | Tested |
|---|---|---|
| A folder of the reader's own models, outside the app, read-only to the app | `src/native.rs`; `/api/wardrobe-assets`, `/wardrobe-assets/<file>` | 2 Rust tests: only safely named, present `.glb` files are listed; a broken manifest is an empty list |
| GLB reader with no library: every mesh of every node, node transforms, base colour and its picture, alpha cut-out | `ui/wardrobe3d.js` (`readGLB`, `loadGLB`) | In the app with a test shape made for the purpose (a striped box): it drew on the figure with its picture |
| The Wardrobe uses a supplied model for its item, keeps the stand-in as fallback, and can switch back | `ui/wardrobe.js` | In the app: model shown; switch off → stand-in; a missing file → stand-in and a console note |
| Tool to check, add and re-check models, with the eight migration states | `scripts/wardrobe_native.py` | Run on the test shape, on a file that is not a GLB (refused) and on a file inside the repository (refused) |
| Git ignores `wardrobe-assets/`, `native-workspace/` and every `*.glb` | `.gitignore` | `git status` after the tests shows none |
| Page test: the list comes back, a non-GLB is refused, a stand-in is never marked as the reader's model | `scripts/ci_pages.mjs` | Runs in CI |
| Normal maps: a model's `normalTexture` bends the light on its surface (worked out from screen-space derivatives, so no tangents are needed) | `ui/wardrobe3d.js` | In the app with a made-up ribbed test garment: the ribs shade under the studio light; WebGL without standard derivatives draws it without the map |
| One file per colour: `--variant N` adds a colour's own model; the server lists only safely named files that are there | `scripts/wardrobe_native.py`, `src/native.rs`, `ui/wardrobe.js` | 1 Rust test; in the app, choosing the second colour loaded its file and wore it |

## Not supported

- Animation clips and morph targets in a supplied file (not read). Roughness, metallic, occlusion and emission maps are drawn since V2.2 (`WARDROBE-RENDERER-REPORT.md`), and skinned garments move with the figure (`WARDROBE-RIGGING-REPORT.md`).
- Game tints applied to one model: each colour needs a file of its own.
- Fitting a garment cut for another body: only a scale and an offset per character.
- An asset inventory of the game's wardrobe data: it needs the game's files.

## Performance

A supplied model is fetched only when its item is worn, and kept for the visit. The test shape is 16 points, so it says nothing about heavy models; none was available to measure.

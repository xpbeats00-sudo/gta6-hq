# Wardrobe V2.1–V2.4 audit

Written 8 December 2026. The V2.1–V2.4 spec asked for an engineering upgrade of the Wardrobe in PR 42 without rebuilding it. This is where each of its phases stands, what was tested and where, and what is not done. The work is in four pull requests, each stacked on the one before, so each can be reviewed on its own:

| PR | Branch | Phases | Into |
|---|---|---|---|
| #42 | `feature/wardrobe-3d` | 1 (the page test fix) | main |
| #44 | `wardrobe/glb-hardening` | 2, 10 | #42 |
| #45 | `wardrobe/v2.2-render-rig-fit` | 3, 4, 5, 6, 7, 9 | #44 |
| (catalogue) | `wardrobe/catalogue-evidence` | 8 | #42 |

## Baseline (start of the round)

- PR 42 had the 3D Wardrobe (MakeHuman bodies and garments, 96 app items and 572 game items, store and evidence data, studio, your own GLB models, 313 in-game item pictures).
- CI: Windows and macOS passed; **Linux was cancelled at 30 minutes** in "Open every page in WebKit", with no output after the collaborator note (run 48179910282).
- Tests: Rust 98 (2 for native models), the WebKit page test (Windows, macOS, Linux), translations, the media audit, `wardrobe_compat.py --check`.

## Phase by phase

| Phase | Status | What was done | Tested |
|---|---|---|---|
| 1. CI repair | Done | The test printed only at the end, and `page.evaluate` on a WebKit page that stops answering never times out. Now each stage prints as it starts; a watchdog ends a stuck stage with its name, the Wardrobe's last step, the problems so far and a picture; the collaborator note's Continue is pressed from inside the page; the Wardrobe runs in its own page; a 4-minute timer that kept node alive after a pass is cleared; the CI step has a 20-minute limit. No test was removed or weakened; tests were added (motion, materials, mobile). | PR 42 CI green on all three: Linux 6 m 24 s (was cancelled at 30 m) |
| 2. GLB importer hardening | Done | `scripts/wardrobe_native.py` checks headers, chunks, accessors, buffer views, every index, references, embedded pictures and their sizes, extensions, skins and animations; limits for file size, points, triangles, picture size, materials and model count (`limits.json` or flags); a readable import report; optional Khronos glTF Validator. The server serves only valid `.glb` files within the limits (it used to serve any file in the folder, manifest included). | 25 Python tests (in Linux CI), 2 Rust tests; Khronos and the built-in checks agree on bad files; a real import worn in the app |
| 3. Renderer evaluation | Done | The viewer against Three.js r187 on the same files. Kept the viewer: see `WARDROBE-RENDERER-REPORT.md`. Found that Three.js cannot show a GLB's pictures under the app's security policy. | WebKit; Chromium not run for Three.js (not installed) |
| 4. PBR materials | Done | Metal-roughness with GGX, all five maps, factors, samplers, alpha modes; real materials for the Wardrobe's own garments. | In the app; against Three.js; brightness against the old viewer |
| 5. Rigging | Done | A skeleton per character, weights for every part, GPU skinning, three motions, accessories on bones, supplied models move. See `WARDROBE-RIGGING-REPORT.md`. | In the app (Walking, Arms up); page test in CI; Khronos on exported skinned garments |
| 6. Compatibility and fitting | Done, with what remains listed | Visible clipping measured on the picture, by depth, from three sides, still and arms up; contact sheets; garments kept out of the body; tops hidden under jackets' cloth. See `WARDROBE-COMPATIBILITY-REPORT.md`. Layers were not pushed further apart. | 224 garment fittings and 48 layer pairs measured before and after |
| 7. Performance and memory | Done | Graphics budget with LRU freeing, bounded caches, object URLs revoked, SHA-256 checking and de-duplication, lazy loading. See `WARDROBE-PERFORMANCE-REPORT.md`. | 120-change benchmark in WebKit and 3 × 120 in Chromium |
| 8. Catalogue and evidence | See the catalogue PR and `CATALOGUE-EVIDENCE-REVIEW.md` | Done by a separate review on its own branch; nothing invented, every change sourced. | See that report |
| 9. Visual and mobile | Done | Phone and tablet layout (the stage was wider than a 375 px screen; controls covered the head on a tablet); touch targets; four device sizes tested with touch, turning and pinching; motion labels in all ten languages. | `scripts/wardrobe_mobile.mjs` in Linux CI; translation check |
| 10. Legal and distribution | Done | `scripts/check_distribution.py` in Linux CI fails if a model file, anything from a models folder, a home-folder path or rejected media would ship; the rights register is unchanged; user models stay in their own folder, which the server reads and never writes. | Passes on the tree; fails on planted files |
| 11. Final testing | Done locally, CI per PR | Below. | |

## Final checks (Windows, local, on the top of the stack)

| Check | Result |
|---|---|
| `cargo fmt --check`, `cargo clippy --release --all-targets -- -D warnings` | Clean |
| `cargo test --release` | 100 passed, 1 ignored |
| `python scripts/test_wardrobe_native.py` (GLB checks) | 25 OK |
| `python scripts/wardrobe_compat.py --check` | 0 broken files |
| `node scripts/ci_pages.mjs` (all pages; the Wardrobe with saving, leaving and coming back, motion, materials; saved outfits kept by another window) | Exit 0, 62 s |
| Restart: the app stopped and started again on the same data | Outfits, tags and notes all there; the first-opening questions not asked again |
| `node scripts/wardrobe_mobile.mjs` | 4 sizes OK |
| `python scripts/check_distribution.py` | OK |
| `python scripts/i18n_check.py` | 10 tables × 1,863 entries, 0 problems |
| A supplied GLB through `wardrobe_native.py add`, then worn in the app | Listed, worn with its own weights, its material and picture; `manifest.json` not served |
| Rendering: same looks in the old and new viewer; the viewer against Three.js | `WARDROBE-RENDERER-REPORT.md` |
| CI on Windows, macOS and Linux | PR 42 and PR 44 green; PR 45 running when this was written |

## A bug found on the way, and fixed (also in PR 42)

Leaving the Outfits page, and switching character, wrote the whole wardrobe every time, even when nothing had changed. A window opened earlier and left idle (a second copy of the app, a browser tab of the web version) therefore wrote its old copy over outfits saved since in another window: the page test's own two windows did exactly this, and its saved outfits were gone afterwards. Now only a change still waiting is written, and a window that comes back to the front reads the wardrobe again first. The page test checks for it. The fix is on PR 42's branch too (commit 1290492), since the bug is in its code.

## Not done, or not tested

- **Real GTA VI garments.** Unchanged: no game files were obtained or used (`NATIVE-ASSET-PIPELINE.md`).
- **Phones themselves.** Phone and tablet sizes were tested with touch in WebKit, not on devices.
- **Three.js in Chromium**, and timings on macOS and Linux GPUs.
- **Animation clips and morph targets** in supplied files; cloth simulation.
- **Hair** is listed apart in the clipping report: its flat cards have no outside to measure against.

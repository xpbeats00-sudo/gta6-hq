# Baseline test results

Run 2026-12-08 02:43 by `scripts/current_state.py --run-checks` against the live checkout.

| Check | Command | Exit code | Result |
|---|---|---|---|
| Formatting | `cargo fmt --all -- --check` | 0 | Pass |
| Clippy, warnings as errors | `cargo clippy --all-targets --all-features -- -D warnings` | 0 | Pass |
| Tests | `cargo test` | 0 | Pass. 97 passed, 0 failed |
| Release build | `cargo build --release` | 0 | Pass |
| Data validator | `target\release\gta6-hq.exe --validate` | 0 | Pass. 0 errors, 3333 warnings; by check: duplicate-media 5, rights-unconfirmed 3293, unlisted-media 35 |
| Interface languages | `python scripts\i18n_check.py` | 0 | Pass |
| node --check ui\app.js | `node --check ui\app.js` | 0 | Pass |
| node --check ui\appearance.js | `node --check ui\appearance.js` | 0 | Pass |
| node --check ui\art.js | `node --check ui\art.js` | 0 | Pass |
| node --check ui\core.js | `node --check ui\core.js` | 0 | Pass |
| node --check ui\encyclopedia.js | `node --check ui\encyclopedia.js` | 0 | Pass |
| node --check ui\explore.js | `node --check ui\explore.js` | 0 | Pass |
| node --check ui\home.js | `node --check ui\home.js` | 0 | Pass |
| node --check ui\hundred.js | `node --check ui\hundred.js` | 0 | Pass |
| node --check ui\i18n.js | `node --check ui\i18n.js` | 0 | Pass |
| node --check ui\icons.js | `node --check ui\icons.js` | 0 | Pass |
| node --check ui\journal.js | `node --check ui\journal.js` | 0 | Pass |
| node --check ui\manual.js | `node --check ui\manual.js` | 0 | Pass |
| node --check ui\map.js | `node --check ui\map.js` | 0 | Pass |
| node --check ui\map3d.js | `node --check ui\map3d.js` | 0 | Pass |
| node --check ui\media.js | `node --check ui\media.js` | 0 | Pass |
| node --check ui\menus.js | `node --check ui\menus.js` | 0 | Pass |
| node --check ui\more.js | `node --check ui\more.js` | 0 | Pass |
| node --check ui\online.js | `node --check ui\online.js` | 0 | Pass |
| node --check ui\research.js | `node --check ui\research.js` | 0 | Pass |
| node --check ui\routes.js | `node --check ui\routes.js` | 0 | Pass |
| node --check ui\search.js | `node --check ui\search.js` | 0 | Pass |
| node --check ui\shell.js | `node --check ui\shell.js` | 0 | Pass |
| node --check ui\splash.js | `node --check ui\splash.js` | 0 | Pass |
| node --check ui\stream.js | `node --check ui\stream.js` | 0 | Pass |
| node --check ui\wardrobe-game-items.js | `node --check ui\wardrobe-game-items.js` | 0 | Pass |
| node --check ui\wardrobe-items.js | `node --check ui\wardrobe-items.js` | 0 | Pass |
| node --check ui\wardrobe.js | `node --check ui\wardrobe.js` | 0 | Pass |
| node --check ui\wardrobe3d.js | `node --check ui\wardrobe3d.js` | 0 | Pass |
| node --check ui\lang\ar.js | `node --check ui\lang\ar.js` | 0 | Pass |
| node --check ui\lang\bn.js | `node --check ui\lang\bn.js` | 0 | Pass |
| node --check ui\lang\es.js | `node --check ui\lang\es.js` | 0 | Pass |
| node --check ui\lang\fr.js | `node --check ui\lang\fr.js` | 0 | Pass |
| node --check ui\lang\hi.js | `node --check ui\lang\hi.js` | 0 | Pass |
| node --check ui\lang\id.js | `node --check ui\lang\id.js` | 0 | Pass |
| node --check ui\lang\pt.js | `node --check ui\lang\pt.js` | 0 | Pass |
| node --check ui\lang\ru.js | `node --check ui\lang\ru.js` | 0 | Pass |
| node --check ui\lang\ur.js | `node --check ui\lang\ur.js` | 0 | Pass |
| node --check ui\lang\zh.js | `node --check ui\lang\zh.js` | 0 | Pass |

Not covered by this run: interface tests (none exist yet), accessibility, performance, clean-machine install.

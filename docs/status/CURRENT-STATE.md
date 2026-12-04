# GTA 6 HQ: current state

Generated 2026-12-03 22:59 by `scripts/current_state.py`. **This is the one authoritative status report.** Older reports are history; see `REPORT-INDEX.md`.

| Item | Now |
|---|---|
| App version | 0.3.9 (`Cargo.toml`) |
| Version control | Commit af66325 on feature/library-online, 28 uncommitted paths. |
| Encyclopedia | 3577 entries in 14 categories; 0 categories empty |
| Field Manual | 23 chapters, 536 pages; 0 chapter in development |
| Media records | 3334: 41 approved, 3262 permission_required, 31 unknown |
| Map | 6629 markers; tile cache 1253 files, 315.0 MB; never pruned, limited to 1,365 tiles by the zoom limit |
| Formatting | Pass |
| Clippy, warnings as errors | Pass |
| Tests | Pass. 94 passed, 0 failed |
| Release build | Pass |
| Data validator | Pass. 0 errors, 3333 warnings; by check: duplicate-media 5, rights-unconfirmed 3293, unlisted-media 35 |
| Interface languages | Pass |
| JavaScript syntax | 34 of 34 files pass `node --check` |

Detail: `DATA-AND-MANUAL-COUNTS.md`, `REPOSITORY-INVENTORY.md`, `BASELINE-TEST-RESULTS.md`, `../compliance/MEDIA-RIGHTS-AUDIT.md`.

## Known blockers

Kept by hand; included in `CURRENT-STATE.md` each time it is generated.

| Priority | Blocker | State |
|---|---|---|
| P0 | No version control | Not a Git repository. Needs the owner's go-ahead to create one |
| P0 | Media rights | No picture or video is cleared for public distribution: see `../compliance/MEDIA-RIGHTS-AUDIT.md`. Private use on the owner's machine is the lower-risk case; this is not legal advice |
| P0 | No rights-safe package | The app cannot yet be built without the uncleared media |
| P0 | No clean-machine install test | Not done |
| P1 | No automated interface tests | Only Rust unit tests and manual page checks exist |
| P1 | Accessibility not audited | Screen reader, full keyboard use and 200% zoom untested |
| P1 | Performance not measured | One old spot measurement only (`../audits/PERFORMANCE.md`) |
| P1 | Tile provider terms not reviewed | See `../architecture/NETWORK-AND-PRIVACY.md` |
| P2 | Manual claims are pre-release | Every Law Enforcement block needs checking against the released game |
| P2 | Getting Started unwritten; Missions and Collectibles empty | Deliberate: nothing reliable is published |
| P2 | One entry has no picture; several pictures are illustrative only | Listed in `../manual/ASSET-AND-RIGHTS-REGISTER.md` |

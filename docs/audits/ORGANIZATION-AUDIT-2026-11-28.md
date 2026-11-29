# Organization audit

28 November 2026, at commit `a97d353` (version 0.3.1 plus the day's later work).

An audit of how the repository is organized: where things live, how they are named, and how
easy it is to find and change them. Nothing was changed. Every figure was measured from the
repository on this date.

## Overall grade: B− at the time of the audit, A− after the fixes

The parts a person edits most (the root, the Rust source, the scripts, the build files) are tidy.
The grade is pulled down by three things: one 5,317-line script that holds most of the interface,
encyclopedia files named after the work session that made them, and a docs folder that is mostly
old screenshots and prompts.

| Area | Grade | One-line reason |
|---|---|---|
| Repository root | A | Seven files, all expected |
| Rust source (`src/`) | A− | 13 files, one job each; one is large |
| Scripts (`scripts/`) | B+ | Clear name prefixes, documented headers; no index |
| Build and release (`.github/`, `installer/`, `store/`) | B+ | Each in its own folder; CI has been red for days |
| Images (`images/`) | B | One folder per section; some loose and opaque names |
| Data (`data/`) | C+ | Sound content, but file names say when, not what |
| Interface (`ui/`) | C | One very large script; nine stylesheets that override each other |
| Documentation (`docs/`) | C− | 314 files, 126 MB; most of it screenshots and history |
| Local working folders | C | 5.7 GB of old installers kept on disk |

## Re-graded after the fixes

The same day, every area below an A was worked on. Each change was checked before it was
committed: the app's whole data answer was compared before and after the renames and merges, 94
Rust tests and both browser suites were run after the code moves, and 6,444 picture paths were
checked after the picture moves.

**Overall: A−** (was B−).

| Area | Was | Now | What changed | What still holds it back |
|---|---|---|---|---|
| Repository root | A | A | Nothing needed | |
| Rust source | A− | A | The validator is `src/validate/`, five files by what is checked | |
| Scripts | B+ | A | `scripts/README.md` lists every script; `ui_phase2.mjs` is `ui_pages.mjs` | |
| Local working folders | C | A | Twelve old installers (4.7 GB) moved to the Recycle Bin; all are on GitHub | |
| Data | C+ | A | Files named for what they hold and numbered in reading order; 117 files became 75; the map's markers have their own file; a README explains it | |
| Documentation | C− | A− | 126 MB to 67 MB; indexes for `docs/` and `docs/audits/`; history separated from current; old prompts archived | `docs/status/` is regenerated on every check, so it appears in most commits |
| Images | B | A− | No loose pictures; `images/web/` named for what each shows; `images/places/` for map places; a README | 39 pictures that nothing uses are still there. Removing pictures is the owner's call |
| Build and release | B+ | A− | Two causes of the red build fixed: a page check that hung on Linux, and the hosted-map zoom check | Not yet confirmed by a finished run on GitHub |
| Interface | C | B+ | `app.js` (5,317 lines) is eight files by subject, the largest 1,634; `ui/README.md` gives the load order | The nine stylesheets are still layers that override each other, with about 175 `!important` rules. Merging them needs every page checked by eye |

One finding in the first pass was wrong: the README's mentions of the "top bar" and "More menu"
are in its version history, where they are accurate. Nothing there needed changing.

### What would take the rest to an A

1. **Interface:** fold the nine stylesheets into one ordered set (tokens, shell, components, pages)
   and remove the overrides. This changes how pages look if done carelessly, so it needs a
   page-by-page visual comparison, not just the tests.
2. **Images:** decide on the 39 unused pictures (listed in
   `docs/compliance/MEDIA-RIGHTS-AUDIT.md`): keep as a reserve, or remove.
3. **Build:** confirm a green run, then keep it green.
4. **Documentation:** stop committing `docs/status/` on every check, or strip its timestamps.

## What was measured

| Folder | Tracked files | Size |
|---|---|---|
| `images/` | 3,058 | 360 MB |
| `docs/` | 314 | 126 MB |
| `wallpapers/` | 71 | 111 MB |
| `data/` | 118 | 11 MB |
| `store/` | 54 | 8 MB |
| `ui/` | 33 | 3 MB |
| `scripts/` | 40 | 0.5 MB |
| `src/` | 14 | 0.3 MB |

Also checked: 42 relative links in the Markdown files (none broken), duplicate entry addresses
across the encyclopedia's files (none), leftover TODO or FIXME notes in code (none), and Python
cache files committed by mistake (none).

## Area by area

### Repository root: A

Seven files: `.gitignore`, `Cargo.toml`, `Cargo.lock`, `build.rs`, `rustfmt.toml`, `README.md`,
`CHANGELOG.md`. Nothing stray. The ignore file covers build output, caches, backups, the release
folder, secrets and screenshots from test runs.

### Rust source: A−

Thirteen modules, each named for what it does: `server`, `search`, `content`, `media`, `update`,
`discord`, `window`, `tiles`, `settings`, `userdata`, `import`, `validate`, `main`. Tests sit beside
the code they test.

- `validate.rs` is 1,740 lines, more than a fifth of the whole source. It is one job (checking the
  data) but would read more easily split by what is being checked.

### Scripts: B+

Thirty-seven scripts with consistent prefixes that say what family each belongs to: `discord_*`
(7), `make_*` (8), `package_*` (3), `readme_*` (3), and the browser suites. Each opens with a
header saying what it does and how to run it.

- No index. Finding the right script means reading file names; a short `scripts/README.md` listing
  each one in a line would fix that.
- Three languages (Python, Node, PowerShell) with no rule for which is used when.
- `ui_phase2.mjs` is named after a project phase, not what it tests.

### Build and release: B+

`.github/workflows/` has three workflows with plain names. `installer/` and `store/` each hold one
packaging target. `web/` holds the hosted version's three files.

- The build workflow has failed on every push for several days. One hosted-map check still fails,
  so the macOS and Linux packages are not attached to releases. A red build that everyone ignores
  stops being a signal.
- `store/` carries three NOTICE files and its own copy of some interface files; it is not obvious
  which are current.

### Images: B

Twenty-three folders, one per encyclopedia section, and a picture named after an entry attaches
itself to that entry. Every file has a rights record (3,129 files, 3,129 records, none missing
either way).

- Nine pictures sit loose in `images/` itself (`dawn-of-the-heist.jpg`, `pink-neon-logo.jpg` and
  others) instead of in a folder.
- `images/web/` holds 42 files named by source and a hash, such as
  `gamespot-t-b2fcedf7d28d.jpg`. The name says nothing about what the picture shows. One of them was
  attached to the wrong character for weeks.
- Pictures for map pins without an entry now go in `images/gameplay/` with a `gang-op-` prefix,
  which is a workaround, not a home.
- 39 files are recorded but used by nothing.

### Data: C+

The content itself is in good order: 3,652 entries, no duplicate addresses, one entry without a
source, and a validator that runs on every check.

The file names are the problem. `data/wiki/` has 117 files, and most are named
`<section>.<batch>.json`, where the batch is the work session that produced it:

| Suffix | Files | What it tells you |
|---|---|---|
| `night-r5`, `night-r7`, `night-r7b`, `night-r8`, `night-r8gb`, `night-r8map`, `night-r11` | 21 | An overnight run and its number |
| `r14-fill`, `r15-coverage`, `r16`, `r17`, `r18`, `r19` | 15 | A round number |
| `launch`, `launch-cast`, `launch-detail`, `launch-more`, `launch-places`, `launch-world`, `launch-world2` | 17 | Launch week |
| `community`, `previews`, `reviews`, `gtabase-strangers`, `vehicle-menu` | 14 | The source or kind (these are good names) |

- Vehicles and Gameplay are each spread over 14 files. To find an entry you search; the file name
  does not help.
- Sources are split across 10 files the same way.
- `data/wiki.json` mixes three unrelated things: category definitions, the news, and the map's
  1,100 hand-placed markers.
- `data/media.json` (2.1 MB, one line per picture) and `data/manual.json` (2.1 MB) are large single
  files, but each holds one kind of thing, so they are fine.

### Interface: C

- **`app.js` is 5,317 lines** with 128 top-level functions: the router, Home, the encyclopedia, the
  map, the update screen, the entry screen, search and more. Other pages already live in their own
  files (`explore.js`, `research.js`, `manual.js`, `journal.js`, `hundred.js`, `menus.js`, `more.js`),
  so the pattern exists; the map alone would be a natural file of its own.
- **Nine stylesheets** load in a fixed order and override each other: `styles.css`, `manual.css`,
  `stream.css`, `design.css`, `themes.css`, `rockstar.css`, `mapside.css`, `research.css`,
  `shell.css`. They are layers of successive redesigns, not parts of one design. `styles.css` has 67
  `!important` rules and `design.css` has 61, which is what layering by override costs.
- File names are mixed: some say what they hold (`manual.css`, `mapside.css`), some say when they
  were written (`design.css`, `rockstar.css`, `research.js`).
- No build step and no modules: every script shares one global space. That keeps the project
  simple to run, and makes it harder to see what depends on what.

### Documentation: C−

- **Size.** 126 MB, more than the whole of `data/`, `ui/`, `src/` and `scripts/` together.
  `docs/ui-redesign/` is 57 MB, almost all of it 110 screenshots from one redesign.
- **`docs/audits/` has 21 reports** and no index. Several overlap (`PICTURE-GAPS-2026-11-23`,
  `PICTURE-GAPS-2026-11-24`, `PICTURE-QUALITY-2026-11-26`, `IMAGE-AUDIT-2026-11-28`), and names are
  inconsistent: some dated, some not, some with underscores (`FINAL_REPORT.md`), some with hyphens.
  There is no way to tell which are current.
- **`docs/Raw/`** holds seven pasted prompts and plans, with a capitalised folder name unlike every
  other folder.
- **`docs/status/`** is generated by a script on every check, so it changes in nearly every commit
  and adds noise to the history.
- **The README is partly out of date.** It still mentions the "top bar" three times and the "More
  menu" once; the app has had a sidebar since 0.3.0.
- What works: `docs/architecture/`, `docs/compliance/` and `docs/press/` are small, named for their
  purpose, and no link in any document is broken.

### Local working folders: C

These are not in the repository, but they are part of how the project is kept on this PC:

- `dist/` is 5.7 GB: fifteen files, every installer since 0.2.47. Only the newest is needed.
- `target/` is 4.9 GB of build output, which is normal.
- `site/` (467 MB) and `cache/` (165 MB) are rebuilt on demand.

## What to fix first

Ranked by how much each would help for the effort.

1. **Rename the encyclopedia files by what they hold** (or merge to one file per section). This
   is the largest gain in findability, and the app reads every file in the folder, so names can
   change freely. Risk: low, with the validator as the check.
2. **Split `app.js`**, starting with the map (about a third of the file). Risk: medium; the browser
   suites cover it.
3. **Thin `docs/`**: move the 110 redesign screenshots and the `Raw` prompts out of the repository
   or into one archive folder, and add an index to `docs/audits/` marking which reports are current.
4. **Get the build green**, so a failure means something again and the macOS and Linux packages
   attach to releases.
5. **Bring the README up to date** with the sidebar layout.
6. **Give stylesheets one order of meaning** (tokens, shell, components, pages) when next touching
   them; not worth a rewrite on its own.
7. **Clear old installers from `dist/`** to recover about 5 GB.

## Not covered

How the content is organized for the reader inside the app (that is the UX audit,
`UX-UI-AUDIT-2026-11-28.md`), the Discord server's layout, and the GitHub repository's settings.

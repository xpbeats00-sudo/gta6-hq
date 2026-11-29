# Scripts

Everything here is run by hand or by the build; the app itself needs none of it. Each script opens
with a header saying what it does and how to run it.

**Which language:** Python for anything that reads or writes the project's files, Node (`.mjs`) for
anything that drives a browser, PowerShell or `.cmd` only for Windows-only helpers.

## Checks

| Script | What it does |
|---|---|
| `current_state.py` | Runs every check (`--run-checks`) and writes the reports in `docs/status/` |
| `audit_media.py` | Checks every picture against `data/media.json` and writes the rights reports |
| `rights_report.py` | Lists the pictures whose rights are unconfirmed, with a next step for each |
| `ui_features.mjs` | Browser test: first opening, the map, and the reader's own pages |
| `ui_pages.mjs` | Browser test: every page and link, settings, lists, trackers and game menus |
| `ci_pages.mjs` | Opens every page in WebKit, as the macOS and Linux windows do (run by the build) |
| `web_map_check.mjs` | Browser test of the hosted site built by `build_site.py` |
| `test_assistant.py` | Tests the Discord assistant's answers and map links |
| `suite_data.mjs` | Shared by the browser tests: resets saved data on a throwaway copy of the app |

## Packaging and publishing

| Script | What it does |
|---|---|
| `package_release.py` | Builds the Windows setup program, the portable zip and the checksums |
| `package_unix.py` | Packages the app for macOS or Linux, on that system |
| `package_store.py` | Builds the Microsoft Store edition, without the game's pictures |
| `build_site.py` | Builds the hosted site into `site/`: the app itself, running in a browser |

## Discord

| Script | What it does |
|---|---|
| `discord_setup.py` | Builds the server described in `discord/server-plan.json` |
| `discord_check.py` | Reports what is on the server, to compare with the plan |
| `discord_cards.py` | Posts the welcome and rules cards from `discord/cards.json` |
| `discord_safety.py` | Sets up join verification and spam protection |
| `discord_online.py` | Keeps the bot online while this PC is on |
| `discord_assistant.py` | The assistant that answers in `#gta6-questions` and through slash commands |
| `discord_announce_release.py` | Posts a card in the releases channel when a version is published |
| `hq_assistant.py` | The assistant's answers, built from the app's own data |
| `hq_data.py` | Gets the app's data for tools outside the app, by asking the app's own server |

## Pictures and clips

| Script | What it does |
|---|---|
| `readme_shots.mjs` | Takes the README's screenshots from the running app |
| `readme_clips.mjs`, `readme_clips.py` | Record the README's clips, then join the frames into animated WebP |
| `make_animation.py` | Turns a video into an animated WebP |
| `make_readme_banners.py`, `make_readme_svg.py`, `make_readme_art.py` | Draw the README's banners and artwork |
| `make_social_preview.py` | Draws the link card shown when the repository is shared |
| `make_live_wallpapers.py`, `live_wallpaper_scenes.py` | Turn still artwork into looping wallpapers for Home |
| `make_posters.py` | Makes a still poster for each live wallpaper |
| `make_installer_art.py`, `make_store_art.py` | Draw the installer's and the Store edition's artwork |

## Map

| Script | What it does |
|---|---|
| `build_route_grid.py` | Builds the grids that make planned routes follow the roads |

## Other

| Script | What it does |
|---|---|
| `start_stream.cmd` | Starts the app in Stream mode |
| `perf/bench.mjs`, `perf/sample.ps1`, `perf/summarise.py` | Benchmark the desktop app and summarise a session |

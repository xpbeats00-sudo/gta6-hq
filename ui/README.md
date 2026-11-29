# The interface

Plain HTML, CSS and JavaScript, served as files: no build step, no modules. Every script shares one
global scope, so **the order in `index.html` is part of the code**. A script may use anything
loaded before it.

## Scripts, in load order

| File | What it holds |
|---|---|
| `vendor/leaflet.js` | The map library |
| `art.js` | Drawn placeholder pictures |
| `manual.js` | The Field Manual's reader |
| `map3d.js` | The 3D map |
| `icons.js` | The icon set |
| `routes.js` | Route planning along the roads |
| `shell.js` | The sidebar and the title bar's search |
| `core.js` | Shared helpers, saved choices, spoilers, pictures for entries, mission steps, long lists |
| `splash.js` | The start-up screens |
| `home.js` | Home |
| `encyclopedia.js` | The Encyclopedia, entry pages, Characters, Locations, Vehicles |
| `media.js` | The Media gallery |
| `map.js` | The map: pins, cards, filters, side panel |
| `search.js` | Search |
| `app.js` | The router, the title bar, updating, the desktop window, and start-up |
| `appearance.js` | Theme, accent, density and motion settings |
| `explore.js` | Saved, the Collectible Tracker, Progress, Settings |
| `hundred.js` | The 100% Checklist |
| `research.js` | The game-menu screens: Card Collections, Cheats, Garage, Weapon Locker, Trophy Guides |
| `menus.js` | Controls, Help and the pause menu |
| `journal.js` | The Discovery Journal |
| `more.js` | The More page, Compare Vehicles, Strangers and Freaks, Properties, Icons Explained |
| `stream.js` | Stream mode |

`core.js` to `app.js` were one file until 28 November 2026. They are its sections, in the same
order; `app.js` runs last of them and starts the app.

## Stylesheets, in load order

Later sheets override earlier ones. They are layers from successive designs, not parts of one, so a
rule may be set in one and changed in another. **New rules go in `shell.css`** unless they belong to
one of the page sheets.

| File | What it holds |
|---|---|
| `vendor/leaflet.css` | The map library's own |
| `styles.css` | The first layout: page structure, lists, cards, the map, the trackers |
| `manual.css` | The Field Manual (a page sheet) |
| `stream.css` | Stream mode (a page sheet) |
| `design.css` | The second look: type, buttons, fields, header, cards |
| `themes.css` | The Dark and Light themes: only swaps colours |
| `rockstar.css` | Shapes and details taken from the game's menus |
| `mapside.css` | The map's side panel (a page sheet) |
| `research.css` | The game-menu screens and the entry screen (a page sheet) |
| `shell.css` | The current design: colours, sizes, sidebar, title bar, components. Loaded last, so it wins |

## Checking a change

    node --check ui/<file>.js
    node scripts/ui_features.mjs ...     (see scripts/README.md)
    node scripts/ui_pages.mjs ...

The two browser suites open every page and fail on any script error, so they catch a script that
uses something loaded after it.

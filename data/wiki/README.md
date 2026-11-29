# The encyclopedia's files

The app reads every `.json` file in this folder (75 of them), in name order, and adds each one to the section
named by the first word of its file name. The order of the files is the order of the entries (the
"Featured" order in the app), so the names carry a number.

## How a file is named

    <section>.<NN>-<what it holds>.json

- `vehicles.02-catalogue.json` is the second vehicles file read, and holds the main catalogue.
- A section with one file is just `<section>.json` (`achievements.json`, `news.json`).
- `sources.<what>.json` files are lookups by id, not lists, so they have no number.
- `map.01-hand-placed.json` and `map.02-gtabase.json` are the map's markers.
- `categories.achievements.json` adds a category definition.

Name a new file for what is in it, not for when or how it was made, and give it the next number.

## Adding entries

- `gta6-hq --import <file>` writes new entries to `<section>.json` and new sources to
  `sources.json`. Those two names are free for it; it creates them when needed.
- By hand: add to the file the entry belongs with, or start a new numbered file.
- Run `gta6-hq --validate` afterwards. It reports duplicate addresses, missing sources and broken
  links between entries.

## What lives elsewhere

- `data/wiki.json`: the game's settings, the category definitions, the first entries of each
  section and the map's configuration (groups, photos, tiles).
- `data/manual.json`: the Field Manual.
- `data/media.json`: one rights record for every picture.

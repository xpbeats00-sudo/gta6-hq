# Wardrobe V2 report

What the Wardrobe is after the authenticity upgrade and V2, what was checked, and what is still an approximation. Written 8 December 2026. The audit behind it is `WARDROBE-V2-AUDIT.md`; the fit measurements are `COMPATIBILITY-REPORT.md`; the assets are in `ASSET-REGISTER.md`.

## In one paragraph

The Wardrobe dresses a realistic 3D man of Jason's build and a woman of Lucia's in about 100 real, separately modelled garments, and lists 572 items named in GTA VI with their colours, who wears them, the store and the in-game price, each marked by how well it is sourced. It is a useful shopping and outfit-planning companion. It is **not** a replica of the game's characters or clothes: the people are stand-ins, and a game item is shown on the nearest garment in its colour.

## 1. Items by evidence status

| Status | Items | Where from |
|---|---:|---|
| Rockstar Official | 0 | rockstargames.com turns AI tools away, and no source read cites it |
| Gameplay Verified | 63 | Read from the game's menus, shops, collectible lists or purchase screen: PowerPyx, NerdsChalk, GTABase (first pass), and one purchase-screen capture on Leonida Hub |
| Community Reported | 389 | OP.GG's clothing database, entries a second site also lists; Beebom's outfit round-ups |
| Unverified | 120 | OP.GG entries it marks as resting on one source, which no second site lists |
| Wardrobe piece (not from the game) | 116 | The open-licence garments and code-drawn accessories, offered as they are |

688 items in all, no duplicate ids, every one resolving to a 3D part on both bodies.

## 2. Still unverified, and left out

- The 120 Unverified items above, shown as such.
- 73 OP.GG rows whose names carry no garment word could not be placed in a category and are left out, as are 40 one-pieces and outfit sets, facial hair, masks and swimwear: the Wardrobe has no garment to stand in for them.
- 98 further OP.GG rows were not read (a cap of 600 on the research pass).
- Who wears the 63 Gameplay Verified items is unstated for most of them; they say "Wearer not stated".
- A colour the Wardrobe cannot name (for example "Kaleidoscope") keeps the garment's own colours and shows the source's name for it.

## 3. Sources and robots.txt

| Site | Verdict | Used for |
|---|---|---|
| op.gg | Allowed | Item names, colours, character, stores, prices |
| gta6gps.com | Allowed | Store areas; cross-check |
| gtadb.gg | Allowed | Store price ranges; no item names (its list comes from game files and does not say who can buy what) |
| powerpyx.com | Allowed | Store locations with in-game screenshots; collectibles |
| gtabites.com | Allowed (its data folder is not, and was not read) | Cross-check of prices and stores |
| nerdschalk.com, beebom.com, leonidahub.org | Allowed | First-pass items |
| gtabase.com | Allowed by robots.txt, but every page answered 403 on this pass | Earlier items only |
| rockstargames.com, game8.co, gtafits.com, meowdb.com, ign.com, gta.fandom.com and others | Turn AI tools away | Not read. Guides that take prices from MeowDB or GTA 6 Fits are not used either |

109 disagreements between sources were recorded; 41 items show both values on their card.

## 4. Character models

- **Before the upgrade:** a mannequin built from tubes in code.
- **Now:** MakeHuman's base body (CC0) shaped by its own targets to a man of 1.83 m with some muscle and a woman of 1.68 m, skin textures, eyes, brows and lashes, arms lowered to a natural stance with MakeHuman's skin weights, 20 hairstyles.
- **V2:** five lighting set-ups, five backdrops, close-up views of face, upper body, lower body and footwear, a turntable.
- **Not done:** a recognisable face for either lead (audit W2-01). Blender was not used: fitting is done by `scripts/wardrobe_mh.py`, which reads MakeHuman's own fitting data, so no modelling program is needed to rebuild the assets.

## 5. Garment assets

117 parts per character: 20 hairstyles, 26 tops, 8 worn-over pieces, 23 bottoms, 19 pairs of shoes, 9 hats, 6 glasses, gloves, two base layers and the face's parts. Each is separate geometry with its own UV map and texture, fitted to each body. Colour variants keep the fabric's light and shade. They are stored as compact mesh files the app's own viewer reads, not GLB: the viewer has no GLB loader, and the files are a third of the size.

No garment was modelled after a specific GTA VI item (audit W2-04).

## 6. Stores and prices

- 22 stores can be picked in the Wardrobe to see what sources list for them, with "Show on the map" and "About the store" (the encyclopedia's entry). Every store on an item card has a Map link.
- Prices are in-game dollars only, shown with the game's pocket-cash icon. Where a source gives a range across colours, the range is shown.
- One price is confirmed from the game's own purchase screen (Weathered Twin Pocket Bomber, $81 at Dr Froogal). All other prices are as sources report them.
- 87 stores with their areas were collected; only 17 have map coordinates on any site read, and that site names no coordinate system, so none were added to the map. The map's existing store pins are used.

## 7. Compatibility

See `COMPATIBILITY-REPORT.md` for every figure.

- All 117 parts on each body read, have geometry and have their pictures: 0 broken files.
- Skin under clothes: 8 of Jason's garments and 9 of Lucia's are above the 3% mark, mostly open-front jackets, where the chest or shirt is meant to show. The measure is strict and counts points hidden behind other folds, so these are for a look by eye, and each was looked at on a contact sheet.
- Layers: of roughly 600 top-under-jacket and bottoms-under-top pairs per character, a little under half are above 3% by the same strict measure. An open jacket shows the top at its front by design, which the measure counts. No pair was found broken by eye, but not every pair was looked at.
- In the app, every item in every colour was put on both characters (all loaded and drew).
- Rules, checked by the page test: one item per slot; a piece for one lead is refused for the other; gloves and a watch take each other off; hair is cut off under a hat; tall boots go over trousers; a base layer is worn when top or bottoms are off.

## 8. New outfit tools

Undo and redo; search across all clothing; filter by store; recently worn; tags, notes and search on saved outfits; copy an outfit to the other character; save a picture. Existing saved outfits, collections, favourites and the chosen character load unchanged (the saved format only gained optional fields).

## 9. Tests run

| Check | Result |
|---|---|
| Rust tests (`cargo test --release`) | 97 passed, 0 failed |
| Clippy (warnings as errors) | clean |
| Data validator | 0 errors |
| Translation tables (`i18n_check.py`) | 10 tables, 0 problems |
| Wardrobe page test steps (`ci_pages.mjs`), run in the app against throwaway data | 0 problems, 3D on |
| All items × colours × both characters | 0 failures |
| Saved outfits after an app restart | Kept (first upgrade; the format is unchanged) |
| Garment files (`wardrobe_compat.py --check`) | 0 broken |

The full browser suites run in CI on Windows, macOS and Linux; their result is on the PR.

## 10. What is still an approximation

1. The people are not Jason and Lucia (W2-01).
2. Game items wear stand-in garments (W2-04).
3. No Rockstar Official items; 86% of game items rest on community databases.
4. Footwear, belts and coats from the game are thin (W2-12).
5. No poses or cloth movement (W2-19); no reader submissions (W2-20); phone layout untested on a device (W2-21).
6. Long hover texts and three messages are English only (W2-08).

# Wardrobe V2 audit

An inspection of the Wardrobe (the top of the Outfits page) as it stood after the first upgrade, done on 8 December 2026 by reading the code, the data and the assets, and by using the running app with throwaway saved data. Each finding says what was seen and what was done about it. Nothing is listed that was not observed.

Severity: **High** makes the Wardrobe misleading or unusable for its purpose; **Medium** is a real gap; **Low** is a rough edge.

| ID | Severity | Area | Status |
|---|---|---|---|
| W2-01 | High | Character likeness | Open: a stated limit |
| W2-02 | High | Evidence statuses | Fixed |
| W2-03 | High | Character compatibility of game items | Fixed |
| W2-04 | Medium | Game items wear a stand-in garment | Open: a stated limit |
| W2-05 | Medium | No measure of clipping | Fixed |
| W2-06 | Medium | Stores not linked to the map | Fixed |
| W2-07 | Medium | No undo | Fixed |
| W2-08 | Medium | New labels untranslated | Mostly fixed |
| W2-09 | Medium | CC-BY credits named no author | Fixed |
| W2-10 | Medium | Source disagreements dropped | Fixed |
| W2-11 | Medium | Toolbars overlapped on a narrow stage | Fixed |
| W2-12 | Low | Few shoes, belts and coats from the game | Open: sources lack them |
| W2-13 | Low | A line ran twice in the random outfit | Fixed |
| W2-14 | Low | No way to find an item by name | Fixed |
| W2-15 | Low | Outfits could not be annotated or shared | Fixed |
| W2-16 | Low | One lighting set-up, no close-up views | Fixed |
| W2-17 | Low | No picture of an outfit could be saved | Fixed |
| W2-18 | Medium | Download size | Open: accepted |
| W2-19 | Low | No cloth movement or poses | Open: not attempted |
| W2-20 | Low | No way for readers to send corrections | Open: needs a service |
| W2-21 | Low | Phone layout not tried on a phone | Open |

## Findings

### W2-01 Character likeness (High, open)
- **Seen:** the bodies are MakeHuman's base person shaped to a man of 1.83 m and a woman of 1.68 m with average faces. They do not look like Jason or Lucia. Screenshot check in the app, both characters, face view.
- **Where:** `scripts/make_wardrobe_models.py` (`PEOPLE`), `ui/models/wardrobe/*/body.bin`.
- **Why it stays:** Rockstar publishes no models. Every fan model found was a rip, a re-upload, an AI mesh or not licensed for sharing (`ASSET-REGISTER.md`). A recognisable face needs an artist sculpting from Rockstar's pictures; shape sliders do not get there, and a near-miss likeness of a real studio's character is worse than an honest stand-in.
- **Done instead:** the page says "realistic stand-ins, not the game's characters"; saved pictures carry the same line; the fan statues remain as the only likeness, credited.
- **Would close it:** a licensed sculpt of each lead, or the owner supplying one.

### W2-02 Evidence statuses (High, fixed)
- **Seen:** cards used three labels of the app's own ("In the game", "Reported, unverified", "Wardrobe piece"), not the four statuses the project's policy names.
- **Fix:** every game item now has one of Rockstar Official, Gameplay Verified, Community Reported, Unverified (`ui/wardrobe.js` `KIND`, `kind()`; `evidence` in `ui/wardrobe-game-items.js`). Pieces that are not from the game say "Wardrobe piece".
- **Check:** the page test fails if any item has no status or a card shows an unknown one.
- **Note:** no item is Rockstar Official. rockstargames.com's robots.txt turns AI tools away, so nothing was read from it, and no source that was read cites it.

### W2-03 Character compatibility of game items (High, fixed)
- **Seen:** 379 of 442 game items came from a catalogue that does not say who wears them; they were offered to both.
- **Fix:** those rows are replaced by OP.GG's database, which gives the character for every item (265 Jason, 247 Lucia, 88 both in the 600 read). Each character's rack shows only what they can wear; copying an outfit across leaves out what the other cannot wear.
- **Check:** page test (a Lucia-only piece is refused for Jason; a copied outfit has no Jason-only piece).

### W2-04 Game items wear a stand-in garment (Medium, open)
- **Seen:** a game item is drawn on the nearest of about 100 open-licence garments in the colour its source names. "AAA Tiger T-Shirt" is a plain crew tee in that colour; it has no tiger.
- **Why it stays:** the game's garments are Rockstar's designs. Modelling each from screenshots is weeks of artist work per dozen items and none of the sources read shows the items. Making look-alikes in bulk would be the "fake assets" the brief rules out.
- **Done instead:** the page states it on every visit (the notes under the Wardrobe) and never calls a stand-in the game's model.

### W2-05 No measure of clipping (Medium, fixed)
- **Seen:** fit had only been judged by eye on contact sheets.
- **Fix:** `scripts/wardrobe_compat.py` measures every garment on both bodies and every top-under-jacket and bottoms-under-top pair, and writes `COMPATIBILITY-REPORT.md`. `--check` fails on a broken or missing file.

### W2-06 Stores not linked to the map (Medium, fixed)
- **Seen:** a card named its store and linked the encyclopedia entry, not the map.
- **Fix:** each store on a card has a Map link (`#/map?focus=businesses/<store>`); the rack can be filtered to one store, with "Show on the map" and "About the store". The map itself is unchanged.

### W2-07 No undo (Medium, fixed)
- **Fix:** Undo and Redo beside "Worn now", and Ctrl+Z / Ctrl+Shift+Z, per character, for the visit.

### W2-08 New labels untranslated (Medium, mostly fixed)
- **Seen:** the realistic-model update and V2 added labels in English only.
- **Fix:** 50 labels added to all ten tables (`scripts/i18n_check.py`: 0 problems).
- **Left:** the long hover texts that explain each status, the two notes under the Wardrobe and the "copied without N pieces" message are English only.

### W2-09 CC-BY credits named no author (Medium, fixed)
- **Seen:** `CREDITS.txt` credited 62 CC-BY assets to "MakeHuman community". CC-BY asks for the author.
- **Fix:** the builder credits each asset's author by the handle in its name (`elvs`, `punkduck`, `mindfront`…); `ASSET-REGISTER.md` lists all 112.

### W2-10 Source disagreements dropped (Medium, fixed)
- **Seen:** where two sources gave different prices or stores, one was silently used.
- **Fix:** 41 items carry both values on their card ("Sources differ on price: …"); 109 disagreements are recorded in the research file.

### W2-11 Toolbars overlapped (Medium, fixed)
- **Seen:** on the 330-px-wide stage the camera buttons wrapped under the new tools.
- **Fix:** the tool rows are stacked in the page's flow; the figure is framed below them.

### W2-12 Few shoes, belts and coats from the game (Low, open)
- **Seen:** game items: 1 sneaker, 2 boots, 1 dress shoe, no belts, no coats. The sources read list footwear poorly and no belts.
- **Done:** not padded with guesses. The Wardrobe's own garments fill those racks, marked as not from the game.

### W2-13 Duplicate line (Low, fixed)
- `randomLook()` rolled the optional slots twice, doubling their odds.

### W2-14 Finding an item (Low, fixed)
- Search over every category by name, colour or store; "Recently worn".

### W2-15 Outfit notes and sharing (Low, fixed)
- Tags and a note per outfit, a search over outfits, and "Copy to Lucia / Jason". Old saved outfits load unchanged.

### W2-16 Lighting and close-ups (Low, fixed)
- Five lighting set-ups, five backdrops, views of the face, upper body, lower body and footwear, and a turntable.

### W2-17 Saving a picture (Low, fixed)
- "Save picture" writes a PNG twice the stage's size, with the backdrop, to Downloads in the app (`/api/snapshot`, tested in `src/backup.rs`) or as a download in a browser.

### W2-18 Download size (Medium, open)
- **Seen:** `ui/models/wardrobe` is about 29 MB (12 MB of meshes per character, 3.6 MB of pictures).
- **Kept because:** parts load only when worn or shown on a card, so the page opens with about 1 MB. Sharing meshes between the two bodies would halve it and is not done.

### W2-19 Cloth movement and poses (Low, open)
- The figure stands in one pose; clothes are fitted once. No simulation was added: it would cost every reader frame time for a page whose job is choosing clothes. Not measured, so not claimed either way.

### W2-20 Corrections from readers (Low, open)
- The app has no server of its own to receive anything. The Discord server is the route today. Not built.

### W2-21 Phone layout (Low, open)
- The page stacks below 860 px and touch turns and pinches the figure, by code. It was not tried on a phone.

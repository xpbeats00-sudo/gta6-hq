# Wardrobe V3: 158 more real store items

Written 12 December 2026. V3 adds items sold in GTA VI's stores that the catalogue lacked. Game items go from 572 to 730. No game model was added: each new item is worn on the nearest stand-in garment, as before, and says so.

## Where they come from

GTA 6 Easter Eggs' clothing list (`gta6eastereggs.com/gta-6/clothing`, 481 items in 19 stores). Its robots.txt allows the pages and its about page sets no rule against reuse (both read 12 December 2026). Each of its items was read by the site's editors from the in-game store menu in a named creator's store tour, and its page gives the video and the moment the item is shown. So every item added is **Gameplay Verified**, with that page as its source.

Taken, as facts: the name, the store menu's section, the price, the store or stores, who it is for, and the colour names. Also the item's picture: a frame of the creator's video, credited to the creator and to the site on the card and beside the figure, with a rights record marked `permission_required` like the Wardrobe's other pictures of the game.

`scripts/add_wardrobe_store_items.py` does all of it, one request a second, and writes `ui/wardrobe-store-items.js`. The existing `ui/wardrobe-game-items.js` is not touched, and saved outfits are not affected (no existing id changes).

## What was added

| Category | Added | | Category | Added |
|---|---:|---|---|---:|
| T-shirts | 38 | | Jackets | 6 |
| Tops | 34 | | Shirts and sweatshirts | 5 |
| Sneakers | 26 | | Hoodies | 5 |
| Caps | 8 | | Jeans | 3 |
| Shorts | 7 | | Sandals and slides | 3 |
| Dress shoes and heels | 7 | | Glasses | 1 |
| Trousers | 7 | | Skirts | 1 |
| Boots | 6 | | Necklaces | 1 |

111 for Jason, 38 for Lucia, 9 for both. Footwear was the catalogue's thinnest part: 4 game items before, 46 now. All 158 have their in-game picture. 151 name their colours (181 colour names; 163 the Wardrobe can show as a swatch, the other 18, such as "Tiger Print", keep the stand-in's own look). Where an item costs different amounts in different stores, or by colour, the card says so ("By store: $190 (Stock 305); $129 (Suburban); $399 (Nola)").

## What was left out, and why

| Left out | Count | Why |
|---|---:|---|
| Already in the catalogue (same name) | 268 | Not duplicated |
| Whole outfits | 13 | The Wardrobe builds outfits from pieces |
| Dresses (dresses, mini dresses, T-shirt dresses) | 12 | No stand-in garment covers top and bottom as one piece |
| Jumpsuits (in the Bodysuits section) | 2 | The same |
| Swimsuit, bikini | 2 | No stand-in |
| Gilet | 1 | No stand-in (a sleeveless jacket) |
| Bracelet set | 1 | The Wardrobe has no wrist jewellery but the watch |

Nothing was guessed to fill a gap: an item with no fitting stand-in is not shown rather than shown as something it is not.

## Not used: GTA Town's list

GTA Town lists about 1,470 clothing items, some 800 of them in neither the catalogue nor this source. Its terms, as read on 8 December, do not allow feeding its data into other datasets, and its licence and terms pages returned errors on 12 December, so they could not be read again. Its list was not used. With its owner's permission, the same script pattern would bring those in.

## Checks

| Check | Result |
|---|---|
| Page test (WebKit): every store item has a source, a store, a picture and a stand-in that exists; no two items share an id; a store item can be tried on | Passes |
| Phone and tablet sizes (`scripts/wardrobe_mobile.mjs`) | 4 sizes OK |
| Media audit | 3,840 files, 3,840 records |
| Distribution check, translations, model import tests | Pass |
| In the app: the Sneakers category shows the new items; trying one on shows its in-game picture and credit | Seen |

## Limits

- The stand-ins are approximations: every high-top wears the same high-top model, in the item's colour where it has a plain one.
- Prices are as the source read them from the store menu; the source notes they can differ slightly by game edition and chapter.
- Edition notes ("Ultimate Edition only") and "By store" lines are shown in English in every language.

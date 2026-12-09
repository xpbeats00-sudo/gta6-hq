# Wardrobe asset provenance and licence register

Every 3D asset the Wardrobe ships, where it came from and under what licence. Written from `ui/models/wardrobe/CREDITS.txt`, which `scripts/make_wardrobe_models.py` produces when it builds the models.

## What is and is not here

- **No Rockstar 3D asset is used.** No model, texture or file from GTA VI or any other game is in the Wardrobe (the item pictures below are captures of the game, not its files). Rockstar publishes no character or clothing models.
- **Bodies:** MakeHuman's base mesh, shape targets, skin weights and skins (CC0), from `github.com/makehumancommunity/mpfb2` (`src/mpfb/data`) and the MakeHuman system assets pack. Shaped to Jason's and Lucia's builds by `scripts/make_wardrobe_models.py`. They are stand-ins, not likenesses.
- **Clothes, hair, glasses, hats, shoes:** MakeHuman community asset packs from `static.makehumancommunity.org/assets/assetpacks.html`, each CC0 or CC-BY as listed below. CC-BY assets are credited here and in `CREDITS.txt`, which ships with the app.
- **Watch, chain, earrings, belt:** drawn in code by `ui/wardrobe.js`; no asset.
- **Statues:** `ui/models/jason-statue.bin`, `lucia-statue.bin`: simplified from "JASON AND LUCIA (GTA 6)" by PAECM (Thingiverse thing 7437782), CC BY-SA, kept under that licence (`ui/models/LICENSE.txt`). Fan art of Rockstar's characters.
- **Icons on item cards** (pocket cash, store types): the game's own icons, already in the app with their rights records in `data/media.json` (rights status as recorded there).
- **Pictures of the real items** (`images/wardrobe/`, listed by `ui/wardrobe-pictures.js`): in-game captures of each item, shown on its card and beside the figure. They come from two fan sites whose robots.txt allows AI agents (checked 8 December 2026): **GTA Town** (`gtatown.com/style/clothes`, 400 × 400 crops of the item worn in the game, used first) and **GTA 6 Easter Eggs** (`gta6eastereggs.com/gta-6/clothing`, 256 × 198 store shots, only where GTA Town has none). Fetched by `scripts/fetch_wardrobe_pictures.py`, matched to the catalogue by exact item name (no guessing: an item with no exact match gets no picture), checked to be a real image, re-saved as WebP. The game imagery is Rockstar's and the captures are the sites'; neither site's terms license reuse (GTA Town's data licence covers vehicles, weapons, missions and the like, not images), so every record in `data/media.json` is `permission_required`, every picture credits and links its source, and any will be removed on request. Not ported game assets: these are photos of the game, like the screenshots elsewhere in the app.
- **Considered and not used:** fan models of Jason and Lucia on Sketchfab (rips, re-uploads or AI meshes; an uploader's CC tag cannot license Rockstar's characters); Mixamo (redistribution forbidden); paid Daz and marketplace clothing (not redistributable); InZOI assets (a commercial game's).

## Assets (112: 50 CC0, 62 CC-BY)

| Asset | Author | Licence | Pack |
|---|---|---|---|
| afro01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| bob01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| bob02 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| braid01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| cortu_cargo_pants | cortu (MakeHuman community) | CC0 | pants01_cc0 |
| cortu_jeans_shorts | cortu (MakeHuman community) | CC0 | pants01_cc0 |
| cortu_short_messy_hair | cortu (MakeHuman community) | CC0 | hair01_cc0 |
| culturalibre_cl_bowler_hat | culturalibre (MakeHuman community) | CC-BY | hats03_cc-by |
| culturalibre_hair_14 | culturalibre (MakeHuman community) | CC-BY | hair03_ccby |
| culturalibre_male_boots | culturalibre (MakeHuman community) | CC0 | shoes01_cc0 |
| culturalibre_sneakers | culturalibre (MakeHuman community) | CC-BY | shoes02_ccby |
| drednicolson_short-tail_camo_tee | drednicolson (MakeHuman community) | CC-BY | shirts03_ccby |
| dressupdoc_sandals1 | dressupdoc (MakeHuman community) | CC-BY | shoes02_ccby |
| elvs_braided_rows | elvs (MakeHuman community) | CC-BY | hair02_ccby |
| elvs_crude_t-shirt_male | elvs (MakeHuman community) | CC0 | shirts01_cc0 |
| elvs_gored_midi_skirt | elvs (MakeHuman community) | CC-BY | skirts02_cc-by |
| elvs_grump_hair | elvs (MakeHuman community) | CC-BY | hair02_ccby |
| elvs_hazel_hair | elvs (MakeHuman community) | CC-BY | hair02_ccby |
| elvs_hooded_sweat_jacket1 | elvs (MakeHuman community) | CC-BY | shirts02_ccby |
| elvs_jeans_bootcut | elvs (MakeHuman community) | CC-BY | pants02_ccby |
| elvs_jeans_straight_leg | elvs (MakeHuman community) | CC-BY | pants02_ccby |
| elvs_ladies_sunglass1 | elvs (MakeHuman community) | CC-BY | glasses02_ccby |
| elvs_lara_tank1 | elvs (MakeHuman community) | CC-BY | shirts03_ccby |
| elvs_male_flat_cap1 | elvs (MakeHuman community) | CC-BY | hats03_cc-by |
| elvs_male_flip_flop_sandals1 | elvs (MakeHuman community) | CC-BY | shoes02_ccby |
| elvs_male_muscle_shirt1 | elvs (MakeHuman community) | CC-BY | shirts03_ccby |
| elvs_male_shirt_untucked_bd1 | elvs (MakeHuman community) | CC-BY | shirts02_ccby |
| elvs_male_swim_shorts1 | elvs (MakeHuman community) | CC-BY | pants03_ccby |
| elvs_male_tankshirt1 | elvs (MakeHuman community) | CC-BY | shirts03_ccby |
| elvs_male_trilby_hat | elvs (MakeHuman community) | CC-BY | hats03_cc-by |
| elvs_male_trouser | elvs (MakeHuman community) | CC-BY | pants02_ccby |
| elvs_male_trouser_short_1 | elvs (MakeHuman community) | CC-BY | pants03_ccby |
| elvs_micky_afro | elvs (MakeHuman community) | CC-BY | hair02_ccby |
| elvs_pencil_skirt | elvs (MakeHuman community) | CC-BY | skirts02_cc-by |
| elvs_pleated_plaid_mini_skirt | elvs (MakeHuman community) | CC-BY | skirts02_cc-by |
| elvs_slouchy_beanie1 | elvs (MakeHuman community) | CC-BY | hats03_cc-by |
| elvs_wavy_bob | elvs (MakeHuman community) | CC-BY | hair02_ccby |
| ews_striped_shirt | ews (MakeHuman community) | CC-BY | shirts02_ccby |
| eyebrow001 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| eyebrow006 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| eyelashes01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| fedora01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| female_elegantsuit01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| female_sportsuit01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| frankyaye_glasses_library_male | frankyaye (MakeHuman community) | CC0 | glasses01_cc0 |
| joepal_crude_t-shirt_female | joepal (MakeHuman community) | CC0 | shirts01_cc0 |
| kwnet_at_optical_glasses | kwnet (MakeHuman community) | CC0 | glasses01_cc0 |
| long01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| low-poly | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| male_casualsuit02 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| male_casualsuit03 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| male_casualsuit05 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| male_elegantsuit01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| mindfront_cardigan_long_open_front | mindfront (MakeHuman community) | CC-BY | shirts02_ccby |
| mindfront_female_trousers_1 | mindfront (MakeHuman community) | CC-BY | pants02_ccby |
| mindfront_fishing_hat_01 | mindfront (MakeHuman community) | CC-BY | hats03_cc-by |
| mindfront_knitted_hat_01 | mindfront (MakeHuman community) | CC-BY | hats03_cc-by |
| mindfront_knitted_sweater_01 | mindfront (MakeHuman community) | CC-BY | shirts02_ccby |
| mindfront_male_trousers_1 | mindfront (MakeHuman community) | CC-BY | pants02_ccby |
| mindfront_patrol_cap | mindfront (MakeHuman community) | CC-BY | hats03_cc-by |
| mindfront_shoes_biker_boots_female | mindfront (MakeHuman community) | CC-BY | shoes03_ccby |
| mindfront_shoes_biker_boots_male | mindfront (MakeHuman community) | CC-BY | shoes03_ccby |
| mindfront_shoes_monk_strap_male | mindfront (MakeHuman community) | CC-BY | shoes02_ccby |
| mindfront_shoes_oxford_male | mindfront (MakeHuman community) | CC-BY | shoes02_ccby |
| mindfront_tank_top_01 | mindfront (MakeHuman community) | CC-BY | shirts03_ccby |
| namuhekam_male_polo_shirt | namuhekam (MakeHuman community) | CC0 | shirts01_cc0 |
| ponytail01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| punkduck_black_mini_skirt | punkduck (MakeHuman community) | CC-BY | skirts02_cc-by |
| punkduck_comfortable_sneakers | punkduck (MakeHuman community) | CC-BY | shoes02_ccby |
| punkduck_female_knee_boots | punkduck (MakeHuman community) | CC-BY | shoes03_ccby |
| punkduck_female_short_jeans | punkduck (MakeHuman community) | CC-BY | pants03_ccby |
| punkduck_female_tight_jeans | punkduck (MakeHuman community) | CC-BY | pants02_ccby |
| punkduck_glasses_modern_form | punkduck (MakeHuman community) | CC-BY | glasses02_ccby |
| punkduck_high_neck_crop_top | punkduck (MakeHuman community) | CC-BY | shirts03_ccby |
| punkduck_jeans_skirt | punkduck (MakeHuman community) | CC-BY | skirts02_cc-by |
| punkduck_lace_up_blouse | punkduck (MakeHuman community) | CC-BY | shirts02_ccby |
| punkduck_male_classic_jeans | punkduck (MakeHuman community) | CC-BY | pants02_ccby |
| punkduck_off-shoulder_long-sleeve_top | punkduck (MakeHuman community) | CC-BY | shirts02_ccby |
| punkduck_retro_top | punkduck (MakeHuman community) | CC-BY | shirts03_ccby |
| punkduck_running_shoes_01 | punkduck (MakeHuman community) | CC-BY | shoes02_ccby |
| punkduck_sleeveless_crop_top | punkduck (MakeHuman community) | CC-BY | shirts03_ccby |
| punkduck_spaghetti_strap_tank_top | punkduck (MakeHuman community) | CC-BY | shirts03_ccby |
| punkduck_sport-sunglasses | punkduck (MakeHuman community) | CC-BY | glasses02_ccby |
| punkduck_sun_visor_sports_visor | punkduck (MakeHuman community) | CC-BY | hats03_cc-by |
| punkduck_tennis_shoes | punkduck (MakeHuman community) | CC-BY | shoes02_ccby |
| punkduck_tube_top | punkduck (MakeHuman community) | CC-BY | shirts03_ccby |
| punkduck_v_neck_top | punkduck (MakeHuman community) | CC-BY | shirts03_ccby |
| rehmanpolanski_hair_bun_brown | rehmanpolanski (MakeHuman community) | CC0 | hair01_cc0 |
| scsouza_mini_denin_skirt | scsouza (MakeHuman community) | CC-BY | skirts02_cc-by |
| shoes01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| shoes04 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| shoes05 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| shoes06 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| short01 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| short02 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| short03 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| short04 | MakeHuman team | CC0 | makehuman_system_assets_cc0 |
| toigo_ankle_boots_female | toigo (MakeHuman community) | CC0 | shoes01_cc0 |
| toigo_ankle_boots_male | toigo (MakeHuman community) | CC0 | shoes01_cc0 |
| toigo_basic_tucked_t-shirt | toigo (MakeHuman community) | CC0 | shirts01_cc0 |
| toigo_blunt_bob | toigo (MakeHuman community) | CC0 | hair01_cc0 |
| toigo_camisole_top | toigo (MakeHuman community) | CC0 | shirts01_cc0 |
| toigo_curled_under_bob | toigo (MakeHuman community) | CC0 | hair01_cc0 |
| toigo_female_suit | toigo (MakeHuman community) | CC0 | suits01_cc0 |
| toigo_female_suit_2 | toigo (MakeHuman community) | CC0 | suits01_cc0 |
| toigo_fisherman_sweater | toigo (MakeHuman community) | CC0 | shirts01_cc0 |
| toigo_gloves_short | toigo (MakeHuman community) | CC0 | gloves01_cc0 |
| toigo_keyhole_tank_top | toigo (MakeHuman community) | CC0 | shirts01_cc0 |
| toigo_male_suit_3 | toigo (MakeHuman community) | CC0 | suits01_cc0 |
| toigo_round_glasses_leopard | toigo (MakeHuman community) | CC0 | glasses01_cc0 |
| toigo_stiletto_booties | toigo (MakeHuman community) | CC0 | shoes01_cc0 |
| toigo_suit_with_dinner_jacket | toigo (MakeHuman community) | CC0 | suits01_cc0 |

Authors are the handles in each community asset's name; system assets are the MakeHuman team's.

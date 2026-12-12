# Media rights audit

Generated 2026-12-12 14:20 by `scripts/audit_media.py` from the files on disk and `data/media.json`. Do not edit by hand.

## Summary

| Check | Result |
|---|---|
| Media files on disk (`images/`, `wallpapers/`) | 3840 |
| Records in `data/media.json` | 3840 |
| Files with no record | 0 |
| Records with no file | 0 |
| Groups of identical files | 8 |
| Files not used anywhere | 142 |
| Records missing source, licence, creator or description | 0 |
| Records with no retrieval date | 21 |

## Distribution decision

The decision is derived from each record's `rights_status`. Nothing here is legal advice, and no permission has been requested or granted.

| Decision | Files | Meaning |
|---|---|---|
| approved_for_distribution | 41 | Cleared to ship in a public package |
| local_personal_use_only | 3762 | Copyright Rockstar Games; fine on the owner's own machine, not cleared to redistribute |
| unknown | 37 | Origin or rights not established |
| rejected | 0 | Must not be used |

**No file is cleared for public distribution.** A public installer built today would have to leave out every picture and video.

## What kind of picture each record is

| Kind | Records |
|---|---|
| evidence_frame | 23 |
| official_illustration | 142 |
| owner_supplied_unverified | 238 |
| third_party_screenshot | 3423 |
| unrecorded_source | 14 |

`evidence_frame`: a frame of Rockstar's official video, used as evidence in the manual or as an entry picture. `official_illustration`: a Rockstar screenshot or artwork taken from one of Rockstar's own sites or accounts. `third_party_screenshot`: game imagery taken from another site (a wiki, a database or a news site), even when that site credits Rockstar; it is not counted as official. `owner_supplied_unverified`: supplied by the app owner, or cut from such a file; where it first came from is not recorded. `unrecorded_source`: no web address in the recorded source.

## Files with no record

None.

## Records with no file

None.

## Identical files

- `images/collectibles/stunt-jump-ocean-beach-mvp-park-north.jpg` = `images/collectibles/stunt-jump-ocean-beach-mvp-park-south.jpg`
- `images/ui/hud/map-ambrosia-raceway.png` = `images/ui/hud/map-gellhorn-raceway.png` = `images/ui/hud/map-hamlet-boone-speedway.png` = `images/ui/hud/map-racing-introduction.png`
- `images/ui/hud/map-book-swap.png` = `images/ui/hud/map-magazine.png`
- `images/ui/hud/map-curiosity.png` = `images/ui/hud/map-landmark.png` = `images/ui/hud/map-sculpture.png`
- `images/ui/hud/map-golf-course.png` = `images/ui/hud/map-mini-golf-course.png`
- `images/wardrobe/game-dface-t-shirt.webp` = `images/wardrobe/store-d-face-t-shirt.webp`
- `images/wardrobe/game-hawaiian-shirt-black-gray-floral-black.webp` = `images/wardrobe/game-hawaiian-shirt-teal-palms-teal.webp`
- `images/wardrobe/game-slim-fit-long-sleeve-shirt-baby-blue-pinstripe-light-blue.webp` = `images/wardrobe/game-slim-fit-long-sleeve-shirt-black-black.webp`

## Files not used anywhere

On disk and recorded, but no entry, manual page or interface file points at them.

- `images/artwork/hotel-promenade-man.webp`
- `images/artwork/seaplane-dock-man.webp`
- `images/artwork/vi-logo-reveal-discord-1024.png`
- `images/artwork/vi-logo-reveal.jpg`
- `images/editions/classic-car-collection-05.jpg`
- `images/editions/goodtime-gear-01.jpg`
- `images/editions/grotti-cheetah-95-interior.jpg`
- `images/editions/grotti-cheetah-95-rear.jpg`
- `images/editions/hawk-and-little-morgan-revolvers-01.jpg`
- `images/editions/rideout-customs-01.jpg`
- `images/editions/saras-salon-01.jpg`
- `images/editions/saras-salon-02.jpg`
- `images/editions/standard-edition-cover.jpg`
- `images/editions/ultimate-edition-cover.jpg`
- `images/editions/vice-city-style-01.jpg`
- `images/editions/vice-city-style-02.jpg`
- `images/editions/vice-city-style-03.jpg`
- `images/editions/vice-city-style-04.jpg`
- `images/editions/vice-city-style-05.jpg`
- `images/editions/vintage-looks-01.jpg`
- `images/editions/vintage-looks-02.jpg`
- `images/editions/vintage-looks-03.jpg`
- `images/editions/vintage-looks-04.jpg`
- `images/editions/vintage-looks-05.jpg`
- `images/editions/vintage-vice-city-pack-01.jpg`
- `images/loading/bank-job.jpg`
- `images/loading/biker-standoff.jpg`
- `images/loading/boat-day.jpg`
- `images/loading/canal-police-raid.jpg`
- `images/loading/car-meet.jpg`
- `images/loading/dawn-of-the-heist.jpg`
- `images/loading/gas-station.jpg`
- `images/loading/hilltop-sunset.jpg`
- `images/loading/hot-pursuit.jpg`
- `images/loading/motorbike-chase.jpg`
- `images/loading/muscle-car-couple.jpg`
- `images/loading/night-drive.jpg`
- `images/loading/ocean-view.jpg`
- `images/loading/pier-showdown.jpg`
- `images/loading/the-duffel.jpg`
- `images/manual/footage/circuit-race-1742.jpg`
- `images/map-icons/meditation.svg`
- `images/map/walker-lucia.png`
- `images/ui/challenges/combat-1.webp`
- `images/ui/challenges/combat-10.webp`
- `images/ui/challenges/combat-2.webp`
- `images/ui/challenges/combat-3.webp`
- `images/ui/challenges/combat-4.webp`
- `images/ui/challenges/combat-5.webp`
- `images/ui/challenges/combat-6.webp`
- `images/ui/challenges/combat-7.webp`
- `images/ui/challenges/combat-8.webp`
- `images/ui/challenges/combat-9.webp`
- `images/ui/challenges/criminal-1.webp`
- `images/ui/challenges/criminal-10.webp`
- `images/ui/challenges/criminal-2.webp`
- `images/ui/challenges/criminal-3.webp`
- `images/ui/challenges/criminal-4.webp`
- `images/ui/challenges/criminal-5.webp`
- `images/ui/challenges/criminal-6.webp`
- `images/ui/challenges/criminal-7.webp`
- `images/ui/challenges/criminal-8.webp`
- `images/ui/challenges/criminal-9.webp`
- `images/ui/challenges/exploration-1.webp`
- `images/ui/challenges/exploration-10.webp`
- `images/ui/challenges/exploration-2.webp`
- `images/ui/challenges/exploration-3.webp`
- `images/ui/challenges/exploration-4.webp`
- `images/ui/challenges/exploration-5.webp`
- `images/ui/challenges/exploration-6.webp`
- `images/ui/challenges/exploration-7.webp`
- `images/ui/challenges/exploration-8.webp`
- `images/ui/challenges/exploration-9.webp`
- `images/ui/challenges/fitness-1.webp`
- `images/ui/challenges/fitness-10.webp`
- `images/ui/challenges/fitness-2.webp`
- `images/ui/challenges/fitness-3.webp`
- `images/ui/challenges/fitness-4.webp`
- `images/ui/challenges/fitness-5.webp`
- `images/ui/challenges/fitness-6.webp`
- `images/ui/challenges/fitness-7.webp`
- `images/ui/challenges/fitness-8.webp`
- `images/ui/challenges/fitness-9.webp`
- `images/ui/challenges/shopping-1.webp`
- `images/ui/challenges/shopping-10.webp`
- `images/ui/challenges/shopping-2.webp`
- `images/ui/challenges/shopping-3.webp`
- `images/ui/challenges/shopping-4.webp`
- `images/ui/challenges/shopping-5.webp`
- `images/ui/challenges/shopping-6.webp`
- `images/ui/challenges/shopping-7.webp`
- `images/ui/challenges/shopping-8.webp`
- `images/ui/challenges/shopping-9.webp`
- `images/ui/challenges/sports-1.webp`
- `images/ui/challenges/sports-10.webp`
- `images/ui/challenges/sports-2.webp`
- `images/ui/challenges/sports-3.webp`
- `images/ui/challenges/sports-4.webp`
- `images/ui/challenges/sports-5.webp`
- `images/ui/challenges/sports-6.webp`
- `images/ui/challenges/sports-7.webp`
- `images/ui/challenges/sports-8.webp`
- `images/ui/challenges/sports-9.webp`
- `images/ui/challenges/survival-1.webp`
- `images/ui/challenges/survival-10.webp`
- `images/ui/challenges/survival-2.webp`
- `images/ui/challenges/survival-3.webp`
- `images/ui/challenges/survival-4.webp`
- `images/ui/challenges/survival-5.webp`
- `images/ui/challenges/survival-6.webp`
- `images/ui/challenges/survival-7.webp`
- `images/ui/challenges/survival-8.webp`
- `images/ui/challenges/survival-9.webp`
- `images/ui/challenges/vehicle-1.webp`
- `images/ui/challenges/vehicle-10.webp`
- `images/ui/challenges/vehicle-2.webp`
- `images/ui/challenges/vehicle-3.webp`
- `images/ui/challenges/vehicle-4.webp`
- `images/ui/challenges/vehicle-5.webp`
- `images/ui/challenges/vehicle-6.webp`
- `images/ui/challenges/vehicle-7.webp`
- `images/ui/challenges/vehicle-8.webp`
- `images/ui/challenges/vehicle-9.webp`
- `images/ui/controller-xbox.webp`
- `images/ui/trophies/ps-bronze.svg`
- `images/ui/trophies/ps-gold.svg`
- `images/ui/trophies/ps-platinum.svg`
- `images/ui/trophies/ps-silver.svg`
- `images/ui/trophies/xbox-achievement.svg`
- `images/ui/trophies/xbox-mythic.svg`
- `images/vehicles/67-transgressor.jpg`
- `images/vehicles/benefactor-shafter-s.jpg`
- `images/vehicles/benefactor-shafter-v12.jpg`
- `images/vehicles/declasse-walton-l35.jpg`
- `images/vehicles/western-zombie-chopper.jpg`
- `images/web/gamespot-all-gta-6-cheats-and-how-to-unlock-them-gamespot.jpg`
- `images/web/gamesradar-all-gta-6-cheats-and-how-to-unlock-them-for-ps5-and-xbox-gam.jpg`
- `images/web/gtabase-gta-6-cars-vehicles-database-full-list-stats.jpg`
- `images/web/ign-weapons-list-gta-6-guide-ign.jpg`
- `images/web/playday-every-aircraft-in-gta-6-dayone.jpg`
- `images/web/playday-every-watercraft-in-gta-6-dayone.jpg`
- `images/web/powerpyx-pilot-pete.jpg`

## Records with no retrieval date

- `images/artwork/dawn-of-the-heist.jpg`
- `images/artwork/muscle-car-pastel-palms.jpg`
- `images/artwork/pier-showdown.jpg`
- `images/artwork/pink-neon-logo.jpg`
- `images/artwork/vi-logo-reveal-discord-1024.png`
- `images/artwork/vi-logo-reveal.jpg`
- `images/artwork/vice-city-sunset.jpg`
- `images/community/server-icon.png`
- `images/gta6.png`
- `wallpapers/gta-6-dawn-of-the-heist.mp4`
- `wallpapers/gta-vi-couple-on-muscle-car-pastel-palms.mp4`
- `wallpapers/gta-vi-pier-showdown-jason-lucia.mp4`
- `wallpapers/gta-vi-pink-neon-logo-reflection.mp4`
- `wallpapers/gta6splashscreen.mp4`
- `wallpapers/jason-and-lucia-vice-city-sunset-gta-vi.mp4`
- `wallpapers/posters/gta-6-dawn-of-the-heist.jpg`
- `wallpapers/posters/gta-vi-couple-on-muscle-car-pastel-palms.jpg`
- `wallpapers/posters/gta-vi-pier-showdown-jason-lucia.jpg`
- `wallpapers/posters/gta-vi-pink-neon-logo-reflection.jpg`
- `wallpapers/posters/gta6splashscreen.jpg`
- `wallpapers/posters/jason-and-lucia-vice-city-sunset-gta-vi.jpg`

## Owner decisions still needed

1. Is the app for private use only, or will it be distributed? Private use is the lower-risk case; keep this register either way.
2. For distribution: ask Rockstar Games for permission, or ship a package without the media.
3. Where did the wallpapers and the logo (`unknown`) come from? Without that they cannot be cleared.

Per-file hashes, sources and decisions: `media-hashes.csv`.

# Changelog

Every version is on the [releases page](https://github.com/xpbeats00-sudo/gta6-hq/releases). Newest first.

## 0.4.2 (22 December 2026)

The app catches up with December: news, patches and the online game, through December 22.

- **The map: 10,603 pins, up from 6,629, placed precisely.** Pins now sit in the game's coordinates, from Open GTA 6 Map (CC BY 4.0). 827 older pins that were off by about 2% of the map's width moved onto their place; your Found marks and favourites carry over. 3,974 places are new.
- **Screenshots on pin cards:** 8,576 pins have one. It is fetched the first time you open the pin and then kept, so the app does not get bigger.
- **A tidier map:** no sideways scrollbar in the side panel, the legend only shows while it applies, and pins on the very same spot fan out so each can be pressed.
- **The December 8 update (01.003.001):** what it fixes, what it changed without saying so, and what players still report broken. The three missions it fixes (Fully Catered, Power Play, The Cartel Heist) say so on their pages.
- **The stash bag glitch is marked as patched** (December 8), with the new glitches players have found since, none of them patched yet.
- **22 new news entries**, among them Game of the Year and seven more wins at The Game Awards, the biggest US game launch on record (Circana), the BAFTA longlist, bans in Iraq and Iran, Take-Two's takedowns of unofficial PC ports, Justice's score album, and why there is no holiday event or snow in GTA VI.
- **GTA Online:** Kotaku's report that the online game may not arrive until summer 2027 or later, and two leaks, one of them disputed by a dataminer. Still nothing official.
- **Guides caught up with the two updates:** the Field Manual's saving and "if a mission breaks" pages, and the autosave, weather and Andrew Node's Thrax pages.
- **New finds, each with its steps and sources:** the weapons warehouse in Bluegrass, clearing a store with the manure spreader, how to get Nancy's Crawler (garage code 6156), the hidden unlock at Electric Fang, the hidden message on CircoLoco Records Radio, and a kissing trick for losing the police (one source so far).
- **More news:** the album topping the Billboard 200, Xbox suspending players by mistake over an achievement name, GTA VI on Samsung TVs, the PlayStation Store chart, and a tattoo changed after the update.
- **Under the hood:** the GitHub Actions the builds use are brought up to date, and so are the Rust libraries, except one held back because its new version needs extra tools to build on Windows.

## 0.4.1 (15 December 2026)

A Windows fix for the setup program. Nothing else in the app changes.

- **The setup now says what it is.** `GTA6HQ-0.4.1-Setup.exe` carries its file details (GTA 6 HQ, its version and its publisher, shown under Properties > Details and on Windows' prompts) and a manifest saying it runs as you, with no administrator rights. 0.4.0's setup carried none of these, so Windows showed it as an unnamed program, which SmartScreen and antivirus programs are more wary of.
- **Every release is checked before it is published:** file details, the manifest, a Microsoft Defender scan and the signature (`scripts/check_windows_release.py`). 0.4.0's files were checked too: Defender finds no threats in them.
- The app is still not code-signed, so SmartScreen can still say "Windows protected your PC" for a new version: choose **More info**, then **Run anyway**.

## 0.4.0 (3 December 2026)

A Library to choose between Story Mode and GTA Online, and a GTA Online section getting ready for the online game.

- **Library:** a new screen with two games to pick from. **Story Mode** is everything the app had: the game that is out. **GTA Online** gathers what is known about the online game before it arrives. The app remembers your choice, and the top of the sidebar always shows which game is open and takes you back to the Library.
- **GTA Online:** while it is chosen, the sidebar shows Online's pages, and Home leads to the GTA Online page. It has 22 entries, each with its sources, kept apart by how well they are sourced:
  - **What Rockstar has said:** GTA VI launched as a single-player game with no online mode yet, the FiveM team joined Rockstar, Take-Two says GTA Online for GTA V will keep being supported and that online timing is Rockstar's call, and GTA+ now has story mode perks.
  - **What's been reported:** Bloomberg expects the online game in 2027, the Twitch CEO's comments, court papers mentioning 32-player playtests, and more.
  - **Theories and leaks:** the Xbox file split, multiplayer labels in the preload files, a leaked "2/32" player counter, and the fake release dates going around. A theory never shows as confirmed, however many sites repeat it.
- **A GTA Online logo** in the style of the app's GTA VI logo.
- The new labels are translated into all ten languages.

## 0.3.9 (3 December 2026)

The patch in full, and the news from November 30 to December 3.

- **Title Update 930.087.001** now has its version numbers (1.0.3.0 on Xbox, 01.003.000 on PS5), the 117 fixes counted by group, and the fixes the first entry had not named.
- **What the patch notes leave out:** Threaten now works at once in robberies, and the Photo Studio zooms closer (both reported by players).
- **Still broken after the patch:** the stash bag money glitch, Raul's missing Chapter 4 call, and other problems players are still reporting.
- **New Intel:** the UK union recognition vote (75.3% against), the report of a "sideways expansion", an estimate of what the licensed radio music cost, the holiday radio ads, and the boxed launch-week charts in the UK and Japan. Each is labelled official, corroborated or community.

## 0.3.8 (3 December 2026)

New art across the app and the setup program, an Outfits page, weapon grades and console trophy icons.

- **New art:** 17 clean 1080p loading screens made from Rockstar's artwork, including a police chase lit red and blue. They fill the page banners, the Entry start-up screen and a new **Loading screens** group in Media. On the Entry screen the picture now stays lined up across the gaps between panels.
- **Setup plays a short film** while it installs: camera moves over the art, the canal raid and pier clips, the police chase with its lights flashing, and a few title cards, with the progress in the letterbox bar. The pictures drift behind the page before you press Install.
- **Uninstalling** shows a "Leaving Leonida?" screen instead of Windows' plain box, and says your progress and settings are kept.
- **Outfits:** a new page under Guides and gear with the 22 clothing and shoe stores grouped by what they sell, the salons, barbers and tattoo studios, Jason's and Lucia's magazine styles and tattoos, and a link to GTA 6 Fits for outfits other players share.
- **Weapon grades:** each weapon in the Weapon Locker shows a grade from S to D, the average of its four stat bars, and you can sort by it. The Discord assistant can rank them too.
- **Trophy Guides** show the console's icons: PlayStation cups in platinum, gold, silver and bronze, or Xbox achievement badges with the Mythic badge in place of the Platinum and Gamerscore on the tags. A PlayStation / Xbox switch on the page follows your Controls choice.
- **Home:** Next up cards (your next collectible, challenge and stranger, a click away) and a What's new strip with the three newest Intel items.
- **Characters:** the rest of the credited main cast, twelve new entries with their actors, the voice actors for eight more, and pictures for Manuel, Raina, Frankie Delight, Lorena and Kent Paul.
- **Encyclopedia:** a Credits entry, team by team, and an entry on GTA 6 Fits.
- The new labels are translated into all ten languages.

## 0.3.7 (30 November 2026)

Real controller pictures, nearly a hundred more of the game's icons, and Rockstar's second patch.

- **Controls** show pictures of a real Xbox Series controller and a DualSense instead of our drawings, with every label pointing at its button. A wider label column keeps most actions on one line.
- **Icons Explained** grows from 81 to 179 of the game's icons: oxygen, the wanted "recognized" icons, electric charge, nine phone apps, the map index and a full map legend.
- **Map pins:** Meditation Spots and Kitty Litter Labs use the game's own icons, and pawn shops, mini golf and 919 get pins of their own.
- **Pictures open full screen** when you click a step picture in Trophy Guides and missions.
- **The sidebar folds:** click Browse, Track or Guides to fold that group away. The app remembers it.
- **Home banners** keep faces in frame on wide windows, and two new videos join the rotation: the Delights cabaret and the Vice City skyline at night.
- **More pictures:** Kelly County, Lummox County and Lake Leonida (Rockstar's own screenshots), and the emblems of eight factions that had no artwork.
- **Title Update 930.087.001:** a news entry on Rockstar's November 30 patch, and notes on the stunts, autosave, BuckMe, Fully Catered, It's A Date! and Xbox frame-rate entries it fixes.
- The new labels are translated into all ten languages.

## 0.3.6 (30 November 2026)

The app in eleven languages, and the game's Challenges screen.

- **Eleven languages.** Menus, buttons and messages now come in Chinese (Simplified), Hindi, Spanish, Arabic, French, Bengali, Portuguese (Brazil), Indonesian, Urdu and Russian as well as English. The app follows your computer's language; **Settings → Language** picks another. Arabic and Urdu read right to left. Encyclopedia entries, guides and the Field Manual stay in English. The translations are machine-assisted: corrections from speakers are welcome.
- **Language and start-up on first opening.** The first box now asks for your language (it changes as soon as you pick one) and which intro plays at start-up, with the spoiler question. If you have used the app before, you see it once.
- **Challenges.** A new Progress / Challenges screen laid out like the game's: eight tabs of ten challenges, each with the game's own icon and what it asks for, and a Completed tick that is saved for you. The Progress page counts them too (50 earn One Last Thing, 70 count for 100%).
- **Character pictures** in the Encyclopedia's preview now show whole faces.
- **The Garage** has the Crosstown Garage artwork behind it.

## 0.3.5 (28 November 2026)

A small fix, and a build that passes on Windows, macOS and Linux.

- **The start-up screen no longer throws an error** when it has already been taken away before it starts. Nothing you would have seen in normal use; it showed up in the automated checks.
- **The automated checks on GitHub pass on all three systems again.** Four of them failed on slow machines because they read the page too early; each now waits for what it checks.

## 0.3.4 (28 November 2026)

Easter eggs about the old Vice City games, and about aliens.

- **Eleven new easter-egg entries** in the Encyclopedia under Gameplay, each linked to its pins on the map. Old Vice City: the old man at the vineyard (a possible Tommy Vercetti), the Tommy Vercetti garden gnome, the Scarface scene in Ocean Beach, and a piano and a keyboard that play the themes of Vice City and GTA IV. Aliens: the alien building and its light puzzle, the spaceship over the Spaceship House, a van lifted by a UFO, Bud the alien hunter, the alien conspiracy ranter, and the UFO believers on the roadside.
- These come from the notes members wrote on GTABase's map, and each entry says so: no guide has confirmed them yet.
- **Pictures for five of them**: the alien building, the Spaceship House, the piano room, the Scarface street and Bud. The other six have no picture yet.
- The pins of the Vice City portal, the UFO abduction and the Ocean View Hotel now open their entries.

## 0.3.3 (28 November 2026)

**Update now** works again.

- **Updating from inside the app was broken, and is fixed.** The app would not download a setup program larger than 400 MiB, a limit set when the setup was 56 MB. The setup passed it at version 0.2.50, and from then on **Update now** stopped at 400 MiB and said "The download was interrupted". The limit is now 2 GiB.
- **Getting this version:** a copy from 0.2.50 to 0.3.2 still has the old limit and cannot fetch this update by itself. Download `GTA6HQ-0.3.3-Setup.exe` from the release page and run it once; your progress and settings are kept. From 0.3.3 on, **Update now** does the rest.
- If a setup is ever too large again, the app says so at once and points to the release page, and the packaging script refuses to build a setup that comes near the limit.

## 0.3.2 (28 November 2026)

More pictures where there were none, and a tidier project underneath.

- **Every map card has a picture at the top.** Eleven gang operations have their own in-game picture. A card with none of its own shows the nearest in-game picture on the map and says that is what it is.
- **Character pictures:** new pictures for Pilot Pete, Kyle, Valentina and Rafa, and first pictures for Alvan West, Dr. Merle and Freddie.
- **Sharper cards:** the Andre Stevenson and Bryson Powers cards were crops of a small menu tile and are now full fronts.
- **Under the hood:** the encyclopedia's files are named for what they hold (117 files became 75), the interface's main script and the validator are each split by subject, and the docs, scripts and pictures folders each have an index. Nothing in the app reads differently for it: the data it serves is the same, in the same order.
- **Portable copies:** unzip this version into a new folder, not over an old one. Files were renamed, and an old folder would keep the old ones beside the new.

## 0.3.1 (28 November 2026)

A new collaborator, far more to find on the map, and a 100% Checklist that shows how far along you are.

- **A new collaborator, The GTA Wiki:** the app introduces it once when it opens, with a link. The GTA Wiki is a directory of sourced Grand Theft Auto facts for people and for AI assistants.
- **Discord Rich Presence:** the status now carries a party, "1 of 2" for Jason and Lucia, and a **Download** button that other people see on your profile. Both can be changed or removed in `data/discord.json`.
- **100% Checklist bars:** each bar is red for its first quarter, yellow to the half and green beyond, and counts up one percent at a time to where you are, with the number beside it.
- **Cocaine Flamingos:** 113 spots (at least 115 flamingos) to tick in the Collectible Tracker, each on the map. The tracker listed three before, so the checklist's flamingo line could not be counted.
- **Stunts on the map:** 383 of the 396 stunts in the tracker now open on the map, past the 300 the checklist asks for.
- **Stunt pictures:** 393 stunts show an in-game view of the spot (from IGN's guides) in place of a map.
- **Strangers and Freaks:** 22 missions the app lacked are added from GTABase's list, among them Randy's, Papa Audacity's last two, Dodos Rising and Jose Bermudez. 44 of the 67 stranger missions have a start pin on the map, and the Strangers and Freaks screen shows where each starts.
- **Fixes:** an entry page had two main headings, and the window title read "Encyclopedia / Weapons" instead of the entry's name.

## 0.3.0 (28 November 2026)

A redesigned app: a sidebar, a new look for every page, and guides that read step by step.

- **A new layout:** a grouped sidebar down the left replaces the top bar's five links and More menu, with the search in the title bar (Ctrl K or / from anywhere). The sidebar folds to icons, and shows a fade and an arrow when it has more rows than the window.
- **A new look:** one set of colours, corners, buttons, cards and fields across every page, a charcoal default theme, and a picture banner at the top of the main pages.
- **A new entry screen:** the app opens on its own Grand Theft Auto style screen of cut picture panels. The classic and official intros are still in Settings.
- **The Encyclopedia as a game menu:** categories, lists and entries use the purple list-and-detail look of Progress and Trophies, with type tabs, a filter, and Enter and Esc that work.
- **Mission guides, step by step:** 169 of 186 story, optional and stranger missions show the Field Manual's walkthrough as numbered steps, in the mission list, on each mission page and on a rebuilt Strangers and Freaks screen.
- **One screen per kind of thing:** Characters, Locations and Vehicles each have one browsing page, Weapons opens the Weapon Locker and Trophies opens Trophy Guides. Old addresses redirect. Strangers and Freaks, Properties and Icons Explained have sidebar rows.
- **Long pages load in parts:** Media shows 60 pictures at a time (it drew 2,629 at once), Intel shows 12 news items at a time, and Locations has a tab per county.
- **Artwork rain:** the side columns are lanes of small artwork tiles falling slowly behind the page, and the footer is the app's wide logo banner.
- **Real places on map pictures:** 56 of the 67 entries whose map picture had an approximate pin now show their real spot, and 42 locations with no picture show the map with their region ringed.
- **Plan a run follows the roads:** the route planner draws each leg along the roads on a finer grid instead of cutting across land and water.
- **The pause menu works from the keyboard:** Esc or Backspace goes back and Enter selects, wherever the focus is, and the real GTA VI logo turns in its corner.
- **New pictures:** the owner's own captures lead Vehicles (a showroom) and Weapons (a gun store floor).
- **A new glitch guide:** the stash bag duplication glitch, with step-by-step pictures, under Gameplay.
- **Fixes:** the pause menu's Help, Questions link opened a missing page; the Controls screen was titled Settings; Motion: Off now stops every animation the redesign added; the entry screen no longer flashes black between pictures.

## 0.2.51 (27 November 2026)

- **More menu names at every window size:** when the window was not full screen, the More menu showed only its pictures, because the top bar's icon-only rule hid the menu's link names too. They now always show.
- **Wallpaper section headings on GitHub:** each README heading is a strip of one of the app's wallpaper scenes, two frames fading into each other, with a light running round its glowing border (the hero and footer have it too).
- **A new GitHub page:** the README opens on a live banner: six of the app's wallpaper scenes crossfading behind a chrome GTA 6 HQ wordmark and a neon "Welcome to Vice City", with a caption and progress bar for each scene. It also gains neon download, browser, Discord and Mac and Linux buttons, a scrolling strip of what is inside, numbered neon section headings and a Vice City night footer (`scripts/make_readme_banners.py`, `scripts/make_readme_svg.py`).
- **Sharp card-set covers:** all 18 covers on the Card Collections screen are twice the size (560 × 810, from Fextralife, no watermark), so they are no longer blurry.
- **Strangers and Freaks pictures:** 14 more stranger and side missions have a picture (from GTABase, no watermark), including all five of Andy's, Pilot Pete's deliveries, Spin On This, Maritime Disputes and The Final Flush.
- **Real vehicle stats:** 181 more vehicles have the game's five stat bars (446 in all), plus top speed, 0-60 time and register price, from MetaForge's GTA 6 database. Boats and aircraft get their top speed only; they and the police, taxi and service versions have no published bars.

## 0.2.50 (27 November 2026)

Every collectible card with its real front, the game's menu pictures for vehicles, and clean pictures for the weapons.

- **Every card:** all 480 collectible cards are in, each with its real front. Seven the list was missing are added (Femi-Nemesis and Zaria "RI RI" Luckett in Bronze, Silver and Gold, and the Gold Maleek Rivers), so Ed Comics Universe and Jack of Hearts Dancers show all 36 and Vice City Manatees all 24.
- **Card fronts:** 468 more cards show their real front, every colour variant included, from MetaForge's GTA 6 database; each picture carries a faint MetaForge watermark and is credited to them. Cards named for who is on them now also carry the title printed on the card (Burning Desire, Red White & Boom, Officer XXX, Tusi Taufua, Right vs. Left).
- **Weapon pictures, no watermarks:** 207 of the 210 weapons now have a picture (123 had none). 193 come from GTABase's weapon database, clean, with no watermark: the unique variants on the game's lilac locker wall, the stock guns on a dark background. They replace the old menu crops that showed Japanese menu text and stat bars. Equipment keeps its pictures; only Body Armor and the Arras Bullhead harpoon are still without one.
- **The Duke 1922 variants are spelled right:** Brainwasher, Brian's, Deadringer, Martha's, Money Bag, Monty's, Raul's, Russo's and The Silver are 1922, not 1992 (GTABase has corrected its pages too); the old spelling still finds them.
- **Vehicle pictures from the game's menu:** every vehicle with the game's studio picture (the car alone on the pale menu floor) now shows it as its picture, 594 of the 623 vehicles, and the category pages (Classic Cars, Boats, Airboats and others) show one too. Police, taxi, news and rescue versions with no studio picture of their own show the stock model's, and say so. New studio pictures for the Ocelot Jugular, Benefactor Schutzen, Brute B3000 Excavator (GTABase). The '70 Riata keeps its close-up photo: its only studio picture carries a watermark.
- **Doubled vehicles folded together:** nine pre-launch names (Shafter S and V12, Nightlight Schafer, Hung Carbos RS, Superovolito, '82 Imponte Runner, '67 Transgressor, The Ridgeway, and the Walton L35, whose old GTABase page now opens the Walton '81) are now part of their release entries; old links still open them.
- **Discord assistant:** a map place that shares its name with a spoiler entry stays behind spoiler bars too.
- **Card Collections:** a card with a front shows it in the set's grid whether or not you have found it, with a tick once found; the big card is no longer greyed out.

## 0.2.49 (27 November 2026)

The game's real icons, a picture for nearly every entry, and More laid out like the encyclopedia.

- **Real icons on the map:** every kind of place now has an icon. 15 more of the game's own blips (cocaine flamingos, hidden packages, shipwrecks, underwater finds, strangers, jewelry stores, vehicle dealers, helipads, marinas, airfields, outfit pickups and the clothing shops), and pins in the same shape for police and fire stations, hospitals, towns, Easter eggs, random events, meteorites, watches, SCOOP containers, loot boxes and more.
- **Pictures for entries that had none:**
  - a collectible card shows its set's cover;
  - anything with a known spot shows that spot on Rockstar's map with its blip;
  - a collectible with no spot shows its family's blip, and an activity or business its kind's;
  - a weapon or vehicle variant shows its base model, and a radio station a radio dial in its own colours;
  - 1,198 of 1,215 collectibles, 114 of 123 weapons and every radio station now have one.
- **Collectible Tracker:** each collectible shows its picture, and each family its blip.
- **More, like the encyclopedia:** a More page with picture tiles in groups, the More menu drawn as the same groups with pictures, and a way back to More on every More page.
- **New pages:**
  - **Compare Vehicles:** up to three side by side on the five stat bars, and the best by stat and class;
  - **Strangers and Freaks:** 64 stranger, side and optional missions grouped by who gives them;
  - **Properties:** garages and places to stay, cheapest first, and the safehouses;
  - **Icons Explained:** what 81 HUD, wanted, profile, relationship, vehicle, weapon, phone and map icons mean.
- **Cheats:** the Xbox buttons beside PlayStation's, and the rules up front (after the story only; trophies and saving off while a cheat is on).
- **Duplicate pictures cleaned up:** 88 copies removed; each entry keeps its largest picture, and *The Missing Link* gets its real mission picture.
- **No more doubled vehicles:** the old pre-launch entries for the Taci Ragno (Pegassi Faggio) and Western Zombie Bobber (Zombie Chopper) are folded into the release entries, as are the doubled Benefactor Schutzen and Brute excavator.
- **Old links still work:** a bookmark or link to a merged entry opens the entry it became.
- **Map wording:** the map now says that most pins are placed exactly from GTABase's street map; only the older Gamersky pins are approximate.
- **Discord assistant:** spoiler vehicles' map places stay behind spoiler bars, and each pin's source is named correctly.

## 0.2.48 (27 November 2026)

A map with everything on it, every vehicle with its picture, the game's own menu art, and real controllers.

- **The whole map:** 5,548 more places, so every kind of place GTABase's map lists is on ours:
  - yellow loot boxes, safes, hidden packages, meteorites, SCOOP containers, cocaine flamingos, AHOL street art, luxury watches and every collectible card set;
  - random events, Under the Bridge, stunt jumps, knife flights, Standout vehicles, vehicle and weapon pickups, helipads, hospitals, and fire and police stations;
  - random events and Easter eggs stay hidden as spoilers until you show them.
- **Sharper pins:** the new places sit exactly where they are on the zoomed-in street map.
- **Every vehicle:** 262 more, including all 281 Standout vehicles in their 25 sets, each with the game's menu picture.
- **Garage:**
  - a Class picker for the 20 classes, and a Standout set picker with "Hide standout vehicles";
  - sort by speed or cost, and a Standout badge;
  - each vehicle's real-life inspiration.
- **The game's own menu art:** studio shots for 280 vehicles and 54 weapons, with the game's descriptions, Style, Era and Mod shop specialist, weapon stat bars, and animal facts.
- **Missions:** four sharper pictures, and missable missions and points of no return are marked.
- **Controls:** a real DualSense or Xbox Series controller, with a line from each action to its button.
- **Wide windows:** the side picture columns no longer cover the Card Collections, Garage and other game-style menus.

## 0.2.47 (27 November 2026)

The game's own card art and vehicle pictures, a smarter map, and a fresh build after Windows Security wrongly flagged 0.2.46.

- **Card Collections, like the game's menu:**
  - the real cover of all 18 card sets, in the game's order, with its set names and descriptions;
  - real card faces for 12 cards so far, with the game's own card descriptions;
  - the game's Collections background, a set screen with the card shown large (press R to turn it over), and its Select and Back prompts.
- **Garage:** 97 vehicles show the game's Progress > Vehicles picture, its description, Style, Era and Mod shop specialist.
- **Smarter map:**
  - the closest unfinished objectives become a route, and Optimise reorders the stops by road;
  - a completion-by-region overlay;
  - your own named markers with notes, saved and backed up.
- **Verification panel:** every entry shows its status, confidence, sources, when it was last checked, the evidence and the game version.
- **Progress:** trophies, collections and tools count toward the overall figure, and the backup and Reset progress cover everything you save.
- **GTA 6 HQ on the web** is now the app itself, so the Discord assistant's map links open the same map, encyclopedia and Field Manual.
- **Windows Security:** it flagged 0.2.46's program file as a trojan. This is a guess by its machine-learning check, not known malware, and this version is a fresh build.

## 0.2.46 (26 November 2026)

A map and menus that look like the game's, new research tools for vehicles, weapons, cards, cheats and trophies, and a full picture clean-up.

- **New map panel:** places are grouped like an interactive guide map:
  - an icon strip for jumping between groups, and an eye to show or hide each group;
  - every kind of place with a found count, and a 100% objectives filter;
  - a Hide found switch, and an icon on every pin.
- **New pin card:** a picture across the top, a big Found box, favourite, zoom and route buttons, and previous/next through every place of the same kind.
- **Street View removed.** Its in-game pictures now appear on cards for places that have no picture of their own.
- **Garage and Weapon Locker:**
  - stat bars for 341 vehicles and 194 weapons;
  - side-by-side compare, and your own garage and locker lists;
  - full prices with the BuckMe and cash marks.
- **Card Collections:** the 18 card sets, card by card, ticked in step with the Collectible Tracker.
- **Cheats and Controls:** all 61 cheat codes with D-pad arrows, and a controller diagram for PlayStation or Xbox, Default or Classic.
- **Trophy Guides:** 51 of the 55 trophies with step-by-step guides and a picture for each step.
- **Help:** the Field Manual's topics in the game's Help layout.
- **Pause menu:** press Esc, or the new button in the top bar.
- **Pictures:** every picture was checked for watermarks and quality:
  - 74 pictures replaced or re-cut, and every site watermark gone;
  - sharp new pictures for 43 vehicles, 11 animals, 5 weapons and several missions.

## 0.2.45 (25 November 2026)

Every gang operation on the map, a safe code for every safe, and entry pages that link what they mention.

- **All 40 gang operations on the map:** 19 sites were missing. The map now has the 39 that count for 100%, plus the Ultimate Edition site, and the robbery planner builds a run through all of them. One pin wrongly labelled as the Ultimate Edition site is now the PTT Youngin$ Community Center.
- **Safe codes for every safe:** each safe location shows its community code with sources, or says the site has no code or no safe, or that no guide has reported one yet. The codes are on the Field Manual's Safe Codes page and on each site's page. Codes from a single guide, or where guides disagree, are marked.
- **Linked entry pages:** the first mention of a character, place, business or gang in an entry's text links to its page (unopened spoilers stay plain), and business, place, activity, gameplay, wildlife, collectible, music and faction pages end with "More of this type".
- **News newest first:** Intel and Home now list news by date instead of file order.
- **Tidier pages:** search hides categories with no results, tags that only repeat the name are dropped, and Home's Track and plan tiles and the Progress cards fill their rows.

## 0.2.44 (25 November 2026)

Pick your start-up: the game's own Official start-up joins the Classic intro. Also 49 new pictures, voice actors for the cast, the latest news and checked facts.

- **Official start-up:** the game's own start-up sequence, played whole with its music. The first time the app opens, a box plays the Classic and Official intros side by side so you can choose. Change it any time in Settings → Start-up.
- **49 new pictures:** 22 businesses, 9 places, 5 vehicles, 3 weapons, 8 activities, the shark and the PTT Youngin$, plus a better picture of Belville.
- **Voice actors:** 54 characters now show who plays them, from the official credits.
- **News:** the first patch, the $3.79 billion day-one sales, the PlayStation launch record, the soundtrack's Deluxe Edition, the Metacritic user score, the unofficial PC port takedown, the Xbox frame-rate trick and the Vice City easter egg.
- **New pages:** Freddie, Dr. Merle, The Final Flush, Missing Persons and Alvan West, the Vice City retro easter egg, Kent Paul, and Jason's Key Lento stash (story discoveries are marked as spoilers).
- **Checked facts:** 12 pages corrected against a second source, including Bad Bunny's two credits, Randy and Moses, the full UFO questline, the tower endings, gang safe codes and how to sell cars.
- **Phones:** the map toolbar no longer hides three buttons off the edge of the screen.

## 0.2.43 (24 November 2026)

63 new pictures, a cleaner Key Lento Police Station shot, and pictures removed for site logos can no longer come back.

- **New pictures:** 16 businesses, 11 vehicles, 11 gameplay pages, 9 activities, 7 missions, 5 places, 2 characters (Bailey and Vinny), the Sand Storm ES9 and Cellerica. Each was checked by eye; 9 were cropped to leave out the minimap, prompts or the money counter.
- **Logo pictures stay gone:** pictures removed on 21 November for site watermarks (such as POWERPYX.COM) were still showing on installed copies, because the installer never deleted old files. Installing this version clears them:
  - the installer now replaces the shipped pictures, pages and data folders whole (your saved progress and the map tile cache are not touched);
  - the app only shows a picture that has an approved record in its media list.

## 0.2.42 (24 November 2026)

A "Track and plan" row on Home, a "What's here" panel on every place, a tidier Saved page, and properly styled jump buttons.

- **Track and plan on Home:** a new row after the hero with the tools for playing along:
  - the Collectible Tracker, showing how many you have ticked;
  - the 100% Checklist;
  - Robbery runs, which opens the map with a run already planned;
  - the Field Manual.
- **What's here on place pages:** the missions, people, collectibles, businesses and activities at a place are now in one panel, with a row of counts at the top that jumps to each list.
- **Jump buttons fixed:** the jump buttons on Intel, Missions and place pages showed as plain grey buttons in 0.2.41. They now match the rest of the app in every theme.
- **Saved:**
  - favourites are grouped by kind (Characters, Locations, Vehicles…) with counts;
  - with nothing saved yet, the page just says how to start.
- **Journal:** each day shows how many records it holds.
- **Lists remember their sort:** pick "By county" or "By type" on a list, open an entry, and the list is still sorted that way when you come back (until the app is closed).

## 0.2.41 (23 November 2026)

Routes that follow the roads, lists you can group, pages that link to each other, and a tidier app.

- **Map routes follow the roads.** Route legs and robbery runs now run along the roads, bridges and land on Rockstar's map instead of straight lines:
  - a stretch that has to cross water (an island with no bridge) is dotted blue, and that stop says "by water";
  - robbery runs are put in order by road distance, so ATM runs are about 22% shorter and bank runs about 7%;
  - the 3D view draws the same path.
- **Group any big list.** The sort menu on encyclopedia lists can now group the whole list under headings with counts:
  - By type, By region (Locations) and By grade (Achievements: Platinum to Bronze)
  - By manufacturer (Vehicles and Weapons)
  - By county (Businesses, Activities, Collectibles and Missions)
  - By lead (Missions: Jason, Lucia, either or both)
  - By habitat (Wildlife: saltwater, freshwater, land and wetland)
- **Pages link to each other:**
  - characters list the missions they give, and Jason's and Lucia's pages list the missions played as them;
  - place pages list the missions, collectibles, businesses, activities and people there;
  - factions list their members and the businesses they run;
  - vehicles and weapons list more from the same maker;
  - names in a page's Facts (who gives a mission, where it is, a home, an owner, a leader) link to their pages.
- **Collectible Tracker:** filter by county, and open it from a place page already filtered to that place.
- **Tidier pages:**
  - Intel's timeline is grouped by month, week and day, with a jump bar;
  - Missions show in two columns with a chapter jump bar;
  - the map's side list folds by kind;
  - the Encyclopedia hub is grouped, and search filters show how many results each holds.
- **Menus:** the More menu is grouped into Browse, Track, News and App, and Settings starts with Profile, Appearance and Motion.
- **On a phone:** Media shows two pictures a row, and tracker rows no longer run off the screen.
- **Fixes:**
  - Ambrosia is filed under Kelly County;
  - "AHOL" and "WAiNK" are spelled as in the game;
  - the link card no longer shows in the Media gallery.

## 0.2.40 (23 November 2026)

Pictures for missions, animals, businesses and more, a progress backup, missions in story order and map tracking.

- **123 new pictures**, each checked by eye:
  - 49 animals and fish
  - 39 businesses (gun stores, pawn shops, tattoo parlours, mod shops, NINE1NINE, Merlin's Palace Casino, Brooks Boatworks)
  - 19 Strangers and Freaks and story missions
  - 10 vehicles
  - 4 places (Gellhorn Fun Fair, Key Lento Marina, the Monument of Leonidan Supremacy, the Triangler Sculpture)
  - 2 weapons
- **Three sexualised mission pictures replaced** with clean ones: Bricked Up, Photo/Shoot and The Missing Link. Nothing else was removed.
- **Mission pictures everywhere:** each row of the Missions list has its picture, and each of the 100% Guide's 16 chapter pages opens with one.
- **Back up and restore your progress** (Settings, Your data):
  - one file in your Downloads folder holds every profile's ticks, 100% counts, discovered places, guide ticks, favourites, collections, routes, journal and settings;
  - restoring saves your current progress first.
- **Missions in story order:** chapter by chapter, numbered in play order, with optional missions in their place and Strangers and Freaks after the story. Each mission page has Previous and Next.
- **Tie Up Loose Ends and Call Valentina Back** now have walkthroughs. Heavy Lifting sits after Lawyer Up, as in PowerPyx's full walkthrough.
- **Map tracking:**
  - "Hide places I have marked discovered";
  - a **Next** button for each kind of place, which flies to the next one you haven't found;
  - an **Only** button that shows one kind;
  - every pin can now be marked discovered.
- **100% Checklist page:** every line the game counts toward 100%, with its weight and your counts.
- **Safe codes** for every safe and door code the guides print, including the Balsero Kitty Litter lab (1999).
- **Map icons:** the game's own green icons on the map, and fences and drop-off points as new pins.
- **Fix:** the journal no longer writes a spoiler pin's real name.
- **Audits:** a picture-gap audit (`docs/audits/PICTURE-GAPS-2026-11-23.md`) and a pre-release audit (`docs/audits/PRE-RELEASE-AUDIT-2026-11-22.md`).

## 0.2.39 (22 November 2026)

The Rockstar guide look, more entries and sharper pictures.

- **Rockstar's GTA VI guide look** across the whole app: Vice City navy, pink and blush, pill-shaped buttons and search boxes, rounded cards and uppercase condensed titles, with topic titles set over their pictures.
- **42 new entries:** 21 businesses and hideouts (trap houses, the Saber Shipping Yard, Vespucci Mansion, Walker Farm, the convenience-store chains), 13 collectibles (the Bobcat and Belpoint dive sites and their treasures), 6 missions and 2 guides to the story's choices and endings. The Dazzler DW-9 (also seen as DQ-9) and the Stanley Furrow TC 2350 got their own sources.
- **Pictures:** 56 entries that had no picture now have one, and 110 pictures were replaced with sharper copies of the same shot (29 from Rockstar's own pages).
- **Sources:** citations of four sites that turned out to block Claude (Fextralife, CBR, Shacknews and AltChar) were removed, and 56 new allowed sources were added. Seven cards that rested only on Fextralife were taken out again: Femi-Nemesis (Bronze, Silver, Gold), Zaria "Ri Ri" Luckett (Bronze, Silver, Gold) and Maleek Rivers (Gold). Three ATM lines in the Robbery Planner went for the same reason.
- **Search:** names starting with "The" or containing filler words, and names with apostrophes ("Dre'Quan"), now come first when you search for them; "chapter 6" keeps its number.
- **Map planner fixes:** editing a planned route stops narrowing the lists, an unknown run type says so instead of planning small banks, and a `?plan=` link no longer wipes a search.
- An end-to-end audit of data, pictures, the app and the code is in `docs/audits/END-TO-END-AUDIT-2026-11-22.md`.

## 0.2.38 (22 November 2026)

A robbery guide, sharper pictures, smarter search and better sources. Nothing was removed: every entry and picture is still here.

- **Robbery Planner.** A new Field Manual chapter covers small banks, big banks, pawn shops, jewelry stores, payday loans, ATMs and security trucks, stick-ups and gang operations. Each page gives what you need, what's recommended, step-by-step instructions, the best getaway, payouts and heat.
- **Plan a robbery run on the map.** Pick a type and every target is numbered in a short route from where you are, ready to save. Each guide page links straight to its run.
- **Smarter search.** Typos ("jewlery"), questions ("how to rob a bank") and plurals now find what you mean; a page named after your search comes first; matching Field Manual pages are shown above the results.
- **Sharper pictures.** 218 pictures replaced with higher-resolution copies, Rockstar's original Leonida map, sharper detail when zooming in on the map, and a smoother Street Explorer.
- **Better sources.** 1,033 entries now also cite an allowed guide that confirms them. The eight main characters are labelled Official after a check against Rockstar's own page, and three of their bios were reworded to match it.
- **New collectibles:** Femi-Nemesis, Zaria "Ri Ri" Luckett and Maleek Rivers cards, the Aurium Condominiums knife flight, the Tisha-Wocka Flea Market West bridge flight and the Lake Leonida Lock South stunt jump.
- **Field Manual look:** Rockstar's colours and condensed type, night reading by default.
- **Accessibility:** readable text over pictures in the Light theme, darker numbers on the Guide's chapter tabs, a main heading on every Guide page, and the back link above the picture on phones.
- Fixed: the window's Close button sat off the edge; three pictures that carried another site's watermark were replaced with clean ones.

## 0.2.37 (22 November 2026)

A simpler look, and clear Official and Community labels. Nothing was removed: every entry and picture is still here.

- **Official or Community.** Every entry and picture is labelled Official (Rockstar's own) or Community (guides, reviews and fan research). A new "Official only" switch on lists and in the Media gallery shows just Rockstar's own material.
- **Simpler top bar:** Home, Map, Encyclopedia, Guides and Saved, with everything else under More.
- **Calmer pages:** sentence case in place of capitals, six text sizes, and plain page titles.
- **Collectible Tracker:** families open when you click them, so the page is a short list.
- Fixed: on phones the menu opened under the map; in the Light theme titles over pictures were hard to read.

## 0.2.36 (22 November 2026)

**Every picture is back.** 0.2.35 left out the game's pictures, logos, clips and live wallpapers; this release ships the full app again, with all of them, plus everything new in 0.2.35. Releases always include them from now on.

## 0.2.35 (22 November 2026)

The Map Explorer (3D map, Street Explorer, Discovery Journal), a new look and a full audit with its fixes. **Downloads no longer include pictures, logos or clips from the game**: none is cleared for redistribution (`docs/compliance/MEDIA-DISTRIBUTION-POLICY.md`).

- New: a 3D map, Street Explorer, Jason and Lucia profiles, the Discovery Journal, map overlays, immersive mode, and the Vice City, Dark and Light themes.
- Without the official map picture, the map uses the community tiles (CC BY 4.0, via gtadb.org), with pins converted onto them.
- Fixed:
  - saving: large journals were lost, saves are now ordered and retried, changes made while closing are kept, and damaged or locked files are never overwritten;
  - spoiler pin names are hidden;
  - phone and tablet layout;
  - 3D cards;
  - Light-theme contrast;
  - icons and page titles.
- Releases: `scripts/package_release.py` and `scripts/package_unix.py` build the public edition and refuse unapproved media. `--include-local-media` builds a personal edition.

## 0.2.34 (21 November 2026)

Cleaner pictures: 120 watermarked pictures swapped for clean ones, and 23 new ones (2,717 of 3,085 entries now have a picture).

- Clean replacements for WAiNK landmarks, mod shops, shipwrecks, weapon renders, mission scenes and more, from Game8, GTABase, PC Gamer, VGC, GamesRadar+ and GTA BOOM.
- New pictures for Chapter 3 to 5 missions, Karim, weather and public transport.
- Fixes: wrong pictures removed from the American black bear and parrotfish; Gold Doubloon 2 and 4 directions were swapped.

## 0.2.33 (20 November 2026)

40 more sourced pictures: 2,696 of 3,085 entries now have one.

- 26 standout and regular vehicles, each showing its own paint job, from Game8's vehicle pages.
- Places (the flea market, Apollo Aggregates, the Catalan Boulevard bridge, the waste site, Vespucci Island, Merlin's Palace Casino, Key Lento Police Station), weapons and equipment, the Alien Range, the pelican for the animal compendium, and the Rottweiler.
- The pre-launch Nagasaki Dinghy is folded into the Dingus Como: GTABase's old Dinghy page now names it so.

## 0.2.32 (20 November 2026)

The Field Manual, rewritten for the released game: 14 chapters, 86 written pages and 211 pictures.

- Rewritten from launch guides: How to Read, Getting Started, Robberies & Stealing and Law Enforcement.
- New chapters: Story & Missions (givers, starts and rewards, no plot), Money & Businesses, Collectibles & Challenges, and Wildlife, Fishing & Hunting.
- Places, Characters, Vehicles, Activities & Pastimes and Weapons open with written pages before their entry lists.
- Design: a title page for every chapter, coloured chapter tabs down the edge of the book, picture thumbnails in the contents, tips, a reading-progress bar, and spoiler pictures blurred under an eye.
- Fixes: two wrong encyclopedia pictures removed; the manual no longer fails if the window is resized while it loads; the data check also checks manual cover and entry pictures.

## 0.2.31 (20 November 2026)

Launch-evening news, 33 fish and new birds, about 65 more pictures, and nine duplicates merged.

- Entries: 3,086, up from 3,051; 2,658 show a picture.
- Wildlife (124): 33 fish, Gary the alligator, and the northern gannet, great egret and Caspian tern; real species names for the crane, stork, heron, pelican and gull.
- Pictures: 13 weapons, 12 vehicles, Under the Bridge spots, a Knife Flight, mission screenshots, Yasmani, Felipe and Nate.
- Duplicates: nine pairs of entries for the same thing in the same section merged into one (for example the cougar into the Florida panther).
- Facts: mission givers and starts, Richardson Jewelry's robbery details, equipment unlocks, relationship tips, Delights Cabaret, and both guides' figures for vehicle fencing.
- Intel (94 news items): DE-CIX's traffic record, Take-Two shares, PC Gamer's fact check, The Guardian's advice to parents, fired Rockstar North staff on launch day, Rob Nelson on the short opening, glitch clips.

## 0.2.30 (19 November 2026)

Launch-day news, 66 standout vehicles, 29 places and about 160 more pictures.

- Entries: 3,051, up from 2,928; 2,593 show a picture.
- Vehicles (383): 66 standout vehicles from GTABase's map, Moses' Sultan, and registration cost, sell value, seats and drive for more cars.
- Places (157): landmarks, police stations, hospitals and marinas.
- Weapons: exact spots or prices for about 85 unique weapons, story-mode prices, shop unlock rules, the ADB PD-90.
- Missions: giver, start and reward for more Chapter 1 to 4 missions and side lines, with mission screenshots; no plot.
- Easter eggs and extras: UFO abduction, giant crab, lifeguard dog, Sam Houser's cameo, Arthur Morgan's hat, Kitty Litter labs, house repairs.
- Intel (81 news items): Rockstar's launch post and support articles, Sensor Tower's ~19 million estimate, final streaming numbers, autosave reports, boxed-copy code problems.

## 0.2.29 (19 November 2026)

Two pictures put back on the right entries.

- Florida panther: Rockstar's picture is back on its entry; in 0.2.28 it showed on Bret's Target Decks.
- Nuestra Señora de la Noche: the wreck's own picture is back on its entry instead of the general Underwater discoveries entry.

## 0.2.28 (19 November 2026)

Collectible cards, stunts and races, the official credits, and 1,292 more entries.

- Entries: 2,928, up from 1,636, and 2,514 of them show a picture.
- Collectibles: 1,243, up from 154. The collectible cards by set, 201 Under the Bridge stunts, 128 stunt jumps, 39 knife flights, 25 base jumps, 34 of Kenton's treasures, and more WAiNK curiosities, landmarks and sculptures, each with where it is.
- Activities: 221, up from 66. 100 basketball hoops, and the named races and racing challenges by series.
- Characters: ten more named characters from the official cast, including Petra Navarro, Stefanie Gates, Phil, Bae-Luxe and Roxy. Story characters are marked as spoilers.
- Radio: about 40 confirmed songs added across ten stations.
- Vehicles and wildlife: 15 more vehicles with seats, drivetrain and sell value where known, and the lionfish, stingray and Carolina dog.
- Intel: Rockstar's official credits (Dylan Rourke plays Jason), Take-Two's launch press release, the Xbox dashboard backgrounds, restaurant tie-ins and more. The voice cast answer is updated.
- Pictures: near-identical pictures saved under different entries are removed, so each shot appears once.
- Where a guide site disagrees with the app (a maker, a song title), both are recorded.

## 0.2.27 (19 November 2026)

Pictures for almost everything, and 226 more entries.

- Pictures: 1,282 of 1,636 entries now show a picture. Each is tied to its entry by name on the page it came from (Rockstar's own pages where they exist, otherwise guide and news sites, recorded with each picture), no picture is used twice, and none is smaller than 480 by 260 pixels. Pictures taken from guide sites illustrate their entries only and stay out of the Media gallery.
- Weapons: 210, up from 84. IGN's weapons guide names every melee weapon, confirms the four explosives, adds the Schlamm DRX, and lists the named weapon variants, each with maker, ammunition, magazine and fire mode. About 50 guns gain their Ammu-Nation stock tier.
- Collectibles: 154, including six named shipwrecks with their treasure and 26 more WAiNK spots.
- Wildlife: 81, including dog breeds, the Florida panther, sharks and birds.
- Places and businesses: islands, the Oceanarium, a police station, motels and dealerships.
- Missions: Chapter 4 and 5 missions gain who gives them and where they start.
- Intel: eight news items with pictures (the streaming record, analysts' forecasts, the Australian broadband record, the Miami Heat's Vice City night, the union vote and others), shown on the timeline. The PC and GTA Online answers say nothing was announced at launch.
- Characters: the fan-compiled list of minor characters is removed, and named characters such as Kenton, Donnie and Mandy have pictures from Rockstar's footage.

## 0.2.26 (19 November 2026)

The game is out, and the encyclopedia has grown from 233 entries to 1,471. Every entry names its source. Entries that describe what is in the game are marked as spoilers and stay blurred unless you chose to see spoilers.

- Out now: Home and the top bar show the game as released from the moment the first region launched, not from midnight on your own computer.
- Vehicles: 295, up from 15. Names and classes from a transcription of the game's own vehicle list, with 148 pictured. 70 still rest on a fan site's pre-launch identification and are labelled Community.
- Missions and Story: one entry for each of 174 missions (who gives it, where it starts, which lead plays it, the reward, what it unlocks). No plot.
- Places and businesses: 119 locations (the five counties, their sub-regions, the parts of Vice City, landmarks) and 245 businesses (garages for sale with prices, gun stores, mod shops, banks, shop chains).
- Weapons and equipment: 84, with maker, calibre, magazine size and fire mode.
- Characters and gangs: 62 characters and 15 gangs and groups.
- Music: all 22 radio stations with songs heard on each, and the album's 34 tracks.
- Collectibles: 104 entries: each card set, named scans, books, meditation spots, stunts by county.
- Gameplay: 106 entries, adding everyday systems (phone apps, bank and cash limits, stats, wanted stars, homes, garages, vehicle registration, saving), every cheat with its requirement, all 80 challenges, and job sites with payouts.
- Activities and wildlife: 66 activities (race venues, shooting courses, all 42 drone trials, the playable video games) and 56 animals.
- Field Manual: compared with launch reviews and guides. 101 items corrected or extended, 18 launch topics added in two new pages, and a new evidence label, "Reported at launch".
- Pictures: 130 vehicle pictures (crops of Rockstar's trailers and screenshots, as published by GTABase). People and places without a picture now show as text entries instead of "No artwork on file" tiles, and the Missions, Collectibles and Achievements tiles have covers.
- Intel: the 22-station count, the album track list, Sam Houser's statement, an outside estimate of pre-launch sales, and answers on who plays the leads and who made the game.

## 0.2.25 (18 November 2026)

The launch update: what is known now that the game is out. Everything names its source. Entries that describe what is in the game are marked as spoilers and stay blurred unless you chose to see spoilers.

- Achievements: a new section with all 55 PlayStation 5 trophies, each with its icon, grade, requirement and Xbox Gamerscore, from Exophase's reading of the platforms' own lists.
- Missions and Story: how the story is divided (a prologue and five chapters), the mission names for each chapter, and the Strangers and Freaks side missions, from PowerPyx's walkthrough.
- Collectibles: the 100% checklist, all 18 collectible card sets, stunts, WAiNK locations, Cocaine Flamingos, Underwater Discoveries, meditation spots, and magazines, books and comics.
- Gameplay: what two launch reviews report (switching leads, loadout and weapon lockers, aiming and Focus, trackers and registration, escaping the police, fences, how missions fail, the bond between the leads), plus cheats, the 80 challenges, the game's Progress database, fast travel, making money, what happens after the story, earning the platinum, accessibility options, and how the game runs on each console.
- Intel: the rollout from New Zealand, review scores (99 on Metacritic from 147 PlayStation 5 reviews on 18 November), eight Game Awards nominations, the PlayStation 5 system update, the second pre-launch update, and new answers on how long the game is and what to do when it will not download.
- Microsoft Store edition: its Store name is now "Leonida HQ (Unofficial Fan Guide)", after Microsoft refused the earlier name for containing the game's title.

## 0.2.24 (16 November 2026)

- Spoilers: the first time the app opens it says that it can contain spoilers and asks whether to show them. Left unticked, anything marked as a spoiler is blurred under an eye button; pressing the eye shows that one. A new eye in the top bar shows or blurs all of them. Nothing is marked as a spoiler yet: what was known before launch, and anything in a trailer, is not one.
- Settings are kept: the spoiler choice, the Manual's night theme and last page, and a dismissed update notice are now saved in a file in your own settings folder, so they are still there after a restart or an update. Before this they were forgotten each time the app closed.

## 0.2.23 (15 November 2026)

- Gallery: 46 more of Rockstar's pictures, from its editions page, under a new "editions" filter: the Standard and Ultimate Edition covers, the Vintage Vice City Pack, the Vice City Style outfits, more cars from the Classic Car Collection, and further views of the Ultimate Edition's shops, cars, boat and revolver. Each one records where it came from and that its rights are not confirmed.
- Intel: the Standard and Ultimate Edition cards show their cover art.

## 0.2.22 (15 November 2026)

- New preview details from the creator TGG's pre-launch guide (15 November), all labelled as preview reports: the four states of the criminal profile; bank balance, carried cash and loot, with deposits at ATMs; fences and what they unlock; tools, trackers and garages for stolen cars; fuel and public transport; what can be carried; a few reported controls; chapters and a story length of about 80 hours for Rob Nelson's own playthrough.
- Field Manual: ten new pages (50 in all) across Getting Started, Robberies & Stealing and Law Enforcement. Six "not yet known" notes were removed or narrowed where the video answers them.
- Encyclopedia: 17 new Gameplay entries and one Wildlife entry; Robberies, Stealing cars, the wanted level, Racing, Water sports and Hunting and fishing gained paragraphs. 99 entries in all.
- Intel: a news item for the guide.
- For people building from source: the Microsoft Store packer gained options to include Rockstar's published pictures, the intro, or the whole GitHub edition. The app you download here is unchanged by that.

## 0.2.21 (14 November 2026)

- Home: 28 new live wallpapers made from Rockstar's artwork and screenshots. Each is the original picture, gently moved (depth, drifting camera, swaying palms, rippling water, pulsing neon); nothing is redrawn and no AI video model is used.
- Intro: Rockstar's character clips play first, then continue inside the shape of the VI logo before the logo and cover panels arrive.
- Top bar: each section has its own icon, drawn for the app.
- Faster and lighter, measured on the real app: page changes are steadier, the Encyclopedia no longer re-reads every picture and video on each visit, the Media page shows a still poster instead of loading every video, and the Home wallpaper stops playing when it is scrolled out of view or hidden under the intro. Numbers are in docs/performance.

## 0.2.20 (13 November 2026)

- Evidence labels are now solid tags. The top one, for anything stated or shown in Rockstar's own published material, reads "R★ Verified" (it was "Official" in the encyclopedia and "Demonstrated" in the Field Manual). It does not mean Rockstar has reviewed this app.

## 0.2.19 (13 November 2026)

- The intro is smoother: each panel glides in on a straight line, slows down and stops in its place, with no turning or overshoot.

## 0.2.18 (13 November 2026)

- New intro: the VI logo opens first, then the nine panels of the cover art fly in one by one to build the full picture.
- Updates are found while the app is open: it now checks at most once every half hour, and when its window comes back into view, so a new release is offered without closing and reopening the app.

## 0.2.17 (13 November 2026)

- Fan lists: five new entries name the vehicles, weapons, brands, minor characters and animals that the GTA Wiki community has picked out of trailers and screenshots. Each is marked as community research, and items the wiki flags as coming from the 2022 leak are left out.
- News: the Rockstar Store clothing and collectibles range, and the full contents of the collector's box.
- The Launch Trailer entry carries Rockstar's own story summary. Radio entries add earbuds and Mud Dog Mike of Back Country Radio.
- The score, album and radio news items now cite Rockstar's own posts.

## 0.2.16 (13 November 2026)

- Launch time: Rockstar's support site says the game releases at midnight local time in every region. Pre-load start times are recorded too.
- Editions: the boxed version holds a download code and no disc, there is no boxed Ultimate Edition, and the Vintage Vice City Pack comes with purchases made before November 20.
- New question in Intel: "Is there a disc version?", with the region rules for download codes.
- News: press reports of a first update (1.002.000) ahead of launch. Rockstar has published no patch notes.
- Vice City, Leonida Keys, Grassrivers and Leonida Penitentiary gain district, island and town names recorded by the GTA Wiki community, marked as fan readings.

## 0.2.15 (13 November 2026)

- Lori's entry has a picture, from Rockstar's official screenshot "Brian Heder 04". Rockstar does not name the woman in it, and the entry says so.

## 0.2.14 (13 November 2026)

- Four new items on the Intel timeline, each checked at its source: Grand Theft Auto VI: The Festival, the 30 frames per second target and PlayStation 5 Pro details, Take-Two saying development is complete, and the free poster and map of Leonida on launch day.
- A new question on frame rate, and a corrected answer on Xbox One: the game will stream to it through Xbox Cloud Gaming.
- Timeline items can now show further detail under their summary.

## 0.2.13 (13 November 2026)

- Windows Security wrongly flagged the 0.2.12 program as a threat and removed it. This build is not flagged. The program now carries proper file details (name, version, description and icon).

## 0.2.12 (12 November 2026)

- The **Update now** button in the update notice is a proper button again. Since 0.2.7 it was squeezed into a small circle with its text spilling over the edge.
- macOS and Linux preview packages are attached to each release.

## 0.2.11 (12 November 2026)

- More official detail, each item checked on Rockstar's or PlayStation's own page: the album's ten singles, the score's guest artists and physical releases, the ESRB rating, the GTA+ month and Ultimate Edition Upgrade on the PlayStation Store, and PlayStation 5 features.
- New entries for Lori, DWNPLY and Leonida Penitentiary, and new questions in Intel about the rating, the PlayStation 5 version and offline play.
- The app now also builds and runs on macOS and Linux. Those versions are tested automatically but are not released yet.

## 0.2.10 (12 November 2026)

- The Field Manual's day and night switch is a small Vice City scene. By day: pastel hotels, palms and the sun on the bay. Press it and the sun sets, the moon rises, and the windows and neon signs come on. The new look spreads across the page in a circle from the switch.
- The link card shown when the repository is shared is redrawn so every picture shows a face and sits inside the frame; `scripts/make_social_preview.py` draws it.

## 0.2.9 (12 November 2026)

- The splash screen dissolves into Home while the app eases in behind it, instead of cutting to it. This now plays even when Windows animation effects are turned off.

## 0.2.8 (12 November 2026)

- The police lights during an update flash about 1.5 times a second, the rate recommended for emergency lamps, with a low glow between flashes.
- The text on the update stage sits on a darker shade, as intended.

## 0.2.7 (12 November 2026)

- An installed copy can update itself. "Update now" downloads the new setup from the release on GitHub, checks it against the release's checksums, then the app closes, updates and opens again. A portable copy still gets a link.
- The update shows on Home: the hero keeps its live wallpaper and shows the progress ring.
- While an update runs, red and blue police light plays down both sides of the window.

## 0.2.6 (12 November 2026)

- The Discord invitation on Home has its own GTA VI wallpaper that changes every few seconds, the server's icon and the Discord logo.

## 0.2.5 (12 November 2026)

- Setup no longer leaves a folder named after itself beside the setup file.

## 0.2.4 (12 November 2026)

- Setup is now its own window in the app's look, with a live wallpaper, sliding picture cards and the loading ring. It installs the same way underneath, and the setup file shows the logo as its icon.
- Home has an invitation to the community Discord server, and every page has one above the footer.
- Phrases marked as spoilers in the data are covered until clicked. Nothing is marked yet.

## 0.2.3 (12 November 2026)

- The app links to the community Discord server from the top bar, the home page and the footer. The link opens in your browser.

## 0.2.2 (12 November 2026)

- The app's pages may only run the script files that ship with the app (a content security policy), and files are never used as a type other than the one they are served as.
- Pictures in the Field Manual can be reached with Tab and opened full screen with Enter or Space.

## 0.2.1 (12 November 2026)

- Home plays every live wallpaper in turn, cross-fading from one to the next.
- Still pictures drift slowly: cards, category covers, location headers, character portraits and the Media page.
- The full-screen picture viewer frames each picture to its own shape and blurs the page behind.
- The window can be dragged from the splash screen.

## 0.2.0 (12 November 2026)

- No Windows title bar: the app has its own minimise, maximise and close buttons. Drag the window by the top bars; resize it by its edges.
- Grand Theft Auto VI's sunset colours throughout, and a new splash with the logo turning inside a ring that fills.
- Live picture strips in page headers, and columns of cards sliding down the side margins on wide windows.
- Pages fade in and out as you move between tabs. The page scroll bar is hidden.
- Field Manual: now 38 pages in 10 chapters, with two new chapters (Getting Started; Robberies & Stealing), an overview of the stars and Heat icons, and full-screen pictures.
- Encyclopedia: a picture card for each category, and official pictures for 72 of the 73 entries.

## 0.1.1 (12 November 2026)

- **Security fix.** The app's built-in local server accepted requests carrying any Host header, so a malicious web page open in the browser could have reached it while the app was running. It now refuses any request not addressed to your own machine.
- An installer, alongside the portable zip.

## 0.1.0 (12 November 2026)

- First public release: encyclopedia, map, media gallery, Field Manual, Discord status, and a check for newer versions. **Superseded: do not use**, because of the weakness fixed in 0.1.1.

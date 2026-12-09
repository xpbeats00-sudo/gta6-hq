# Wardrobe rigging report: a skeleton for Jason and Lucia, and clothes that move with them

Written 8 December 2026 for the V2.1–V2.4 work (spec phase 5). Everything here was run in the app (WebKit through Playwright, and Chromium in the desktop app's browser engine); where something was not tested, it says so.

## What the figures had before

The MakeHuman bodies were built in one stance and never moved. The build used MakeHuman's skin weights once, to lower the arms from MakeHuman's 45 degrees, and then threw them away. Clothes followed the body only because they were fitted to it in that stance.

## What they have now

| Piece | Where | How |
|---|---|---|
| A skeleton per character | `ui/models/wardrobe/<who>.json` → `skeleton` | MakeHuman's "game engine" rig (`rigs/standard/rig.game_engine.json`, CC0): 53 bones, parents before children. Each bone's head is placed on the finished figure, arms already lowered, at the middle of its MakeHuman joint group. The stance the figure is built in is the bind pose. |
| Skin weights for every part | `ui/models/wardrobe/<who>/<part>.skin` (format HQS1: per point four bone numbers and four weights, bytes; 8 bytes a point) | The body's points take MakeHuman's own weights (`weights.game_engine.json`), the four strongest, renormalised. A garment's point takes the weights of the body points it is fitted to, through its `.mhclo` references and their weights, so a sleeve belongs to the arm it covers. Slots with no weight name bone 0, as glTF asks. |
| GPU skinning | `ui/wardrobe3d.js` (vertex shader, `uBones[54]`) | Four bones per point. The 54th matrix never moves: a part with no weights (a statue, a part drawn in code) uses it. A part that should ride one bone (a watch) has every point on that bone. |
| Motions | `MOTIONS` in `ui/wardrobe3d.js`; the studio's **Motion** menu (Still, Standing, Walking, Arms up) | Procedural: at each frame a motion gives some bones a turn about their head; a bone's matrix is its parent's, then that turn. |
| Accessories on bones | `ACC_BONE` in `ui/wardrobe.js` | Watch on the left forearm (`lowerarm_l`), chain on the upper spine (`spine_03`), earrings on the head, belt on the pelvis. |
| Supplied models | `useOwnSkin`, `borrowSkin` in `ui/wardrobe3d.js` | A GLB rigged to bones named as the Wardrobe's (MakeHuman game-engine names, for example exported from MPFB) uses its own weights. Any other GLB, rigged or not, borrows the weights of the nearest body point in the bind pose, so it moves with the figure instead of staying frozen. |

## Jason and Lucia are not one skeleton

The two rigs have the same 53 bone names and the same hierarchy (checked: names and parents identical). The bones are not in the same places, because the bodies are not the same size: the heads are on average 11.3 cm apart between the two, up to 15.5 cm (`neck_01`). Jason is 1.83 m, Lucia 1.68 m. Each character's parts are weighted to its own body and posed by its own skeleton; nothing is shared but the bone names.

| Bone head | Jason | Lucia |
|---|---|---|
| pelvis | 0.000, 0.983, 0.007 | 0.000, 0.872, 0.025 |
| upperarm_l | 0.197, 1.465, 0.022 | 0.162, 1.334, 0.022 |
| hand_l | 0.304, 1.020, 0.217 | 0.254, 0.927, 0.168 |
| thigh_l | 0.115, 0.977, −0.004 | 0.100, 0.860, 0.018 |
| head | 0.000, 1.676, 0.049 | 0.000, 1.535, 0.043 |

## Checks

| Check | Result |
|---|---|
| Weights land where they should (build output, Jason): hair on `head` (1,918 of 2,061 points), boots on feet and calves, the left hand region on `hand_l` and finger bones | As expected |
| Each `.skin` matches its mesh's point count, and every point's weights sum to 255 | All 236 files |
| Khronos glTF Validator on garments exported with their skins (`scripts/hqm_to_glb.py`) | 0 errors, 0 warnings |
| In the app: **Walking**, legs stride, arms swing, the cargo trousers, boots and T-shirt move with them | Seen (screenshot in the session) |
| In the app: **Arms up** with a suit jacket: the sleeves rise with the arms, nothing of the shirt under it shows | Seen |
| Page test (`scripts/ci_pages.mjs`, all three systems in CI): the figure has the rig's bones; Walking turns the left thigh; body, top, bottoms and shoes get their weights | Passes locally in WebKit |
| Visible clipping with the arms raised, every garment on both characters (`scripts/wardrobe_fit.mjs`) | See `WARDROBE-COMPATIBILITY-REPORT.md`: sleeves do not tear open; what remains is listed there |

## Limits

- **No cloth simulation.** Clothes follow the bones; they do not hang, swing or fold. A long coat's skirt follows the thighs it is weighted to.
- **Motions are procedural**, three of them. Animation clips inside a supplied GLB are not played.
- **Morph targets** (shape keys) are not read.
- **Borrowed weights** take the nearest body point: a loose garment far from the body (a cape) would move stiffly with whatever it is nearest.
- **Bind pose only for fitting.** Collision fixes (`push_out`) and the hiding of a top under a jacket are worked out in the bind pose; the two garments move with the same bones, so they hold, but a very large movement could open small gaps at the armpit.
- **Where the graphics card has too few vertex uniforms** (fewer than 232 vectors; desktop GPUs have 1,024 or more), skinning is switched off and the figure stands still; everything else works. Not seen on any machine tested.
- **Reduced motion:** a motion plays only when chosen in the menu, so it plays even when the system asks for less motion; Still stops it.

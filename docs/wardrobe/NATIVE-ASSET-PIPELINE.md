# Native garment assets: what is possible, and how to use your own

Written 8 December 2026. This answers one question: can the Wardrobe show GTA VI's own clothing models instead of stand-in garments?

**Short answer.** The app can now load a garment model you supply and show it in place of the stand-in. The app does not ship, fetch or extract any game file, and this project did not extract any. Every tool that reads GTA VI's files needs input that a retail console does not hand over, so no model was ported. The counts are in `NATIVE-CLOTHING-PORT-REPORT.md`.

## 1. Why nothing was extracted

GTA VI is out on PlayStation 5 and Xbox Series only. There is no PC version to install.

The tools were read about, not downloaded or run. Each one that says what it needs asks for the game's archives (`.rpf`) together with the Xbox Series executable or a decrypted PS5 executable. A console you bought does not give you files in that form. In practice that input is a leaked copy of the Xbox build, or a dump made on a console whose security has been defeated. None of the tools says how the files are obtained.

Take-Two has sent GitHub takedown notices (1 and 3 December 2026) that claim the game's builds and "component game assets", allege circumvention under 17 U.S.C. 1201, and call "bring your own files" wording misleading. The takedowns recorded so far are of PC-port and runtime projects, not of the asset viewers.

So this project will not:

- download or use a leaked build, a third-party dump, or decryption keys;
- defeat console or DRM protection, or tell you how;
- put any Rockstar model or texture in this repository or in a release.

No game installation or dump was found in this project's folders, and none was looked for elsewhere on the computer.

## 2. The tools, as their own pages describe them

Read on 8 December 2026 through GitHub and the projects' sites. Quotes were read through a summarising fetcher and should be checked against the source before being repeated.

| Tool | Input it asks for | Clothing-relevant | Exports | Licence |
|---|---|---|---|---|
| SixNG (github.com/holdmysocks/SixNG) | Xbox Series build; PS5 not stated | Models, skeletons, skin weights, partial materials, wardrobe metadata, rigged outfit export; only the first tint | GLB, PNG, DDS, JSON | GPL-3.0 |
| SparkIV (reditec.github.io) | Xbox Series and PS5, "highly experimental, read-only" | Textures and models; skeletons, weights, variations not stated | OBJ, WAV | GPL-3 or later |
| OpenRage | Xbox Series and PS5 | Models with materials and bones | glTF, XML | MIT (one part AGPL) |
| OpenSix | One Xbox Series build | Outfits with textures and tints, ped skeleton | GLB, FBX, DDS, PNG | Custom, non-commercial |
| rpf9-explorer | Not stated | Wardrobe kits; no skeletons | OBJ, DDS, PNG | None seen |
| PercyStar | Xbox data implied; says it holds no keys | Top-detail models, textures | GLB, OBJ, PNG, DDS | All rights reserved |

CodeWalker and OpenIV do not support GTA VI. SixNG's page lists its own limits: tints two and three are not applied, clothing shape data is not decoded, and some T-shirts skin wrongly.

What this means for the Wardrobe, if someone did hold lawful exports:

- **Format:** GLB is the common export, and the Wardrobe now reads GLB.
- **Skeleton and weights:** SixNG exports them. The Wardrobe shows a skinned garment as exported (its bind pose); it does not pose it.
- **Fit:** a game garment is cut for the game's body, not the Wardrobe's stand-in body. A scale and an offset per character can be set; a close fit would need the garment re-fitted in a modelling program.
- **Colour variants:** only the first tint comes out of SixNG today, so variants could not be rebuilt faithfully. The Wardrobe can take one file per colour (step 2b below).
- **Materials:** the Wardrobe draws base colour, its picture and the normal map (fabric weave, folds, stitching). Roughness and metallic come from the material's factors; their maps, occlusion and emission stay in the file and are not drawn.

## 3. Using your own models

This works for any GLB you are entitled to use: a model you made, one you commissioned, or one under a licence that lets you. Whether a file is yours to use is your call and your responsibility.

### Where files live

| What | Where | In the repository? |
|---|---|---|
| App code and the import tool | `src/native.rs`, `ui/wardrobe3d.js`, `scripts/wardrobe_native.py` | Yes |
| Your models and their list | `wardrobe-assets` beside the app's settings file (`%APPDATA%\GTA6HQ\wardrobe-assets` on Windows), or the folder named by `GTA6_HQ_WARDROBE_ASSETS` | No: it is outside the app's folder |
| A working folder for conversions | `native-workspace/`, if you make one in the repository | No: ignored by git, as is every `*.glb` |

An update to the app never touches your folder, and nothing in it is sent anywhere.

### Steps

1. Check a file:

   ```powershell
   python scripts/wardrobe_native.py check C:\models\my-jacket.glb
   ```

2. Add it for a catalogue item (find the id in `ui/wardrobe-items.js` or `ui/wardrobe-game-items.js`). You must say where it came from and your right to use it; both are kept with it:

   ```powershell
   python scripts/wardrobe_native.py add C:\models\my-jacket.glb --item hq-blazer-navy --who jason --provenance "Modelled by me in Blender" --rights "Own work"
   ```

2b. If the item comes in several colours, add the model of each other colour. `--variant` counts the item's colours from 0, in the order its swatches show; a colour without a file of its own wears the main file:

   ```powershell
   python scripts/wardrobe_native.py add C:\models\my-jacket-red.glb --item hq-blazer-navy --variant 1
   ```

3. Open the Wardrobe. The item's card says "Your model", and wearing it shows your model. The "Your models" button switches back to the stand-ins.

4. Re-check everything you have added:

   ```powershell
   python scripts/wardrobe_native.py report
   ```

The tool refuses a file inside the repository folder, a file that is not a readable GLB, an unknown item, and an entry with no provenance or rights note.

### What a model needs

- One `.glb` (glTF 2), pictures packed inside. A normal map (`normalTexture`) is drawn when the computer's WebGL has standard derivatives, which desktop browsers and the app's windows do; otherwise the garment is drawn without it.
- Triangles with positions; normals and texture coordinates if it has them.
- Metres, y up, feet at 0, facing +z, to stand on the figure without adjusting. Otherwise pass `--scale` and `--offset x,y,z`.
- Under about 60,000 points is kind to the page.

### Migration states

Each entry carries a state. The Wardrobe shows a model only from state 7, so an unfinished one never replaces a working stand-in.

1. Generic approximation
2. Native asset identified
3. Geometry extracted
4. Textures extracted
5. Materials validated
6. Character compatibility validated
7. Viewer integration complete
8. Native garment verified

Every catalogue item is at state 1 today. The stand-in is always kept: it is used when there is no model, when a model cannot be read, and when "Your models" is switched off.

## 4. Re-checked 8 December 2026 (later the same day)

The spec was given again, so the tools were read again. Nothing that matters here changed:

- **SixNG** now describes itself as an extractor "for your own GTA VI install (Xbox Series, RPF9)". It reads the `.rpf` archives in a game folder and can build a character's parts into one rigged GLB. An Xbox keeps an installed game encrypted, so a folder of readable `.rpf` files still means a console whose protection has been defeated or a leaked build.
- **SparkIV** (version 0.9.0 alpha 12, released in early December) reads "the archives' cipher … from the game's own executable (eboot.bin on the PS5)". A readable eboot.bin comes only from a PS5 whose protection has been defeated.
- No PC version is listed by either tool.

So the position in section 1 stands: no game garment was extracted, and the work went into making supplied models look right (normal maps, one file per colour).

## 5. What would change this

- Rockstar releasing a PC version with a mod-friendly licence, or publishing models.
- The owner of this project supplying garments they have the right to share.
- An artist modelling garments from Rockstar's published pictures. Those would be likenesses made for this app, labelled as such, not the game's assets.

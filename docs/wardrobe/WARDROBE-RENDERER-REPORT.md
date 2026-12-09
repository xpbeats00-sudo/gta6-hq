# Wardrobe renderer report: the Wardrobe's own viewer or Three.js

Written 8 December 2026 for the V2.1–V2.4 work (spec phases 3 and 4). **Decision: keep the Wardrobe's own WebGL viewer, extended.** The measurements did not justify moving to Three.js; what Three.js had that the viewer lacked (full metal-roughness materials, skinning) was added to the viewer instead, and tested against Three.js on the same files.

## How it was compared

`scripts/wardrobe_renderer_compare.mjs` loads the same six GLB files in both renderers, in the same page of the app, one after another, and draws them all from the same camera:

- five Wardrobe garments exported as standard GLB by `scripts/hqm_to_glb.py`, with their pictures, skin weights and skeleton: the crew-neck T-shirt (1,150 points), the navy blazer (7,455), the cargo trousers (255), the work boots (16,072) and long hair (3,314, cut-out picture);
- a material reference made for this (`material-spheres.glb`): 25 gold spheres from no metal to full metal and from polished to rough, a normal-mapped sphere, an emissive one and a see-through (BLEND) one. All files pass the Khronos glTF Validator with 0 errors and 0 warnings.

Three.js 0.187 (r187) with its GLTFLoader, installed for the test only (`npm install --no-save playwright three`), lit like the Wardrobe's studio: a hemisphere light (sky and ground), a key light and a fill. No environment map in either.

## Results (WebKit 27.2, the engine of the macOS and Linux windows; Windows desktop, software rendering by the GPU of this machine)

| | Wardrobe viewer | Three.js r187 |
|---|---:|---:|
| Script to load | 67 KB (`ui/wardrobe3d.js`) | 2,293 KB (three.module.js + three.core.js + GLTFLoader + BufferGeometryUtils, unminified) |
| Time to import the script | (already part of the page) | 89–105 ms |
| Loading the six models, to the first frame each | 702 ms in all (46–227 ms each) | 1,143 ms in all (120–273 ms each) |
| One frame, all six drawn, camera turning (mean of 120, waiting for the GPU) | 4.8 ms | 3.1 ms |
| Graphics memory (meshes and pictures, with mipmaps) | 9.4 MB | 8.3 MB |
| Draw calls | 33 | 33 |
| WebGL version needed | WebGL 1 (uses 2 features if there) | WebGL 2 (Three.js dropped WebGL 1 in r163) |
| Works in this app as it is | Yes | **No**: see below |

Both frame times are far inside one frame at 60 per second (16.7 ms). Three.js draws faster; the viewer loads faster and is a thirtieth of the size.

### A finding: Three.js does not show a GLB's pictures in this app

The app's Content Security Policy does not let a page `fetch()` a `blob:` address (`connect-src`). GLTFLoader reads the pictures packed inside a GLB that way, so in the app every garment came out white ("Refused to connect to blob:… connect-src"). The Wardrobe's viewer hands the same pictures to an `<img>` (allowed by `img-src`) and is not affected. For a fair comparison the test takes the policy off its own page; moving to Three.js would mean loosening the app's policy.

### Pictures

![The Wardrobe's viewer](renderer/webkit-own.jpg) ![Three.js](renderer/webkit-three.jpg)

The garments, the normal-mapped sphere's bumps, the emissive and the see-through sphere match. The two differ in two ways, both from choices rather than errors:

- **Polished metal.** With no environment map, Three.js draws polished metal nearly black (it reflects nothing). The viewer reflects its own sky and ground light, so metal reads as metal in the studio. This is the more useful look for a watch or a chain.
- **Soft light.** The viewer keeps the Wardrobe's soft studio light (light wraps a little round the form); Three.js's spheres fall into shadow faster on the side away from the key light.

## What the viewer was missing, and now has

| glTF feature | Before | Now | Three.js |
|---|---|---|---|
| Several meshes and materials per file | Yes | Yes | Yes |
| Base colour factor and picture (sRGB) | Yes | Yes | Yes |
| Normal map | Yes (V3) | Yes | Yes |
| Metalness and roughness (factors) | One "shine" value | Yes, GGX | Yes |
| Metal-roughness picture | No | Yes | Yes |
| Occlusion picture and strength | No | Yes | Yes |
| Emission (colour, picture, KHR_materials_emissive_strength) | No | Yes | Yes |
| Alpha OPAQUE / MASK / BLEND | BLEND drawn as a cut-out | All three; BLEND drawn last, furthest first, without writing depth | Yes |
| Samplers (wrap, filters) | No | Yes (WebGL 1 limits: a picture whose sides are not powers of two is clamped) | Yes |
| Skeletons and skin weights | Shown frozen | Posed with the figure (see `WARDROBE-RIGGING-REPORT.md`) | Yes |
| Animation clips in the file | No | No | Yes |
| Morph targets | No | No | Yes |
| Draco, meshopt, KTX2 compression | No (refused at import, `scripts/wardrobe_native.py`) | No (refused) | With extra decoders |
| Vertex colours, texture transforms, clearcoat and other material extensions | No | No | Most |

The Wardrobe's own garments use the same material model: each gets a roughness and metalness from what it is made of (cotton 0.85, denim 0.9, knit 0.97, leather 0.46, satin 0.34, latex 0.22, nylon 0.5; skin 0.62; metal pieces metal 1, roughness 0.28), instead of one shine for all. Brightness was checked against the old viewer on the same two looks: mean brightness 21.0 → 22.2 (Jason in a blazer) and 52.1 → 52.6 (Lucia), contrast within 1, so the change in look is in the materials, not the exposure.

## Why not move to Three.js

Measured gains: about 1.7 ms a frame, at frame times already a quarter of the budget. Costs: 2.3 MB more script, WebGL 2 required, the app's security policy loosened, and the Wardrobe's own drawing redone on Three.js: recolouring a garment while keeping its folds, hiding covered body and garment triangles, pushing layers out, cutting a top at the waistband, the flat and depth drawing used to measure clipping, thumbnails and saved pictures. The gaps that mattered (materials, skinning) were smaller to close in the viewer than that move. Animation clips, morph targets and compressed files are the reasons to look again, if supplied models start to need them.

## Not covered

- **Chromium** (Windows' WebView2) was not run in the comparison: Playwright's Chromium is not installed here and was not downloaded. The viewer itself was measured in Chromium 156 (the desktop app's browser pane) for `WARDROBE-PERFORMANCE-REPORT.md`.
- **macOS and Linux GPUs**: the numbers are from one Windows machine. CI draws the Wardrobe in WebKit on all three systems but does not time it.
- The material reference is made for this comparison, not Khronos's own sample models (not downloaded).

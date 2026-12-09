# Wardrobe compatibility report: what shows through what

Measured 2026-12-09 in webkit by `scripts/wardrobe_fit.mjs`, written by `scripts/wardrobe_fit_report.py`. The geometric report (`COMPATIBILITY-REPORT.md`, `scripts/wardrobe_compat.py`) is still written and still checks the files; this one measures what can be seen.

## How it is measured

Each garment part is put on each character over the catalogue's default outfit and drawn by the Wardrobe's own viewer, at 200 x 320, three times, each pixel holding its distance from the camera:
1. the garment alone, its outside only (its inside seen through a neckline does not count);
2. the body, as the Wardrobe draws it (less the faces clothes cover);
3. the garments worn under it (bottoms under a top, a top under a jacket).

A pixel of the garment's outline where the body or a lower layer lies between 2 mm and 4 cm in front of the cloth is something breaking through it. Further in front is something passing in front of it (an arm in front of a vest), which is not a fault. This is done from the front, the side and the back, standing still and with the arms raised (the "Arms up" motion at its highest), so a sleeve that tears open as the arm moves counts too. Figures are the largest share of the outline broken through, over those six pictures.

Not counted as faults, and listed apart: hair (flat cards, both sides, with no outside in this sense) and eyewear (its arms are meant to go behind the head). Open shoes are counted, but toes over a strap are by design.

## What changed in this round

- **Garments kept out of the body** (`scripts/make_wardrobe_models.py`, `push_out`): a garment point up to 4 cm inside the body, or under 3 mm above it, is moved out along the body's normal to 3 mm above the skin. Only those points move; nothing is pushed out wholesale. Points moved: Jason 56,556 over 112 parts, Lucia 53,424 over 112 parts (per part in the models' `pushedOut`).
- **A top under a jacket** (`ui/wardrobe3d.js`, `coveredIndices`): the top's triangles that lie under the jacket's cloth, away from its collar, cuffs and hem, are not drawn, as the body's are not under clothes. The two were cut for different bodies and broke through each other in patches.

## Counts

| | Garments over 1% | over 3% | over 5% | Jacket-over-top pairs over 3% |
|---|---:|---:|---:|---:|
| Jason | 12 of 86 (was 15) | 3 of 86 (was 3) | 3 of 86 (was 3) | 2 of 24 (was 11) |
| Lucia | 10 of 86 (was 14) | 3 of 86 (was 3) | 1 of 86 (was 2) | 0 of 24 (was 5) |

## Jason: the garments that still show something

| Part | Worst | Where | Skin px | Lower layer px | Points moved out |
|---|---:|---|---:|---:|---:|
| flip-flops (open shoe: toes over a strap) | 5.5% | still-side | 30 | 0 | 1,491 |
| skirt-plaid | 5.5% | still-front | 145 | 0 | 682 |
| visor | 5.3% | armsUp-back | 11 | 0 | 97 |
| hat-bucket | 1.8% | still-front | 5 | 0 | 215 |
| hat-bowler | 1.5% | still-back | 7 | 0 | 54 |
| cap-flat | 1.3% | armsUp-side | 7 | 0 | 184 |
| slip-ons | 1.2% | still-front | 5 | 0 | 283 |
| tee-fitted | 1.2% | still-back | 0 | 42 | 282 |
| polo | 1.2% | still-side | 28 | 0 | 129 |
| tee-crew | 1.1% | still-back | 2 | 41 | 111 |
| tank-fitted | 1.1% | still-side | 19 | 1 | 112 |
| sandals (open shoe: toes over a strap) | 1.0% | still-side | 4 | 0 | 34 |

**Risky combinations** (jacket over top, worst first):

| Pair | Worst | Where |
|---|---:|---|
| dinner-jacket over shirt-button | 5.2% | armsUp-side |
| blazer-fitted over shirt-button | 3.1% | armsUp-front |
| blazer-navy over shirt-button | 2.4% | armsUp-side |
| blazer-black over shirt-button | 1.7% | armsUp-front |
| dinner-jacket over sweater-knit | 1.5% | armsUp-side |
| hoodie-zip over shirt-button | 1.1% | armsUp-side |
| suit-jacket over shirt-button | 1.0% | armsUp-front |
| puffer over shirt-button | 1.0% | still-front |

**Listed apart** (hair, eyewear): hair-long 16%, hair-braid 13%, hair-bob02 4%, hair-crop 4%, hair-short04 3%, hair-bob01 3%, hair-afro 3%, shades-round 2%

## Lucia: the garments that still show something

| Part | Worst | Where | Skin px | Lower layer px | Points moved out |
|---|---:|---|---:|---:|---:|
| flip-flops (open shoe: toes over a strap) | 8.9% | still-front | 33 | 0 | 1,040 |
| sandals (open shoe: toes over a strap) | 4.9% | still-back | 12 | 0 | 20 |
| visor | 3.3% | still-back | 8 | 0 | 101 |
| tank-fitted | 1.7% | still-side | 27 | 4 | 148 |
| slip-ons | 1.6% | still-front | 6 | 0 | 237 |
| cap-flat | 1.6% | still-side | 10 | 0 | 128 |
| runners | 1.5% | still-back | 5 | 0 | 458 |
| hat-bowler | 1.2% | still-front | 8 | 0 | 60 |
| tee-crew | 1.1% | still-side | 22 | 5 | 195 |
| gloves | 1.1% | still-side | 5 | 0 | 2,228 |

**Risky combinations** (jacket over top, worst first):

| Pair | Worst | Where |
|---|---:|---|
| dinner-jacket over sweater-knit | 1.4% | armsUp-back |
| suit-jacket over tank-fitted | 0.4% | armsUp-front |
| suit-jacket over blouse-office | 0.4% | armsUp-front |
| blazer-fitted over blouse-office | 0.4% | armsUp-front |
| puffer over tank-fitted | 0.4% | armsUp-front |
| puffer over blouse-office | 0.4% | armsUp-front |
| puffer over sweater-knit | 0.4% | armsUp-front |
| suit-jacket over sweater-knit | 0.4% | armsUp-front |

**Listed apart** (hair, eyewear): hair-braid 20%, hair-long 18%, hair-crop 4%, hair-short04 4%, hair-bob01 4%, hair-bob02 4%, shades-aviator 3%, hair-short01 3%, hair-cornrows 3%, hair-afro 2%, shades-round 2%

## Contact sheets

Every garment part on each character, lit as in the Wardrobe, framed on the garment: front, side and back. In `docs/wardrobe/contact-sheets/`:

- [Jason, front](contact-sheets/jason-front.jpg)
- [Jason, side](contact-sheets/jason-side.jpg)
- [Jason, back](contact-sheets/jason-back.jpg)
- [Lucia, front](contact-sheets/lucia-front.jpg)
- [Lucia, side](contact-sheets/lucia-side.jpg)
- [Lucia, back](contact-sheets/lucia-back.jpg)

## Known limits

- Measured at bind pose and one raised-arms pose; walking poses are not sampled.
- 200 x 320 pictures: breaks smaller than a pixel at that size (about 7 mm on the body) are not seen.
- The occlusion of a top under a jacket hides what is covered; it does not re-fit either garment. A jacket and a top cut for very different bodies can still show a seam at the collar or cuff, where the top is meant to show.
- The 4 cm limit: a body part breaking through by more than 4 cm would be read as passing in front. None was seen in the contact sheets.

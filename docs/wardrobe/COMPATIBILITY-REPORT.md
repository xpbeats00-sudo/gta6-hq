# Wardrobe garment compatibility report

Written by `scripts/wardrobe_compat.py` from the meshes in `ui/models/wardrobe`. It measures geometry; it does not look at pictures.
A figure is the share of the inner points under a cloth (more than 2.5 cm from its open edges) that lie outside it by more than 2 mm, after the page pushes each layer out. Above 3% is flagged for a look by eye. It is a strict measure: a point can count while hidden behind another fold, so a flag means "look", not "broken".

## Summary

| Character | Parts | Garments with skin showing above 3% | Layer pairs | Pairs above 3% | Broken files |
|---|---:|---:|---:|---:|---:|
| Jason | 117 | 8 | 597 | 287 | 0 |
| Lucia | 117 | 9 | 618 | 272 | 0 |

Other rules the page applies, checked by the page test (`scripts/ci_pages.mjs`) rather than here: one item per slot; a piece for one character is refused for the other; gloves and a watch take each other off; hair is cut off under a hat (not under a visor); tall boots go over trousers; with no top or bottoms a base layer is worn.

## Jason

117 parts on a body of 14,517 points (1.83 m).

### Skin showing through clothes

| Garment | Slot | Body points near it | Outside the cloth | Share |
|---|---|---:|---:|---:|
| blazer-black | outer | 96 | 6 | 6.2% ⚠ |
| blazer-fitted | outer | 32 | 0 | 0.0% |
| blazer-navy | outer | 47 | 1 | 2.1% |
| blouse-lace | top | 1611 | 32 | 2.0% |
| blouse-office | top | 155 | 19 | 12.3% ⚠ |
| cami | top | 20 | 0 | 0.0% |
| camisole-print | top | 98 | 0 | 0.0% |
| cargo | bottom | 344 | 0 | 0.0% |
| coat-long | outer | 1168 | 16 | 1.4% |
| crop-highneck | top | 41 | 0 | 0.0% |
| crop-sleeveless | top | 38 | 0 | 0.0% |
| crop-tee | top | 195 | 0 | 0.0% |
| hoodie-zip | outer | 1334 | 83 | 6.2% ⚠ |
| jeans-bootcut | bottom | 1218 | 2 | 0.2% |
| jeans-classic | bottom | 28 | 0 | 0.0% |
| jeans-light | bottom | 66 | 0 | 0.0% |
| jeans-straight | bottom | 1331 | 2 | 0.2% |
| keyhole-tank | top | 88 | 0 | 0.0% |
| leggings | bottom | 14 | 0 | 0.0% |
| muscle-tee | top | 172 | 0 | 0.0% |
| polo | top | 1483 | 11 | 0.7% |
| puffer | outer | 133 | 19 | 14.3% ⚠ |
| shirt-button | top | 293 | 0 | 0.0% |
| shirt-check | top | 547 | 38 | 6.9% ⚠ |
| shirt-stripe-crop | top | 468 | 0 | 0.0% |
| shorts-chain | bottom | 714 | 0 | 0.0% |
| shorts-denim | bottom | 53 | 0 | 0.0% |
| shorts-denim-cut | bottom | 32 | 0 | 0.0% |
| shorts-swim | bottom | 504 | 0 | 0.0% |
| skirt-denim | bottom | 257 | 0 | 0.0% |
| skirt-denim-short | bottom | 213 | 0 | 0.0% |
| skirt-midi | bottom | 573 | 1 | 0.2% |
| skirt-mini | bottom | 364 | 0 | 0.0% |
| skirt-pencil | bottom | 800 | 5 | 0.6% |
| skirt-plaid | bottom | 372 | 6 | 1.6% |
| skirt-suit | bottom | 60 | 0 | 0.0% |
| suit-jacket | outer | 56 | 8 | 14.3% ⚠ |
| suit-trousers | bottom | 60 | 0 | 0.0% |
| sweater-cable | top | 2147 | 1 | 0.0% |
| sweater-knit | top | 252 | 0 | 0.0% |
| tank-fitted | top | 734 | 0 | 0.0% |
| tank-rib | top | 24 | 0 | 0.0% |
| tank-vest | top | 117 | 0 | 0.0% |
| tee-camo | top | 186 | 0 | 0.0% |
| tee-crew | top | 536 | 0 | 0.0% |
| tee-fitted | top | 24 | 1 | 4.2% ⚠ |
| tee-tucked | top | 1515 | 0 | 0.0% |
| top-offshoulder | top | 1292 | 16 | 1.2% |
| top-retro | top | 6 | 0 | 0.0% |
| trousers-dark | bottom | 1223 | 0 | 0.0% |
| trousers-worn | bottom | 28 | 1 | 3.6% ⚠ |
| tube-top | top | 54 | 0 | 0.0% |
| vneck-cami | top | 14 | 0 | 0.0% |

8 garment(s) above 3%.

### Layers

597 pairs measured (each top under each jacket, each pair of bottoms under each top). 287 above 3%.

| Inner | Outer | Inner points near | Outside | Share |
|---|---|---:|---:|---:|
| suit-trousers-fitted | tank-fitted | 1 | 1 | 100.0% |
| skirt-denim-short | tee-tucked | 6 | 6 | 100.0% |
| skirt-denim-short | cami | 18 | 16 | 88.9% |
| skirt-denim-short | tank-fitted | 27 | 23 | 85.2% |
| skirt-denim-short | tee-crew | 30 | 20 | 66.7% |
| suit-trousers-fitted | tee-fitted | 19 | 11 | 57.9% |
| suit-trousers-fitted | tee-crew | 19 | 11 | 57.9% |
| skirt-mini | shirt-stripe-crop | 13 | 7 | 53.8% |
| skirt-denim-short | blouse-office | 29 | 15 | 51.7% |
| skirt-denim-short | tee-fitted | 30 | 15 | 50.0% |
| trousers-dark | sweater-cable | 580 | 273 | 47.1% |
| trousers-dark | tank-fitted | 416 | 190 | 45.7% |
| jeans-straight | tank-fitted | 436 | 194 | 44.5% |
| jeans-bootcut | tank-fitted | 436 | 194 | 44.5% |
| shorts-denim-cut | camisole-print | 7 | 3 | 42.9% |
| jeans-straight | tee-crew | 548 | 232 | 42.3% |
| jeans-bootcut | tee-crew | 548 | 232 | 42.3% |
| trousers-dark | tee-crew | 529 | 222 | 42.0% |
| trousers-dark | blouse-office | 321 | 133 | 41.4% |
| jeans-straight | blouse-office | 335 | 137 | 40.9% |
| jeans-bootcut | blouse-office | 335 | 137 | 40.9% |
| suit-trousers-fitted | tank-rib | 30 | 12 | 40.0% |
| jeans-skinny | camisole-print | 5 | 2 | 40.0% |
| blouse-lace | dinner-jacket | 1865 | 733 | 39.3% |
| jeans-straight | sweater-cable | 744 | 283 | 38.0% |
| jeans-bootcut | sweater-cable | 744 | 283 | 38.0% |
| trousers-dark | tee-fitted | 547 | 208 | 38.0% |
| skirt-plaid | shirt-stripe-crop | 94 | 35 | 37.2% |
| jeans-straight | tee-fitted | 571 | 211 | 37.0% |
| jeans-bootcut | tee-fitted | 571 | 211 | 37.0% |
| blouse-lace | blazer-fitted | 2045 | 754 | 36.9% |
| jeans-classic | top-retro | 22 | 8 | 36.4% |
| shorts-chain | blouse-office | 888 | 317 | 35.7% |
| shorts-chain | tank-fitted | 1793 | 631 | 35.2% |
| blouse-lace | blazer-navy | 1915 | 652 | 34.0% |
| trousers-dark | cami | 217 | 73 | 33.6% |
| suit-trousers | tee-crew | 51 | 17 | 33.3% |
| shorts-chain | sweater-cable | 2144 | 694 | 32.4% |
| shorts-chain | tee-crew | 1845 | 596 | 32.3% |
| jeans-straight | cami | 220 | 71 | 32.3% |
| … | 247 more | | | |

## Lucia

117 parts on a body of 14,517 points (1.68 m).

### Skin showing through clothes

| Garment | Slot | Body points near it | Outside the cloth | Share |
|---|---|---:|---:|---:|
| blazer-black | outer | 71 | 12 | 16.9% ⚠ |
| blazer-fitted | outer | 21 | 6 | 28.6% ⚠ |
| blazer-navy | outer | 13 | 1 | 7.7% ⚠ |
| blouse-lace | top | 1723 | 52 | 3.0% ⚠ |
| blouse-office | top | 164 | 23 | 14.0% ⚠ |
| cami | top | 32 | 0 | 0.0% |
| camisole-print | top | 146 | 0 | 0.0% |
| cargo | bottom | 436 | 0 | 0.0% |
| coat-long | outer | 1368 | 24 | 1.8% |
| crop-highneck | top | 52 | 0 | 0.0% |
| crop-sleeveless | top | 40 | 0 | 0.0% |
| crop-tee | top | 165 | 0 | 0.0% |
| dinner-jacket | outer | 5 | 0 | 0.0% |
| hoodie-zip | outer | 1483 | 132 | 8.9% ⚠ |
| jeans-bootcut | bottom | 1234 | 11 | 0.9% |
| jeans-classic | bottom | 48 | 0 | 0.0% |
| jeans-light | bottom | 59 | 0 | 0.0% |
| jeans-straight | bottom | 1381 | 11 | 0.8% |
| keyhole-tank | top | 88 | 2 | 2.3% |
| leggings | bottom | 4 | 0 | 0.0% |
| muscle-tee | top | 168 | 0 | 0.0% |
| polo | top | 1615 | 19 | 1.2% |
| puffer | outer | 101 | 0 | 0.0% |
| shirt-button | top | 285 | 0 | 0.0% |
| shirt-check | top | 623 | 32 | 5.1% ⚠ |
| shirt-stripe-crop | top | 494 | 6 | 1.2% |
| shorts-chain | bottom | 701 | 8 | 1.1% |
| shorts-denim | bottom | 65 | 0 | 0.0% |
| shorts-denim-cut | bottom | 30 | 0 | 0.0% |
| shorts-swim | bottom | 535 | 0 | 0.0% |
| skirt-denim | bottom | 278 | 0 | 0.0% |
| skirt-denim-short | bottom | 225 | 0 | 0.0% |
| skirt-midi | bottom | 614 | 0 | 0.0% |
| skirt-mini | bottom | 399 | 0 | 0.0% |
| skirt-pencil | bottom | 816 | 0 | 0.0% |
| skirt-plaid | bottom | 349 | 0 | 0.0% |
| skirt-suit | bottom | 79 | 0 | 0.0% |
| suit-jacket | outer | 81 | 15 | 18.5% ⚠ |
| suit-trousers | bottom | 79 | 0 | 0.0% |
| sweater-cable | top | 2206 | 12 | 0.5% |
| sweater-knit | top | 320 | 0 | 0.0% |
| tank-fitted | top | 703 | 0 | 0.0% |
| tank-rib | top | 64 | 2 | 3.1% ⚠ |
| tank-vest | top | 129 | 0 | 0.0% |
| tee-camo | top | 190 | 0 | 0.0% |
| tee-crew | top | 519 | 0 | 0.0% |
| tee-fitted | top | 18 | 0 | 0.0% |
| tee-tucked | top | 1500 | 7 | 0.5% |
| top-offshoulder | top | 1243 | 3 | 0.2% |
| top-retro | top | 2 | 0 | 0.0% |
| trousers-dark | bottom | 1255 | 9 | 0.7% |
| trousers-worn | bottom | 22 | 0 | 0.0% |
| tube-top | top | 54 | 0 | 0.0% |
| vneck-cami | top | 40 | 0 | 0.0% |

9 garment(s) above 3%.

### Layers

618 pairs measured (each top under each jacket, each pair of bottoms under each top). 272 above 3%.

| Inner | Outer | Inner points near | Outside | Share |
|---|---|---:|---:|---:|
| skirt-denim-short | tank-fitted | 25 | 25 | 100.0% |
| skirt-denim-short | tee-crew | 34 | 28 | 82.4% |
| suit-trousers-fitted | sweater-cable | 19 | 14 | 73.7% |
| skirt-denim-short | sweater-cable | 32 | 22 | 68.8% |
| jeans-straight | tee-crew | 371 | 173 | 46.6% |
| jeans-bootcut | tee-crew | 371 | 173 | 46.6% |
| suit-trousers-fitted | tee-crew | 35 | 16 | 45.7% |
| jeans-straight | tank-fitted | 336 | 152 | 45.2% |
| jeans-bootcut | tank-fitted | 336 | 152 | 45.2% |
| trousers-dark | tee-crew | 352 | 159 | 45.2% |
| trousers-dark | tank-fitted | 322 | 143 | 44.4% |
| suit-trousers | sweater-cable | 51 | 21 | 41.2% |
| suit-trousers | tee-fitted | 44 | 18 | 40.9% |
| jeans-classic | tee-fitted | 112 | 44 | 39.3% |
| blouse-lace | blazer-fitted | 1896 | 690 | 36.4% |
| blouse-lace | dinner-jacket | 1960 | 706 | 36.0% |
| jeans-straight | tee-fitted | 359 | 127 | 35.4% |
| jeans-bootcut | tee-fitted | 359 | 127 | 35.4% |
| jeans-straight | sweater-cable | 225 | 79 | 35.1% |
| jeans-bootcut | sweater-cable | 225 | 79 | 35.1% |
| skirt-denim-short | tee-fitted | 29 | 10 | 34.5% |
| shorts-chain | tee-crew | 1283 | 441 | 34.4% |
| trousers-dark | tee-fitted | 342 | 116 | 33.9% |
| shorts-chain | cami | 1012 | 342 | 33.8% |
| trousers-dark | sweater-cable | 219 | 74 | 33.8% |
| trousers-dark | tank-rib | 328 | 110 | 33.5% |
| suit-trousers-fitted | tee-fitted | 30 | 10 | 33.3% |
| skirt-denim-short | blouse-office | 30 | 10 | 33.3% |
| jeans-straight | tank-rib | 352 | 117 | 33.2% |
| jeans-bootcut | tank-rib | 352 | 117 | 33.2% |
| shorts-chain | tank-fitted | 1016 | 335 | 33.0% |
| suit-trousers | tank-rib | 49 | 16 | 32.7% |
| jeans-straight | cami | 261 | 83 | 31.8% |
| jeans-bootcut | cami | 261 | 83 | 31.8% |
| trousers-dark | cami | 256 | 81 | 31.6% |
| shorts-chain | sweater-cable | 376 | 117 | 31.1% |
| skirt-denim-short | tank-rib | 42 | 13 | 31.0% |
| jeans-classic | tee-crew | 114 | 35 | 30.7% |
| suit-trousers | tee-crew | 36 | 11 | 30.6% |
| jeans-classic | blouse-office | 96 | 29 | 30.2% |
| … | 232 more | | | |


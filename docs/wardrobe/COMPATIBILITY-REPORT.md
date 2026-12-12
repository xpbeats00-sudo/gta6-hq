# Wardrobe garment compatibility report

Written by `scripts/wardrobe_compat.py` from the meshes in `ui/models/wardrobe`. It measures geometry; it does not look at pictures.
A figure is the share of the inner points under a cloth (more than 2.5 cm from its open edges) that lie outside it by more than 2 mm, after the page pushes each layer out. Above 3% is flagged for a look by eye. It is a strict measure: a point can count while hidden behind another fold, so a flag means "look", not "broken".

## Summary

| Character | Parts | Garments with skin showing above 3% | Layer pairs | Pairs above 3% | Broken files |
|---|---:|---:|---:|---:|---:|
| Jason | 117 | 7 | 599 | 279 | 0 |
| Lucia | 117 | 6 | 623 | 272 | 0 |

Other rules the page applies, checked by the page test (`scripts/ci_pages.mjs`) rather than here: one item per slot; a piece for one character is refused for the other; gloves and a watch take each other off; hair is cut off under a hat (not under a visor); tall boots go over trousers; with no top or bottoms a base layer is worn.

## Jason

117 parts on a body of 14,517 points (1.83 m).

### Skin showing through clothes

| Garment | Slot | Body points near it | Outside the cloth | Share |
|---|---|---:|---:|---:|
| blazer-black | outer | 87 | 6 | 6.9% ⚠ |
| blazer-fitted | outer | 23 | 0 | 0.0% |
| blazer-navy | outer | 54 | 4 | 7.4% ⚠ |
| blouse-lace | top | 1611 | 24 | 1.5% |
| blouse-office | top | 159 | 11 | 6.9% ⚠ |
| cami | top | 20 | 0 | 0.0% |
| camisole-print | top | 98 | 0 | 0.0% |
| cargo | bottom | 344 | 0 | 0.0% |
| coat-long | outer | 1186 | 5 | 0.4% |
| crop-highneck | top | 38 | 0 | 0.0% |
| crop-sleeveless | top | 34 | 0 | 0.0% |
| crop-tee | top | 191 | 2 | 1.0% |
| hoodie-zip | outer | 1319 | 44 | 3.3% ⚠ |
| jeans-bootcut | bottom | 1198 | 2 | 0.2% |
| jeans-classic | bottom | 28 | 0 | 0.0% |
| jeans-light | bottom | 66 | 0 | 0.0% |
| jeans-straight | bottom | 1311 | 2 | 0.2% |
| keyhole-tank | top | 90 | 0 | 0.0% |
| leggings | bottom | 14 | 0 | 0.0% |
| muscle-tee | top | 174 | 0 | 0.0% |
| polo | top | 1483 | 7 | 0.5% |
| puffer | outer | 112 | 19 | 17.0% ⚠ |
| shirt-button | top | 296 | 0 | 0.0% |
| shirt-check | top | 547 | 38 | 6.9% ⚠ |
| shirt-stripe-crop | top | 464 | 0 | 0.0% |
| shorts-chain | bottom | 714 | 0 | 0.0% |
| shorts-denim | bottom | 53 | 0 | 0.0% |
| shorts-denim-cut | bottom | 32 | 0 | 0.0% |
| shorts-swim | bottom | 504 | 0 | 0.0% |
| skirt-denim | bottom | 254 | 0 | 0.0% |
| skirt-denim-short | bottom | 213 | 0 | 0.0% |
| skirt-midi | bottom | 573 | 0 | 0.0% |
| skirt-mini | bottom | 364 | 0 | 0.0% |
| skirt-pencil | bottom | 800 | 0 | 0.0% |
| skirt-plaid | bottom | 371 | 7 | 1.9% |
| skirt-suit | bottom | 60 | 0 | 0.0% |
| suit-jacket | outer | 56 | 8 | 14.3% ⚠ |
| suit-trousers | bottom | 60 | 0 | 0.0% |
| sweater-cable | top | 2143 | 1 | 0.0% |
| sweater-knit | top | 252 | 0 | 0.0% |
| tank-fitted | top | 737 | 0 | 0.0% |
| tank-rib | top | 24 | 0 | 0.0% |
| tank-vest | top | 117 | 0 | 0.0% |
| tee-camo | top | 186 | 0 | 0.0% |
| tee-crew | top | 538 | 0 | 0.0% |
| tee-fitted | top | 24 | 0 | 0.0% |
| tee-tucked | top | 1506 | 0 | 0.0% |
| top-offshoulder | top | 1302 | 6 | 0.5% |
| top-retro | top | 8 | 0 | 0.0% |
| trousers-dark | bottom | 1203 | 0 | 0.0% |
| trousers-worn | bottom | 26 | 0 | 0.0% |
| tube-top | top | 46 | 0 | 0.0% |
| vneck-cami | top | 16 | 0 | 0.0% |

7 garment(s) above 3%.

### Layers

599 pairs measured (each top under each jacket, each pair of bottoms under each top). 279 above 3%.

| Inner | Outer | Inner points near | Outside | Share |
|---|---|---:|---:|---:|
| skirt-denim-short | tee-tucked | 6 | 6 | 100.0% |
| skirt-denim-short | cami | 17 | 15 | 88.2% |
| skirt-denim-short | tank-fitted | 28 | 24 | 85.7% |
| skirt-denim-short | tee-crew | 30 | 20 | 66.7% |
| suit-trousers-fitted | tee-fitted | 19 | 11 | 57.9% |
| suit-trousers-fitted | tee-crew | 19 | 11 | 57.9% |
| skirt-denim-short | blouse-office | 30 | 17 | 56.7% |
| skirt-mini | shirt-stripe-crop | 13 | 7 | 53.8% |
| skirt-denim-short | tee-fitted | 30 | 16 | 53.3% |
| suit-trousers-fitted | tank-fitted | 2 | 1 | 50.0% |
| trousers-dark | sweater-cable | 579 | 232 | 40.1% |
| suit-trousers-fitted | tank-rib | 30 | 12 | 40.0% |
| jeans-straight | tee-crew | 551 | 220 | 39.9% |
| jeans-bootcut | tee-crew | 551 | 220 | 39.9% |
| trousers-dark | tee-crew | 535 | 213 | 39.8% |
| blouse-lace | dinner-jacket | 1862 | 734 | 39.4% |
| skirt-plaid | shirt-stripe-crop | 85 | 32 | 37.6% |
| shorts-denim-cut | camisole-print | 8 | 3 | 37.5% |
| trousers-dark | tee-fitted | 539 | 194 | 36.0% |
| jeans-straight | tee-fitted | 556 | 198 | 35.6% |
| jeans-bootcut | tee-fitted | 556 | 198 | 35.6% |
| blouse-lace | blazer-fitted | 2048 | 727 | 35.5% |
| trousers-dark | tank-fitted | 403 | 143 | 35.5% |
| jeans-straight | tank-fitted | 430 | 151 | 35.1% |
| jeans-bootcut | tank-fitted | 430 | 151 | 35.1% |
| shorts-chain | tee-crew | 1659 | 577 | 34.8% |
| blouse-lace | blazer-navy | 1913 | 644 | 33.7% |
| suit-trousers | tee-crew | 51 | 17 | 33.3% |
| trousers-dark | blouse-office | 361 | 118 | 32.7% |
| jeans-straight | sweater-cable | 737 | 240 | 32.6% |
| jeans-bootcut | sweater-cable | 737 | 240 | 32.6% |
| jeans-straight | blouse-office | 373 | 120 | 32.2% |
| jeans-bootcut | blouse-office | 373 | 120 | 32.2% |
| shorts-chain | tank-fitted | 1605 | 512 | 31.9% |
| shorts-chain | blouse-office | 943 | 300 | 31.8% |
| jeans-classic | top-retro | 19 | 6 | 31.6% |
| suit-trousers | tee-fitted | 51 | 16 | 31.4% |
| blouse-lace | blazer-black | 2020 | 619 | 30.6% |
| shorts-chain | tee-fitted | 1643 | 497 | 30.2% |
| shorts-chain | sweater-cable | 1817 | 535 | 29.4% |
| … | 239 more | | | |

## Lucia

117 parts on a body of 14,517 points (1.68 m).

### Skin showing through clothes

| Garment | Slot | Body points near it | Outside the cloth | Share |
|---|---|---:|---:|---:|
| blazer-black | outer | 59 | 9 | 15.3% ⚠ |
| blazer-fitted | outer | 13 | 0 | 0.0% |
| blazer-navy | outer | 12 | 1 | 8.3% ⚠ |
| blouse-lace | top | 1721 | 37 | 2.1% |
| blouse-office | top | 164 | 23 | 14.0% ⚠ |
| cami | top | 32 | 0 | 0.0% |
| camisole-print | top | 146 | 0 | 0.0% |
| cargo | bottom | 436 | 0 | 0.0% |
| coat-long | outer | 1374 | 18 | 1.3% |
| crop-highneck | top | 52 | 0 | 0.0% |
| crop-sleeveless | top | 36 | 0 | 0.0% |
| crop-tee | top | 163 | 2 | 1.2% |
| dinner-jacket | outer | 1 | 0 | 0.0% |
| hoodie-zip | outer | 1449 | 67 | 4.6% ⚠ |
| jeans-bootcut | bottom | 1197 | 2 | 0.2% |
| jeans-classic | bottom | 48 | 0 | 0.0% |
| jeans-light | bottom | 59 | 0 | 0.0% |
| jeans-straight | bottom | 1344 | 2 | 0.1% |
| keyhole-tank | top | 86 | 0 | 0.0% |
| leggings | bottom | 4 | 0 | 0.0% |
| muscle-tee | top | 166 | 0 | 0.0% |
| polo | top | 1615 | 17 | 1.1% |
| puffer | outer | 102 | 0 | 0.0% |
| shirt-button | top | 285 | 0 | 0.0% |
| shirt-check | top | 616 | 25 | 4.1% ⚠ |
| shirt-stripe-crop | top | 494 | 5 | 1.0% |
| shorts-chain | bottom | 692 | 2 | 0.3% |
| shorts-denim | bottom | 65 | 0 | 0.0% |
| shorts-denim-cut | bottom | 30 | 0 | 0.0% |
| shorts-swim | bottom | 535 | 0 | 0.0% |
| skirt-denim | bottom | 278 | 0 | 0.0% |
| skirt-denim-short | bottom | 225 | 0 | 0.0% |
| skirt-midi | bottom | 613 | 0 | 0.0% |
| skirt-mini | bottom | 392 | 0 | 0.0% |
| skirt-pencil | bottom | 816 | 0 | 0.0% |
| skirt-plaid | bottom | 349 | 7 | 2.0% |
| skirt-suit | bottom | 79 | 0 | 0.0% |
| suit-jacket | outer | 78 | 15 | 19.2% ⚠ |
| suit-trousers | bottom | 79 | 0 | 0.0% |
| sweater-cable | top | 2204 | 5 | 0.2% |
| sweater-knit | top | 320 | 0 | 0.0% |
| tank-fitted | top | 701 | 0 | 0.0% |
| tank-rib | top | 52 | 0 | 0.0% |
| tank-vest | top | 133 | 0 | 0.0% |
| tee-camo | top | 190 | 0 | 0.0% |
| tee-crew | top | 518 | 2 | 0.4% |
| tee-fitted | top | 18 | 0 | 0.0% |
| tee-tucked | top | 1495 | 5 | 0.3% |
| top-offshoulder | top | 1236 | 9 | 0.7% |
| top-retro | top | 2 | 0 | 0.0% |
| trousers-dark | bottom | 1219 | 0 | 0.0% |
| trousers-worn | bottom | 21 | 0 | 0.0% |
| tube-top | top | 54 | 0 | 0.0% |
| vneck-cami | top | 38 | 0 | 0.0% |

6 garment(s) above 3%.

### Layers

623 pairs measured (each top under each jacket, each pair of bottoms under each top). 272 above 3%.

| Inner | Outer | Inner points near | Outside | Share |
|---|---|---:|---:|---:|
| skirt-denim-short | tank-fitted | 25 | 25 | 100.0% |
| skirt-denim-short | tee-crew | 35 | 29 | 82.9% |
| suit-trousers-fitted | sweater-cable | 23 | 18 | 78.3% |
| skirt-denim-short | sweater-cable | 32 | 21 | 65.6% |
| suit-trousers-fitted | tee-crew | 35 | 16 | 45.7% |
| jeans-straight | muscle-tee | 46 | 20 | 43.5% |
| jeans-bootcut | muscle-tee | 46 | 20 | 43.5% |
| suit-trousers | sweater-cable | 51 | 21 | 41.2% |
| shorts-chain | tank-vest | 39 | 16 | 41.0% |
| suit-trousers | tee-fitted | 44 | 18 | 40.9% |
| jeans-straight | tank-vest | 40 | 16 | 40.0% |
| jeans-bootcut | tank-vest | 40 | 16 | 40.0% |
| shorts-chain | muscle-tee | 38 | 15 | 39.5% |
| trousers-dark | muscle-tee | 38 | 14 | 36.8% |
| blouse-lace | dinner-jacket | 1962 | 689 | 35.1% |
| jeans-classic | tee-fitted | 114 | 40 | 35.1% |
| blouse-lace | blazer-fitted | 1895 | 660 | 34.8% |
| trousers-dark | tee-crew | 110 | 38 | 34.5% |
| skirt-denim-short | tee-fitted | 29 | 10 | 34.5% |
| jeans-straight | tee-crew | 116 | 39 | 33.6% |
| jeans-bootcut | tee-crew | 116 | 39 | 33.6% |
| suit-trousers-fitted | tee-fitted | 30 | 10 | 33.3% |
| skirt-denim-short | blouse-office | 30 | 10 | 33.3% |
| suit-trousers | tank-rib | 49 | 16 | 32.7% |
| shorts-chain | tee-crew | 160 | 52 | 32.5% |
| shorts-chain | cami | 243 | 77 | 31.7% |
| suit-trousers | tee-crew | 38 | 12 | 31.6% |
| jeans-straight | cami | 142 | 44 | 31.0% |
| jeans-bootcut | cami | 142 | 44 | 31.0% |
| jeans-straight | sweater-cable | 243 | 74 | 30.5% |
| jeans-bootcut | sweater-cable | 243 | 74 | 30.5% |
| jeans-straight | tee-fitted | 116 | 35 | 30.2% |
| jeans-bootcut | tee-fitted | 116 | 35 | 30.2% |
| shorts-chain | tank-fitted | 641 | 193 | 30.1% |
| trousers-dark | tee-fitted | 108 | 32 | 29.6% |
| shorts-chain | camisole-print | 702 | 207 | 29.5% |
| trousers-dark | cami | 130 | 38 | 29.2% |
| trousers-dark | sweater-cable | 242 | 70 | 28.9% |
| jeans-classic | blouse-office | 97 | 28 | 28.9% |
| skirt-denim-short | tank-rib | 42 | 12 | 28.6% |
| … | 232 more | | | |


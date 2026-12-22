// GTA 6 HQ: the wardrobe's catalogue (the Outfits page, wardrobe.js).
//
// Each item is a 3D `part` built from MakeHuman's open clothing models (ui/models/wardrobe,
// scripts/make_wardrobe_parts.py lists them), or an accessory drawn in code (`acc`: watch, necklace,
// earrings, belt). `source` says where the item comes from, and every card shows it:
//   'game'  a piece named in the released game, with the source that names it (`ref`), shown on
//           the nearest 3D garment in the colour the source gives. Not Rockstar's model.
//   'hq'    a 3D garment offered as it is, in its own colours or others. Not from the game.
// `who` is 'both', 'jason' or 'lucia'; `slot` is where it is worn (one item per slot).
// A variant's `main` is '#rrggbb' (the garment's own light and shade in that colour) or null (its own colours).
(function () {
  const HQ = (id, name, cat, slot, part, variants, extra = {}) => ({ id, name, cat, slot, part, who: 'both', variants, source: 'hq', ...extra });
  const V = (name, main = null, more = {}) => ({ name, main, ...more });
  const OWN = V('As made');
  const HAIR = [V('Black', '#1a1411'), V('Dark brown', '#3a2618'), V('Brown', '#5a3a22'), V('Light brown', '#8a6440'), V('Blond', '#c7a46a'), V('Platinum', '#ddd3c0'), V('Copper', '#8e4521'), V('Pink', '#d4689c')];
  const DENIM = [OWN, V('Indigo', '#2d3f63'), V('Light wash', '#7f9bc2'), V('Black', '#232428'), V('White', '#e6e3dc')];
  const BASIC = (first = OWN) => [first, V('White', '#ebe8e1'), V('Black', '#1d1c20'), V('Heather grey', '#8b8a8f'), V('Navy', '#1f2a46'), V('Olive', '#545b3c'), V('Sunset pink', '#e0789f'), V('Teal', '#2a8a86')];
  const LEATHER = [OWN, V('Black', '#141316'), V('Brown', '#5a3623'), V('Tan', '#9a6b42'), V('Oxblood', '#4b1a1e')];
  const METAL = [V('Gold', '#c9a54a', { metal: '#e3c572' }), V('Silver', '#b9bcc2', { metal: '#dfe1e6' }), V('Rose gold', '#c58b78', { metal: '#e2ab97' })];

  window.WARDROBE = {
    groups: [
      ['head', 'Head', [['hats', 'Hats'], ['caps', 'Caps'], ['beanies', 'Beanies'], ['hair', 'Hairstyles']]],
      ['upper', 'Upper body', [['tees', 'T-shirts'], ['tops', 'Tops'], ['shirts', 'Shirts'], ['hoodies', 'Hoodies'], ['jackets', 'Jackets'], ['coats', 'Coats']]],
      ['lower', 'Lower body', [['jeans', 'Jeans'], ['trousers', 'Trousers'], ['shorts', 'Shorts'], ['skirts', 'Skirts']]],
      ['feet', 'Footwear', [['sneakers', 'Sneakers'], ['boots', 'Boots'], ['dress-shoes', 'Dress shoes'], ['sandals', 'Sandals']]],
      // V4: one item worn as several pieces (ui/wardrobe.js, "sets").
      ['sets', 'One-pieces and outfits', [['dresses', 'Dresses and jumpsuits'], ['swimwear', 'Swimwear'], ['outfits', 'Store outfits']]],
      ['acc', 'Accessories', [['glasses', 'Glasses'], ['watches', 'Watches'], ['necklaces', 'Necklaces'], ['earrings', 'Earrings'], ['belts', 'Belts'], ['other', 'Other accessories']]],
    ],
    slots: [['hat', 'Hat'], ['hair', 'Hair'], ['top', 'Top'], ['outer', 'Over the top'], ['bottom', 'Bottoms'], ['shoes', 'Shoes'],
      ['glasses', 'Glasses'], ['watch', 'Watch'], ['neck', 'Neck'], ['ears', 'Earrings'], ['belt', 'Belt'], ['hands', 'Hands'], ['wrist', 'Bracelet']],
    // What each character wears when the wardrobe is first opened, or reset: their looks in
    // Rockstar's trailers and artwork, as near as these pieces come.
    defaults: {
      jason: { hair: ['hq-hair-short02', 1], top: ['hq-tee-crew', 1], bottom: ['hq-cargo', 1], shoes: ['hq-boots-work', 0], watch: ['hq-watch', 1] },
      lucia: { hair: ['hq-hair-ponytail', 0], top: ['hq-tank-fitted', 2], bottom: ['hq-shorts-denim-cut', 0], shoes: ['hq-sneakers-court', 0], ears: ['hq-hoops', 0], neck: ['hq-chain', 0] },
    },
    items: [
      // ----- head -----
      HQ('hq-hat-fedora', 'Fedora', 'hats', 'hat', 'hat-fedora', [OWN, V('Black', '#1d1b1c'), V('Sand', '#b8a27e'), V('Cream', '#e5dcc8')]),
      HQ('hq-hat-trilby', 'Trilby', 'hats', 'hat', 'hat-trilby', [OWN, V('Charcoal', '#2c2a2e'), V('Straw', '#cdb27a')]),
      HQ('hq-hat-bowler', 'Bowler hat', 'hats', 'hat', 'hat-bowler', [OWN, V('Brown', '#4a2e1d')]),
      HQ('hq-hat-bucket', 'Bucket hat', 'hats', 'hat', 'hat-bucket', [OWN, V('Khaki', '#8c8366'), V('Black', '#232326'), V('Teal', '#2a8a86')]),
      HQ('hq-visor', 'Sun visor', 'hats', 'hat', 'visor', [OWN, V('Black', '#1d1c20'), V('Hot pink', '#d6478a')], { keepHair: true }),
      HQ('hq-cap-patrol', 'Patrol cap', 'caps', 'hat', 'cap-patrol', [OWN, V('Black', '#1c1c1f'), V('Navy', '#1d2a4a'), V('Red', '#a8222a'), V('Tan', '#a58a62')]),
      HQ('hq-cap-flat', 'Flat cap', 'caps', 'hat', 'cap-flat', [OWN, V('Brown tweed', '#5a4636'), V('Black', '#1c1c1f')]),
      HQ('hq-beanie-knit', 'Knit beanie', 'beanies', 'hat', 'beanie-knit', [OWN, V('Black', '#202024'), V('Olive', '#545a3a'), V('Orange', '#d06a26'), V('Grey', '#77767b')]),
      HQ('hq-beanie-slouch', 'Slouchy beanie', 'beanies', 'hat', 'beanie-slouch', [V('Charcoal', '#38373c'), V('Cream', '#ddd4c2'), V('Burgundy', '#5c1d27')]),
      ...[['short02', 'Short, swept back'], ['short01', 'Short crop'], ['short03', 'Short and neat'], ['short04', 'Short with a fringe'], ['messy', 'Messy short'],
        ['crop', 'Close crop'], ['swept-long', 'Swept, collar length'], ['cornrows', 'Cornrows with beads'], ['afro', 'Afro'], ['afro-puff', 'Afro puff'],
        ['ponytail', 'Ponytail'], ['top-bun', 'Top bun'], ['braid', 'Long braid'], ['bob01', 'Bob'], ['bob02', 'Sleek bob'], ['wavy-bob', 'Wavy bob'],
        ['curled-bob', 'Curled-under bob'], ['blunt-bob', 'Blunt bob'], ['long', 'Long and loose'], ['long-straight', 'Long and straight']]
        .map(([p, name]) => HQ(`hq-hair-${p}`, name, 'hair', 'hair', `hair-${p}`, HAIR)),
      // ----- upper body -----
      HQ('hq-tee-crew', 'Crew-neck tee', 'tees', 'top', 'tee-crew', BASIC()),
      HQ('hq-tee-fitted', 'Fitted tee', 'tees', 'top', 'tee-fitted', BASIC()),
      HQ('hq-tee-tucked', 'Tucked tee', 'tees', 'top', 'tee-tucked', BASIC()),
      HQ('hq-tee-camo', 'Camo tee', 'tees', 'top', 'tee-camo', [OWN, V('Sand camo', '#a8946a'), V('Grey camo', '#7a7a76')]),
      HQ('hq-muscle-tee', 'Muscle tee', 'tees', 'top', 'muscle-tee', BASIC()),
      HQ('hq-polo', 'Polo shirt', 'tees', 'top', 'polo', BASIC()),
      HQ('hq-tank-vest', 'Tank vest', 'tops', 'top', 'tank-vest', BASIC()),
      HQ('hq-tank-rib', 'Ribbed tank top', 'tops', 'top', 'tank-rib', BASIC()),
      HQ('hq-tank-fitted', 'Fitted tank top', 'tops', 'top', 'tank-fitted', BASIC()),
      HQ('hq-cami', 'Strappy cami', 'tops', 'top', 'cami', BASIC()),
      HQ('hq-vneck-cami', 'V-neck cami', 'tops', 'top', 'vneck-cami', BASIC()),
      HQ('hq-crop-sleeveless', 'Sleeveless crop top', 'tops', 'top', 'crop-sleeveless', BASIC()),
      HQ('hq-crop-highneck', 'High-neck crop top', 'tops', 'top', 'crop-highneck', BASIC()),
      HQ('hq-crop-tee', 'Cropped tee', 'tops', 'top', 'crop-tee', BASIC()),
      HQ('hq-tube-top', 'Tube top', 'tops', 'top', 'tube-top', BASIC()),
      HQ('hq-camisole-print', 'Floral cami', 'tops', 'top', 'camisole-print', [OWN, V('Black floral', '#2a2328'), V('Mint floral', '#8fcdb2')]),
      HQ('hq-keyhole-tank', 'Leopard keyhole top', 'tops', 'top', 'keyhole-tank', [OWN, V('Black', '#1d1c20')]),
      HQ('hq-top-offshoulder', 'Off-shoulder top', 'tops', 'top', 'top-offshoulder', BASIC()),
      HQ('hq-top-retro', 'Puff-sleeve top', 'tops', 'top', 'top-retro', [OWN, V('White', '#ebe8e1'), V('Black', '#1d1c20'), V('Yellow', '#e2b43b')]),
      HQ('hq-shirt-button', 'Button-down shirt', 'shirts', 'top', 'shirt-button', [OWN, V('White', '#ebe8e1'), V('Light blue', '#9fb7d6'), V('Pink', '#e4a5bd'), V('Olive', '#545b3c')]),
      HQ('hq-shirt-check', 'Pinstripe shirt', 'shirts', 'top', 'shirt-check', [OWN, V('Navy', '#1f2a46'), V('Teal', '#2a8a86')]),
      HQ('hq-shirt-stripe-crop', 'Striped crop sweater', 'shirts', 'top', 'shirt-stripe-crop', [OWN, V('Navy stripe', '#1f2a46'), V('Red stripe', '#a8222a')]),
      HQ('hq-blouse-lace', 'Lace-up blouse', 'shirts', 'top', 'blouse-lace', [OWN, V('Black', '#1d1c20'), V('Blush', '#e6b3b8')]),
      HQ('hq-blouse-office', 'Pinstripe blouse', 'shirts', 'top', 'blouse-office', [OWN, V('White', '#ebe8e1'), V('Black', '#1d1c20')]),
      HQ('hq-sweater-knit', 'Knit sweater', 'shirts', 'top', 'sweater-knit', [OWN, V('Cream', '#ddd4c2'), V('Charcoal', '#38373c'), V('Burgundy', '#5c1d27')]),
      HQ('hq-sweater-cable', 'Cable-knit sweater', 'shirts', 'top', 'sweater-cable', [OWN, V('Cream', '#ddd4c2'), V('Navy', '#1f2a46'), V('Forest', '#2f4a33')]),
      HQ('hq-hoodie-zip', 'Zip hoodie', 'hoodies', 'outer', 'hoodie-zip', [OWN, V('Grey marl', '#7f7e83'), V('Black', '#1d1c20'), V('Washed pink', '#cf8aa6'), V('Navy', '#1f2a46')]),
      HQ('hq-puffer', 'Puffer jacket', 'jackets', 'outer', 'puffer', [OWN, V('Black', '#1b1b1e'), V('Orange', '#d6662a'), V('Silver', '#b9bcc2')]),
      HQ('hq-suit-jacket', 'Suit jacket and tie', 'jackets', 'outer', 'suit-jacket', [OWN, V('Navy', '#1f2a46'), V('Cream', '#ddd4c2'), V('Pastel blue', '#9cc3dd')]),
      HQ('hq-blazer-navy', 'Suit jacket and red tie', 'jackets', 'outer', 'blazer-navy', [OWN, V('Black', '#18171a'), V('Grey', '#68676c'), V('Tan', '#a8835a')]),
      HQ('hq-blazer-black', 'Fitted blazer and shirt', 'jackets', 'outer', 'blazer-black', [OWN, V('White', '#ebe8e1'), V('Crimson', '#8e1f2b'), V('Hot pink', '#d6478a')]),
      HQ('hq-blazer-fitted', 'Slim suit jacket and tie', 'jackets', 'outer', 'blazer-fitted', [OWN, V('Black', '#18171a'), V('Crimson', '#8e1f2b'), V('Cream', '#ddd4c2')]),
      HQ('hq-dinner-jacket', 'Dinner jacket and bow tie', 'jackets', 'outer', 'dinner-jacket', [OWN, V('Black', '#18171a'), V('Burgundy', '#5c1d27')]),
      HQ('hq-coat-long', 'Long open coat', 'coats', 'outer', 'coat-long', [OWN, V('Camel', '#a8835a'), V('Charcoal', '#33323a'), V('Black', '#18171a')]),
      // ----- lower body -----
      HQ('hq-jeans-classic', 'Classic jeans', 'jeans', 'bottom', 'jeans-classic', DENIM),
      HQ('hq-jeans-straight', 'Straight-leg jeans', 'jeans', 'bottom', 'jeans-straight', DENIM),
      HQ('hq-jeans-bootcut', 'Bootcut jeans', 'jeans', 'bottom', 'jeans-bootcut', DENIM),
      HQ('hq-jeans-skinny', 'Skinny jeans', 'jeans', 'bottom', 'jeans-skinny', DENIM),
      HQ('hq-jeans-light', 'Light-wash jeans', 'jeans', 'bottom', 'jeans-light', DENIM),
      HQ('hq-cargo', 'Cargo trousers', 'trousers', 'bottom', 'cargo', [OWN, V('Khaki', '#7e7457'), V('Olive', '#4f553a'), V('Black', '#1f1f22'), V('Sand', '#b3a07c')]),
      HQ('hq-trousers-dark', 'Straight trousers', 'trousers', 'bottom', 'trousers-dark', [OWN, V('Navy', '#212b45'), V('Stone', '#b6ab92'), V('White', '#e7e4dc')]),
      HQ('hq-trousers-worn', 'Worn work trousers', 'trousers', 'bottom', 'trousers-worn', [OWN, V('Brown', '#5a3a26'), V('Black', '#1f1f22')]),
      HQ('hq-trousers-patched', 'Patched jeans', 'jeans', 'bottom', 'trousers-patched', DENIM),
      HQ('hq-suit-trousers', 'Suit trousers', 'trousers', 'bottom', 'suit-trousers', [OWN, V('Navy', '#1f2a46'), V('Cream', '#ddd4c2'), V('Pastel blue', '#9cc3dd')]),
      HQ('hq-suit-trousers-fitted', 'Tailored trousers', 'trousers', 'bottom', 'suit-trousers-fitted', [OWN, V('Black', '#18171a'), V('Crimson', '#8e1f2b'), V('Cream', '#ddd4c2')]),
      HQ('hq-leggings', 'Leggings', 'trousers', 'bottom', 'leggings', [OWN, V('Black', '#18171a'), V('Grey', '#68676c'), V('Hot pink', '#d6478a')]),
      HQ('hq-shorts-denim', 'Denim hot pants', 'shorts', 'bottom', 'shorts-denim', DENIM),
      HQ('hq-shorts-denim-cut', 'Cut-off denim shorts', 'shorts', 'bottom', 'shorts-denim-cut', DENIM),
      HQ('hq-shorts-chain', 'Knee shorts with chain', 'shorts', 'bottom', 'shorts-chain', [OWN, V('Khaki', '#8d8162'), V('Navy', '#212b45'), V('Olive', '#4f553a')]),
      HQ('hq-shorts-swim', 'Board shorts', 'shorts', 'bottom', 'shorts-swim', [OWN, V('Teal', '#2a8a86'), V('Red', '#a8222a'), V('Black', '#1d1c20')]),
      HQ('hq-skirt-denim', 'Denim skirt', 'skirts', 'bottom', 'skirt-denim', DENIM),
      HQ('hq-skirt-denim-short', 'Distressed denim mini', 'skirts', 'bottom', 'skirt-denim-short', DENIM),
      HQ('hq-skirt-mini', 'Mini skirt', 'skirts', 'bottom', 'skirt-mini', [OWN, V('Hot pink', '#d6478a'), V('White', '#ebe8e1'), V('Leopard brown', '#9a6b3c')]),
      HQ('hq-skirt-pencil', 'Pencil skirt', 'skirts', 'bottom', 'skirt-pencil', [OWN, V('Crimson', '#8e1f2b'), V('Cream', '#ddd4c2')]),
      HQ('hq-skirt-plaid', 'Pleated plaid mini', 'skirts', 'bottom', 'skirt-plaid', [OWN, V('Red plaid', '#a8222a'), V('Grey plaid', '#77767b')]),
      HQ('hq-skirt-midi', 'Flared midi skirt', 'skirts', 'bottom', 'skirt-midi', [OWN, V('Black', '#1b1a1e'), V('Champagne', '#cdb48c')]),
      HQ('hq-skirt-suit', 'Suit skirt', 'skirts', 'bottom', 'skirt-suit', [OWN, V('White', '#ebe8e1'), V('Crimson', '#8e1f2b')]),
      // ----- footwear -----
      HQ('hq-sneakers-hi', 'High-top sneakers', 'sneakers', 'shoes', 'sneakers-hi', [OWN, V('White', '#ebe8e1'), V('Black', '#1d1c20'), V('Teal', '#2a8a86')]),
      HQ('hq-runners', 'Running shoes', 'sneakers', 'shoes', 'runners', [OWN, V('White', '#ebe8e1'), V('Hot pink', '#d6478a')]),
      HQ('hq-sneakers-court', 'Court sneakers', 'sneakers', 'shoes', 'sneakers-court', [OWN, V('Black', '#1d1c20'), V('Red', '#a8222a')]),
      HQ('hq-slip-ons', 'Slip-ons', 'sneakers', 'shoes', 'slip-ons', [OWN, V('White', '#ebe8e1'), V('Checker grey', '#77767b')]),
      HQ('hq-trainers-white', 'Retro trainers', 'sneakers', 'shoes', 'trainers-white', [OWN, V('Black', '#1d1c20')]),
      HQ('hq-trainers-blue', 'Suede trainers', 'sneakers', 'shoes', 'trainers-blue', [OWN, V('Green', '#2f6a45'), V('Burgundy', '#5c1d27')]),
      HQ('hq-boots-work', 'Work boots', 'boots', 'shoes', 'boots-work', LEATHER),
      HQ('hq-boots-ankle', 'Chelsea boots', 'boots', 'shoes', 'boots-ankle', LEATHER),
      HQ('hq-boots-ankle-heel', 'Heeled ankle boots', 'boots', 'shoes', 'boots-ankle-heel', [OWN, V('Black', '#141316'), V('Tan', '#9a6b42')]),
      HQ('hq-boots-biker', 'Biker boots', 'boots', 'shoes', 'boots-biker', LEATHER),
      HQ('hq-boots-biker-f', 'Buckled biker boots', 'boots', 'shoes', 'boots-biker-f', LEATHER),
      HQ('hq-boots-knee', 'Knee-high boots', 'boots', 'shoes', 'boots-knee', [OWN, V('Brown', '#5a3623'), V('White', '#ebe8e1')]),
      HQ('hq-heels-booties', 'Stiletto booties', 'dress-shoes', 'shoes', 'heels-booties', [OWN, V('Black', '#141316'), V('Nude', '#c79d82')]),
      HQ('hq-loafers', 'Loafers', 'dress-shoes', 'shoes', 'loafers', LEATHER),
      HQ('hq-derbies', 'Derby shoes', 'dress-shoes', 'shoes', 'derbies', LEATHER),
      HQ('hq-oxfords', 'Oxford shoes', 'dress-shoes', 'shoes', 'oxfords', LEATHER),
      HQ('hq-monk-straps', 'Monk-strap shoes', 'dress-shoes', 'shoes', 'monk-straps', LEATHER),
      HQ('hq-flip-flops', 'Flip-flops', 'sandals', 'shoes', 'flip-flops', [OWN, V('Black', '#1d1c20'), V('Hot pink', '#d6478a')]),
      HQ('hq-sandals', 'Strappy sandals', 'sandals', 'shoes', 'sandals', [OWN, V('Black', '#1d1c20'), V('Tan', '#9a6b42')]),
      // ----- accessories -----
      HQ('hq-shades-aviator', 'Aviator sunglasses', 'glasses', 'glasses', 'shades-aviator', [OWN]),
      HQ('hq-shades-sport', 'Sport sunglasses', 'glasses', 'glasses', 'shades-sport', [OWN]),
      HQ('hq-shades-round', 'Round sunglasses', 'glasses', 'glasses', 'shades-round', [OWN]),
      HQ('hq-glasses-rimless', 'Rimless glasses', 'glasses', 'glasses', 'glasses-rimless', [OWN]),
      HQ('hq-glasses-square', 'Square glasses', 'glasses', 'glasses', 'glasses-square', [OWN]),
      HQ('hq-glasses-round', 'Round leopard glasses', 'glasses', 'glasses', 'glasses-round', [OWN]),
      HQ('hq-watch', 'Steel watch', 'watches', 'watch', null, [V('Black strap', '#1b1b1d', { metal: '#b9bcc2' }), V('Steel', '#a7aab0', { metal: '#dfe1e6' }), V('Gold', '#c9a54a', { metal: '#e3c572' })], { acc: 'watch' }),
      HQ('hq-chain', 'Chain with pendant', 'necklaces', 'neck', null, METAL, { acc: 'necklace' }),
      HQ('hq-hoops', 'Hoop earrings', 'earrings', 'ears', null, METAL, { acc: 'earrings' }),
      HQ('hq-belt', 'Leather belt', 'belts', 'belt', null, [V('Black', '#18171a', { metal: '#b9bcc2' }), V('Brown', '#4a2e1d', { metal: '#c9a54a' }), V('Tan', '#9a6b42', { metal: '#b9bcc2' })], { acc: 'belt' }),
      HQ('hq-gloves', 'Leather gloves', 'other', 'hands', 'gloves', [OWN, V('Black', '#141316'), V('Tan', '#9a6b42')]),
    ],
  };
}());

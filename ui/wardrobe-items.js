// GTA 6 HQ: the wardrobe's catalogue (the Outfits page, wardrobe.js).
//
// Every item is drawn by ui/wardrobe3d.js from its `shape`; no picture or model from the game is used.
// `source` says where the item comes from, and the page shows it on every card:
//   'game'  a piece named in the released game, with the source that names it (`ref`). The 3D piece
//           is this app's stand-in in the item's colours, not Rockstar's model.
//   'hq'    a piece designed for this app, to fill out the categories. Not from the game.
// `who` is 'both', 'jason' or 'lucia'; `slot` is where it is worn (one item per slot).
// Colours are '#rrggbb' for each role a shape uses (main, trim, sole, metal, lens, glass).
(function () {
  const HQ = (id, name, cat, slot, shape, who, variants, extra = {}) => ({ id, name, cat, slot, shape, who, variants, source: 'hq', ...extra });
  const V = (name, main, more = {}) => ({ name, main, ...more });

  window.WARDROBE = {
    // The order of the browser on the left: group, then its categories.
    groups: [
      ['head', 'Head', [['hats', 'Hats'], ['caps', 'Caps'], ['beanies', 'Beanies'], ['hair', 'Hairstyles']]],
      ['upper', 'Upper body', [['tees', 'T-shirts'], ['shirts', 'Shirts'], ['hoodies', 'Hoodies'], ['jackets', 'Jackets'], ['coats', 'Coats'], ['vests', 'Vests']]],
      ['lower', 'Lower body', [['jeans', 'Jeans'], ['trousers', 'Trousers'], ['shorts', 'Shorts'], ['skirts', 'Skirts']]],
      ['feet', 'Footwear', [['sneakers', 'Sneakers'], ['boots', 'Boots'], ['dress-shoes', 'Dress shoes'], ['sandals', 'Sandals']]],
      ['acc', 'Accessories', [['glasses', 'Glasses'], ['watches', 'Watches'], ['necklaces', 'Necklaces'], ['earrings', 'Earrings'], ['belts', 'Belts'], ['other', 'Other accessories']]],
    ],
    // Slots, in the order the equipped strip shows them.
    slots: [['hat', 'Hat'], ['hair', 'Hair'], ['top', 'Top'], ['outer', 'Over the top'], ['bottom', 'Bottoms'], ['shoes', 'Shoes'],
      ['glasses', 'Glasses'], ['watch', 'Watch'], ['neck', 'Neck'], ['ears', 'Earrings'], ['belt', 'Belt'], ['hands', 'Hands']],
    // What each character wears when the wardrobe is first opened, or reset. Their looks in
    // Rockstar's trailers and artwork, as near as these pieces come.
    defaults: {
      jason: { hair: ['hq-hair-swept', 0], top: ['hq-tee-crew', 0], outer: ['hq-shirt-camp', 0], bottom: ['hq-trousers-cargo', 0], shoes: ['hq-sneakers-court', 1], watch: ['hq-watch-steel', 0] },
      lucia: { hair: ['hq-hair-ponytail', 0], top: ['hq-tank-ribbed', 0], bottom: ['hq-shorts-denim-cut', 0], shoes: ['hq-sneakers-court', 0], ears: ['hq-ear-hoops', 0], neck: ['hq-neck-chain', 0] },
    },
    items: [
      // ----- head -----
      HQ('hq-hat-fedora', 'Short-brim fedora', 'hats', 'hat', 'brimmed', 'both', [V('Charcoal', '#2c2a2e', { trim: '#121113' }), V('Sand', '#b8a27e', { trim: '#4a3423' }), V('Cream', '#e5dcc8', { trim: '#2b2b2b' })]),
      HQ('hq-hat-cowboy', 'Wide-brim ranch hat', 'hats', 'hat', 'cowboy', 'both', [V('Tan', '#9a7650', { trim: '#3a2817' }), V('Black', '#1d1b1c', { trim: '#5a4a3a' })]),
      HQ('hq-hat-bucket', 'Bucket hat', 'hats', 'hat', 'bucket', 'both', [V('Khaki', '#8c8366'), V('Washed black', '#2f2f33'), V('Palm print teal', '#2f8f8a')]),
      HQ('hq-cap-curved', 'Curved-peak cap', 'caps', 'hat', 'cap', 'both', [V('Black', '#1c1c1f', { trim: '#1c1c1f' }), V('Navy', '#1d2a4a', { trim: '#1d2a4a' }), V('Red', '#a8222a', { trim: '#7a161c' }), V('White', '#ecebe6', { trim: '#ecebe6' })]),
      HQ('hq-beanie-rib', 'Ribbed beanie', 'beanies', 'hat', 'beanie', 'both', [V('Black', '#202024', { trim: '#18181b' }), V('Olive', '#545a3a', { trim: '#464b30' }), V('Orange', '#d06a26', { trim: '#b35a1f' })]),
      HQ('hq-hair-swept', 'Swept back', 'hair', 'hair', 'hair:swept', 'both', [V('Dark brown', '#3b2a1e'), V('Black', '#18130f'), V('Bleached', '#c9b48a')]),
      HQ('hq-hair-spikes', 'Textured spikes', 'hair', 'hair', 'hair:spikes', 'both', [V('Dark brown', '#3b2a1e'), V('Light blond', '#d8c08c')]),
      HQ('hq-hair-buzz', 'Buzz cut', 'hair', 'hair', 'hair:buzz', 'both', [V('Dark brown', '#3b2a1e'), V('Black', '#18130f')]),
      HQ('hq-hair-ponytail', 'High ponytail', 'hair', 'hair', 'hair:ponytail', 'both', [V('Black-brown', '#1f1510'), V('Brown', '#4a3020'), V('Copper', '#8a4a26')]),
      HQ('hq-hair-bun', 'Top bun', 'hair', 'hair', 'hair:bun', 'both', [V('Black-brown', '#1f1510'), V('Brown', '#4a3020')]),
      HQ('hq-hair-waves', 'Loose waves', 'hair', 'hair', 'hair:waves', 'both', [V('Black-brown', '#1f1510'), V('Caramel', '#7a5232'), V('Pink rinse', '#c46b97')]),
      // ----- upper body -----
      HQ('hq-tee-crew', 'Crew-neck tee', 'tees', 'top', 'tee', 'both', [V('White', '#e9e7e1'), V('Black', '#1e1e21'), V('Heather grey', '#8d8c90'), V('Sunset pink', '#e0789f')]),
      HQ('hq-tank-ribbed', 'Ribbed tank top', 'tees', 'top', 'tank', 'both', [V('Black', '#1d1c20'), V('White', '#ebe8e2'), V('Olive', '#5b6141')]),
      HQ('hq-crop-tee', 'Cropped tee', 'tees', 'top', 'crop', 'lucia', [V('White', '#ebe8e2'), V('Black', '#1d1c20'), V('Lilac', '#a98bd0')]),
      HQ('hq-shirt-oxford', 'Long-sleeve shirt', 'shirts', 'top', 'shirt', 'both', [V('Light blue', '#9fb7d6', { trim: '#e9edf3' }), V('White', '#ecebe6', { trim: '#ffffff' }), V('Black', '#1f1f22', { trim: '#2c2c30' })]),
      HQ('hq-polo-pique', 'Piqué polo', 'shirts', 'top', 'polo', 'both', [V('Navy', '#1f2a46', { trim: '#e9e7e1' }), V('Mint', '#9fd3bd', { trim: '#ffffff' }), V('Black', '#1d1c20', { trim: '#c9a54a' })]),
      HQ('hq-shirt-camp', 'Open short-sleeve shirt', 'shirts', 'outer', 'openshirt', 'both', [V('Washed blue', '#5f7f9c'), V('Olive', '#5b6141'), V('Palm print teal', '#2f8f8a'), V('Coral', '#d9705a')]),
      HQ('hq-hoodie-pullover', 'Pullover hoodie', 'hoodies', 'top', 'hoodie', 'both', [V('Grey marl', '#7f7e83', { trim: '#6a696e' }), V('Black', '#1d1c20', { trim: '#141416' }), V('Washed pink', '#cf8aa6', { trim: '#b47790' })]),
      HQ('hq-jacket-leather', 'Leather jacket', 'jackets', 'outer', 'jacket', 'both', [V('Black', '#18171a', { trim: '#0f0f11' }), V('Brown', '#5a3623', { trim: '#3e2416' })]),
      HQ('hq-jacket-denim', 'Denim jacket', 'jackets', 'outer', 'jacket', 'both', [V('Mid wash', '#4f6c95', { trim: '#425b80' }), V('Black wash', '#2b2d33', { trim: '#222428' })]),
      HQ('hq-jacket-varsity', 'Varsity jacket', 'jackets', 'outer', 'varsity', 'both', [V('Black and cream', '#1d1c20', { trim: '#e8e0cc' }), V('Teal and white', '#1f7c7a', { trim: '#f0efe9' }), V('Maroon and gold', '#5e1b25', { trim: '#d3a94a' })]),
      HQ('hq-jacket-puffer', 'Short puffer', 'jackets', 'outer', 'puffer', 'both', [V('Black', '#1b1b1e'), V('Orange', '#d6662a'), V('Silver', '#b9bcc2')]),
      HQ('hq-coat-trench', 'Long coat', 'coats', 'outer', 'coat', 'both', [V('Camel', '#a8835a'), V('Charcoal', '#33323a'), V('Black', '#18171a')]),
      HQ('hq-vest-utility', 'Utility vest', 'vests', 'outer', 'vest', 'both', [V('Olive', '#4f553a'), V('Black', '#1d1c20'), V('Tan', '#9b8463')]),
      // ----- lower body -----
      HQ('hq-jeans-slim', 'Slim jeans', 'jeans', 'bottom', 'slim', 'both', [V('Indigo', '#2e4266'), V('Black', '#1d1e22'), V('Light wash', '#7d98bd')]),
      HQ('hq-jeans-straight', 'Straight jeans', 'jeans', 'bottom', 'trousers', 'both', [V('Mid wash', '#4f6c95'), V('Indigo', '#2e4266')]),
      HQ('hq-trousers-cargo', 'Cargo trousers', 'trousers', 'bottom', 'cargo', 'both', [V('Khaki', '#7e7457'), V('Black', '#1f1f22'), V('Olive', '#4f553a')]),
      HQ('hq-trousers-chino', 'Pleated trousers', 'trousers', 'bottom', 'loose', 'both', [V('Stone', '#b6ab92'), V('Navy', '#212b45'), V('White', '#e7e4dc')]),
      HQ('hq-shorts-chino', 'Knee shorts', 'shorts', 'bottom', 'shorts', 'both', [V('Khaki', '#8d8162'), V('Navy', '#212b45'), V('Floral teal', '#2f8f8a')]),
      HQ('hq-shorts-denim-cut', 'Cut-off denim shorts', 'shorts', 'bottom', 'hotpants', 'both', [V('Light wash', '#7d98bd'), V('Mid wash', '#4f6c95'), V('Black', '#1f2024')]),
      HQ('hq-skirt-mini', 'Mini skirt', 'skirts', 'bottom', 'skirt', 'both', [V('Black', '#1b1a1e'), V('Denim', '#4f6c95'), V('Hot pink', '#d6478a')]),
      HQ('hq-skirt-midi', 'Midi skirt', 'skirts', 'bottom', 'midi', 'both', [V('Satin champagne', '#cdb48c'), V('Black', '#1b1a1e'), V('Leopard brown', '#9a6b3c')]),
      // ----- footwear -----
      HQ('hq-sneakers-court', 'Court sneakers', 'sneakers', 'shoes', 'sneaker', 'both', [V('White', '#ecebe6', { sole: '#d9d6cf' }), V('Black', '#1e1e21', { sole: '#ecebe6' }), V('Red', '#b4262d', { sole: '#ecebe6' })]),
      HQ('hq-boots-work', 'Work boots', 'boots', 'shoes', 'boot', 'both', [V('Wheat', '#b98a4e', { sole: '#3b2a1c' }), V('Black', '#1c1b1e', { sole: '#121214' }), V('Brown', '#5a3623', { sole: '#1d1712' })]),
      HQ('hq-shoes-loafer', 'Loafers', 'dress-shoes', 'shoes', 'dress', 'both', [V('Black', '#141416', { sole: '#0e0e0f' }), V('Oxblood', '#4b1a1e', { sole: '#171012' }), V('Tan', '#8a5a33', { sole: '#2a1c12' })]),
      HQ('hq-sandals-slides', 'Slides', 'sandals', 'shoes', 'sandal', 'both', [V('Black', '#1e1e21', { sole: '#2a2a2e' }), V('White', '#ecebe6', { sole: '#d6d3cc' })]),
      // ----- accessories -----
      HQ('hq-glasses-round', 'Round glasses', 'glasses', 'glasses', 'glasses', 'both', [V('Gold', '#c9a54a', { glass: '#cfe6f5' }), V('Black', '#1b1b1d', { glass: '#cfe6f5' })]),
      HQ('hq-glasses-shades', 'Sunglasses', 'glasses', 'glasses', 'shades', 'both', [V('Black', '#18181a', { lens: '#1d2230' }), V('Gold with pink lenses', '#c9a54a', { lens: '#c45a86' }), V('Silver with blue lenses', '#b9bcc2', { lens: '#2f5f99' })]),
      HQ('hq-watch-steel', 'Steel watch', 'watches', 'watch', 'watch', 'both', [V('Steel', '#a7aab0', { metal: '#d9dbe0' }), V('Gold', '#c9a54a', { metal: '#e8cc7a' }), V('Black strap', '#1b1b1d', { metal: '#a7aab0' })]),
      HQ('hq-neck-chain', 'Chain with pendant', 'necklaces', 'neck', 'necklace', 'both', [V('Gold', '#d4b25a', { metal: '#d4b25a' }), V('Silver', '#c7c9cf', { metal: '#c7c9cf' })]),
      HQ('hq-ear-hoops', 'Hoop earrings', 'earrings', 'ears', 'earrings', 'both', [V('Gold', '#d4b25a', { metal: '#d4b25a' }), V('Silver', '#c7c9cf', { metal: '#c7c9cf' })]),
      HQ('hq-belt-leather', 'Leather belt', 'belts', 'belt', 'belt', 'both', [V('Black', '#18171a', { metal: '#b9bcc2' }), V('Brown', '#4a2e1d', { metal: '#c9a54a' })]),
      HQ('hq-bandana', 'Neck bandana', 'other', 'neck', 'bandana', 'both', [V('Red', '#a8222a'), V('Black', '#1d1c20'), V('Navy', '#1f2a46')]),
      HQ('hq-gloves', 'Driving gloves', 'other', 'hands', 'gloves', 'both', [V('Black', '#18171a'), V('Tan', '#9b7450')]),
      HQ('hq-wristband', 'Sweatband', 'other', 'hands', 'wristband', 'both', [V('Black', '#1d1c20'), V('White', '#ecebe6')]),
    ],
  };
}());

// GTA 6 HQ: the map: pins, cards, filters, the side panel, routes and the 3D view.
// Part of the app's main script, split by subject. The parts share one global scope and load in this
// order (ui/index.html): core.js, splash.js, home.js, encyclopedia.js, media.js, map.js, search.js, app.js.

// ---------- map ----------

// Pin categories come from `map.categories` in the data; these three are the
// fallback for a data file that does not declare any.
const DEFAULT_PIN_CATEGORIES = [
  { key: 'regions', label: 'Regions', color: 'accent-pink-strong', zoom: 2.5 },
  { key: 'districts', label: 'Vice City districts', color: 'text-primary' },
  { key: 'landmarks', label: 'Landmarks', color: 'accent-yellow' },
];
/** Pins listed per category before "Show all". */
const MAP_LIST_PAGE = 40;
/** Groups of places folded by hand in the map's side list (they stay that way while the app is open). */
const mapFolded = new Map();
/** The symbol for each group of places: on its rail button and on badges for places with no game icon. */
const GROUP_ICON = {
  regions: 'globe', districts: 'map', landmarks: 'star', key: 'pin', crime: 'target', collectibles: 'gem',
  missions: 'flag', activities: 'gamepad', services: 'car', guns: 'shield', style: 'store', food: 'store',
};

const validPosition = (m) => [m.x, m.y].every((v) => typeof v === 'number' && v >= 0 && v <= 1);

/**
 * Every pin on the map: the markers listed under `map.markers`, plus any
 * entry that has its own `x`/`y` (unless a marker already points at it).
 * Closed spoiler entries get no pin.
 */
function mapPins() {
  const markers = (state.wiki.map?.markers || []).filter(validPosition).map((m) => {
    const target = resolve(m.location ? `locations/${m.location}` : m.entry);
    // A hand-placed marker stays, but shows nothing from a closed spoiler entry. A marker marked
    // as a spoiler itself (a mission found after launch) keeps its place but not its name.
    const open = target && !isHidden(target.section, target.entry);
    const hidden = (Boolean(target) && !open) || (m.spoiler === true && !showSpoilers);
    return {
      name: hidden ? 'Spoiler' : m.name, keyName: m.name, spoilerMarker: m.spoiler === true, category: m.category || 'landmarks', x: m.x, y: m.y, target, kind: m.kind || '', via: m.via || '', guide: m.guide || null,
      // A pin moved onto a surveyed place keeps where (and under what name) it used to be, for its saved marks.
      ox: m.ox, oy: m.oy, oname: m.oname, open: m.open || '', shot: hidden ? null : m.shot || null,
      summary: hidden ? '' : m.summary || (open ? target.entry.summary : ''),
      ref: target ? `${target.section}/${target.entry.slug}` : null,
      // The entry's picture, or one given to the marker itself (a place with no entry of its own).
      image: hidden ? null : (open && target.entry.image) || m.image || null,
      hidden,
    };
  });
  const taken = new Set(markers.map((m) => m.ref).filter(Boolean));
  const fromEntries = state.wiki.categories.flatMap((c) => (state.wiki[c.key] || [])
    .filter((entry) => validPosition(entry) && !taken.has(`${c.key}/${entry.slug}`) && !isHidden(c.key, entry))
    .map((entry) => ({
      name: entry.name, category: entry.pin || c.key, x: entry.x, y: entry.y, summary: entry.summary,
      target: { section: c.key, entry }, ref: `${c.key}/${entry.slug}`, image: entry.image,
    })));
  return [...markers, ...fromEntries];
}

/** Robbery runs: each kind of target on the map, which pins it covers, and its Robbery Planner page. */
const ROBBERY_TYPES = [
  { key: 'small-banks', label: 'Small banks', page: 3, test: (p) => p.kind === 'Bank Jobs' },
  { key: 'big-banks', label: 'Big banks (vaults)', page: 4, test: (p) => p.kind === 'Big Bank Jobs' },
  { key: 'pawn-shops', label: 'Pawn shops', page: 5, test: (p) => p.kind === 'Smash and Grabs' && /pawn/i.test(p.keyName || p.name) },
  { key: 'jewelry-stores', label: 'Jewelry stores', page: 6, test: (p) => p.kind === 'Smash and Grabs' && !/pawn/i.test(p.keyName || p.name) },
  { key: 'payday-loans', label: 'Payday loan stores', page: 7, test: (p) => p.kind === 'Payday Loan Stores' },
  { key: 'atms', label: 'ATMs', page: 8, test: (p) => p.kind === 'ATMs' },
  { key: 'gang-operations', label: 'Gang operations', page: 10, test: (p) => p.kind === 'Gang Operations' },
];
window.ROBBERY_TYPES = ROBBERY_TYPES;

/**
 * A short order to visit every spot once, starting from `start` ({x, y}): nearest first, then
 * improved by reversing any stretch that makes the way shorter (2-opt). `dist` gives how far apart two
 * spots are (by road, from routes.js); without it, straight lines in map proportions. Pin positions
 * are approximate, so this is a sensible order, not an exact one.
 */
function shortRun(spots, start, width, height, dist) {
  const d = dist || ((a, b) => Math.hypot((a.x - b.x) * width, (a.y - b.y) * height));
  const left = spots.slice();
  const order = [];
  let at = start;
  while (left.length) {
    let best = 0;
    for (let k = 1; k < left.length; k++) if (d(at, left[k]) < d(at, left[best])) best = k;
    at = left.splice(best, 1)[0];
    order.push(at);
  }
  const path = [start, ...order];
  for (let improved = true, rounds = 0; improved && rounds < 50; rounds++) {
    improved = false;
    for (let i = 1; i < path.length - 1; i++) {
      for (let j = i + 1; j < path.length; j++) {
        const before = d(path[i - 1], path[i]) + (j + 1 < path.length ? d(path[j], path[j + 1]) : 0);
        const after = d(path[i - 1], path[j]) + (j + 1 < path.length ? d(path[i], path[j + 1]) : 0);
        if (after + 1e-9 < before) { path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse()); improved = true; }
      }
    }
  }
  return path.slice(1);
}

/** A stable name for a pin, for favourites and collections: its entry, or its name and place. */
const pinKey = (pin) => (pin.ref ? `e:${pin.ref}` : `p:${pin.oname || pin.keyName || pin.name}@${(pin.ox ?? pin.x).toFixed(3)},${(pin.oy ?? pin.y).toFixed(3)}`);
/** What "Mark discovered" saves for a pin: its entry (shared with the entry page), or the pin itself. */
const foundKey = (pin) => pin.ref || pinKey(pin);

/** How near counts as "nearby", from the Settings page (map widths: about 2%, 4% or 7%). */
const NEAR_RADIUS = { small: 0.02, medium: 0.04, large: 0.07 };
const nearRadius = () => NEAR_RADIUS[prefs.get('near-radius')] || NEAR_RADIUS.medium;

/** Up to `limit` other pins within the nearby radius of a spot, nearest first (map proportions kept). */
function nearbyPins(pins, x, y, limit = 5, skip = -1) {
  const { width, height } = state.wiki.map;
  const r = nearRadius() * width;
  return pins.map((pin, i) => ({ i, d: Math.hypot((pin.x - x) * width, (pin.y - y) * height) }))
    .filter((n) => n.i !== skip && n.d <= r && !pins[n.i].hidden)
    .sort((a, b) => a.d - b.d)
    .slice(0, limit);
}

/** Labels of the two toggles on a card (and their icons), so redrawing them keeps the same look. */
const favLabel = (on) => `${icon(on ? 'star-fill' : 'star')}Favourite`;
const foundLabel = (on) => `${icon(on ? 'check-circle' : 'pin')}${on ? 'Discovered' : 'Mark discovered'}`;
/** The card's wide Found row: the word, then a box that fills with a tick once found. */
const foundRow = (on) => `<span>Found</span><span class="map-card-box" aria-hidden="true">${on ? icon('check') : ''}</span>`;
const favStar = (on) => icon(on ? 'star-fill' : 'star');

/** The card a map pin opens: picture, what it is, its entry, actions, nearby pins and the 100% Guide pages about it. */
function pinCard(pin, categoryLabel, extra = {}) {
  const { target } = pin;
  const link = target && !pin.hidden ? entryLink(target.section, target.entry.slug) : '';
  const key = pinKey(pin);
  const fav = UserStore.has('favourites', key);
  const found = UserStore.has('discovered', foundKey(pin));
  const i = extra.index ?? -1;
  const near = extra.nearby || [];
  const related = extra.related || [];
  const seq = extra.seq; // { pos, total, prev, next } among the places of the same kind
  const kind = pin.kind || categoryLabel;
  // Its own picture; or a screenshot of the place from Open GTA 6 Map (fetched once, then kept); or
  // else an in-game picture taken at or near it (said so on the picture).
  const shot = !pin.image && pin.shot && !pin.hidden ? `/map-shots/${encodeURIComponent(pin.shot)}` : '';
  const banner = !pin.image && !shot && extra.banner ? extra.banner : null;
  const bannerLink = banner?.ref && resolve(banner.ref) ? entryLink(resolve(banner.ref).section, resolve(banner.ref).entry.slug) : link;
  return `<div class="map-card${pin.image || shot || banner ? ' has-image' : ''}" data-pin="${i}">
    ${pin.image ? `<a class="map-card-pic"${link ? ` href="${link}"` : ''}><img src="${esc(pin.image)}" alt="" loading="lazy"></a>`
    : shot ? `<a class="map-card-pic map-card-shot"><img src="${shot}" alt="" loading="lazy"><span>Screenshot: Open GTA 6 Map</span></a>`
    : banner ? `<a class="map-card-pic map-card-banner"${bannerLink ? ` href="${bannerLink}"` : ''} title="${esc(banner.credit || '')}"><img src="${esc(banner.src)}" alt="" loading="lazy"><span>${banner.ref && banner.ref === pin.ref ? esc(banner.title) : banner.loose ? `No picture of this place yet. Nearest: ${esc(banner.at || banner.title)}` : `Near here: ${esc(banner.title)}`}</span></a>` : ''}
    <div class="map-card-body">
      <h3>${link ? `<a href="${link}">${esc(pin.name)}</a>` : esc(pin.name)}</h3>
      <p class="map-card-kind">${extra.kindIcon || ''}<span>${esc(kind)}</span></p>
      ${pin.hidden ? '<p class="muted">A spoiler: show spoilers to read about it.</p>' : (pin.summary ? `<p class="map-card-text">${esc(pin.summary)}</p>` : '')}
      ${i >= 0 ? `<button type="button" class="map-card-found${found ? ' is-on' : ''}" data-act="found" aria-pressed="${Boolean(found)}" title="Mark as a place you have found in the game">${foundRow(found)}</button>
      ${(extra.places || 1) > 1 && target && !pin.hidden ? `<p class="map-card-shared muted">Found and Favourite count for the whole ${esc(target.entry.name)} entry (${extra.places} places).</p>` : ''}
      <div class="map-card-links">
        ${link ? `<a class="map-card-link" href="${link}">${icon('book')}Open the entry</a>` : ''}
        <button type="button" class="map-card-link" data-act="collect" title="Add to one of your collections">${icon('collection')}Collection</button>
      </div>` : ''}
      <p class="map-card-src muted pin-certainty" title="${esc(PIN_CERTAINTY_NOTE)}">${esc(pinCertainty(pin))}</p>
      <details class="map-card-more"><summary>Guide pages and places nearby</summary>
        <div class="map-card-guides" hidden></div>
      ${related.length ? `<div class="map-card-near map-card-related"><b>Related on the map</b><ul>${related.map((n) => `<li><button type="button" data-act="go" data-to="${n.i}">${esc(n.name)}</button></li>`).join('')}</ul></div>` : ''}
      ${near.length ? `<div class="map-card-near"><b>Nearby</b><ul>${near.map((n) => `<li><button type="button" data-act="go" data-to="${n.i}">${esc(n.name)}</button></li>`).join('')}</ul></div>` : ''}
      </details>
      ${link && i < 0 ? `<div class="map-card-foot"><a class="btn btn-small" href="${link}">Open the entry</a></div>` : ''}
    </div>
    ${i >= 0 ? `<div class="map-card-bar" role="group" aria-label="Actions">
      <button type="button" class="map-card-icon${fav ? ' is-on' : ''}" data-act="fav" aria-pressed="${fav}" aria-label="${fav ? 'Remove from' : 'Add to'} favourites" data-tip="Favourite">${favStar(fav)}</button>
      <button type="button" class="map-card-icon" data-act="zoom" aria-label="Zoom in on this place" data-tip="Zoom in">${icon('search')}</button>
      <button type="button" class="map-card-icon" data-act="route" aria-label="Add as a stop on your route" data-tip="Add to route">${icon('route')}</button>
      ${seq && seq.total > 1 ? `<span class="map-card-seq">
        <button type="button" class="map-card-icon" data-act="go" data-to="${seq.prev}" aria-label="Previous ${esc(kind)}">${icon('chevron-left')}</button>
        <span class="map-card-pos" aria-label="${seq.pos} of ${seq.total} ${esc(kind)}">${seq.pos} / ${seq.total}</span>
        <button type="button" class="map-card-icon" data-act="go" data-to="${seq.next}" aria-label="Next ${esc(kind)}">${icon('chevron-right')}</button>
      </span>` : ''}
    </div>` : ''}
  </div>`;
}

/** How a pin's position was found. None is surveyed in the game, so none is called exact. */
const pinCertainty = (pin) => (pin.via === 'open-gta6' || pin.open ? 'Position: game coordinates, from Open GTA 6 Map'
  : pin.via === 'gamersky' ? 'Position: approximate, from Gamersky\'s map'
  : pin.via === 'gtabase' ? 'Position: approximate, from GTABase\'s map (moved onto the official map)' : 'Position: approximate, placed by hand on Rockstar\'s map');
const PIN_CERTAINTY_NOTE = 'Positions from Open GTA 6 Map are in the game\'s coordinates as that project publishes them. This app has not checked them in the game, so it gives no distances.';
// A screenshot that cannot be fetched (offline, or gone) leaves the card as one without a picture.
document.addEventListener('error', (e) => {
  const pic = e.target instanceof HTMLImageElement && e.target.closest('.map-card-shot');
  if (!pic) return;
  pic.closest('.map-card')?.classList.remove('has-image');
  pic.remove();
}, true);

async function fillPinGuides(root, pin) {
  const slot = root?.querySelector('.map-card-guides');
  if (!slot || pin.hidden || typeof Manual === 'undefined' || !Manual.guideLinks) return;
  const found = [];
  // The guide page for this kind of place (every bank, every stunt jump…), then pages about the entry.
  if (pin.guide) {
    const page = await Manual.pageLink(pin.guide[0], pin.guide[1], state.wiki);
    if (page) found.push(page);
    const card = slot.closest('.map-card');
    if (page?.picture && card && !card.querySelector('.map-card-pic')) {
      card.insertAdjacentHTML('afterbegin', `<a class="map-card-pic" href="${esc(page.href)}"><img src="${esc(page.picture)}" alt="" loading="lazy"><span>From the guide: ${esc(page.title)}</span></a>`);
    }
  }
  if (pin.target) {
    for (const f of await Manual.guideLinks(entryLink(pin.target.section, pin.target.entry.slug), state.wiki)) {
      if (!found.some((g) => g.href === f.href)) found.push(f);
    }
  }
  if (!found.length || !slot.isConnected) return;
  slot.innerHTML = `<b>In the 100% Guide</b><ul>${found.slice(0, 4).map((f) => `<li><a href="${esc(f.href)}">${esc(f.title)}</a> <em>p. ${esc(f.number)}</em></li>`).join('')}</ul>`;
  slot.hidden = false;
}

/** The pin categories in use, declared ones first, each with a safe CSS colour. */
function pinCategories(pins) {
  const declared = state.wiki.map?.categories?.length ? state.wiki.map.categories : DEFAULT_PIN_CATEGORIES;
  const used = [...new Set(pins.map((pin) => pin.category))];
  const extra = used.filter((key) => !declared.some((c) => c.key === key))
    .map((key) => ({ key, label: category(key)?.label || key.replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase()) }));
  return [...declared, ...extra].filter((c) => used.includes(c.key)).map((c) => ({
    key: c.key,
    label: c.label || c.key,
    zoom: typeof c.zoom === 'number' ? c.zoom : 4,
    color: /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c.color || '') ? c.color
      : /^[a-z-]+$/.test(c.color || '') ? `var(--${c.color})` : 'var(--text-secondary)',
  }));
}

/** Whether the reader asked for less motion (Settings) or the system does. */
const calmMotion = () => prefs.get('reduced-motion') === '1' || prefs.get('map-motion') === 'off'
  || matchMedia('(prefers-reduced-motion: reduce)').matches || window.Appearance?.scale() === 0;
/** Camera moves at full length (1), shortened for "gentle" animation (0.5), or none (0). */
const motionScale = () => (calmMotion() ? 0 : window.Appearance?.scale() ?? 1);

// The game's own map icons (Rockstar's, as GTABase cut them out) for the kinds that have one;
// other pins keep their category's coloured dot. Files are in images/map-icons/.
const KIND_ICON = {
  // Fences and drop-offs use the game's green fence icon.
  'Fences': 'fence',
  'Vehicle Fences': 'fence',
  'Drop-Off Points': 'fence',
  "Bank Jobs": 'bank',
  "Big Bank Jobs": 'bank',
  "ATMs": 'towable-atm',
  "Payday Loan Stores": 'payday-loan',
  "Smash and Grabs": 'smash-n-grab',
  "Pawn Shops": 'pawn-shop',
  "Gang Operations": 'gang-operation',
  "Kitty Litter Lab Raids": 'kitty-litter-lab',
  "Dunn's Robbery Tips": 'safe',
  "Garages": 'garage',
  "Safehouses": 'safehouse',
  "Standard Gun Shops": 'ammu-nation',
  "High-End Gun Shops": 'ammu-nation',
  "Custom Weapons": 'ammu-nation',
  "Mod Shops": 'mod-shop',
  "Paint Shops": 'pay-n-spray',
  "Barbers and Salons": 'haircut',
  "Tattoo Parlors": 'tattoo',
  "Gas Stations": 'gas-station',
  "Convenience Stores": 'convenience-store',
  "Liquor Stores": 'liquor-store',
  "Bars": 'bar',
  "Street Food": 'street-food',
  "Cafés and Takeout": 'cafe',
  "Fast Food": 'fast-food',
  "Train Stations": 'train-station',
  "Bus Stops": 'bus-stop',
  "Electronics": 'electronics',
  "EV Chargers": 'ev-charger',
  "Streetwear": 'clothing',
  "Shoe Shops": 'footwear',
  "High Heels": 'footwear',
  "Races": 'race',
  "Stunt Jumps": 'stunt-jump',
  "BASE Jumps": 'base-jump',
  "Fitness": 'gym',
  "Shooting Range Challenges": 'shooting-range',
  "Hunting Spots": 'hunting',
  "Fishing Spots": 'fishing',
  "Randy's Wish List": 'vehicle-request',
  "Vehicle Thefts for Moses": 'vehicle-request',
  "919": 'nine1nine',
  "Car Washes": 'car-wash',
  "Drones": 'drone-race',
  "Golf": 'golf',
  "Vehicle Rentals": 'vehicle-rental',
  "Kenton's Treasure": 'treasure',
  "Basketball Hoops": 'basketball',
  "Comics": 'magazine',
  "Sculptures": 'waink-sculpture',
  "Special Vehicles": 'standout-vehicle',
  "Hunting Supply Shops": 'hunting',
  // Kinds added from GTABase's map (data/wiki/map.02-gtabase.json)
  "Knife Flights": 'knife-flight', "Book Swaps": 'book-swap', "1010 Murals": 'mural', "Under the Bridge": 'under-the-bridge',
  "Unique Playlists": 'playlist', "WAiNK Curiosities": 'waink-curiosity', "WAiNK Landmarks": 'waink-landmark', "Arcade Machines": 'arcade',
  "Mini Golf": 'mini-golf', "Pool Tables": 'pool', "Vehicle Spawns": 'vehicle-spawn', "Weapon Pickups": 'weapon-spawn', "Cash Machines": 'atm',
  "Standout Vehicles": 'standout-vehicle', "Treasures": 'treasure', "Magazines and Books": 'magazine', "Style Magazines": 'magazine',
  "Vehicle Requests": 'vehicle-request', "Nightclubs": 'nightclub', "Race Challenges": 'race',
  // More of the game's blips (GTABase's cut-outs), and the clothing shops' own variants. Meditation spots,
  // Kitty Litter Labs, pawn shops, mini golf and 919 use the game's icons as GTA Bites cut them out.
  "Cocaine Flamingos": 'cocaine-flamingo', "Hidden Packages": 'hidden-package', "Shipwrecks": 'shipwreck', "Underwater Discoveries": 'underwater',
  "Safes": 'safe', "Side Missions": 'strangers', "Airports and Airfields": 'hangar', "Helipads": 'helipad', "Marinas": 'marina', "Ferry Docks": 'marina',
  "Outfit Pickups": 'clothing-pickups', "Sportswear": 'clothing-sports', "Formalwear": 'clothing-formal', "Souvenirs and Swimwear": 'clothing-souvenir',
  "Thrift Shops": 'clothing-thrift', "Landmarks": 'waink-landmark', "WAiNK No Flusher Tags": 'waink-curiosity', "WAiNK Pee-Wee Billboards": 'waink-curiosity',
  "Jewelry Stores": 'jewelry-store', "Vehicle Dealers": 'vehicle-dealer',
  // Kinds the game marks with a symbol rather than a blip of its own: the same pin shape, drawn from
  // the symbols GTABase uses (Material Symbols, Apache 2.0; game-icons.net, CC BY 3.0).
  "Car Meets": 'car-meet.svg', "Gang Compounds": 'gang-compound.svg', "Kill Intel Supply Drops": 'kill-intel.svg', "Meditation Spots": 'meditation-spot',
  "AHOL Street Art": 'ahol-street-art.svg', "Euphoria": 'euphoria.svg', "Luxury Watches": 'luxury-watch.svg', "Messages in a Bottle": 'message-bottle.svg',
  "Meteorites": 'meteorite.svg', "SCOOP Containers": 'scoop-container.svg', "Yellow Loot Boxes": 'yellow-loot-box.svg', "Parachute Pickups": 'parachute.svg',
  "Cities and Towns": 'city-town.svg', "Easter Eggs": 'easter-egg.svg', "Fire Stations": 'fire-station.svg', "Hospitals": 'hospital.svg',
  "Police Stations": 'police-station.svg', "Main Missions": 'main-mission.svg', "Optional Tasks": 'optional-task.svg', "Random Events": 'random-event.svg',
  "Wyman's Classic Cars": 'wyman-car.svg', "Phone Stores": 'phone-store.svg', "Armor Pickups": 'armor.svg', "Unique Weapons": 'unique-weapon.svg',
  "Darts": 'darts.svg', "Kitty Litter Labs": 'kitty-litter-lab',
};
// The landmarks group's own unnamed places use the camera symbol.
const GROUP_BLIP = { landmarks: 'landmark.svg' };
const blipFile = (name) => `/images/map-icons/${name.includes('.') ? name : `${name}.webp`}`;
// Every card set ("Vice City Flamingos cards") uses the game's collectible-card icon.
const blipOf = (pin) => (pin.kind && KIND_ICON[pin.kind] ? blipFile(KIND_ICON[pin.kind])
  : / cards$/.test(pin.kind || '') ? '/images/map-icons/collectible-card.webp'
    : !pin.kind && GROUP_BLIP[pin.category] ? blipFile(GROUP_BLIP[pin.category]) : '');

function renderMap(params) {
  const { map: config } = state.wiki;
  const pins = mapPins();
  // Pins given the very same spot (missions placed on their town's pin) are drawn in a small ring
  // around it, so each can be seen and pressed. Only the drawing moves: a pin's saved position, which
  // "Found" and favourites are kept under, stays as it is.
  {
    const spots = new Map();
    pins.forEach((pin) => { const k = `${pin.x.toFixed(4)},${pin.y.toFixed(4)}`; (spots.get(k) || spots.set(k, []).get(k)).push(pin); });
    const ratio = (state.wiki.map?.width || 1) / (state.wiki.map?.height || 1);
    spots.forEach((group) => {
      if (group.length < 2) return;
      const centre = group.find((pin) => pin.category === 'regions' || pin.category === 'districts' || !pin.kind);
      const ring = group.filter((pin) => pin !== centre);
      ring.forEach((pin, n) => {
        const turn = (n / ring.length) * Math.PI * 2 - Math.PI / 2;
        pin.dx = Math.cos(turn) * 0.0011;
        pin.dy = Math.sin(turn) * 0.0011 * ratio;
      });
    });
  }
  const categories = pinCategories(pins);
  const categoryOf = new Map(categories.map((c) => [c.key, c]));
  const dot = (pin, extra = '') => {
    const blip = blipOf(pin);
    if (blip) return `<img class="pin-blip${extra ? ' pin-blip-map' : ''}" src="${blip}" alt="" draggable="false">`;
    // Regions and districts stay round labels; every other place without a game icon gets a
    // square badge in its group's colour with the group's symbol.
    if (pin.category === 'regions' || pin.category === 'districts') return `<i class="pin${extra}" style="background:${categoryOf.get(pin.category).color}"></i>`;
    return `<span class="pin-badge${extra ? ' pin-badge-map' : ''}" style="--c:${categoryOf.get(pin.category).color}">${icon(GROUP_ICON[pin.category] || 'pin')}</span>`;
  };
  const off = new Set(); // pin categories switched off
  const offKinds = new Set(); // kinds of place switched off inside a group that is on
  const openKinds = new Set(); // kinds whose places are listed under them
  const expanded = new Set(); // kinds listed in full
  let hideFound = prefs.get('map-hide-found') === '1'; // hide pins marked discovered (kept between visits)
  let only100 = prefs.get('map-only-100') === '1'; // only what counts toward 100%
  const isFound = (i) => UserStore.has('discovered', foundKey(pins[i]));
  const kindKey = (pin) => `${pin.category}::${pin.kind || ''}`;
  const kindLabel = (pin) => pin.kind || categoryOf.get(pin.category).label;
  // A pin counts toward 100% when its guide page is in the 100% Guide.
  const counts100 = (pin) => Array.isArray(pin.guide) && String(pin.guide[0] || '').startsWith('g100');
  // Switched off by its kind or by the 100% objectives filter (its group may still be on).
  const kindHidden = (i) => offKinds.has(kindKey(pins[i])) || (only100 && !counts100(pins[i]));

  view.innerHTML = `
    <div class="map-page">
      <aside class="map-side" id="map-side">
        <nav class="map-rail" aria-label="Jump to a group of places">
          ${categories.map((c) => `<button type="button" data-jump="${esc(c.key)}" style="--c:${c.color}" aria-label="${esc(c.label)}" data-tip="${esc(c.label)}">${icon(GROUP_ICON[c.key] || 'pin')}</button>`).join('')}
        </nav>
        <div class="map-side-body">
        <button type="button" class="btn btn-icon btn-small map-side-close" data-side aria-label="Close the places panel">${icon('close')}</button>
        <h1>Leonida</h1>
        <p class="muted">${config.image
    ? 'Rockstar\'s own map. Pins are placed in the game\'s coordinates from Open GTA 6 Map and GTABase; the few older Gamersky pins left are approximate.'
    : 'The GTA VI mapping community\'s map. Pins are placed in the game\'s coordinates from Open GTA 6 Map and GTABase; the few older Gamersky pins left are approximate.'}</p>
        <div class="field-search">${icon('search')}
          <input type="search" class="map-filter" placeholder="Search places or kinds" aria-label="Filter pins" autocomplete="off">
          <button type="button" class="field-clear" data-clear hidden aria-label="Clear filter" data-tip="Clear">${icon('close')}</button>
        </div>
        <div class="map-actions">
          <button type="button" class="map-act map-act-100" data-hundred aria-pressed="${only100}">${icon('trophy')}100% objectives</button>
          <button type="button" class="map-act" data-all="on">${icon('eye')}Show all</button>
          <button type="button" class="map-act" data-all="off">${icon('close')}Hide all</button>
        </div>
        <div class="map-switches">
          <details class="map-my-filters">
            <summary>${icon('settings')}My filters</summary>
            <div class="map-near-filter">
              <label class="opt"><input type="checkbox" data-near-only><span>Only places near the open pin (or the centre of the view)</span></label>
              <label class="list-sort"><span>Nearby means</span> <select data-near-radius aria-label="How near counts as nearby">
                ${[['small', 'Close'], ['medium', 'Medium'], ['large', 'Wide']].map(([v, l]) => `<option value="${v}" ${(prefs.get('near-radius') || 'medium') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
            </div>
          </details>
          <label class="map-switch"><input type="checkbox" role="switch" data-hide-found ${hideFound ? 'checked' : ''}><span class="map-switch-track" aria-hidden="true"></span><span>Hide found</span></label>
        </div>
        <p class="map-count muted" role="status"></p>
        <details class="heist-plan">
          <summary>${icon('route')}Plan a robbery run</summary>
          <label class="heist-field"><span>Target</span><select data-plan-type>${ROBBERY_TYPES.map((t) => `<option value="${t.key}">${esc(t.label)}</option>`).join('')}</select></label>
          <div class="heist-acts"><button type="button" class="btn btn-primary btn-small" data-plan-go>Plan the run</button>
            <a class="link-btn" data-plan-guide href="#/manual/robbery-planner/2">Step-by-step guide</a></div>
          <p class="muted heist-note">Puts every target of that kind in a short order, starting from the open pin or the middle of the view. The order and every leg follow the roads and bridges on Rockstar's map. Pins are approximate: check the guide for each stop.</p>
        </details>
        <details class="heist-plan near-plan">
          <summary>${icon('target')}Closest unfinished</summary>
          <label class="heist-field"><span>What</span><select data-near-what>
            <option value="100">100% objectives</option><option value="all">Anything not marked found</option><option value="kind">The open pin's kind</option></select></label>
          <label class="heist-field"><span>How many</span><select data-near-n>${[5, 10, 15, 25].map((n) => `<option${n === 10 ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
          <div class="heist-acts"><button type="button" class="btn btn-primary btn-small" data-near-go>Plan the route</button></div>
          <p class="muted heist-note">Picks the places nearest the open pin (or the middle of the view) that you have not marked found, and puts them in a short order by road.</p>
        </details>
        <section class="my-markers" hidden></section>
        <div class="map-route" hidden></div>
        <div class="map-lists"></div>
        </div>
      </aside>
      <div class="map-wrap">
        <div id="leonida-map" aria-label="Zoomable map of Leonida"></div>
        <div id="leonida-3d" class="map3d" aria-label="3D map of Leonida" hidden></div>
        <button type="button" class="btn btn-small map-side-toggle" data-side aria-expanded="false" aria-controls="map-side">${icon('pin')}Places</button>
        <div class="map-tools" role="toolbar" aria-label="Map controls">
          <div class="map-seg" role="group" aria-label="Map view">
            <button type="button" data-view="2d" aria-pressed="true">2D</button>
            <button type="button" data-view="3d" aria-pressed="false">3D</button>
          </div>
          <span class="map-sep" aria-hidden="true"></span>
          <button type="button" class="map-tool" data-reset data-tip="Reset the view" aria-label="Reset the view">${icon('reset')}</button>
          <button type="button" class="map-tool" data-full data-tip="Full screen" aria-label="Full screen">${icon('expand')}</button>
          <button type="button" class="map-tool" data-saveview data-tip="Save this view" aria-label="Save this view">${icon('bookmark')}</button>
          <button type="button" class="map-tool" data-mark aria-pressed="false" data-tip="Add your own marker (then click the map)" aria-label="Add your own marker">${icon('plus')}</button>
          <button type="button" class="map-tool" data-layers aria-expanded="false" aria-controls="map-layers" data-tip="Map overlays" aria-label="Map overlays">${icon('layers')}</button>
          <button type="button" class="map-tool" data-tilt hidden data-tip="Look straight down or tilt" aria-label="Look straight down or tilt the 3D map">${icon('tilt')}</button>
          <button type="button" class="map-tool" data-immersive aria-pressed="false" data-tip="Immersive mode (Esc leaves)" aria-label="Immersive mode">${icon('eye')}</button>
        </div>
        <div id="map-layers" class="map-layers-panel" hidden>
          <b>Overlays</b>
          <label class="opt"><input type="checkbox" data-overlay="completion"><span>Completion by region (100% objectives found)</span></label>
          <label class="opt"><input type="checkbox" data-overlay="density"><span>Density of places</span></label>
          <label class="opt"><input type="checkbox" data-overlay="names"><span>District and town names</span></label>
          <label class="opt"><input type="checkbox" data-overlay="links"><span>Lines to related places</span></label>
          <label class="opt"><input type="checkbox" data-overlay="certainty"><span>How each position was found</span></label>
          ${config.image && config.tileFit ? '<label class="opt"><input type="checkbox" data-detail><span>Sharp detail when zoomed in (community map)</span></label>' : ''}
          <p class="muted">Density counts only the pins shown, after filters.</p>
          <p class="muted map-credits">${esc(config.attribution || '')}${config.image && config.tileFit ? ' · Zoomed-in detail: GTA VI mapping community via gtadb.org (CC BY 4.0)' : config.tileAttribution ? ` · ${esc(config.tileAttribution)}` : ''}</p>
        </div>
        <div class="map-legend" hidden></div>
        <section class="immersive-hud" aria-label="Immersive map panel" hidden>
          <div class="hud-head"><b>Leonida</b><button type="button" class="btn btn-small" data-immersive>Leave (Esc)</button></div>
          <input type="search" class="hud-filter" placeholder="Filter pins" aria-label="Filter pins" autocomplete="off">
          <h2>Nearby</h2>
          <ul class="hud-near"></ul>
          <p class="muted hud-note">Nearest pins to the open pin or the centre of the view, by their place on Rockstar's map. Positions are approximate, so no distances are given.</p>
        </section>
        <p id="map-notice" class="map-notice" role="status" hidden></p>
        <p class="map-coords" aria-hidden="true" hidden></p>
      </div>
    </div>`;

  // With the detail layer, two steps past the official map's full size (it stays sharp there).
  const map = L.map('leonida-map', { crs: L.CRS.Simple, zoomSnap: 0.25, minZoom: 0, maxZoom: config.maxZoom + (config.image && config.tileFit ? 2 : 1), maxBoundsViscosity: 0.7 });
  state.map = map;
  map.attributionControl.setPrefix(false);
  /** A layer of 256-pixel tiles, each drawn from the community tiles that cover the same ground. */
  function detailLayer(tf) {
    const M = config.maxZoom;
    const cache = new Map();
    const tileImage = (z, y, x) => {
      const key = `${z}/${y}/${x}`;
      if (!cache.has(key)) {
        if (cache.size >= 300) cache.delete(cache.keys().next().value); // keep memory bounded: drop the oldest
        cache.set(key, new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = `/tiles/${key}.webp`;
        }));
      }
      return cache.get(key);
    };
    const Detail = L.GridLayer.extend({
      createTile(coords, done) {
        const size = this.getTileSize();
        const canvas = document.createElement('canvas');
        canvas.width = size.x; canvas.height = size.y;
        const ctx = canvas.getContext('2d');
        const per = 2 ** (M - coords.z); // official-map pixels per screen pixel at this zoom
        // The community zoom whose pixels are at least as fine as the screen's (the set goes to 5).
        const zc = Math.min(5, tf.zoom + Math.max(0, Math.ceil(Math.log2(1 / (tf.scale * per)))));
        const up = 2 ** (zc - tf.zoom);
        const x0 = (tf.x + tf.scale * coords.x * size.x * per) * up;
        const y0 = (tf.y + tf.scale * coords.y * size.y * per) * up;
        const span = tf.scale * size.x * per * up;
        const k = size.x / span;
        const jobs = [];
        for (let ty = Math.floor(y0 / 512); ty * 512 < y0 + span; ty++) {
          for (let tx = Math.floor(x0 / 512); tx * 512 < x0 + span; tx++) {
            if (tx < 0 || ty < 0 || tx * 512 >= tf.tilesWidth * up || ty * 512 >= tf.tilesHeight * up) continue; // open sea
            jobs.push(tileImage(zc, ty, tx).then((img) => {
              // Whole pixels and a 1-pixel overlap, so no seam shows where tiles meet.
              if (img) ctx.drawImage(img, Math.floor((tx * 512 - x0) * k), Math.floor((ty * 512 - y0) * k), Math.ceil(512 * k) + 1, Math.ceil(512 * k) + 1);
            }));
          }
        }
        Promise.all(jobs).then(() => done(null, canvas));
        return canvas;
      },
    });
    const layer = new Detail({ tileSize: 256, minZoom: M + 0.5, bounds, className: 'map-detail', pane: 'mapDetail' });
    // Its credit is shown only while the detail is on screen (zoomed in past the official map).
    const credit = 'Zoomed-in detail: GTA VI mapping community via gtadb.org (CC BY 4.0)';
    let credited = false;
    const syncCredit = () => {
      const want = map.hasLayer(layer) && map.getZoom() >= M + 0.5;
      if (want === credited || !map.attributionControl) return;
      if (want) map.attributionControl.addAttribution(credit); else map.attributionControl.removeAttribution(credit);
      credited = want;
    };
    map.on('zoomend', syncCredit);
    layer.on('add remove', () => setTimeout(syncCredit));
    return layer;
  }

  // Positions (x, y from 0 to 1) are on the official map. Without its picture the map shows the
  // community tiles, which draw the island at another scale and place: map.tileFit says how the two
  // line up, so every pin, route and click is moved onto the tiles, and back.
  const fit = !config.image && config.tileFit ? config.tileFit : { scale: 1, x: 0, y: 0, zoom: config.maxZoom };
  const k = fit.scale * 2 ** (config.maxZoom - fit.zoom);
  const ox = fit.x * 2 ** (config.maxZoom - fit.zoom), oy = fit.y * 2 ** (config.maxZoom - fit.zoom);
  const point = (x, y) => map.unproject([ox + k * x * config.width, oy + k * y * config.height], config.maxZoom);
  const toXY = (ll) => { const at = map.project(ll, config.maxZoom); return [(at.x - ox) / (k * config.width), (at.y - oy) / (k * config.height)]; };
  const bounds = L.latLngBounds(point(0, 1), point(1, 0));
  const flyMs = (seconds) => seconds * motionScale();

  const notice = document.getElementById('map-notice');
  const say = (text) => { notice.textContent = text; notice.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { notice.hidden = true; }, 3200); };
  let detail = null;
  if (config.image) {
    // One picture: Rockstar's official map, shipped with the app, so it works offline.
    // Their own layers, so the detail sits over the official map and both stay under lines and pins.
    map.createPane('mapBase').style.zIndex = 250;
    map.createPane('mapDetail').style.zIndex = 260;
    L.imageOverlay(config.image, bounds, { attribution: esc(config.attribution), pane: 'mapBase' }).addTo(map);
    // Past the official map's own full size it would only be enlarged (and blur), so from there the
    // sharper community tiles are drawn over it, lined up through map.tileFit. Where a tile can't be
    // loaded (offline) the official map shows through. Switch: "Sharp detail when zoomed in".
    if (config.tileFit) {
      detail = detailLayer(config.tileFit);
      if (prefs.get('map-detail') !== '0') detail.addTo(map);
    }
  } else {
    // Only where the tile set has tiles: beyond its edge is open sea, and asking for tiles there
    // would only fail (and wrongly say the connection is down).
    const scaleUp = 2 ** (config.maxZoom - fit.zoom);
    const tileBounds = fit.tilesWidth
      ? L.latLngBounds(map.unproject([0, fit.tilesHeight * scaleUp], config.maxZoom), map.unproject([fit.tilesWidth * scaleUp, 0], config.maxZoom))
      : bounds;
    const tiles = L.tileLayer('/tiles/{z}/{y}/{x}.webp', {
      tileSize: 512, minNativeZoom: 0, maxNativeZoom: config.maxZoom,
      minZoom: -2, maxZoom: config.maxZoom + 1, bounds: tileBounds, noWrap: true, attribution: esc(config.tileAttribution || config.attribution),
    }).addTo(map);
    // Tiles are fetched once and cached; if that fails, say why the map is blank.
    tiles.on('tileerror', () => {
      notice.textContent = 'Some map tiles could not be loaded. Areas you have viewed before still work offline; the rest need an internet connection.';
      notice.hidden = false;
    });
    tiles.on('load', () => { if (!document.querySelector('.leaflet-tile-error')) notice.hidden = true; });
    tiles.on('tileerror', (e) => e.tile.classList.add('leaflet-tile-error'));
  }

  // Pins shrink when zoomed out, so a thousand of them still leave the map readable.
  // "Far" and "mid" are measured from the zoom that fits the whole map, whatever the window size.
  map.setMaxBounds(bounds.pad(0.25));
  map.fitBounds(bounds);
  map.setMinZoom(map.getZoom() - 0.5);
  const homeZoom = map.getZoom();
  const isFar = () => map.getZoom() < homeZoom + 0.6;
  const zoomClass = () => { map.getContainer().dataset.zoom = isFar() ? 'far' : map.getZoom() < homeZoom + 1.6 ? 'mid' : 'near'; };
  map.on('zoomend', zoomClass);
  zoomClass();

  // ---------- pins, cards and their actions ----------
  let selected = -1;
  let runOnly = null; // pin indexes of a planned robbery run (the lists and map show only those), or null
  const layers = {};
  const cardFor = (i) => {
    const node = document.createElement('div');
    node.innerHTML = pinCard(pins[i], categoryOf.get(pins[i].category).label, {
      index: i,
      nearby: nearbyPins(pins, pins[i].x, pins[i].y, 5, i).map((n) => ({ i: n.i, name: pins[n.i].name })),
      related: relatedOf(i).slice(0, 6).map((j) => ({ i: j, name: pins[j].name })),
      places: pins[i].ref ? pins.filter((p) => p.ref === pins[i].ref).length : 1,
      kindIcon: dot(pins[i]),
      banner: bannerFor(pins[i]),
      seq: (() => {
        const same = pins.map((_, j) => j).filter((j) => kindKey(pins[j]) === kindKey(pins[i]));
        const at = same.indexOf(i);
        return { pos: at + 1, total: same.length, prev: same[(at - 1 + same.length) % same.length], next: same[(at + 1) % same.length] };
      })(),
    });
    return node;
  };
  // Cards open clear of the toolbar and the top bar: the space they take is measured, and Leaflet
  // reads this same array each time it pans a card into view. The card's height is capped to the
  // space that is left (--card-max), and its content scrolls inside.
  const cardPadTop = [12, 12];
  function fitCards() {
    // Whichever map is showing: in 3D the 2D map is hidden and would measure as nothing.
    const shown = [map.getContainer(), view.querySelector('#leonida-3d')].find((el) => el && !el.hidden && el.offsetParent !== null);
    if (!shown) return;
    const box = shown.getBoundingClientRect();
    if (!box.height) return;
    const covers = [view.querySelector('.map-tools'), view.querySelector('.map-side-toggle'), document.querySelector('.topbar')]
      .filter((el) => el && el.offsetParent !== null)
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.bottom > box.top && r.top < box.top + box.height / 2);
    const top = Math.max(0, ...covers.map((r) => r.bottom - box.top));
    cardPadTop[1] = Math.round(top + 12);
    map.getContainer().style.setProperty('--card-max', `${Math.max(180, Math.round(box.height - top - 60))}px`);
  }
  const markers = pins.map((pin, i) => {
    const marker = L.marker(point(pin.x + (pin.dx || 0), pin.y + (pin.dy || 0)), {
      title: pin.name,
      alt: pin.name,
      icon: blipOf(pin)
        // A map icon is a pin with a tail: its tip, not its middle, sits on the place.
        ? L.divIcon({ className: `pin-icon pin-small pin-has-blip pin-src-${pin.via === 'gamersky' ? 'gs' : 'hand'}`, html: dot(pin, ' pin-map'), iconSize: [28, 32], iconAnchor: [14, 32] })
        : L.divIcon({ className: `pin-icon pin-${pin.category === 'regions' || pin.category === 'districts' ? 'big' : 'small'} pin-src-${pin.via === 'gamersky' ? 'gs' : 'hand'}`, html: dot(pin, ' pin-map'), iconSize: [26, 26], iconAnchor: [13, 13] }),
    });
    // Hover: the name, its kind and (when there is one) its picture, before clicking.
    marker.bindTooltip(() => {
      const marks = [UserStore.has('favourites', pinKey(pin)) ? 'Favourite' : '', UserStore.has('discovered', foundKey(pin)) ? 'Discovered' : ''].filter(Boolean).join(' · ');
      return `${pin.image && !pin.hidden ? `<img src="${esc(pin.image)}" alt="" loading="lazy">` : ''}<b>${esc(pin.name)}</b><span>${esc(pin.kind || categoryOf.get(pin.category).label)}${marks ? ` · ${marks}` : ''}</span><span class="pin-hover-src">${pin.via === 'gamersky' ? 'Approximate (Gamersky map)' : 'Approximate (placed by hand)'}</span>`;
    },
      { direction: 'top', offset: [0, -10], className: 'pin-hover', opacity: 1 });
    // The card is built once, when the pin is first opened, then filled with its guide pages and picture.
    let card = null;
    marker.bindPopup(() => {
      if (!card) {
        card = cardFor(i);
        fillPinGuides(card, pin).then(() => marker.getPopup()?.update());
      }
      return card;
    }, { maxWidth: 340, minWidth: 270, className: 'map-popup', autoPanPaddingTopLeft: cardPadTop, autoPanPadding: [12, 12] });
    marker.on('popupopen', () => { selected = i; marker.getElement()?.classList.add('is-selected'); pinOpened(i); });
    marker.on('popupclose', () => {
      marker.getElement()?.classList.remove('is-selected');
      linkLayer.clearLayers();
      // Closed by the reader (not replaced by another card): nothing is chosen any more.
      if (selected === i && mode === '2d') { selected = -1; view.querySelectorAll('.map-lists [data-marker].is-selected').forEach((b) => b.classList.remove('is-selected')); }
      if (hideFound && selected === -1 && isFound(i)) drawLists(); // a pin just marked discovered now hides
    });
    (layers[pin.category] ||= L.layerGroup().addTo(map)).addLayer(marker);
    return marker;
  });

  fitCards();
  map.on('resize', fitCards);
  const onResize = () => { if (state.map === map) fitCards(); };
  addEventListener('resize', onResize);
  onLeave(() => removeEventListener('resize', onResize));

  // ---------- clustering: far out, crowded small pins gather into counted bubbles ----------
  const clusterLayer = L.layerGroup().addTo(map);
  let filtered = null; // indexes matching the text filter, or null
  // A discovered pin hides while "Hide discovered" is on, except the one whose card is open.
  const doneHidden = (i) => hideFound && i !== selected && isFound(i);
  const visible = (i) => !off.has(pins[i].category) && !kindHidden(i) && (!filtered || filtered.has(i)) && !doneHidden(i);
  // Hidden on the map although its group's layer is on: filtered out, found, or its kind switched off.
  const hiddenOnMap = (i) => (Boolean(filtered) && !filtered.has(i)) || doneHidden(i) || kindHidden(i);
  function drawClusters() {
    if (state.map !== map) return; // a flight still finishing after the page changed
    clusterLayer.clearLayers();
    const far = isFar();
    map.getContainer().classList.toggle('is-clustered', far);
    if (!far) return;
    const cell = map.getZoom() < homeZoom ? 58 : 46;
    const bins = new Map();
    pins.forEach((pin, i) => {
      if (!visible(i) || pin.category === 'regions' || pin.category === 'districts') return;
      const p = map.latLngToContainerPoint(point(pin.x, pin.y));
      const key = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)}`;
      (bins.get(key) || bins.set(key, []).get(key)).push(i);
    });
    for (const members of bins.values()) {
      const cx = members.reduce((s, i) => s + pins[i].x, 0) / members.length;
      const cy = members.reduce((s, i) => s + pins[i].y, 0) / members.length;
      const counts = new Map();
      members.forEach((i) => counts.set(pins[i].category, (counts.get(pins[i].category) || 0) + 1));
      const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      const top = ranked[0][0];
      const size = members.length > 30 ? 42 : members.length > 9 ? 36 : 30;
      // The ring: one arc per kind of place, in proportion.
      let at = 0;
      const ring = ranked.map(([key, n]) => { const from = at; at += (n / members.length) * 360; return `${categoryOf.get(key).color} ${from}deg ${at}deg`; }).join(', ');
      const breakdown = ranked.slice(0, 4).map(([key, n]) => `${n} ${categoryOf.get(key).label}`).join(', ') + (ranked.length > 4 ? ', more' : '');
      L.marker(point(cx, cy), {
        icon: L.divIcon({ className: 'pin-cluster', html: `<span style="--c:${categoryOf.get(top).color};--ring:conic-gradient(${ring})">${members.length}</span>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
        title: `${members.length} places here (${breakdown}): zoom in`,
        alt: `${members.length} places here: ${breakdown}`,
        keyboard: true,
      }).bindTooltip(`<b>${members.length} places</b><span>${esc(breakdown)}</span>`, { direction: 'top', offset: [0, -size / 2], className: 'pin-hover' })
        .on('click', () => map.flyTo(point(cx, cy), Math.max(1, map.getZoom() + 1.25), { duration: flyMs(0.7) })).addTo(clusterLayer);
    }
  }
  map.on('zoomend moveend', drawClusters);
  drawClusters();

  /** Apply the text filter to the map itself (not only the lists), in 2D and 3D. */
  function applyFilterToMap() {
    markers.forEach((m, i) => m.getElement()?.classList.toggle('is-filtered', hiddenOnMap(i)));
    three?.filter(filtered || off.size || hideFound || offKinds.size || only100 ? pins.map((_, i) => i).filter(visible) : null);
    drawClusters();
    drawDensity();
    drawHud();
  }
  map.on('layeradd', () => { if (filtered || hideFound || offKinds.size || only100) markers.forEach((m, i) => m.getElement()?.classList.toggle('is-filtered', hiddenOnMap(i))); });
  // Where the pointer is, in map units (thousandths of the map's width and height).
  const coords = view.querySelector('.map-coords');
  map.on('mousemove', (e) => {
    const [x, y] = toXY(e.latlng);
    const inside = [x, y].every((v) => v >= 0 && v <= 1);
    coords.hidden = !inside;
    if (inside) coords.textContent = `X ${Math.round(x * 1000)}   Y ${Math.round(y * 1000)}`;
  });
  map.on('mouseout', () => { coords.hidden = true; });

  // ---------- 3D view, and the in-game pictures used as card banners ----------
  const wrap = view.querySelector('.map-wrap');
  const box3d = view.querySelector('#leonida-3d');
  let three = null; // the 3D map, once opened
  let mode = '2d';
  const photos = (config.photos || []).filter((p) => {
    const target = resolve(p.ref);
    return !target || !isHidden(target.section, target.entry);
  });
  // How far from a place a picture may have been taken and still stand for it, by how exactly the
  // picture's own spot is known (region-wide pictures never stand for one place).
  const BANNER_REACH = { pin: 0.012, landmark: 0.015, area: 0.02, town: 0.025, district: 0.03 };
  /** The picture for a card with none of its own: one of the same entry, or the nearest close enough. */
  function bannerFor(pin) {
    if (pin.image || pin.hidden) return null;
    const same = pin.ref && photos.find((p) => p.ref === pin.ref);
    if (same) return same;
    const { width, height } = config;
    let best = null;
    let bestD = Infinity;
    for (const p of photos) {
      const reach = BANNER_REACH[p.precision];
      if (!reach) continue;
      const d = Math.hypot(p.x - pin.x, (p.y - pin.y) * (height / width));
      if (d <= reach && d < bestD) { best = p; bestD = d; }
    }
    if (best) return best;
    // Nothing was taken close enough to stand for the place itself. So that no card is left without a
    // picture, it shows the nearest picture of that part of the map, and says that is what it is.
    let area = null;
    let areaD = Infinity;
    for (const p of photos) {
      const d = Math.hypot(p.x - pin.x, (p.y - pin.y) * (height / width));
      if (d < areaD) { area = p; areaD = d; }
    }
    return area ? { ...area, loose: true } : null;
  }

  const pinColors = pins.map((pin) => ({ ...pin, color: categoryOf.get(pin.category).color }));
  // One 3D card at a time: choosing another place replaces it. Closing it clears the selection,
  // so a closed card does not come back on a 2D/3D switch or in immersive mode.
  let card3d = null;
  function openCard3d(i) {
    if (!three) return;
    const old = card3d;
    card3d = null;
    old?.remove();
    selected = i;
    three.select(i);
    const node = cardFor(i);
    const popup = three.popup(three.toLngLat(pins[i].x, pins[i].y), node);
    card3d = popup;
    popup.on('close', () => {
      if (card3d !== popup) return; // replaced by the next card, not closed by the reader
      card3d = null;
      selected = -1;
      three?.select(-1);
      three?.links([]);
      view.querySelectorAll('.map-lists [data-marker].is-selected').forEach((b) => b.classList.remove('is-selected'));
      if (hideFound && isFound(i)) drawLists();
    });
    fillPinGuides(node, pins[i]).then?.(() => keepCard3dInView(popup));
    pinOpened(i);
    requestAnimationFrame(() => keepCard3dInView(popup));
  }
  /** Moves the 3D map so the whole card is in view, below the toolbar. */
  function keepCard3dInView(popup) {
    if (!three || card3d !== popup) return;
    const el = popup.getElement?.();
    if (!el) return;
    const r = el.getBoundingClientRect();
    const c = box3d.getBoundingClientRect();
    const top = c.top + cardPadTop[1];
    let dy = 0, dx = 0;
    if (r.top < top) dy = r.top - top;
    else if (r.bottom > c.bottom - 12) dy = Math.min(r.bottom - (c.bottom - 12), r.top - top);
    if (r.left < c.left + 12) dx = r.left - (c.left + 12);
    else if (r.right > c.right - 12) dx = r.right - (c.right - 12);
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) three.map.panBy([dx, dy], { duration: calmMotion() ? 0 : 300 * motionScale() });
  }
  /** Where the 2D map is looking, as the 3D map's camera (and back), so switching keeps your place. */
  const view2d = () => { const [x, y] = toXY(map.getCenter()); return { x, y, zoom: 9.2 + (map.getZoom() - homeZoom) * 0.95 }; };
  let building3d = null;
  async function show3d() {
    mode = '3d';
    view.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === '3d')));
    const from2d = view2d();
    const keep = map.getZoom() > homeZoom + 0.2;
    box3d.hidden = false;
    view.querySelector('#leonida-map').hidden = true;
    if (!three) {
      // One build at a time; pressing 3D again while it builds waits for the same one.
      if (building3d) {
        try { await building3d; } catch { return; } // the first press shows the failure
        if (state.map === map && mode === '3d' && three) finish3d(from2d, keep);
        return;
      }
      box3d.innerHTML = '<p class="map3d-loading"><span class="spinner" aria-hidden="true"></span>Building the 3D map…</p>';
      try {
        building3d = Map3D.create(box3d, config, pinColors, {
          onPin: (i) => openCard3d(i),
          calm: calmMotion,
          scale: motionScale,
        });
        const made = await building3d;
        building3d = null;
        // The reader left the map while it was building: let go of it (and its WebGL context) now.
        if (state.map !== map) { try { made.destroy(); } catch { /* already gone */ } return; }
        three = made;
        state.map3d = three;
        box3d.querySelector('.map3d-loading')?.remove();
        three.route(stops, routePath);
        three.map.on('moveend', drawHud);
        applyFilterToMap();
        applyOverlays();
      } catch (error) {
        building3d = null;
        if (state.map !== map) return;
        box3d.innerHTML = `<p class="map3d-loading">${esc(error.message)} <button type="button" class="link-btn" data-view="2d">Back to 2D</button></p>`;
        return;
      }
      // Back in 2D before it finished: keep the 3D map for later, but show none of its controls.
      if (mode !== '3d') return;
    }
    finish3d(from2d, keep);
  }
  function finish3d(from2d, keep) {
    three.map.resize();
    fitCards();
    view.querySelector('[data-tilt]').hidden = false;
    if (keep) three.setView(from2d, false);
    if (selected >= 0) { const keepOpen = selected; map.closePopup(); openCard3d(keepOpen); }
  }
  function show2d() {
    mode = '2d';
    view.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === '2d')));
    box3d.hidden = true;
    view.querySelector('#leonida-map').hidden = false;
    view.querySelector('[data-tilt]').hidden = true;
    map.invalidateSize();
    fitCards();
    if (three) {
      const v = three.view();
      map.setView(point(v.x, v.y), Math.max(map.getMinZoom(), homeZoom + (v.zoom - 9.2) / 0.95), { animate: false });
      const keepOpen = selected;
      const old = card3d;
      card3d = null; // removed for the switch, not closed by the reader
      old?.remove();
      three.select(-1);
      document.querySelectorAll('.map3d-popup').forEach((p) => p.remove());
      selected = keepOpen;
    }
    if (selected >= 0) markers[selected].openPopup();
  }
  function resetView() {
    if (mode === '3d' && three) three.reset();
    else map.flyToBounds(bounds, { duration: flyMs(0.8) });
  }
  function toggleFullscreen() {
    const page = view.querySelector('.map-page');
    if (document.fullscreenElement) document.exitFullscreen?.();
    else page.requestFullscreen?.().catch(() => say('Full screen is not available here.'));
  }
  function saveView() {
    const v = mode === '3d' && three ? { mode: '3d', ...three.view() } : { mode: '2d', ...(() => { const [x, y] = toXY(map.getCenter()); return { x, y, zoom: map.getZoom() }; })() };
    const near = (config.places || []).reduce((best, pl) => {
      const d = Math.hypot(pl.x - v.x, pl.y - v.y);
      return !best || d < best.d ? { d, name: pl.name } : best;
    }, null);
    const views = UserStore.get('map-views', []);
    UserStore.set('map-views', [...views, { id: Date.now().toString(36), name: `${v.mode.toUpperCase()} view${near ? ` near ${near.name}` : ''}`, ...v, at: Date.now() }]);
    say('View saved. Find it under Saved.');
  }
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('[data-view], [data-reset], [data-full], [data-saveview], [data-layers], [data-immersive], [data-tilt]');
    if (!b || b.closest('.map-card')) return;
    if (b.dataset.layers !== undefined) {
      layersPanel.hidden = !layersPanel.hidden;
      b.setAttribute('aria-expanded', String(!layersPanel.hidden));
      if (!layersPanel.hidden) layersPanel.querySelector('input')?.focus();
      return;
    }
    if (b.dataset.immersive !== undefined) { setImmersive(!immersive); return; }
    if (b.dataset.tilt !== undefined) { const tilted = three?.tilt(); b.setAttribute('aria-pressed', String(!tilted)); return; }
    if (b.dataset.view === '3d') show3d();
    else if (b.dataset.view === '2d') show2d();
    else if (b.dataset.reset !== undefined) resetView();
    else if (b.dataset.full !== undefined) toggleFullscreen();
    else if (b.dataset.saveview !== undefined) saveView();
  });

  // Each flight has a number; a card opens only for the latest one, so a flight cut short by the
  // next choice never opens the earlier place's card.
  let flight = 0;
  const flyTo = (index) => {
    const pin = pins[index];
    if (!pin) return;
    if (off.has(pin.category)) { off.delete(pin.category); map.addLayer(layers[pin.category]); drawLists(); applyFilterToMap(); }
    selected = index;
    const ticket = ++flight;
    if (mode === '3d' && three) {
      three.flyTo(pin.x, pin.y);
      // With reduced or no motion the camera jumps at once and its moveend has already fired.
      if (three.map.isMoving()) three.map.once('moveend', () => { if (ticket === flight) openCard3d(index); });
      else openCard3d(index);
      return;
    }
    map.flyTo(point(pin.x, pin.y), Math.max(map.getZoom(), categoryOf.get(pin.category).zoom), { duration: flyMs(1.1) });
    map.once('moveend', () => { if (ticket === flight) markers[index].openPopup(); });
  };

  // ---------- route planner: numbered stops, each leg drawn along the map's roads (routes.js) ----------
  let stops = [];
  const routeBox = view.querySelector('.map-route');
  const routeLayer = L.layerGroup().addTo(map);
  let routeToken = 0;
  let routePath = null; // the drawn path, for the 3D view when it opens after the route was drawn
  let planning = 0; // counts robbery-run requests; a newer one, or a hand edit, cancels the one in progress
  function drawRoute() {
    routeLayer.clearLayers();
    const token = ++routeToken;
    routePath = null;
    const legsLayer = L.layerGroup().addTo(routeLayer);
    // A faint straight line at once, replaced by the legs along the roads as soon as they are worked out.
    if (stops.length > 1) L.polyline(stops.map((s) => point(s.x, s.y)), { color: '#ffd166', weight: 2, opacity: 0.45, dashArray: '4 8', interactive: false }).addTo(legsLayer);
    stops.forEach((s, k) => L.marker(point(s.x, s.y), { icon: L.divIcon({ className: 'route-stop', html: `<span>${k + 1}</span>`, iconSize: [24, 24], iconAnchor: [12, 12] }), interactive: false }).addTo(routeLayer));
    three?.route(stops);
    if (stops.length > 1) {
      window.MapRoutes?.route(stops, () => token !== routeToken || state.map !== map).then((legs) => {
        if (!legs || token !== routeToken || state.map !== map) return; // no grid (lines stay straight), or the route or page changed
        legsLayer.clearLayers();
        const stretches = legs.flat();
        // A dark casing under each stretch, so the line reads over the map's white roads too.
        stretches.forEach((s) => L.polyline(s.points.map((p) => point(p.x, p.y)), { color: '#1a1026', weight: 7, opacity: 0.5, interactive: false }).addTo(legsLayer));
        stretches.forEach((s) => L.polyline(s.points.map((p) => point(p.x, p.y)), s.water
          ? { color: '#7fd8ff', weight: 4, dashArray: '2 9', lineCap: 'round', interactive: false, className: 'route-water' }
          : { color: '#ffd166', weight: 4, interactive: false, className: 'route-road' }).addTo(legsLayer));
        routePath = stretches.flatMap((s) => s.points);
        three?.route(stops, routePath);
        const crossings = legs.filter((l) => l.some((s) => s.water)).length;
        // In the list, a stop reached across water says so, beside its name.
        routeBox.querySelectorAll('ol > li').forEach((li, k) => {
          if (k && legs[k - 1]?.some((s) => s.water)) {
            li.querySelector('.route-name')?.insertAdjacentHTML('afterend', '<span class="route-water-tag" title="The way to this stop crosses water: the map shows no road or land joining it to the stop before">by water</span>');
          }
        });
        const note = routeBox.querySelector('.route-water-note');
        if (note) {
          note.hidden = !crossings;
          note.textContent = crossings ? `${crossings === 1 ? 'One leg crosses' : `${crossings} legs cross`} water (dotted blue): the map shows no road or land joining those stops.` : '';
        }
      });
    }
    routeBox.hidden = !stops.length;
    routeBox.innerHTML = stops.length ? `<h2>Route <span class="muted">${stops.length} ${stops.length === 1 ? 'stop' : 'stops'}</span></h2>
      <ol>${stops.map((s, k) => `<li><span class="route-n">${k + 1}</span><span class="route-name">${esc(s.name)}</span>
        <span class="route-btns"><button type="button" data-stop-up="${k}" aria-label="Move ${esc(s.name)} up" ${k === 0 ? 'disabled' : ''}>${icon('chevron-down', 'flip')}</button><button type="button" data-stop-down="${k}" aria-label="Move ${esc(s.name)} down" ${k === stops.length - 1 ? 'disabled' : ''}>${icon('chevron-down')}</button><button type="button" data-stop-del="${k}" aria-label="Remove ${esc(s.name)}">${icon('close')}</button></span></li>`).join('')}</ol>
      <p class="muted route-note">Each leg follows the roads, bridges and land drawn on Rockstar's map. Pin positions are approximate, so take it as the way to go, not turn-by-turn directions; no distance or travel time is given.</p>
      <p class="muted route-note route-water-note" hidden></p>
      ${stops.length > 2 ? '<p class="route-opt"><button type="button" class="btn btn-small" data-stop-opt>Optimise the order</button> <span class="muted">Keeps stop 1 first and finds a short way through the rest, by road.</span></p>' : ''}
      <form class="route-save"><input name="name" placeholder="Name this route" aria-label="Route name" maxlength="60" required><button class="btn btn-small">Save route</button><button type="button" class="link-btn" data-stop-clear>Clear</button></form>` : '';
  }
  // Editing the route by hand ends a planned run's narrowing of the lists and map.
  const endRun = () => { if (runOnly) { runOnly = null; drawLists(); applyFilterToMap(); } };
  const addStop = (s) => { planning += 1; endRun(); stops = [...stops, s]; drawRoute(); say(`${s.name} added to the route (stop ${stops.length}).`); };
  routeBox.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const k = Number(b.dataset.stopUp ?? b.dataset.stopDown ?? b.dataset.stopDel);
    if (b.dataset.stopUp !== undefined) [stops[k - 1], stops[k]] = [stops[k], stops[k - 1]];
    else if (b.dataset.stopDown !== undefined) [stops[k + 1], stops[k]] = [stops[k], stops[k + 1]];
    else if (b.dataset.stopDel !== undefined) { stops.splice(k, 1); endRun(); }
    else if (b.dataset.stopClear !== undefined) { stops = []; endRun(); }
    else if (b.dataset.stopOpt !== undefined) { optimiseStops(); return; }
    else return;
    planning += 1; // a hand edit wins over a run still being worked out
    drawRoute();
  });
  /** A short order through `targets` from `start`: by road where the routing grid is there, else straight lines. */
  async function orderByRoad(targets, start, stale) {
    const spots = [start, ...targets];
    const table = await window.MapRoutes?.matrix(spots, stale).catch(() => null);
    if (stale()) return null;
    const at = new Map(spots.map((p, i) => [p, i]));
    const byRoad = table ? (a, b) => table[at.get(a)][at.get(b)] : null;
    const straight = shortRun(targets, start, state.wiki.map.width, state.wiki.map.height);
    if (!byRoad) return { order: straight, byRoad: false };
    const roadLength = (order) => order.reduce((sum, p, k) => sum + byRoad(k ? order[k - 1] : start, p), 0);
    return { order: [shortRun(targets, start, 0, 0, byRoad), straight].sort((a, b) => roadLength(a) - roadLength(b))[0], byRoad: true };
  }
  async function optimiseStops() {
    if (stops.length < 3) return;
    const token = ++planning;
    say('Working out a shorter order by road…');
    const [first, ...rest] = stops;
    const done = await orderByRoad(rest, first, () => token !== planning || state.map !== map);
    if (!done) return;
    stops = [first, ...done.order];
    drawRoute();
    say(`Route reordered: ${stops.length} stops${done.byRoad ? ' by road' : ''}.`);
  }
  /** The nearest places not marked found (100% objectives, anything, or the open pin's kind), as a route. */
  async function planNearest(what, n) {
    const start = selected >= 0 ? pins[selected] : (() => { const [x, y] = toXY(map.getCenter()); return { x, y }; })();
    const kind = selected >= 0 ? kindKey(pins[selected]) : '';
    const { width, height } = state.wiki.map;
    const pool = pins.map((p, i) => i).filter((i) => {
      const p = pins[i];
      if (p.hidden || p.category === 'regions' || p.category === 'districts' || isFound(i) || i === selected) return false;
      if (what === '100') return counts100(p);
      if (what === 'kind') return kind && kindKey(p) === kind;
      return true;
    });
    if (what === 'kind' && !kind) { say('Open a pin first: its kind is the one used.'); return; }
    if (!pool.length) { say('Nothing left unfound for that choice. Well done.'); return; }
    const near = pool.sort((a, b) => Math.hypot((pins[a].x - start.x) * width, (pins[a].y - start.y) * height) - Math.hypot((pins[b].x - start.x) * width, (pins[b].y - start.y) * height)).slice(0, n);
    const token = ++planning;
    say('Finding the closest unfinished places and a short order by road…');
    const done = await orderByRoad(near.map((i) => pins[i]), start, () => token !== planning || state.map !== map);
    if (!done) return;
    stops = done.order.map((p) => ({ name: p.name, x: p.x, y: p.y, ref: p.ref || '' }));
    drawRoute();
    runOnly = new Set(near);
    filter.value = '';
    drawLists();
    applyFilterToMap();
    map.flyToBounds(L.latLngBounds([point(start.x, start.y), ...stops.map((st) => point(st.x, st.y))]).pad(0.2), { duration: flyMs(0.9), maxZoom: 3 });
    say(`${stops.length} closest unfinished ${what === '100' ? '100% objectives' : what === 'kind' ? `${kindLabel(pins[near[0]])}` : 'places'}, in a short order${done.byRoad ? ' by road' : ''}.`);
  }
  view.querySelector('.near-plan')?.addEventListener('click', (e) => {
    if (!e.target.closest('[data-near-go]')) return;
    const box = view.querySelector('.near-plan');
    planNearest(box.querySelector('[data-near-what]').value, Number(box.querySelector('[data-near-n]').value));
  });
  // Robbery runs: every target of one kind, in a short order, as the route above.
  const plan = view.querySelector('.heist-plan');
  async function planRun(key) {
    const type = ROBBERY_TYPES.find((t) => t.key === key);
    if (!type) { say('That robbery type is not on the list.'); return; }
    const targets = pins.filter(type.test);
    if (!targets.length) { say('No pins of that kind are on the map.'); return; }
    const start = selected >= 0 ? pins[selected] : (() => { const [x, y] = toXY(map.getCenter()); return { x, y }; })();
    // The order goes by the way you would travel (roads and bridges), so a stop across a bay is not
    // taken next just because it looks close. Without the routing grid it falls back to straight lines.
    const token = ++planning;
    say(`${type.label}: working out the order by road…`);
    const spots = [start, ...targets];
    const stale = () => token !== planning || state.map !== map;
    const table = await window.MapRoutes?.matrix(spots, stale).catch(() => null);
    if (stale()) return; // another run or a hand edit came meanwhile, or the map was left
    const at = new Map(spots.map((p, i) => [p, i]));
    const byRoad = table ? (a, b) => table[at.get(a)][at.get(b)] : null;
    const straight = shortRun(targets, start, state.wiki.map.width, state.wiki.map.height);
    // The quick ordering can settle on a slightly longer way, so by road it is worked out twice (from
    // road distances, and from the straight-line order) and the shorter of the two by road is kept.
    const roadLength = (order) => order.reduce((sum, p, k) => sum + byRoad(k ? order[k - 1] : start, p), 0);
    const run = byRoad ? [shortRun(targets, start, 0, 0, byRoad), straight].sort((a, b) => roadLength(a) - roadLength(b))[0] : straight;
    stops = run.map((p) => ({ name: p.name, x: p.x, y: p.y, ref: p.ref || '' }));
    drawRoute();
    runOnly = new Set(targets.map((p) => pins.indexOf(p)));
    filter.value = '';
    drawLists();
    applyFilterToMap();
    if (plan) {
      plan.querySelector('[data-plan-type]').value = type.key;
      plan.querySelector('[data-plan-guide]').href = `#/manual/robbery-planner/${type.page}`;
    }
    map.flyToBounds(L.latLngBounds(stops.map((st) => point(st.x, st.y))).pad(0.2), { duration: flyMs(0.9), maxZoom: 3 });
    say(`${type.label}: ${stops.length} stops in a short order${byRoad ? ' by road' : ''}. Reorder or save it below.`);
  }
  plan?.addEventListener('click', (e) => { if (e.target.closest('[data-plan-go]')) planRun(plan.querySelector('[data-plan-type]').value); });
  plan?.addEventListener('change', (e) => {
    if (!e.target.matches('[data-plan-type]')) return;
    const type = ROBBERY_TYPES.find((t) => t.key === e.target.value);
    if (type) plan.querySelector('[data-plan-guide]').href = `#/manual/robbery-planner/${type.page}`;
  });
  routeBox.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = e.target.elements.name.value.trim() || 'My route';
    UserStore.set('routes', [...UserStore.get('routes', []), { id: Date.now().toString(36), name, stops, at: Date.now() }]);
    say(`Route "${name}" saved. Find it under Saved.`);
  });

  // Card buttons (both maps' cards live inside the map area).
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('.map-card [data-act]');
    if (!b) return;
    const i = Number(b.closest('.map-card').dataset.pin);
    const pin = pins[i];
    if (!pin) return;
    const act = b.dataset.act;
    if (act === 'fav') {
      const on = UserStore.toggle('favourites', pinKey(pin));
      UserStore.set('favourite-pins', { ...UserStore.get('favourite-pins', {}), [pinKey(pin)]: { name: pin.keyName || pin.name, ...(pin.spoilerMarker ? { spoiler: true } : {}), x: pin.x, y: pin.y, ref: pin.ref || '', kind: pin.kind || categoryOf.get(pin.category).label } });
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', `${on ? 'Remove from' : 'Add to'} favourites`); b.innerHTML = favStar(on);
    } else if (act === 'found') {
      const on = UserStore.toggle('discovered', foundKey(pin));
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); b.innerHTML = foundRow(on);
      drawLists(); // the tick in the lists and the category's count (the open pin stays until its card closes)
    } else if (act === 'collect') {
      // Kept under its real name, marked as a spoiler; shown under the name the map shows now.
      openCollectionPicker({ key: pinKey(pin), name: pin.keyName || pin.name, label: pin.name, spoiler: pin.spoilerMarker, x: pin.x, y: pin.y, ref: pin.ref || '' });
    } else if (act === 'route') {
      addStop({ name: pin.name, x: pin.x, y: pin.y, ref: pin.ref || '' });
    } else if (act === 'zoom') {
      if (mode === '3d' && three) flyTo(i);
      else map.flyTo(point(pin.x, pin.y), Math.min(map.getMaxZoom(), Math.max(map.getZoom() + 1.5, config.maxZoom)), { duration: flyMs(0.7) });
    } else if (act === 'go') {
      flyTo(Number(b.dataset.to));
    }
  });

  // ---------- map intelligence: overlays, related places, the nearby-only filter ----------
  function relatedOf(i) {
    const entry = pins[i]?.target?.entry;
    if (!entry || pins[i].hidden) return [];
    const refs = new Set((entry.related || []).map(resolve).filter(Boolean).map((t) => `${t.section}/${t.entry.slug}`));
    if (!refs.size) return [];
    // An entry with several places (a bank's branches) is shown once, at its branch nearest this pin.
    const { width, height } = state.wiki.map;
    const far = (j) => Math.hypot((pins[j].x - pins[i].x) * width, (pins[j].y - pins[i].y) * height);
    const best = new Map();
    pins.forEach((p, j) => {
      if (j === i || !p.ref || !refs.has(p.ref) || p.hidden) return;
      const had = best.get(p.ref);
      if (had === undefined || far(j) < far(had)) best.set(p.ref, j);
    });
    return [...best.values()];
  }
  const accentColor = () => getComputedStyle(document.documentElement).getPropertyValue('--accent-pink-strong').trim() || '#ff6f9e';
  const OVERLAY_KEYS = ['completion', 'density', 'names', 'links', 'certainty'];
  const overlays = new Set((prefs.get('map-overlays') ?? 'links').split(',').filter((k) => OVERLAY_KEYS.includes(k)));
  const layersPanel = view.querySelector('.map-layers-panel');
  const legend = view.querySelector('.map-legend');
  const densityLayer = L.layerGroup().addTo(map);
  const completionLayer = L.layerGroup().addTo(map);
  const linkLayer = L.layerGroup().addTo(map);
  const namesLayer = L.layerGroup((config.places || []).map((pl) => L.marker(point(pl.x, pl.y), {
    icon: L.divIcon({ className: `place-label place-${pl.kind}`, html: `<span>${esc(pl.name)}</span>`, iconSize: [0, 0] }), interactive: false, keyboard: false,
  })));
  const shownPins = () => pins.map((_, i) => i).filter((i) => visible(i) && !pins[i].hidden && pins[i].category !== 'regions' && pins[i].category !== 'districts');
  function drawDensity() {
    densityLayer.clearLayers();
    const on = overlays.has('density');
    three?.density(on);
    if (!on) return;
    const cols = 30;
    const rows = Math.round((cols * config.height) / config.width);
    const grid = new Map();
    for (const i of shownPins()) {
      const k = `${Math.min(cols - 1, Math.floor(pins[i].x * cols))},${Math.min(rows - 1, Math.floor(pins[i].y * rows))}`;
      grid.set(k, (grid.get(k) || 0) + 1);
    }
    const most = Math.max(1, ...grid.values());
    const colour = accentColor();
    for (const [k, n] of grid) {
      const [cx, cy] = k.split(',').map(Number);
      L.rectangle(L.latLngBounds(point(cx / cols, (cy + 1) / rows), point((cx + 1) / cols, cy / rows)), {
        stroke: false, fillColor: colour, fillOpacity: 0.1 + 0.5 * (n / most), interactive: false, className: 'density-cell',
      }).addTo(densityLayer);
    }
  }
  /**
   * Completion by region: each 100% objective pin is counted for the nearest region or Vice City
   * district marker, and each region shows how many of its objectives you have marked found.
   */
  function drawCompletion() {
    completionLayer.clearLayers();
    if (!overlays.has('completion')) return;
    const areas = pins.map((p, i) => i).filter((i) => pins[i].category === 'regions' || pins[i].category === 'districts');
    if (!areas.length) return;
    const { width, height } = config;
    const tally = new Map(areas.map((a) => [a, { found: 0, total: 0 }]));
    pins.forEach((p, i) => {
      if (!counts100(p) || p.category === 'regions' || p.category === 'districts') return;
      let best = areas[0], bd = Infinity;
      for (const a of areas) { const d = Math.hypot((pins[a].x - p.x) * width, (pins[a].y - p.y) * height); if (d < bd) { bd = d; best = a; } }
      const t = tally.get(best);
      t.total += 1;
      if (isFound(i)) t.found += 1;
    });
    for (const [a, t] of tally) {
      if (!t.total) continue;
      const pct = Math.round((t.found / t.total) * 100);
      L.marker(point(pins[a].x, pins[a].y), {
        icon: L.divIcon({ className: 'completion-bubble', html: `<span style="--hue:${Math.round(pct * 1.2)}"><em>${esc(pins[a].keyName || pins[a].name)}</em><b>${pct}%</b><i>${t.found} / ${t.total}</i></span>`, iconSize: [0, 0] }),
        interactive: false, keyboard: false,
      }).addTo(completionLayer);
    }
  }
  // The legend explains the dashed lines only while some are on the map.
  let linksDrawn = false;
  function drawLinks(i) {
    linkLayer.clearLayers();
    three?.links([]);
    linksDrawn = false;
    if (i < 0 || !overlays.has('links')) { drawLegend(); return; }
    const rel = relatedOf(i);
    const colour = accentColor();
    linksDrawn = rel.length > 0;
    rel.forEach((j) => L.polyline([point(pins[i].x, pins[i].y), point(pins[j].x, pins[j].y)], { color: colour, weight: 2.5, dashArray: '2 7', lineCap: 'round', interactive: false, className: 'rel-line' }).addTo(linkLayer));
    three?.links(rel.map((j) => [pins[i], pins[j]]));
    drawLegend();
  }
  function drawLegend() {
    const parts = [];
    if (overlays.has('certainty')) parts.push('<div><i class="lg-gs"></i>From Gamersky\'s map</div><div><i class="lg-hand"></i>Placed by hand on Rockstar\'s map</div><p>These two are approximate. Every other pin is in the game\'s coordinates, from Open GTA 6 Map or GTABase.</p>');
    if (overlays.has('completion')) parts.push('<div><i class="lg-done"></i>Share of each region\'s 100% objectives you have marked found (red none, green all)</div>');
    if (overlays.has('density')) parts.push('<div><i class="lg-heat"></i>More places close together</div>');
    if (overlays.has('links') && linksDrawn) parts.push('<div><i class="lg-link"></i>Related to the open pin</div>');
    legend.innerHTML = parts.join('');
    legend.hidden = !parts.length;
  }
  function applyOverlays() {
    if (overlays.has('names')) namesLayer.addTo(map); else map.removeLayer(namesLayer);
    three?.names(overlays.has('names'), config.places || []);
    map.getContainer().classList.toggle('show-certainty', overlays.has('certainty'));
    drawDensity();
    drawCompletion();
    drawLinks(selected);
    drawLegend();
    layersPanel.querySelectorAll('[data-overlay]').forEach((c) => { c.checked = overlays.has(c.dataset.overlay); });
  }
  const detailBox = layersPanel.querySelector('[data-detail]');
  if (detailBox) detailBox.checked = prefs.get('map-detail') !== '0';
  layersPanel.addEventListener('change', (e) => {
    if (e.target.dataset.detail !== undefined && detail) {
      prefs.set('map-detail', e.target.checked ? '1' : '0');
      if (e.target.checked) detail.addTo(map); else map.removeLayer(detail);
      return;
    }
    const key = e.target.dataset.overlay;
    if (!key) return;
    if (e.target.checked) overlays.add(key); else overlays.delete(key);
    prefs.set('map-overlays', [...overlays].join(','));
    applyOverlays();
  });
  let nearOnly = false;
  const nearCentre = () => {
    if (selected >= 0) return [pins[selected].x, pins[selected].y];
    if (mode === '3d' && three) { const v = three.view(); return [v.x, v.y]; }
    return toXY(map.getCenter());
  };
  function pinOpened(i) {
    document.dispatchEvent(new CustomEvent('hq:pin-open', { detail: pins[i] }));
    view.querySelectorAll('.map-lists [data-marker]').forEach((b) => b.classList.toggle('is-selected', Number(b.dataset.marker) === i));
    drawLinks(i);
    // Its kind opens in the side list, so the place shows there too.
    if (nearOnly || !view.querySelector(`.map-lists [data-marker="${i}"]`)) drawLists();
    drawHud();
  }

  // ---------- immersive mode: the map alone, with floating controls ----------
  const page = view.querySelector('.map-page');
  const hud = view.querySelector('.immersive-hud');
  let immersive = false;
  function drawHud() {
    if (!immersive || state.map !== map) return;
    const [cx, cy] = nearCentre();
    // The same place can be pinned from two sections (a shop and its chain): list it once.
    const named = new Set();
    const near = nearbyPins(pins, cx, cy, 40).filter((n) => visible(n.i) && n.i !== selected && !named.has(pins[n.i].name) && named.add(pins[n.i].name)).slice(0, 8);
    hud.querySelector('.hud-near').innerHTML = near.length
      ? near.map((n) => `<li><button type="button" data-marker="${n.i}">${dot(pins[n.i])}<span>${esc(pins[n.i].name)}</span><small>${esc(pins[n.i].kind || categoryOf.get(pins[n.i].category).label)}</small></button></li>`).join('')
      : '<li class="muted">No pins near here. Move the map or pick a wider "nearby" in Settings.</li>';
  }
  function setImmersive(on) {
    immersive = on;
    page.classList.toggle('is-immersive', on);
    document.body.classList.toggle('map-immersive', on);
    hud.hidden = !on;
    view.querySelectorAll('.map-tools [data-immersive]').forEach((b) => b.setAttribute('aria-pressed', String(on)));
    setTimeout(() => {
      map.invalidateSize({ animate: false });
      three?.map.resize();
      if (on && selected >= 0) flyTo(selected);
      drawHud();
    }, 80);
    if (on) hud.querySelector('.hud-filter').focus();
    else view.querySelector('.map-tools [data-immersive]')?.focus();
  }
  const onImmersiveKey = (e) => {
    if (!page.isConnected) { document.removeEventListener('keydown', onImmersiveKey); return; }
    if (e.key === 'Escape' && immersive && !document.querySelector('.sv') && !e.defaultPrevented) { e.preventDefault(); setImmersive(false); }
  };
  document.addEventListener('keydown', onImmersiveKey);
  onLeave(() => document.removeEventListener('keydown', onImmersiveKey));
  hud.addEventListener('click', (e) => {
    const b = e.target.closest('[data-marker]');
    if (b) flyTo(Number(b.dataset.marker));
  });
  hud.querySelector('.hud-filter').addEventListener('input', (e) => {
    filter.value = e.target.value;
    clearTimeout(filterTimer);
    filterTimer = setTimeout(drawLists, 120);
  });
  map.on('moveend', drawHud);
  applyOverlays();

  // ---------- sidebar: groups of places, each listing its kinds with a found count; the filter narrows every list and the map ----------
  const side = view.querySelector('.map-side');
  const lists = side.querySelector('.map-lists');
  const filter = side.querySelector('.map-filter');
  const names = pins.map((pin) => `${pin.name} ${pin.kind} ${categoryOf.get(pin.category).label}`.toLowerCase());
  // On the map, before the text filter: its group on, its kind on, and not hidden as found.
  const onMapBase = (i) => !off.has(pins[i].category) && !kindHidden(i) && !doneHidden(i);
  // The count is of pins actually on the map: groups and kinds switched off are left out, and said so.
  let lastCount = null;
  function drawCount() {
    if (!lastCount) return;
    const { matches, narrowed } = lastCount;
    const shownCount = matches.filter(onMapBase).length;
    const onMap = pins.filter((_, i) => onMapBase(i)).length;
    const doneN = hideFound ? pins.filter((p, i) => !off.has(p.category) && !kindHidden(i) && doneHidden(i)).length : 0;
    const notes = [
      off.size ? `${off.size} ${off.size === 1 ? 'group' : 'groups'} hidden` : '',
      offKinds.size ? `${offKinds.size} ${offKinds.size === 1 ? 'kind' : 'kinds'} hidden` : '',
      only100 ? '100% objectives only' : '',
      doneN ? `${doneN} found hidden` : '',
    ].filter(Boolean);
    const hiddenNote = notes.length ? ` (${notes.join(', ')})` : '';
    side.querySelector('.map-count').textContent = narrowed
      ? `${shownCount} of ${onMap} pins ${nearOnly ? 'nearby' : 'match'}${hiddenNote}`
      : `${onMap} ${onMap === 1 ? 'pin' : 'pins'}${notes.length ? ` of ${pins.length}${hiddenNote}` : ''}`;
  }
  const pinRow = (i) => `<li><button type="button" data-marker="${i}" class="${i === selected ? 'is-selected' : ''}" title="${esc(pins[i].name)}${pins[i].kind ? ` (${esc(pins[i].kind)})` : ''}"><span class="row-name">${esc(pins[i].name)}</span>${isFound(i) ? `<span class="found-mark" title="Found">${icon('check-circle')}</span>` : ''}${UserStore.has('favourites', pinKey(pins[i])) ? `<span class="fav-star" title="Favourite">${icon('star-fill')}</span>` : ''}</button></li>`;
  function drawLists() {
    const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
    let matches = pins.map((_, i) => i).filter((i) => words.every((w) => names[i].includes(w)));
    // A planned robbery run narrows the lists and the map to its own stops (typing clears it).
    if (runOnly && !words.length) matches = matches.filter((i) => runOnly.has(i));
    const narrowed = Boolean(words.length || nearOnly || (runOnly && !words.length));
    if (nearOnly) {
      const [cx, cy] = nearCentre();
      const close = new Set(nearbyPins(pins, cx, cy, pins.length).map((n) => n.i));
      if (selected >= 0) close.add(selected);
      matches = matches.filter((i) => close.has(i));
    }
    filtered = narrowed ? new Set(matches) : null;
    side.querySelector('[data-clear]').hidden = !words.length;
    side.querySelector('[data-hundred]').setAttribute('aria-pressed', String(only100));
    lastCount = { matches, narrowed };
    drawCount();
    const matchSet = new Set(matches);
    const openKind = selected >= 0 ? kindKey(pins[selected]) : '';
    lists.innerHTML = categories.map((c) => {
      const trackable = c.key !== 'regions' && c.key !== 'districts';
      // Its kinds, in the order their first place appears; the 100% filter leaves out what does not count.
      const kinds = new Map();
      pins.forEach((pin, i) => {
        if (pin.category !== c.key || (only100 && !counts100(pin))) return;
        const k = kindKey(pin);
        if (!kinds.has(k)) kinds.set(k, { key: k, label: kindLabel(pin), sample: i, all: 0, found: 0, shown: [] });
        const kind = kinds.get(k);
        kind.all += 1;
        if (isFound(i)) kind.found += 1;
        if (matchSet.has(i) && !doneHidden(i)) kind.shown.push(i);
      });
      const total = [...kinds.values()].reduce((n, k) => n + k.all, 0);
      const found = [...kinds.values()].reduce((n, k) => n + k.found, 0);
      const shownN = [...kinds.values()].reduce((n, k) => n + k.shown.length, 0);
      if (!total || (narrowed && !shownN)) return '';
      // While searching every group with a match stays open; so does the group of the open pin.
      const held = narrowed || pins[selected]?.category === c.key;
      const folded = !held && Boolean(mapFolded.get(c.key));
      const rows = [...kinds.values()].map((k) => {
        if (narrowed && !k.shown.length) return '';
        const isOff = offKinds.has(k.key);
        const open = narrowed || openKinds.has(k.key) || k.key === openKind;
        const listed = narrowed || expanded.has(k.key) ? k.shown : k.shown.slice(0, MAP_LIST_PAGE);
        const count = narrowed ? `${k.shown.length}/${k.all}` : trackable ? `${k.found}/${k.all}` : `${k.all}`;
        return `<div class="map-kind${isOff ? ' is-off' : ''}${open ? ' is-open' : ''}" data-kind="${esc(k.key)}">
          <div class="map-kind-row">
            <button type="button" class="map-kind-toggle" data-kind-toggle="${esc(k.key)}" aria-pressed="${!isOff}" aria-label="${esc(k.label)}: ${isOff ? 'hidden on the map, press to show' : 'shown on the map, press to hide'}">${dot(pins[k.sample])}<span class="map-kind-name">${esc(k.label)}</span><span class="map-kind-n"${trackable && !narrowed ? ` title="${k.found} of ${k.all} marked found"` : ''}>${count}</span></button>
            ${trackable ? `<button type="button" class="map-kind-btn" data-next-kind="${esc(k.key)}" aria-label="Next ${esc(k.label)} not yet found" data-tip="Fly to the next one you have not found">${icon('next')}</button>` : ''}
            <button type="button" class="map-kind-btn map-kind-open" data-kind-open="${esc(k.key)}" aria-expanded="${open}" aria-label="${open ? 'Hide' : 'List'} the ${esc(k.label)} places"${narrowed ? ' disabled' : ''}>${icon('chevron-down')}</button>
          </div>
          ${open && listed.length ? `<ul>${listed.map(pinRow).join('')}</ul>${listed.length < k.shown.length ? `<button type="button" class="map-more" data-expand="${esc(k.key)}">Show all ${k.shown.length}</button>` : ''}` : ''}
        </div>`;
      }).join('');
      return `<section data-category="${esc(c.key)}" class="map-group${folded ? ' is-folded' : ''}${off.has(c.key) ? ' is-hidden' : ''}" style="--c:${c.color}">
        <div class="map-cat-head">
          <button type="button" class="map-fold" data-fold="${esc(c.key)}" aria-expanded="${!folded}" aria-label="${folded ? 'Open' : 'Fold'} the ${esc(c.label)} group"${held ? ' disabled title="Stays open while you search or while one of its places is open"' : ''}>${icon('chevron-down')}</button>
          <h2 class="map-group-name">${esc(c.label)}</h2>
          <span class="map-group-n"${trackable ? ` title="${found} of ${total} marked found"` : ''}>${narrowed ? `${shownN}/${total}` : trackable ? `${found}/${total}` : total}</span>
          <button type="button" class="link-btn map-only" data-only="${esc(c.key)}" aria-label="Show only ${esc(c.label)}" data-tip="Show only this group">Only</button>
          <label class="map-eye" data-tip="Show or hide this group on the map"><input type="checkbox" ${off.has(c.key) ? '' : 'checked'} data-toggle="${esc(c.key)}" aria-label="Show ${esc(c.label)} on the map"><span class="map-eye-on">${icon('eye')}</span><span class="map-eye-off">${icon('close')}</span></label>
        </div>
        ${folded ? '' : `<div class="map-kinds">${rows}</div>`}
      </section>`;
    }).join('') || `<p class="muted">${nearOnly ? 'No pins near here. Pick a wider "nearby" or move the map.' : words.length ? 'No pin matches that.' : 'No pins yet.'}</p>`;
    applyFilterToMap();
  }
  drawLists();

  /** Flies to the next pin of a kind not yet marked found, after the open one, going round. */
  function nextUnfound(key) {
    const sample = pins.find((p) => kindKey(p) === key);
    const label = sample ? kindLabel(sample) : key;
    const pool = pins.map((_, i) => i).filter((i) => kindKey(pins[i]) === key && !isFound(i) && (!filtered || filtered.has(i)));
    if (!pool.length) {
      side.querySelector('.map-count').textContent = `Every ${label} pin${filtered ? ' that matches' : ''} is marked found.`;
      return;
    }
    if (sample && off.has(sample.category)) setCategory(sample.category, true);
    offKinds.delete(key);
    const inKind = selected >= 0 && kindKey(pins[selected]) === key;
    const i = (inKind ? pool.find((n) => n > selected) : undefined) ?? pool[0];
    drawLists();
    if (narrow()) setSide(false);
    flyTo(i);
  }

  let filterTimer;
  filter.addEventListener('input', () => {
    runOnly = null; // typing a search replaces a planned run's narrowing
    clearTimeout(filterTimer);
    filterTimer = setTimeout(drawLists, 120);
  });
  const setCategory = (key, on) => {
    if (!layers[key]) return;
    if (on) { off.delete(key); map.addLayer(layers[key]); } else { off.add(key); map.removeLayer(layers[key]); }
  };
  const pageEl = view.querySelector('.map-page');
  const setSide = (open) => {
    pageEl.classList.toggle('is-side-open', open);
    view.querySelector('.map-side-toggle').setAttribute('aria-expanded', String(open));
    if (open) side.querySelector('.map-filter').focus();
  };
  view.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => setSide(!pageEl.classList.contains('is-side-open'))));
  const narrow = () => matchMedia('(max-width: 900px)').matches;
  const refocus = (selector) => side.querySelector(selector)?.focus();
  side.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if (d.marker !== undefined && narrow()) setSide(false);
    if (d.marker !== undefined) flyTo(Number(d.marker));
    if (d.expand) { expanded.add(d.expand); drawLists(); }
    if (d.fold) {
      mapFolded.set(d.fold, button.getAttribute('aria-expanded') === 'true');
      drawLists();
      refocus(`[data-fold="${CSS.escape(d.fold)}"]`);
    }
    if (d.jump) {
      // The rail: open that group and bring it to the top of the panel.
      mapFolded.set(d.jump, false);
      drawLists();
      const group = side.querySelector(`.map-group[data-category="${CSS.escape(d.jump)}"]`);
      group?.scrollIntoView({ block: 'start', behavior: calmMotion() ? 'auto' : 'smooth' });
      group?.querySelector('.map-fold')?.focus({ preventScroll: true });
    }
    if (d.kindToggle) {
      if (offKinds.has(d.kindToggle)) offKinds.delete(d.kindToggle); else offKinds.add(d.kindToggle);
      const group = d.kindToggle.split('::')[0];
      if (!offKinds.has(d.kindToggle) && off.has(group)) setCategory(group, true);
      drawLists();
      refocus(`[data-kind-toggle="${CSS.escape(d.kindToggle)}"]`);
    }
    if (d.kindOpen) {
      if (openKinds.has(d.kindOpen)) openKinds.delete(d.kindOpen); else openKinds.add(d.kindOpen);
      drawLists();
      refocus(`[data-kind-open="${CSS.escape(d.kindOpen)}"]`);
    }
    if (d.nextKind) nextUnfound(d.nextKind);
    if (d.hundred !== undefined) {
      only100 = !only100;
      prefs.set('map-only-100', only100 ? '1' : '0');
      drawLists();
    }
    if (d.all) {
      const on = d.all === 'on';
      categories.forEach((c) => setCategory(c.key, on));
      if (on) offKinds.clear();
      drawLists();
    }
    if (d.only) {
      // Pressed again while it is already the only group shown: everything comes back.
      const key = d.only;
      const already = !off.has(key) && categories.every((c) => c.key === key || off.has(c.key));
      categories.forEach((c) => setCategory(c.key, already || c.key === key));
      drawLists();
      refocus(`[data-only="${CSS.escape(key)}"]`);
    }
    if (d.clear !== undefined) { filter.value = ''; drawLists(); filter.focus(); }
  });
  side.addEventListener('change', (e) => {
    if (e.target.dataset.nearOnly !== undefined) { nearOnly = e.target.checked; drawLists(); return; }
    if (e.target.dataset.hideFound !== undefined) { hideFound = e.target.checked; prefs.set('map-hide-found', hideFound ? '1' : '0'); drawLists(); return; }
    if (e.target.dataset.nearRadius !== undefined) { prefs.set('near-radius', e.target.value); drawLists(); return; }
    const key = e.target.dataset.toggle;
    if (!key) return;
    setCategory(key, e.target.checked);
    side.querySelector(`.map-group[data-category="${CSS.escape(key)}"]`)?.classList.toggle('is-hidden', !e.target.checked);
    applyFilterToMap();
    drawCount();
  });

  // ---------- your own markers: a name, a note and a colour, kept with your saved data ----------
  const MARK_COLOURS = [['#ffd166', 'Yellow'], ['#ff6f9e', 'Pink'], ['#4fd1e8', 'Blue'], ['#5fd08a', 'Green'], ['#c49bff', 'Purple']];
  const myMarks = () => UserStore.get('map-markers', []);
  const marksLayer = L.layerGroup().addTo(map);
  const marksBox = view.querySelector('.my-markers');
  const markCard = (m) => `<form class="map-card mark-card" data-mark-id="${esc(m.id)}">
      <span class="kicker">Your marker</span>
      <label class="mark-field"><span>Name</span><input name="name" value="${esc(m.name)}" maxlength="60" required></label>
      <label class="mark-field"><span>Note</span><textarea name="note" maxlength="600" rows="3" placeholder="What is here, what to do">${esc(m.note || '')}</textarea></label>
      <div class="mark-colours" role="radiogroup" aria-label="Colour">${MARK_COLOURS.map(([c, n]) => `<label><input type="radio" name="colour" value="${c}" ${c === (m.colour || MARK_COLOURS[0][0]) ? 'checked' : ''}><i style="--c:${c}" title="${n}"></i><span class="sr-only">${n}</span></label>`).join('')}</div>
      <div class="mark-acts"><button class="btn btn-primary btn-small">Save</button><button type="button" class="link-btn" data-mark-route>Add to route</button><button type="button" class="link-btn" data-mark-del>Delete</button></div>
    </form>`;
  function drawMarks() {
    marksLayer.clearLayers();
    const list = myMarks();
    for (const m of list) {
      L.marker(point(m.x, m.y), {
        title: m.name, alt: m.name,
        icon: L.divIcon({ className: 'my-mark', html: `<span style="--c:${esc(m.colour || MARK_COLOURS[0][0])}">${icon('star-fill')}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }),
      }).bindPopup(() => markCard(m), { className: 'map-popup', maxWidth: 300, minWidth: 260 })
        .bindTooltip(`<b>${esc(m.name)}</b>${m.note ? `<span>${esc(m.note.slice(0, 80))}</span>` : ''}`, { direction: 'top', offset: [0, -10], className: 'pin-hover' })
        .addTo(marksLayer);
    }
    marksBox.hidden = !list.length;
    marksBox.innerHTML = list.length ? `<h2>Your markers <span class="muted">${list.length}</span></h2><ul>${list.map((m) => `<li><button type="button" data-mark-go="${esc(m.id)}"><i style="--c:${esc(m.colour || MARK_COLOURS[0][0])}"></i><span>${esc(m.name)}</span>${m.note ? `<small>${esc(m.note.slice(0, 40))}</small>` : ''}</button></li>`).join('')}</ul>` : '';
  }
  const addMark = (x, y) => {
    const m = { id: Date.now().toString(36), name: `Marker ${myMarks().length + 1}`, note: '', colour: MARK_COLOURS[0][0], x, y, at: Date.now() };
    UserStore.set('map-markers', [...myMarks(), m]);
    drawMarks();
    const layer = marksLayer.getLayers().find((l) => l.options.title === m.name && l.getLatLng().equals(point(x, y)));
    layer?.openPopup();
    setTimeout(() => document.querySelector(`.mark-card[data-mark-id="${m.id}"] input[name="name"]`)?.select(), 60);
  };
  let marking = false;
  const setMarking = (on) => {
    marking = on;
    view.querySelector('[data-mark]')?.setAttribute('aria-pressed', String(on));
    map.getContainer().classList.toggle('is-marking', on);
    if (on) say('Click the map where your marker goes. Press the button again to stop.');
  };
  view.querySelector('[data-mark]')?.addEventListener('click', () => setMarking(!marking));
  map.on('click', (e) => {
    if (!marking) return;
    const [x, y] = toXY(e.latlng);
    if (![x, y].every((v) => v >= 0 && v <= 1)) return;
    setMarking(false);
    addMark(x, y);
  });
  wrap.addEventListener('submit', (e) => {
    const form = e.target.closest('.mark-card');
    if (!form) return;
    e.preventDefault();
    const id = form.dataset.markId;
    UserStore.set('map-markers', myMarks().map((m) => (m.id === id ? { ...m, name: form.elements.name.value.trim() || m.name, note: form.elements.note.value.trim(), colour: form.elements.colour.value } : m)));
    map.closePopup();
    drawMarks();
    say('Marker saved.');
  });
  wrap.addEventListener('click', (e) => {
    const form = e.target.closest('.mark-card');
    if (form && e.target.closest('[data-mark-del]')) {
      UserStore.set('map-markers', myMarks().filter((m) => m.id !== form.dataset.markId));
      map.closePopup();
      drawMarks();
      say('Marker deleted.');
    }
    if (form && e.target.closest('[data-mark-route]')) {
      const m = myMarks().find((x) => x.id === form.dataset.markId);
      if (m) addStop({ name: m.name, x: m.x, y: m.y, ref: '' });
    }
    const go = e.target.closest('[data-mark-go]');
    if (go) {
      const m = myMarks().find((x) => x.id === go.dataset.markGo);
      if (!m) return;
      if (narrow()) setSide(false);
      map.flyTo(point(m.x, m.y), Math.max(map.getZoom(), homeZoom + 1.5), { duration: flyMs(0.8) });
      map.once('moveend', () => marksLayer.getLayers().find((l) => l.getLatLng().equals(point(m.x, m.y)))?.openPopup());
    }
  });
  drawMarks();

  // Right-click anywhere: put your own marker there, or read off a position ("x" and "y") for the data files.
  map.on('contextmenu', (e) => {
    const [x, y] = toXY(e.latlng);
    if (![x, y].every((v) => v >= 0 && v <= 1)) return;
    const pop = L.popup({ maxWidth: 280 }).setLatLng(e.latlng).setContent(`<div class="map-card">
        <span class="kicker">Map position</span>
        <p><button type="button" class="btn btn-primary btn-small" data-mark-here>${icon('plus')}Add your own marker here</button></p>
        <p class="muted"><code>"x": ${x.toFixed(3)}, "y": ${y.toFixed(3)}</code> (for pinning an entry in the data files)</p>
      </div>`).openOn(map);
    pop.getElement()?.querySelector('[data-mark-here]')?.addEventListener('click', () => { map.closePopup(); addMark(x, y); });
  });

  // ---------- what the address asks for ----------
  // `?focus=` takes a pin name (as before) or an entry reference such as businesses/fleeca.
  const focus = params.get('focus');
  const focusIndex = focus ? pins.findIndex((pin) => pin.name === focus || pin.ref === focus || pinKey(pin) === focus) : -1;
  if (focusIndex >= 0) setTimeout(() => { if (state.map === map) flyTo(focusIndex); }, 300); // not after the page has changed
  // `?kind=` (from a 100% Guide page) lists one kind of place and frames all of its pins. Several
  // kinds (`kind=A|B`, from the Discord assistant) narrow the lists and the map to all of them.
  const kinds = (params.get('kind') || '').split('|').filter(Boolean);
  const ofKind = kinds.length ? pins.filter((pin) => kinds.includes(pin.kind)) : [];
  // `?at=x,y;x,y` (from the Discord assistant): the pins at those map positions, shown on their own.
  const atPins = (params.get('at') || '').split(';').map((s) => s.split(',').map(Number))
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
    .map(([x, y]) => {
      let best = -1, bestD = 0.004; // within about a fifth of a percent of the map: the same pin
      pins.forEach((pin, i) => { const d = Math.hypot(pin.x - x, pin.y - y); if (d < bestD) { best = i; bestD = d; } });
      return best;
    }).filter((i) => i >= 0);
  const framed = ofKind.length ? ofKind : atPins.map((i) => pins[i]);
  if (ofKind.length && kinds.length === 1) {
    filter.value = kinds[0];
    drawLists();
  } else if (framed.length > 1) {
    runOnly = new Set(framed.map((pin) => pins.indexOf(pin)));
    drawLists();
    applyFilterToMap();
  }
  if (framed.length > 1 || ofKind.length) {
    setTimeout(() => state.map === map && map.flyToBounds(L.latLngBounds(framed.map((pin) => point(pin.x, pin.y))).pad(0.2), { duration: flyMs(0.9), maxZoom: 3 }), 300);
  } else if (framed.length === 1 && focusIndex < 0) {
    setTimeout(() => { if (state.map === map) flyTo(pins.indexOf(framed[0])); }, 300);
  }
  if (params.get('q')) { filter.value = params.get('q'); drawLists(); }
  if (params.get('plan') && plan && !params.get('q')) { plan.open = true; setTimeout(() => { if (state.map === map) planRun(params.get('plan')); }, 350); }
  // `?route=` and `?view=` reopen something saved.
  const savedRoute = UserStore.get('routes', []).find((r) => r.id === params.get('route'));
  if (savedRoute) {
    stops = savedRoute.stops.map((s) => ({ ...s }));
    drawRoute();
    if (stops.length) setTimeout(() => state.map === map && map.flyToBounds(L.latLngBounds(stops.map((s) => point(s.x, s.y))).pad(0.3), { duration: flyMs(0.9), maxZoom: 3 }), 300);
  }
  const savedView = UserStore.get('map-views', []).find((v) => v.id === params.get('view'));
  const startMode = savedView?.mode || params.get('mode') || prefs.get('map-mode');
  if (startMode === '3d') {
    show3d().then(() => { if (savedView && three) three.setView(savedView, false); });
  } else if (savedView) {
    map.setView(point(savedView.x, savedView.y), savedView.zoom, { animate: false });
  }
  if (params.get('immersive') === '1') setImmersive(true);
}

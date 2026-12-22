# Where the map's pins come from

| File | Pins | From | Position |
| --- | --- | --- | --- |
| `data/wiki/map.01-hand-placed.json` | 1,081 | Placed by hand, and Gamersky's map | Most now moved onto Open GTA 6 Map's place for them; the rest approximate |
| `data/wiki/map.02-gtabase.json` | 5,548 | GTABase's map | The game's coordinates (agrees with Open GTA 6 Map to 0.0006% of the map's width) |
| `data/wiki/map.03-open-gta6-map.json` | 3,974 | Open GTA 6 Map | The game's coordinates |

## Open GTA 6 Map

<https://github.com/fbritoferreira/gta6>, by fbritoferreira and contributors. Its data is under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): use and adapt with credit, a link to the
licence and a note of changes. The credit is shown under the map: "Map data from Open GTA 6 Map
(fbritoferreira), CC BY 4.0, changed to fit this map". The changes: positions are converted to this
app's map picture, kinds are renamed to this app's, and places this app has no category for are left out.

Its screenshots are pictures from the game; the project's licence says they belong to their owners
and are not covered by CC BY. This app does not ship them. A pin's screenshot is fetched from the
project's site the first time the pin is opened and kept in `cache/map-shots/` (see `src/mapshots.rs`).

The project does not say how each place was found (its records say "community"). This app has not
checked positions in the game, so it calls them "game coordinates, from Open GTA 6 Map" and still
gives no distances.

## Updating

```
curl -o cache/openmap/locations.json https://gta6.fbritoferreira.com/data/locations.json
py scripts/sync_open_map.py cache/openmap
```

The script prints what matched, what moved and what it left out. A Gamersky pin with the same name as
a surveyed place is moved onto it and keeps its name. One of the same kind close by, under another
name, takes the surveyed place's name. Either way the old spot (and name) stay in the file as `ox`,
`oy` and `oname`, because "Found" and favourites are saved under them. A pin tied to an Encyclopedia
entry is never renamed.

## Not used

IGN, MapGenie and gamerguides.com turn AI agents away in robots.txt. gtamap.io and gta-6-map.com give
no licence to reuse their data. gtageolib (rolux) lists game files among its inputs, so it is left out.

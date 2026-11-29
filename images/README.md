# Pictures

Every file here has one record in `data/media.json` saying where it came from and what its rights
are. `python scripts/audit_media.py` checks that the two match.

## Where a picture goes

| Folder | What it holds |
|---|---|
| `<section>/` (`characters/`, `vehicles/`, `missions/` and so on) | The picture of an encyclopedia entry. A file named after an entry's address (`kyle.jpg` for `kyle`) attaches itself to that entry |
| `places/` | Pictures of map places that have no entry of their own, such as a gang operation's building |
| `artwork/` | Rockstar's artwork and the pictures used behind page titles, on the entry screen and in the side columns |
| `web/` | Pictures taken from guide pages to illustrate a point in an entry or the Field Manual. Named `<site>-<what it shows>` |
| `manual/` | The Field Manual's own pictures and frames |
| `map/` | The map itself and the grids that make routes follow the roads |
| `map-icons/` | The game's icons for kinds of place |
| `splash/` | The start-up screens' pictures |
| `ui/` | Backgrounds for the game-menu screens |
| `editions/`, `news/`, `community/` | Pictures for the editions, the news and community pages |

Two files sit at the top on purpose: `gta6.png` (the logo; the installer and the Store edition take
it from here) and `social-preview.png` (the card shown when the repository is shared).

## Naming

Lower case, words joined by hyphens, named for what the picture shows. No site hashes, no dates.

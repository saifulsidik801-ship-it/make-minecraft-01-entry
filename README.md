# Tumble Isles

[![make.fun competition](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/c/make-minecraft-01)
[![make.fun rank](https://make.fun/badge/make-minecraft-01/saifulsidik801-ship-it/make-minecraft-01-entry/rank.svg)](https://make.fun/c/make-minecraft-01)
[![make.fun reward](https://make.fun/badge/make-minecraft-01/saifulsidik801-ship-it/make-minecraft-01-entry/reward.svg)](https://make.fun/c/make-minecraft-01)

A floating voxel archipelago you can mine, build on and flip upside down. Nine
sky-crystals hang beneath the broken isles: gather all nine, then ride the sky
home. Dig through the home island and you will fall out of the bottom of the
world — flip gravity and the underside becomes your floor.

Built for the [make.fun](https://make.fun) open build bounty. The whole game is
plain static files: no build step, no network requests, three.js is vendored.

## Play

```sh
node serve.ts            # serves game/ at http://localhost:8080
```

Or serve `game/` with any static file server and open `index.html`.

### Controls

| Input | Action |
| --- | --- |
| `WASD` | walk |
| Mouse | look |
| `LMB` / `RMB` | break / place block |
| `Space` | jump |
| `F` / `G` | flip gravity down / up |
| `1`–`7` or wheel | pick a block |
| `V` | first / third person |
| `R` | restart |
| `Esc` | release the mouse |

## The isles

The archipelago is generated from a seed, so the same seed always builds the
same world: a home settlement with its market, farm, greenhouse, cattle pen and
watchtower; a blue keep west and a red keep east; farm and windmill isles; the
great tree, the snow isle, the orchard and the portal; and a second, upside-down
isle hanging overhead with crystals beneath it.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json`, the source-and-screenshots summary the judge reads.

## License

MIT — see [LICENSE](LICENSE).

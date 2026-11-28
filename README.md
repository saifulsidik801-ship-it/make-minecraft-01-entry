# Sakura Hollow

[![make.fun competition](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/c/make-minecraft-01)
[![make.fun rank](https://make.fun/badge/make-minecraft-01/saifulsidik801-ship-it/make-minecraft-01-entry/rank.svg)](https://make.fun/c/make-minecraft-01)
[![make.fun reward](https://make.fun/badge/make-minecraft-01/saifulsidik801-ship-it/make-minecraft-01-entry/reward.svg)](https://make.fun/c/make-minecraft-01)

A shrine island floats in a spring sky: a five-tier red pagoda on the high court, smaller pagodas and
shrines on the terraces, cherry trees in full bloom, stepped green hills, a yellow rapeseed field, stone
paths and lanterns, and cliffs of banded grey rock hanging under it all. Nine petals of light are hidden
in the halls and under the rim. Carry them back and the pagoda bell answers.

`F` / `G` turns gravity over. The isle has two floors, and the cloud sea is not a floor.

The game is plain static files with three.js vendored in `game/` — no build, no network requests,
no tracking. Everything you hear is synthesised in the browser.

## Play

```sh
node serve.ts            # http://localhost:8080
node serve.ts --port 3000
```

Any static file server works: serve `game/` and open `index.html`. Opening the file directly will
not work because ES modules need an origin.

### Controls

| Input | Action |
| --- | --- |
| `WASD` / arrows | walk |
| Mouse | look (click the scene to capture the pointer) |
| Left / right mouse button | break / place the selected block |
| `Space` | jump |
| `F` / `G` | flip gravity |
| `1`–`7` | choose a block |
| `V` | first / third person |
| `M` | mute sound |
| `R` | restart |
| `Esc` | release the pointer |

## The island

One seed builds everything: green terraces over striated stone cliffs; the five-tier pagoda on the
court with its open door, paper windows and furnished hall — tatami, a low table with tea, hanging
lanterns, a scroll alcove, a shelf of jars and a rolled futon, and the same in every tier above; two
smaller shrines and a rim pagoda, each with its own lived-in room; the vermillion torii and gate box
on the south stair; stepped rapeseed fields, a stone pond with lanterns, and cherry groves dropping
petals on the paths. Small isles drift in the blue around it.

The four captures in `screenshots/` are staged by the game itself: `?shot=title`, `?shot=play`,
`?shot=flip` and `?shot=hunt`. Each rebuilds the seed and moves the real player and camera.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The program copies `game/` and `screenshots/` into the output directory and writes `dossier.json`
through the kit's `buildDossier`. Without `MAKEFUN_OUTPUT_DIR` it writes to `/output`.

## License

MIT — see [LICENSE](LICENSE).

# Sakura Hollow

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/saifulsidik801-ship-it/make-minecraft-01-entry/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/saifulsidik801-ship-it/make-minecraft-01-entry/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A Three.js voxel sandbox set in a floating Japanese village in the sky.
Terraced green hills, grey stone cliffs, pink sakura groves, red-roofed
pagodas, stone lanterns, a plaza fountain and a yellow flower field — all
drifting above a sea of clouds, with smaller sky-islands on the horizon.

The twist is gravity: press **F** (or **G**) and you fall *up*, walking on
the underside of the islands where lanterns and blossom hang from the rock.
Nine pink **sky-crystals** are hidden across the village — on the plaza, in
the pagoda halls, under the shelf, and out on the sky-islands. Gather all
nine to win.

## How to play

| Input | Action |
| --- | --- |
| WASD / arrows | Walk |
| Mouse | Look (click the game first to capture the pointer) |
| Left click | Break a block |
| Right click | Place the selected block |
| Space | Jump |
| F / G | Flip gravity — walk the underside |
| V | First / third person camera |
| 1–7 / wheel | Pick a block (grass, stone, path, sakurawood, sakura leaves, lantern, roof) |
| R | Restart the world |
| M | Mute / unmute |
| Esc | Release the pointer |

Breaking blocks restocks your inventory; every block type starts with 18.
Score: +5 per block broken, +2 per block placed, +10 per gravity flip,
+100 per sky-crystal, +500 bonus for collecting all nine.

Flip the world and look up: under the south shelf, stone lanterns and
blossom hang from the rock, and two sky-crystals dangle there — the
underside is a second village, not empty sky.

## Screenshots

1. **Title** — the whole archipelago at a glance, title card over the village.
2. **Play** — third-person on the plaza, placing a sakurawood block with the
   great pagoda, lanterns and butterflies alive behind.
3. **Flip** — upside-down on the underside of the island, a sky-crystal
   floating close beside the player.
4. **Hunt** — reaching for a sky-crystal in front of the great pagoda's
   red roofs.

## Run it

```sh
# dev server (Node 22+, no dependencies)
node serve.ts
# then open http://127.0.0.1:8080/

# render the four screenshots (1280x720, each under 256 KiB)
PLAYWRIGHT_ROOT=/home/hatch/workspace/bcg-tools/ node scripts/render.mjs

# build the submission dossier
MAKEFUN_OUTPUT_DIR=/tmp/mc-out node main.ts
```

## How it is built

Pure client-side JavaScript + Three.js (vendored in `game/vendor/`, no CDN).
The world is generated deterministically from a seed
(`game/src/worldgen.js`): one main island with a plaza, fountain, torii,
bell tower, four pagodas/shrines, a sakura grove, a rapeseed flower field
and a pond, plus eight distant sky-islands. Blocks are rendered as
instanced meshes (`game/src/worldView.js` + `geometry.js`); petals,
butterflies and pollen drift through the scene (`creatures.js`); the sky is
a gradient dome over a cloud sea (`sky.js`). All sound effects are
synthesised with WebAudio (`audio.js`) — no audio files are shipped.

Entry files: `game/index.html` loads `game/src/main.js`, which starts
`game/src/game.js` — the state machine (title / play / flip / hunt), input,
block break/place, crystal collection and scoring. `game/src/shots.js`
stages the four screenshots.

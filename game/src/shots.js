// The four screenshot scenes, reached with ?shot=title|play|flip|hunt. Each one rebuilds the real
// seed world, moves the real player and aims the real camera; nothing is composited afterwards, so
// every frame is something the game itself can show.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCK, AIR } from './blocks.js';
import { GOAL_PETALS, STEP } from './config.js';

function groundAt(game, x, z, from = 60) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  for (let y = Math.floor(from); y > -8; y -= 1) {
    if (game.world.isSolid(ix, y, iz)) return y;
  }
  return null;
}

function remove(game, x, y, z) {
  if (game.world.get(x, y, z) === AIR) return;
  game.world.set(x, y, z, AIR);
  game.view.refreshCell(x, y, z);
}

function put(game, x, y, z, id, capDir = 1) {
  game.world.set(x, y, z, id, capDir);
  game.view.refreshCell(x, y, z);
}

/** Clear blossom a staged camera would otherwise sit inside. */
function clearSightline(game, x, y, z, radius = 4) {
  for (let ix = x - radius; ix <= x + radius; ix += 1) {
    for (let iy = y - radius; iy <= y + radius; iy += 1) {
      for (let iz = z - radius; iz <= z + radius; iz += 1) {
        const id = game.world.get(ix, iy, iz);
        if (id === BLOCK.sakuraleaves || id === BLOCK.blossom) {
          game.world.set(ix, iy, iz, AIR);
          game.view.refreshCell(ix, iy, iz);
        }
      }
    }
  }
}

function advance(game, seconds) {
  const frames = Math.max(1, Math.round(seconds / STEP));
  for (let i = 0; i < frames; i += 1) game.update(STEP, { forward: 0, right: 0, jump: false });
}

function stageHud(game, { petals, health, score, placed, slot }) {
  game.petalsFound = petals;
  game.health = health;
  game.score = score;
  game.placed = placed;
  game.slot = slot;
  game.syncHud();
  game.hud.els.banner.classList.remove('show');
}

function beginPlay(game) {
  game.mode = 'play';
  game.hud.setMode('play');
  game.hud.hideOverlay();
  game.hud.els.banner.classList.remove('show');
}

function aimAt(game, eye, target, fov = null) {
  game.cameraOverride = {
    position: new THREE.Vector3(...eye),
    target: new THREE.Vector3(...target),
    fov,
  };
}

function parkPetal(game, index, x, y, z) {
  const petal = game.petalSpots[index];
  if (!petal) return;
  petal.x = x;
  petal.y = y;
  petal.z = z;
  petal.taken = false;
  petal.mesh.visible = true;
  petal.mesh.position.set(x, y, z);
}

/** Hang paper lanterns and blossom under the rim, where the flipped walk happens. */
function drapeUnder(game, x, z, length) {
  for (let i = 0; i < length; i += 3) {
    put(game, x + i, 18, z, BLOCK.petalbase, -1);
    put(game, x + i, 17, z, BLOCK.lantern, -1);
    put(game, x + i + 1, 16, z, BLOCK.sakuraleaves, -1);
  }
}

export function stageShot(game, name) {
  game.reset(game.seed);
  const spawnTop = Math.round(game.meta.spawn.y) - 1;

  if (name === 'title') {
    game.mode = 'title';
    game.hud.setMode('title');
    game.hud.hideOverlay();
    game.viewMode = 'first';
    game.player.placeAt(0.5, spawnTop + 1, 21.5);
    game.player.yaw = Math.PI;
    game.player.pitch = 0.02;

    // The wide vantage of the reference: the whole isle, the tall central pagoda, the shrines and
    // the groves, with sky and the distant floating isles around it.
    aimAt(game, [-25, 79, 76], [0, 35, -5], 56);
    advance(game, 0.7);
    game.hud.els.banner.classList.remove('show');
    return;
  }

  if (name === 'play') {
    beginPlay(game);
    game.viewMode = 'third';

    const ground = groundAt(game, 0, 2, 45) ?? spawnTop;
    game.player.placeAt(6.5, ground + 1, 0.5);
    game.player.yaw = -1.94;
    game.player.pitch = -0.02;
    game.player.gravityDir = 1;

    // The player has been building on the approach: a slab knocked out, sakura laid in its place.
    remove(game, 2, ground, 4);
    put(game, 2, ground + 1, 4, BLOCK.sakuraleaves, 1);
    put(game, 3, ground + 1, 4, BLOCK.sakuraleaves, 1);
    put(game, -3, ground + 1, 2, BLOCK.lantern, 1);
    parkPetal(game, 0, 0.4, ground + 2.4, -5.6);

    // Three-quarter view across the plaza: the walker on the east paving, the fountain at the edge
    // of frame, and through the open door the lit hall with its mats and table.
    clearSightline(game, 13, 40, 15, 6);
    aimAt(game, [13, 40.5, 15], [-0.5, 37.9, -5], 60);
    advance(game, 0.45);
    stageHud(game, { petals: 3, health: 92, score: 742, placed: 34, slot: 4 });
    return;
  }

  if (name === 'flip') {
    beginPlay(game);
    game.viewMode = 'third';

    // The flat underside shelf at y=18. Stand on the ceiling under the south rim: the isle hangs
    // overhead and the cloud sea waits far below.
    const px = 1;
    const pz = 24;
    drapeUnder(game, -8, 15, 15);
    put(game, px - 3, 18, pz - 3, BLOCK.petalbase, -1);
    put(game, px - 3, 17, pz - 3, BLOCK.lantern, -1);
    put(game, px + 4, 18, pz + 2, BLOCK.lantern, -1);
    parkPetal(game, 7, px - 0.6, 15.4, pz - 3.2);
    parkPetal(game, 8, px + 4.4, 15.8, pz + 1.6);

    game.player.gravityDir = -1;
    game.player.placeAt(px, 18, pz);
    game.player.onGround = true;
    game.player.yaw = Math.PI * 0.12;
    game.player.pitch = -0.1;

    // From below and outside the rim, looking up under the shelf with the clouds beyond.
    aimAt(game, [11, 8.5, 40], [1, 15.4, 23.5], 62);
    advance(game, 0.2);
    stageHud(game, { petals: 7, health: 84, score: 1462, placed: 58, slot: 1 });
    return;
  }

  // hunt: standing in the central pagoda hall — mats, table, cushions, lanterns and the petal over
  // the alcove, with the walker in the room so the hall reads to scale.
  beginPlay(game);
  game.viewMode = 'first';
  game.player.gravityDir = 1;
  game.player.placeAt(0.5, 36, 1.4);
  game.player.yaw = Math.PI;
  game.player.pitch = 0.0;

  parkPetal(game, 0, -1.6, 37.7, -8.6);
  game.petalSpots[0].mesh.scale.setScalar(1.45);

  // Stood at the threshold of the open door, looking down the room: mats, table and tea, cushions,
  // hanging lanterns, the alcove with its blossom, and the petal drifting over the low table.
  aimAt(game, [0.4, 38.0, -3.3], [0.1, 37.5, -13.0], 68);
  advance(game, 0.5);
  stageHud(game, { petals: GOAL_PETALS - 1, health: 78, score: 1716, placed: 66, slot: 6 });
}

// The screenshot scenes behind ?shot=title|play|flip|hunt. Each one builds the real world from the
// seed, moves the real player and edits real blocks, then points the real camera at it — nothing
// here draws a picture the game would not.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCK, AIR } from './blocks.js';
import { GOAL_CRYSTALS, STEP } from './config.js';

function surfaceAt(game, x, z, from = 64) {
  for (let y = Math.floor(from); y > -8; y -= 1) {
    if (game.world.isSolid(Math.floor(x), y, Math.floor(z))) return y;
  }
  return null;
}

// The hanging isle is built downward from its rim, so its walkable face is the LOWEST solid block
// in a column: scan up from the void rather than down from the sky.
function undersideAt(game, x, z, from = 8, to = 120) {
  for (let y = from; y <= to; y += 1) {
    if (game.world.isSolid(Math.floor(x), y, Math.floor(z))) return y;
  }
  return null;
}

function dig(game, x, y, z) {
  if (game.world.get(x, y, z) === AIR) return;
  game.world.set(x, y, z, AIR);
  game.view.refreshCell(x, y, z);
}

function build(game, x, y, z, id, capDir = 1) {
  game.world.set(x, y, z, id, capDir);
  game.view.refreshCell(x, y, z);
}

function settleAll(game) {
  for (const key of Array.from(game.world.cells.keys())) {
    const [x, y, z] = key.split(',').map(Number);
    const cell = game.world.entry(x, y, z);
    if (cell && cell.id === BLOCK.sand) game.settle(x, y, z);
  }
}

function advance(game, seconds) {
  const frames = Math.max(1, Math.round(seconds / STEP));
  for (let i = 0; i < frames; i += 1) {
    game.update(STEP, { forward: 0, right: 0, jump: false });
  }
}

function setHud(game, { crystals, health, score, placed, slot }) {
  game.crystalFound = crystals;
  game.health = health;
  game.score = score;
  game.placed = placed;
  game.slot = slot;
  game.syncHud();
  game.hud.els.banner.classList.remove('show');
}

function toPlay(game) {
  game.mode = 'play';
  game.hud.setMode('play');
  game.hud.hideOverlay();
  game.hud.els.banner.classList.remove('show');
}

function frameAt(game, position, target, fov = null) {
  game.cameraOverride = {
    position: new THREE.Vector3(...position),
    target: new THREE.Vector3(...target),
    fov,
  };
}

/** Set the game to the named scene, then let it settle into a real frame. */
export function stageShot(game, name) {
  game.reset(game.seed);
  const my = Math.round(game.meta.spawn.y) - 1;

  if (name === 'title') {
    game.mode = 'title';
    game.hud.setMode('title');
    game.hud.showOverlay('title');
    const spot = game.meta.spawn;
    game.player.placeAt(spot.x, spot.y, spot.z);
    game.player.yaw = Math.PI * 0.72;
    game.player.pitch = 0.04;
    game.viewMode = 'third';
    frameAt(game, [30, 34, 86], [-4, 30, -4]);
    advance(game, 1.6);
    game.hud.els.banner.classList.remove('show');
    return;
  }

  if (name === 'play') {
    toPlay(game);
    game.viewMode = 'third';

    // Stand in the market square, looking across the village toward the keeps.
    game.player.placeAt(0.5, my + 1, 9.5);
    game.player.yaw = Math.PI * 0.04;
    game.player.pitch = -0.06;
    game.player.gravityDir = 1;

    // A dug channel by the greenhouse and a staircase up to the watchtower.
    for (let d = 0; d < 3; d += 1) {
      dig(game, -3, my - d, 4);
      dig(game, -2, my - d, 4);
    }
    for (let s = 0; s < 3; s += 1) {
      build(game, 6 + s, my + 1 + s, 2 - s, BLOCK.planks, 1);
      build(game, 7 + s, my + 1 + s, 2 - s, BLOCK.planks, 1);
    }
    build(game, 4, my + 1, 12, BLOCK.hay, 1);
    build(game, 5, my + 1, 12, BLOCK.hay, 1);
    build(game, 3, my + 1, 11, BLOCK.lantern, 1);

    settleAll(game);
    setHud(game, { crystals: 4, health: 86, score: 812, placed: 37, slot: 5 });
    frameAt(game, [21, my + 10, 30], [-3, my + 3, -3]);
    advance(game, 0.3);
    game.bursts.spawn(-2.5, my + 1.6, 4.5, 0xb9a07a, 1, 9);
    advance(game, 0.12);
    return;
  }

  if (name === 'flip') {
    toPlay(game);
    game.viewMode = 'third';

    // Stand out on a broken ledge at the hanging isle's near rim, where a crystal hangs beside a
    // fresh hole. Walk the rim outward first so the ledge always sits on the island's true edge.
    const px = -4;
    let rim = 18;
    while (rim < 30 && undersideAt(game, px, rim + 1, 40, 110) !== null) rim += 1;
    const pz = rim + 4;
    const face = undersideAt(game, px, rim, 40, 110);
    const near = undersideAt(game, px + 3, rim - 2, 40, 110) ?? face;
    if (face === null) return;

    // A ragged spur of blocks jutting off the rim, so the walker has a ledge over open sky.
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = 1; dz <= 5; dz += 1) {
        build(game, px + dx, face, rim + dz, dz > 2 ? BLOCK.loam : BLOCK.meadow, -1);
      }
    }
    build(game, px - 1, face, rim + 6, BLOCK.meadow, -1);
    build(game, px + 2, face - 1, rim + 4, BLOCK.stone, -1);
    build(game, px - 2, face - 1, rim + 2, BLOCK.stone, -1);
    build(game, px + 1, face - 1, rim + 6, BLOCK.lantern, -1);

    // Punch a hole in the underside; its blocks tumble UP out of it once gravity is flipped.
    for (let dx = 0; dx <= 1; dx += 1) {
      for (let dz = 0; dz <= 1; dz += 1) dig(game, px + 4 + dx, near, rim - 4 + dz);
    }
    build(game, px + 5, near, rim - 3, BLOCK.planks, -1);
    for (const [lx, lz] of [[px + 4, rim - 1], [px - 4, rim - 1], [px + 1, rim - 6]]) {
      build(game, lx, near - 1, lz, BLOCK.lantern, -1);
    }

    game.player.gravityDir = -1;
    game.player.placeAt(px + 0.5, face, pz + 0.5);
    game.player.onGround = true;
    game.player.yaw = Math.PI * 0.06;
    game.player.pitch = -0.18;

    // Hang a crystal right in front of the walker instead of hoping one is in frame.
    const crystal = game.crystals.find((c) => c.y < 52) ?? game.crystals[0];
    if (crystal) {
      crystal.x = px + 3;
      crystal.y = face - 2.2;
      crystal.z = rim + 1.5;
      crystal.taken = false;
      crystal.mesh.visible = true;
      crystal.mesh.position.set(crystal.x, crystal.y, crystal.z);
    }

    // Camera below and outside the isle's rim, so the whole hanging island reads as one floating
    // object: grassy underside, ragged rim, rocky body, sky all around, and a distant islet for scale.
    // Close enough that the walker on the spur stands out, wide enough to hold the whole isle.
    frameAt(game, [px + 6, face - 12, rim + 18], [px - 1, face + 4, rim - 15], 55);
    advance(game, 0.0);
    game.bursts.spawn(px + 5, near - 1.4, pz - 3, 0x8b96a6, -1, 10);
    advance(game, 0.2);
    game.bursts.spawn(px + 4.6, near - 3.0, pz - 3.2, 0xa2d473, -1, 9);
    advance(game, 0.2);
    game.bursts.spawn(px + 5.3, near - 4.6, pz - 2.8, 0xf4dca8, -1, 8);
    advance(game, 0.25);
    setHud(game, { crystals: 7, health: 93, score: 1386, placed: 58, slot: 2 });
    return;
  }

  // hunt: the crystal hunt at dusk in the village, lanterns lit, two crystals left to go.
  toPlay(game);
  game.viewMode = 'third';

  const crystal = game.meta.crystals.find((c) => c.y > my && Math.abs(c.x) < 24 && Math.abs(c.z) < 20)
    ?? game.meta.crystals[0];
  const cx = Math.floor(crystal.x);
  const cz = Math.floor(crystal.z);
  const ground = surfaceAt(game, cx, cz, crystal.y + 1);
  if (ground !== null) {
    game.player.placeAt(cx - 2.5, ground + 1, cz + 5.5);
    game.player.yaw = Math.PI * 0.04;
    game.player.pitch = 0.03;
    game.player.gravityDir = 1;

    const stand = (tx, tz) => {
      const ty = surfaceAt(game, tx, tz, ground + 4);
      if (ty !== null) build(game, tx, ty + 1, tz, BLOCK.torch, 1);
    };
    stand(cx + 3, cz + 2);
    stand(cx - 3, cz + 2);
    stand(cx + 5, cz + 5);
    stand(cx - 5, cz + 5);
    stand(cx + 1, cz - 2);

    // Bring the last crystal onto the lantern road in front of the walker, plinth and all.
    const gem = game.crystals.find((c) => c.y > my) ?? game.crystals[0];
    if (gem) {
      const gx = cx - 4;
      const gz = cz + 3;
      const gy = surfaceAt(game, gx, gz, ground + 3) ?? ground;
      build(game, gx, gy, gz, BLOCK.crystalbase, 1);
      gem.x = gx + 0.5;
      gem.y = gy + 1.55;
      gem.z = gz + 0.5;
      gem.taken = false;
      gem.mesh.visible = true;
      gem.mesh.position.set(gem.x, gem.y, gem.z);
    }
  }

  frameAt(
    game,
    [cx + 16, (ground ?? my) + 9, cz + 9],
    [cx - 9, (ground ?? my) + 3, cz - 4],
  );
  advance(game, 0.7);
  setHud(game, { crystals: GOAL_CRYSTALS - 2, health: 71, score: 1510, placed: 74, slot: 6 });
}

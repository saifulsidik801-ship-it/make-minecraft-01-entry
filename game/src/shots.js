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

// A small grassy boulder floating in the near foreground. Every wide frame puts the explorer on one
// so the archipelagos behind can hold the whole settlement while a readable figure stands close to
// the camera, clear of the HUD and the title panel.
function vistaRock(game, cx, cy, cz, rx, rz) {
  for (let dx = -rx; dx <= rx; dx += 1) {
    for (let dz = -rz; dz <= rz; dz += 1) {
      const d = (dx * dx) / (rx * rx) + (dz * dz) / (rz * rz);
      if (d > 1.1) continue;
      build(game, cx + dx, cy, cz + dz, BLOCK.meadow, 1);
      build(game, cx + dx, cy - 1, cz + dz, BLOCK.loam, 1);
      if (d < 0.82) build(game, cx + dx, cy - 2, cz + dz, BLOCK.stone, 1);
      if (d < 0.45) build(game, cx + dx, cy - 3, cz + dz, BLOCK.stone, 1);
    }
  }
  build(game, cx - rx + 1, cy + 1, cz, BLOCK.lantern, 1);
  build(game, cx + rx - 1, cy + 1, cz + 1, BLOCK.torch, 1);
  return cy + 1;
}

/** Set the game to the named scene, then let it settle into a real frame. */
export function stageShot(game, name) {
  game.reset(game.seed);
  const my = Math.round(game.meta.spawn.y) - 1;

  if (name === 'title') {
    game.mode = 'title';
    game.hud.setMode('title');
    game.hud.showOverlay('title');

    // A floating outlook rock low and left of the camera, the explorer on it facing the isles:
    // blue keep far left, red keep far right, the settlement and its market low centre, the
    // hanging isle and its satellites above. The figure sits under the title panel, never behind
    // the keys box or the Enter button.
    const rx = -12;
    const ry = 47;
    const rz = 70;
    const top = vistaRock(game, rx, ry, rz, 4, 3);
    build(game, rx + 3, top, rz - 2, BLOCK.wood, 1);
    build(game, rx + 3, top + 1, rz - 2, BLOCK.wood, 1);
    build(game, rx + 3, top + 2, rz - 2, BLOCK.leaf, 1);
    build(game, rx + 2, top + 2, rz - 2, BLOCK.leaf, 1);
    build(game, rx + 3, top + 2, rz - 1, BLOCK.leaf, 1);
    build(game, rx - 2, top, rz - 2, BLOCK.planks, 1);
    build(game, rx - 2, top + 1, rz - 2, BLOCK.planks, 1);
    build(game, rx - 1, top + 1, rz - 2, BLOCK.planks, 1);

    game.player.placeAt(rx + 0.5, top, rz + 0.5);
    game.player.yaw = Math.PI * 0.955;
    game.player.pitch = -0.02;
    game.player.gravityDir = 1;
    game.viewMode = 'third';

    // Hang a crystal over the market so the title frame has its sky-glow in the middle distance.
    const glow = game.crystals[game.crystals.length - 1];
    if (glow) {
      glow.x = 2;
      glow.y = 28;
      glow.z = 4;
      glow.taken = false;
      glow.mesh.visible = true;
      glow.mesh.position.set(glow.x, glow.y, glow.z);
    }

    // High three-quarter from the south: wide enough that both keeps, the whole home isle and the
    // hanging isle sit inside the frame with sky above for the title copy.
    frameAt(game, [0, 58, 86], [-2, 56, -28], 80);
    advance(game, 0.8);
    game.hud.els.banner.classList.remove('show');
    return;
  }

  if (name === 'play') {
    toPlay(game);
    game.viewMode = 'third';

    // Stand on the north side of the market square facing south into it: low, over-the-shoulder,
    // stalls and villagers ahead, the plaza and the island falling away behind them.
    const px = 4;
    const pz = 0;
    const feet = 16;
    game.player.placeAt(px, feet, pz);
    game.player.yaw = 0;
    game.player.pitch = -0.22;
    game.player.gravityDir = 1;

    // The plank pad being laid at the villager road — the fresh block is right under the pick.
    build(game, px - 1, feet, pz + 1, BLOCK.planks, 1);
    build(game, px, feet, pz + 1, BLOCK.planks, 1);
    build(game, px + 1, feet, pz + 1, BLOCK.planks, 1);
    build(game, px, feet + 1, pz + 1, BLOCK.planks, 1);
    build(game, px + 2, feet, pz + 1, BLOCK.hay, 1);
    build(game, px - 2, feet, pz + 1, BLOCK.lantern, 1);
    build(game, px + 2, feet + 1, pz + 3, BLOCK.torch, 1);

    setHud(game, { crystals: 4, health: 86, score: 842, placed: 41, slot: 5 });

    // Eye-level camera, a step and a half back over the left shoulder, aimed into the market.
    frameAt(game, [px - 2, feet + 0.9, pz - 4], [px + 1, feet + 1.6, pz + 16], 60);
    advance(game, 0.35);
    game.bursts.spawn(px + 0.1, feet + 1.4, pz + 1, 0xd8b78a, 1, 8);
    advance(game, 0.1);

    // Villagers walking the open square between the explorer and the stalls.
    const crowd = game.critters?.group?.children ?? [];
    const spots = [[6, px - 0.7, pz + 5.4, 2.9], [7, px + 3.4, pz + 7.2, 0.4], [12, px - 4.6, pz + 4.6, 2.2]];
    for (const [index, x, z, turn] of spots) {
      const walker = crowd[index];
      if (!walker) continue;
      walker.position.set(x, feet, z);
      walker.rotation.y = turn;
    }
    // The near arm is still held out from the place that just landed.
    const arms = game.avatar.userData.arms;
    if (arms) arms[1].rotation.x = -1.35;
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
    frameAt(game, [px + 3.5, face - 3, rim + 10], [px, face + 1, rim - 4], 62);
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

  // hunt: the crystal hunt at dusk — a high three-quarter over the village, lanterns lit,
  // the explorer reaching for a crystal with two more adrift above.
  toPlay(game);
  game.viewMode = 'third';

  // The crystal nearest the market square: pool, trees and stalls all fall inside the frame.
  let crystal = game.meta.crystals[0];
  let best = Infinity;
  for (const c of game.meta.crystals) {
    if (c.y < my || c.y > my + 6) continue;
    const d = (c.x - 10) ** 2 + (c.z - 2) ** 2;
    if (d < best) {
      best = d;
      crystal = c;
    }
  }
  const cx = Math.floor(crystal.x);
  const cz = Math.floor(crystal.z);
  const ground = surfaceAt(game, cx, cz, crystal.y + 1);
  const gy = ground ?? my;

  // The explorer stands below the prize, arm up toward it.
  const px = cx + 1.5;
  const pz = cz - 2.6;
  const ex = cx - 0.2;
  const ez = cz + 0.6;
  const yaw = Math.atan2(ex - px, ez - pz);
  game.player.placeAt(px, gy + 1, pz);
  game.player.yaw = yaw;
  game.player.pitch = 0.12;
  game.player.gravityDir = 1;

  // Lantern road and a sand path curling from the plaza to the crystal.
  const stand = (tx, tz, block = BLOCK.torch) => {
    const ty = surfaceAt(game, tx, tz, gy + 4);
    if (ty !== null) build(game, tx, ty + 1, tz, block, 1);
  };
  stand(cx + 2, cz + 4);
  stand(cx - 4, cz + 3);
  stand(cx + 4, cz - 1);
  stand(cx - 2, cz - 2);
  stand(cx, cz - 4);
  for (let i = 0; i <= 6; i += 1) {
    const sx = Math.round(px + (ex - px) * (i / 6));
    const sz = Math.round(pz + (ez - pz) * (i / 6));
    const sy = surfaceAt(game, sx, sz, gy + 3);
    if (sy !== null) {
      build(game, sx, sy, sz, BLOCK.sand, 1);
      if (i === 2 || i === 5) stand(sx + 1, sz + 1);
    }
  }

  // The reached-for crystal floats just in front of the hand; two more hang above the roofs.
  const reach = game.crystals[0];
  if (reach) {
    reach.x = px + Math.sin(yaw) * 1.3;
    reach.y = gy + 2.35;
    reach.z = pz + Math.cos(yaw) * 1.3;
    reach.taken = false;
    reach.mesh.visible = true;
    reach.mesh.position.set(reach.x, reach.y, reach.z);
  }
  const extra = [[1, cx + 5, gy + 4.2, cz - 3], [2, cx - 6, gy + 5.4, cz + 3]];
  for (const [index, x, y, z] of extra) {
    const gem = game.crystals[index];
    if (!gem) continue;
    gem.x = x;
    gem.y = y;
    gem.z = z;
    gem.taken = false;
    gem.mesh.visible = true;
    gem.mesh.position.set(x, y, z);
  }

  // High three-quarter from above the roofs: the whole isle reads, no flat satellite framing.
  frameAt(game, [px + 6, gy + 8, pz + 7], [px - 3, gy + 1.5, pz - 5], 60);
  advance(game, 0.5);
  game.bursts.spawn(reach ? reach.x : ex, (reach ? reach.y : gy + 2) - 0.2, reach ? reach.z : ez, 0x8ff2ff, 1, 9);
  advance(game, 0.12);

  // Freeze the reach: both arms up toward the floating crystal for the final painted frame.
  const arms = game.avatar.userData.arms;
  if (arms) {
    arms[0].rotation.x = -2.5;
    arms[1].rotation.x = -2.2;
  }
  setHud(game, { crystals: GOAL_CRYSTALS - 2, health: 71, score: 1510, placed: 74, slot: 6 });
}

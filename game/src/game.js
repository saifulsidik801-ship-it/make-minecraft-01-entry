import { MODE_TITLE, MODE_PLAY, MODE_PAUSED, MODE_LOST, MODE_WON, HOTBAR, PLAYER, WORLD, STEP } from './config.js';
import { createWorld } from './world.js';
import { generateWorld } from './worldgen.js';
import { createPlayer } from './player.js';

export { MODE_TITLE, MODE_PLAY, MODE_PAUSED, MODE_LOST, MODE_WON };

export function createGame(random) {
  const world = createWorld();
  generateWorld(world, random);
  const player = createPlayer(world);
  const run = { mode: MODE_TITLE, time: 0, score: 0, slot: 0, gravitySign: 1, message: '' };
  const camera = { yaw: 0, pitch: 0 };

  function spawnPlayer() {
    // spawn on central terrace
    player.spawn(Math.floor(world.W / 2) - 0.3, 16, Math.floor(world.D / 2) - 0.3);
    player.body.yaw = Math.PI; // face pagoda? 
  }
  spawnPlayer();

  function reset() {
    world.cells.fill(0);
    generateWorld(world, random);
    spawnPlayer();
    Object.assign(run, { time: 0, score: 0, slot: 0, gravitySign: 1, message: '' });
  }

  function digAt(cx, cy, cz) {
    if (!player.reaches(cx, cy, cz)) return false;
    const id = world.get(cx, cy, cz);
    if (id === 0) return false;
    // not bedrock etc; allow
    world.set(cx, cy, cz, 0);
    run.score += 1;
    run.message = `Broke ${BLOCKS_NAME(id)}`;
    return true;
  }

  function placeAt(cx, cy, cz) {
    const id = HOTBAR[run.slot];
    if (!player.reaches(cx, cy, cz) || player.overlaps(cx, cy, cz)) return false;
    if (world.get(cx, cy, cz) !== 0) return false;
    world.set(cx, cy, cz, id);
    run.score += 1;
    run.message = `Placed ${BLOCKS_NAME(id)}`;
    return true;
  }

  function raycastFromCamera(camPos, camDir) {
    return world.raycast(camPos.x, camPos.y, camPos.z, camDir.x, camDir.y, camDir.z, PLAYER.reach);
  }

  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    const died = player.update(dt, controls.move, run.gravitySign);
    if (controls.slot >= 0) run.slot = controls.slot;
    if (controls.flip) {
      run.gravitySign *= -1;
      run.message = run.gravitySign > 0 ? 'Gravity down' : 'Gravity up';
    }
    // break/place via raycast using controls.mouseDir
    if (controls.dig && controls.hit) {
      digAt(controls.hit.hit.x, controls.hit.hit.y, controls.hit.hit.z);
    }
    if (controls.place && controls.hit) {
      const p = controls.hit.prev;
      placeAt(p.x, p.y, p.z);
    }
    if (died) {
      run.mode = MODE_LOST;
      run.message = 'Fell off the island';
    }
  }

  // helper for name
  function BLOCKS_NAME(id) {
    // lazy import not available; inline map
    const names = ['Air','Grass','Dirt','Stone','Wood','Plank','Roof','Brick','Flower','Sakura','Log','Water','Tatami','Table','Lantern','Shelf','Cushion','Statue','Fountain'];
    return names[id] || 'Block';
  }

  reset();
  // start in title mode
  run.mode = MODE_TITLE;
  return { world, player, run, camera, reset, step, digAt, placeAt, raycastFromCamera };
}
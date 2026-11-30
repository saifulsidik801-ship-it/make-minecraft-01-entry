import * as THREE from 'three';
import { CONFIG } from './config.js';
import { makeRng } from './random.js';
import { World } from './world.js';
import { generateWorld } from './worldgen.js';
import { createView } from './worldView.js';
import { createSky } from './sky.js';
import { createCreatures } from './creatures.js';
import { Player } from './player.js';
import { Game } from './game.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot, SHOT_NAMES } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = parseInt(params.get('seed') || '7', 10) || 7;

const container = document.getElementById('app');

let world, view, sky, creatures, player, hud, audio, game;
let petals = [];

const input = { keys: {} };

function resetWorld() {
  if (!world || !view) return;
  try { world.data.fill(0); } catch (e) {}
  const rng = makeRng(seed);
  const gen = generateWorld(world, rng);
  const newPetals = (gen && gen.petals) ? gen.petals : [];
  petals.length = 0;
  petals.push(...newPetals);
  const CS = CONFIG.chunkSize || 16;
  const ncx = Math.ceil(world.sx / CS);
  const ncz = Math.ceil(world.sz / CS);
  for (let cx = 0; cx < ncx; cx++) {
    for (let cz = 0; cz < ncz; cz++) {
      try { view.rebuildAt(cx * CS + 1, cz * CS + 1); } catch (e) {}
    }
  }
}

function createAll() {
  world = new World(CONFIG.worldSize.x, CONFIG.worldSize.y, CONFIG.worldSize.z);
  const rng = makeRng(seed);
  const gen = generateWorld(world, rng);
  petals = (gen && gen.petals) ? gen.petals : [];
  view = createView(world, container);
  sky = createSky(view.scene);
  creatures = createCreatures(view.scene, world);
  if (!hud) hud = createHud();
  if (!audio) audio = createAudio();
  player = new Player(world, view, CONFIG);
  const ctx = { world, view, player, hud, audio, creatures, sky, petals, seed, reset: resetWorld };
  game = new Game(ctx);
  player.game = game;
  game.ctx = ctx;
  player.spawn.set(CONFIG.worldSize.x / 2, 16, CONFIG.worldSize.z / 2);
  player.respawn();
}

createAll();

document.addEventListener('click', () => {
  if (game && game.state === 'play' && !document.pointerLockElement) {
    try { document.body.requestPointerLock(); } catch (e) {}
    try { audio.start(); } catch (e) {}
  }
});

window.addEventListener('keydown', (e) => { input.keys[e.code] = true; });
window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });

if (shotName && SHOT_NAMES.indexOf(shotName) >= 0) {
  try { stageShot(shotName, game); } catch (e) { console.error(e); }
}

window.addEventListener('resize', () => { try { if (view.onResize) view.onResize(); } catch (e) {} });

let last = performance.now();
let frames = 0;
let stopped = false;

function loop(now) {
  if (stopped) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  const isShot = !!(shotName && SHOT_NAMES.indexOf(shotName) >= 0);

  if (!isShot) {
    if (game.state === 'play') {
      try { player.update(dt, input); } catch (e) { console.error(e); }
      try { game.update(dt); } catch (e) { console.error(e); }
    } else if (game.state === 'title') {
      try { game.update(dt); } catch (e) {}
    }
  }

  try { sky.update(dt, t); } catch (e) {}
  try { creatures.update(dt); } catch (e) {}
  try { view.update(dt); } catch (e) {}

  if (isShot) {
    frames++;
    if (frames >= 4) {
      stopped = true;
      window.__shotReady = true;
      return;
    }
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
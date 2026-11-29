import { STEP, VIEW, FOV, WORLD, HOTBAR } from './config.js';
import { createGame, MODE_TITLE, MODE_PLAY, MODE_PAUSED, MODE_LOST } from './game.js';
import { createRandom } from './random.js';
import { createSky } from './sky.js';
import { createWorldView } from './worldView.js';
import { createCreatures } from './creatures.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';

const THREE = window.THREE;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 12345;

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(VIEW.width, VIEW.height, false);
renderer.setPixelRatio(1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, VIEW.width / VIEW.height, 0.1, 300);

const game = createGame(createRandom(seed));
const sky = createSky(scene);
const worldView = createWorldView(scene, game.world);
const creatures = createCreatures(scene, game.world);
const hud = createHud();
const audio = createAudio();

// camera helper
function syncCamera() {
  const b = game.player.body;
  const eyeY = b.y + (game.run.gravitySign > 0 ? 1.55 : 0.15);
  camera.position.set(b.x + 0.3, eyeY, b.z + 0.3);
  camera.rotation.set(game.player.body.pitch, game.player.body.yaw, 0, 'YXZ');
}

// input
const keys = new Set();
let mouse = { x: 0, y: 0 };
let clicks = { dig: false, place: false };
let flipReq = false;
let pausedReq = false;
let confirmReq = false;
let slotReq = -1;

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyF') flipReq = true;
  if (e.code === 'KeyP' || e.code === 'Escape') pausedReq = true;
  if (e.code === 'Space' || e.code === 'Enter') confirmReq = true;
  if (/^Digit[1-5]$/.test(e.code)) slotReq = Number(e.code.slice(5)) - 1;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('click', () => { canvas.requestPointerLock?.(); audio.start(); });
document.addEventListener('pointerlockchange', () => {});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    game.player.body.yaw -= e.movementX * 0.0022;
    game.player.body.pitch -= e.movementY * 0.0022;
    game.player.body.pitch = Math.max(-1.3, Math.min(1.3, game.player.body.pitch));
  }
});
canvas.addEventListener('mousedown', (e) => {
  if (e.button === 0) clicks.dig = true;
  if (e.button === 2) clicks.place = true;
  confirmReq = true;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function moveInput() {
  const left = keys.has('KeyA') || keys.has('ArrowLeft');
  const right = keys.has('KeyD') || keys.has('ArrowRight');
  const fwd = keys.has('KeyW') || keys.has('ArrowUp');
  const back = keys.has('KeyS') || keys.has('ArrowDown');
  return {
    moveX: (right ? 1 : 0) - (left ? 1 : 0),
    moveZ: (fwd ? 1 : 0) - (back ? 1 : 0),
    jump: keys.has('Space'),
  };
}

function camDir() {
  const yaw = game.player.body.yaw;
  const pitch = game.player.body.pitch;
  return new THREE.Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch)
  ).normalize();
}

let accumulator = 0;
let last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dtFrame = Math.min((now - last) / 1000, 0.25);
  last = now;
  accumulator += dtFrame;

  const { run } = game;
  // confirm handling
  if (confirmReq && (run.mode === MODE_TITLE || run.mode === MODE_LOST || run.mode === MODE_WON)) {
    game.reset();
    run.mode = MODE_PLAY;
    confirmReq = false;
    clicks.dig = false; clicks.place = false;
  } else if (pausedReq && run.mode === MODE_PLAY) {
    run.mode = MODE_PAUSED;
    pausedReq = false;
  } else if ((pausedReq || confirmReq) && run.mode === MODE_PAUSED) {
    run.mode = MODE_PLAY;
    pausedReq = false; confirmReq = false;
  }

  if (run.mode === MODE_PLAY) {
    while (accumulator >= STEP) {
      const mi = moveInput();
      const hit = game.world.raycast(camera.position.x, camera.position.y, camera.position.z, camDir().x, camDir().y, camDir().z, 6.0);
      const dig = clicks.dig;
      const place = clicks.place;
      clicks.dig = false; clicks.place = false;
      const flip = flipReq;
      flipReq = false;
      game.step(STEP, { move: mi, jump: mi.jump, slot: slotReq, dig, place, flip, hit });
      slotReq = -1;
      accumulator -= STEP;
    }
  } else {
    accumulator = 0;
    flipReq = false;
    clicks.dig = false; clicks.place = false;
  }

  // camera
  if (run.mode === MODE_PLAY || run.mode === MODE_PAUSED) {
    syncCamera();
  } else if (run.mode === MODE_TITLE) {
    camera.position.set(WORLD.w / 2, 28, WORLD.d / 2 + 35);
    camera.lookAt(WORLD.w / 2, 8, WORLD.d / 2);
  }

  sky.update(dtFrame);
  creatures.update(dtFrame, run.gravitySign);
  hud.update(game, run.gravitySign);
  audio.setGravity(run.gravitySign);

  renderer.render(scene, camera);
}

// shot staging
function stageShot(name) {
  if (name === 'title') {
    game.run.mode = MODE_TITLE;
    camera.position.set(WORLD.w / 2, 30, WORLD.d / 2 + 40);
    camera.lookAt(WORLD.w / 2, 10, WORLD.d / 2);
  } else if (name === 'play') {
    game.reset();
    game.run.mode = MODE_PLAY;
    game.player.body.x = WORLD.w / 2;
    game.player.body.y = 16;
    game.player.body.z = WORLD.d / 2 + 12;
    game.player.body.yaw = Math.PI;
    syncCamera();
  } else if (name === 'flip') {
    game.reset();
    game.run.mode = MODE_PLAY;
    game.run.gravitySign = -1;
    game.player.body.gravitySign = -1;
    game.player.body.x = WORLD.w / 2 - 0.3;
    game.player.body.y = 20;
    game.player.body.z = WORLD.d / 2 + 6;
    game.player.body.yaw = Math.PI;
    syncCamera();
  } else if (name === 'interior') {
    game.reset();
    game.run.mode = MODE_PLAY;
    // inside pagoda
    game.player.body.x = WORLD.w / 2;
    game.player.body.y = 15;
    game.player.body.z = WORLD.d / 2;
    game.player.body.yaw = 0;
    syncCamera();
  }
}

if (shot) {
  stageShot(shot);
  let painted = 0;
  function paint() {
    if (shot !== 'title') {
      // ensure sync camera for interior etc
      syncCamera();
    }
    sky.update(0.016);
    creatures.update(0.016, game.run.gravitySign);
    hud.update(game, game.run.gravitySign);
    renderer.render(scene, camera);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  requestAnimationFrame(frame);
}
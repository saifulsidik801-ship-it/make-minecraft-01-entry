// Boot and the single loop: build the renderer and the sky, create the game, wire keyboard and
// mouse, and step the world. ?seed=N fixes the archipelago; ?shot=title|play|flip|hunt stages one of
// the screenshot scenes and sets window.__shotReady when a frame is on screen.

import * as THREE from '../vendor/three.module.min.js';
import { DEFAULT_SEED, VIEW } from './config.js';
import { createSky } from './sky.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { Game } from './game.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(VIEW.fov, window.innerWidth / Math.max(1, window.innerHeight), VIEW.near, VIEW.far);

const sky = createSky(scene, seed);
const hud = createHud();
const audio = createAudio();
const game = new Game({ scene, camera, hud, audio, seed });

window.__game = game;
window.__shotReady = false;

game.onEnd = () => {
  if (document.pointerLockElement) document.exitPointerLock();
};

const keys = new Set();
let jumpHeld = false;

const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);

function onKeyDown(event) {
  const code = event.code;
  if (MOVE_KEYS.has(code)) event.preventDefault();
  if (event.repeat) return;
  keys.add(code);
  if (code === 'Space') jumpHeld = true;
  if (code === 'KeyF' || code === 'KeyG') game.flipGravity();
  if (code === 'KeyV') game.toggleView();
  if (code === 'KeyR') {
    if (game.mode === 'play') game.restart();
    else if (game.mode !== 'title') game.restart();
  }
  if (code === 'KeyM') {
    const muted = audio.toggleMute();
    hud.banner(muted ? 'Sound muted' : 'Sound on', 1.1);
  }
  if (/^Digit[1-7]$/.test(code)) game.selectSlot(Number(code.slice(5)) - 1);
}

function onKeyUp(event) {
  keys.delete(event.code);
  if (event.code === 'Space') jumpHeld = false;
}

window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);

canvas.addEventListener('mousedown', (event) => {
  audio.ensure();
  if (game.mode !== 'play') return;
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
    return;
  }
  if (event.button === 0) game.primary();
  else if (event.button === 2) game.secondary();
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement !== canvas) return;
  if (game.mode !== 'play') return;
  game.player.yaw -= event.movementX * 0.0026;
  game.player.pitch = Math.max(-1.45, Math.min(1.45, game.player.pitch - event.movementY * 0.0024));
});

canvas.addEventListener('wheel', (event) => {
  if (game.mode !== 'play') return;
  event.preventDefault();
  game.cycleSlot(event.deltaY > 0 ? 1 : -1);
}, { passive: false });

const overlayButton = document.getElementById('overlay-button');
overlayButton.addEventListener('click', () => {
  audio.ensure();
  if (game.mode === 'title') game.start();
  else game.restart();
  canvas.requestPointerLock?.();
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
});

function readInput() {
  const forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const right = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  return { forward, right, jump: jumpHeld || keys.has('Space') };
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.update(dt, readInput());
  sky.update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

if (shot) {
  stageShot(game, shot);
  let painted = 0;
  const paintShot = () => {
    sky.update(0);
    renderer.render(scene, camera);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  };
  const start = () => requestAnimationFrame(paintShot);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start).catch(start);
  else start();
} else {
  requestAnimationFrame(frame);
}

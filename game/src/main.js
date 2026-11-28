// Boot: renderer, scene, camera, sky, game, input. The page's only entry point.

import * as THREE from '../vendor/three.module.min.js';
import { DEFAULT_SEED, STEP, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createHud } from './hud.js';
import { createSky } from './sky.js';
import { Game } from './game.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '', 10);
const shot = params.get('shot');
const worldSeed = Number.isFinite(seed) ? seed : DEFAULT_SEED;

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(VIEW.fov, window.innerWidth / window.innerHeight, VIEW.near, VIEW.far);
camera.position.set(0, 50, 64);

const sky = createSky(scene, worldSeed);
const hud = createHud();
const audio = createAudio();
const game = new Game({ scene, camera, hud, audio, seed: worldSeed });
window.__game = game;

game.onEnd = () => {
  if (document.pointerLockElement) document.exitPointerLock();
};

/* ------------------------------------------------------------------ input */

const keys = new Set();

const input = () => ({
  forward: (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0),
  right: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
  jump: keys.has('Space'),
});

const activate = () => {
  if (game.mode === 'title') game.start();
  else if (game.mode === 'won' || game.mode === 'lost') game.restart();
  else if (!document.pointerLockElement) canvas.requestPointerLock();
};

document.getElementById('overlay-button').addEventListener('click', (event) => {
  event.stopPropagation();
  activate();
});

canvas.addEventListener('mousedown', (event) => {
  audio.ensure();
  if (game.mode !== 'play') {
    activate();
    return;
  }
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock();
    return;
  }
  if (event.button === 0) game.primary();
  if (event.button === 2) game.secondary();
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

document.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement !== canvas || game.mode !== 'play') return;
  game.player.yaw -= event.movementX * 0.0027;
  game.player.pitch = Math.max(-1.45, Math.min(1.45, game.player.pitch - event.movementY * 0.0025));
});

document.addEventListener('pointerlockchange', () => {
  document.body.classList.toggle('locked', document.pointerLockElement === canvas);
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  keys.add(event.code);

  if (event.repeat) return;

  if (event.code === 'KeyF' || event.code === 'KeyG') {
    game.flipGravity();
    return;
  }
  if (event.code === 'KeyV') {
    game.toggleView();
    return;
  }
  if (event.code === 'KeyM') {
    const silent = audio.toggleMute();
    hud.banner(silent ? 'Sound off' : 'Sound on', 1.1);
    return;
  }
  if (event.code === 'KeyR') {
    game.restart();
    return;
  }
  if (event.code === 'Escape') {
    keys.clear();
    return;
  }
  if (/^Digit[1-7]$/.test(event.code)) {
    game.selectSlot(Number.parseInt(event.code.slice(5), 10) - 1);
    return;
  }
  if (event.code === 'Enter' && game.mode !== 'play') activate();
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
});

window.addEventListener('blur', () => keys.clear());

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

/* ------------------------------------------------------------------ staging + loop */

const staged = shot !== null && ['title', 'play', 'flip', 'hunt'].includes(shot);
if (staged) {
  document.body.dataset.shot = shot;
  stageShot(game, shot);
}

const clock = new THREE.Clock();
let frames = 0;

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);

  const live = staged ? { forward: 0, right: 0, jump: false } : input();
  sky.update(dt);
  game.update(dt, live);
  hud.tick(dt);
  renderer.render(scene, camera);

  frames += 1;
  if (staged && frames === 4) {
    window.__shotReady = true;
    // Freeze the page: a static frame is enough for the capture and leaves the main thread idle.
    return;
  }
  if (!(staged && frames >= 4)) requestAnimationFrame(frame);
}

frame();

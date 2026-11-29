// main.js — entry point for Sakura Hollow.
// Builds the renderer, scene and camera, wires the HUD and the game, then
// either runs the live loop or — when opened with ?shot=<name> — stages one
// screenshot, renders a few settling frames, raises window.__shotReady and
// STOPS. That freeze is deliberate: the render script screenshots the exact
// frame the game settled on, with no animation racing the capture.

import * as THREE from '../vendor/three.module.min.js';
import { STEP, DEFAULT_SEED, VIEW, TITLE } from './config.js';
import { createHud } from './hud.js';
import { createGame } from './game.js';
import { applyShot, SHOTS } from './shots.js';

document.title = `${TITLE} — a floating sakura village`;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed')) || DEFAULT_SEED;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.domElement.id = 'game-canvas';
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(VIEW.fov, window.innerWidth / window.innerHeight, VIEW.near, VIEW.far);

const hud = createHud(document.getElementById('app'));
const game = createGame({ scene, camera, canvas: renderer.domElement, hud, seed });
window.__game = game;

function render() {
  renderer.render(scene, camera);
}

if (shotName && SHOTS.includes(shotName)) {
  // ---- screenshot mode: settle, frame, freeze ----
  const shot = applyShot(game, shotName);
  for (let i = 0; i < 12; i++) game.update(STEP);
  if (shot.camera) shot.camera(camera);
  render();
  // One extra settle pass so shadows and the crystal bob are stable.
  for (let i = 0; i < 4; i++) game.update(STEP);
  if (shot.camera) shot.camera(camera);
  render();
  window.__shot = shotName;
  window.__shotReady = true;
} else {
  // ---- live mode ----
  let last = performance.now();
  let acc = 0;
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  const loop = (now) => {
    requestAnimationFrame(loop);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25; // tab was hidden; don't simulate a landslide
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      game.update(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0;
    render();
  };
  requestAnimationFrame(loop);
}

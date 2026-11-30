import * as THREE from 'three';
import { WORLD, PLAYER, TIMER_SECONDS, PETAL_COUNT, PALETTE, FOG_COLOR, FOG_NEAR, FOG_FAR } from './config.js';
import { seedFromUrl, makeRng } from './random.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Creatures } from './creatures.js';
import { Particles } from './particles.js';
import { Hud } from './hud.js';
import { applyShot, shotNameFromUrl } from './shots.js';
import { createWorld } from './worldgen.js';

const seed = seedFromUrl() || 12345;
const shot = shotNameFromUrl();

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(FOG_COLOR, FOG_NEAR, FOG_FAR);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);

// sky dome gradient
const skyGeo = new THREE.SphereGeometry(180, 32, 16);
const skyMat = new THREE.ShaderMaterial({
  uniforms: { topColor: { value: new THREE.Color(0x7ec8e3) }, bottomColor: { value: new THREE.Color(0xffb088) } },
  vertexShader: 'varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'varying vec3 vPos; uniform vec3 topColor; uniform vec3 bottomColor; void main(){ float h=normalize(vPos).y*0.5+0.5; gl_FragColor=vec4(mix(bottomColor,topColor,h),1.0); }',
  side: THREE.BackSide,
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// sun
const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfff2cc }));
sunMesh.position.set(40, 60, -30);
scene.add(sunMesh);
// sun glow
const sunGlow = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.25 }));
sunGlow.position.copy(sunMesh.position);
scene.add(sunGlow);

// clouds
const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
for (let i = 0; i < 8; i++) {
  const r = 1 + Math.random() * 1.5;
  const cloud = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), cloudMat);
  cloud.position.set((Math.random() - 0.5) * 120, 45 + Math.random() * 15, (Math.random() - 0.5) * 120);
  cloud.scale.set(1, 0.8, 1);
  scene.add(cloud);
}

// lighting
const hemi = new THREE.HemisphereLight(0xffd9a0, 0x7ec8e3, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2cc, 1.3);
sun.position.set(40, 60, -30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 200;
sun.shadow.camera.left = -60;
sun.shadow.camera.right = 60;
sun.shadow.camera.top = 60;
sun.shadow.camera.bottom = -60;
scene.add(sun);
const amb = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(amb);

// world
const gen = createWorld(seed);
const world = new World(gen);

let worldMeshes = [];
function rebuildWorldMeshes() {
  for (const m of worldMeshes) scene.remove(m);
  worldMeshes = world.buildMeshes();
  for (const m of worldMeshes) scene.add(m);
}
rebuildWorldMeshes();

// point lights at pagoda lanterns (a few)
const lanternLight = new THREE.PointLight(0xffb74d, 1.2, 18);
lanternLight.position.set(gen.size / 2, 36, gen.size / 2);
scene.add(lanternLight);

// player
const player = new Player(world, camera);
player.setSpawn(gen.spawn);

// creatures
const creatures = new Creatures(scene, world, gen, seed);

// particles
const particles = new Particles(scene, seed);

// petals
const petalMeshes = [];
const collected = { n: 0 };
function spawnPetals() {
  for (const m of petalMeshes) scene.remove(m);
  petalMeshes.length = 0;
  for (const p of gen.petals) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 12), new THREE.MeshStandardMaterial({ color: 0xff80ab, emissive: 0x882244, emissiveIntensity: 1.2 }));
    mesh.position.set(p.x + 0.5, p.y, p.z + 0.5);
    scene.add(mesh);
    petalMeshes.push({ mesh, pos: p, collected: false });
  }
}
spawnPetals();

// hud
const hud = new Hud();
hud.setPetals(0, PETAL_COUNT);
hud.setTimer(TIMER_SECONDS);
hud.setFlip(false);
if (!shot) hud.showTitle(true);

// timer
let timeLeft = TIMER_SECONDS;
let started = false;
let gameOver = false;

// pointer lock
canvas.addEventListener('click', () => {
  if (!document.pointerLockElement && !shot) canvas.requestPointerLock();
  else if (document.pointerLockElement) {
    // break block
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const hit = world.raycast(camera.position, dir, PLAYER.reach);
    if (hit) {
      world.set(hit.x, hit.y, hit.z, 0);
      rebuildWorldMeshes();
    }
  }
});
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!document.pointerLockElement || shot) return;
  const dir = camera.getWorldDirection(new THREE.Vector3());
  const hit = world.raycast(camera.position, dir, PLAYER.reach);
  if (hit) {
    const nx = hit.x + hit.normal[0];
    const ny = hit.y + hit.normal[1];
    const nz = hit.z + hit.normal[2];
    if (world.get(nx, ny, nz) === 0) {
      world.set(nx, ny, nz, 4);
      rebuildWorldMeshes();
    }
  }
});

// keys for flip/restart/start
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyF' || e.code === 'KeyG') {
    if (!shot) {
      player.flipGravity();
      hud.setFlip(player.isFlipped());
    }
  }
  if (e.code === 'KeyR') {
    resetGame();
  }
  if (e.code === 'Space' && !started && !shot) {
    started = true;
    hud.showTitle(false);
  }
});

function resetGame() {
  player.setSpawn(player.isFlipped() ? gen.flipSpawn : gen.spawn);
  player.gravitySign = -1;
  hud.setFlip(false);
  collected.n = 0;
  hud.setPetals(0, PETAL_COUNT);
  timeLeft = TIMER_SECONDS;
  gameOver = false;
  spawnPetals();
  hud.showWin(false);
  hud.showTitle(false);
  started = true;
}

// shot setup
if (shot) {
  applyShot(shot, camera, player, gen);
  if (shot === 'title') hud.showTitle(true);
  // position player for flip shot
  if (shot === 'flip') player.setSpawn(gen.flipSpawn);
  else player.setSpawn(gen.spawn);
  if (shot === 'flip') { player.gravitySign = 1; hud.setFlip(true); }
  started = true;
  hud.showTitle(shot === 'title');
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// petal bobbing + pickup
let t = 0;
let frameCount = 0;
let shotReadySet = false;

function animate() {
  requestAnimationFrame(animate);
  const dt = 1 / 60;
  t += dt;
  if (!shot && started && !gameOver) {
    player.update(dt);
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; gameOver = true; hud.showWin(true, 'Time up! Press R to restart.'); }
    hud.setTimer(timeLeft);
    // petals
    for (const pm of petalMeshes) {
      if (pm.collected) continue;
      pm.mesh.position.y = pm.pos.y + Math.sin(t * 2 + pm.pos.x) * 0.25;
      pm.mesh.rotation.y += dt;
      const d = pm.mesh.position.distanceTo(player.pos.clone().add(new THREE.Vector3(0, 0.9, 0)));
      if (d < 1.3) {
        pm.collected = true;
        scene.remove(pm.mesh);
        particles.burstAt(pm.mesh.position.x, pm.mesh.position.y, pm.mesh.position.z);
        collected.n++;
        hud.setPetals(collected.n, PETAL_COUNT);
        if (collected.n >= PETAL_COUNT) {
          gameOver = true;
          hud.showWin(true, 'All petals collected! Press R to restart.');
        }
      }
    }
  }
  creatures.update(dt);
  particles.update(dt, shot ? (shot === 'flip' ? 1 : -1) : player.gravitySign);
  renderer.render(scene, camera);
  frameCount++;
  if (!shotReadySet && frameCount >= 3) {
    window.__shotReady = true;
    shotReadySet = true;
  }
}
animate();
// expose
window.__game = { scene, camera, renderer };

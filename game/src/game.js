// game.js — the main game: state machine, input, block break/place,
// crystal collection, score, restart, and the little voxel villager you play.
// Modes: title (orbiting camera, click to play) → play → flip (gravity
// upside-down) → hunt (a sky-crystal is within reach). Flip and hunt are
// overlays on play: the world keeps simulating under all of them.

import * as THREE from '../vendor/three.module.min.js';
import {
  STEP, DEFAULT_SEED, REACH, GOAL_PETALS, CLOUD_SEA_Y, VOID_Y,
  PLAYER, START_STOCK, HOTBAR, VIEW,
} from './config.js';
import { AIR, BLOCK, defOf, idOf, nameOf } from './blocks.js';
import { generateWorld } from './worldgen.js';
import { WorldView } from './worldView.js';
import { createSky } from './sky.js';
import { createPetals, createButterflies, createPollen, createBursts } from './creatures.js';
import { Player } from './player.js';
import { createAudio } from './audio.js';

const CRYSTAL_COLOR = 0xff9ec7;

function makeAvatar() {
  const group = new THREE.Group();
  group.name = 'playerAvatar';
  const mats = {
    skin: new THREE.MeshStandardMaterial({ color: 0xf2c9a0, roughness: 0.8 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x2a1e18, roughness: 0.9 }),
    kimono: new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: 0.85 }),
    sash: new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.8 }),
    pants: new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.9 }),
    pin: new THREE.MeshStandardMaterial({ color: 0xff9ec7, emissive: 0xff9ec7, emissiveIntensity: 0.4 }),
  };
  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    group.add(m);
    return m;
  };
  const legL = box(0.2, 0.72, 0.24, mats.pants, -0.14, 0.36, 0);
  const legR = box(0.2, 0.72, 0.24, mats.pants, 0.14, 0.36, 0);
  const torso = box(0.56, 0.62, 0.32, mats.kimono, 0, 1.03, 0);
  box(0.58, 0.12, 0.34, mats.sash, 0, 0.86, 0);
  const armL = box(0.16, 0.56, 0.2, mats.kimono, -0.37, 1.05, 0);
  const armR = box(0.16, 0.56, 0.2, mats.kimono, 0.37, 1.05, 0);
  const head = box(0.42, 0.4, 0.4, mats.skin, 0, 1.56, 0);
  box(0.46, 0.14, 0.44, mats.hair, 0, 1.79, 0);
  box(0.46, 0.3, 0.1, mats.hair, 0, 1.62, -0.18);
  box(0.1, 0.1, 0.1, mats.pin, 0.24, 1.82, 0.1);
  group.rotation.order = 'YXZ';
  group.userData = { legL, legR, armL, armR, torso, head };
  return group;
}

export function createGame({ scene, camera, canvas, hud, seed = DEFAULT_SEED }) {
  const audio = createAudio();
  const state = {
    seed,
    mode: 'title',
    score: 0,
    crystals: 0,
    blocksPlaced: 0,
    hotbarIndex: 0,
    thirdPerson: false,
    stock: {},
    won: false,
    titleTime: 0,
    stepTimer: 0,
    keys: {},
    pointerLocked: false,
    started: false,
  };
  HOTBAR.forEach((name) => { state.stock[name] = START_STOCK; });

  let world, meta, view, sky, petals, butterflies, pollen, bursts;
  let crystalGroup, crystalList;
  const player = new Player();
  const avatar = makeAvatar();
  scene.add(avatar);

  function buildCrystals() {
    if (crystalGroup) {
      scene.remove(crystalGroup);
      crystalGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
    crystalGroup = new THREE.Group();
    crystalGroup.name = 'skyCrystals';
    scene.add(crystalGroup);
    const geo = new THREE.OctahedronGeometry(0.55);
    const mat = new THREE.MeshStandardMaterial({
      color: CRYSTAL_COLOR, emissive: CRYSTAL_COLOR, emissiveIntensity: 0.85,
      transparent: true, opacity: 0.94, roughness: 0.2, metalness: 0.1,
    });
    const ringGeo = new THREE.TorusGeometry(0.85, 0.05, 8, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd9e4 });
    crystalList = meta.petals.map((p, i) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.x, p.y, p.z);
      mesh.castShadow = true;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      mesh.add(ring);
      crystalGroup.add(mesh);
      return { pos: new THREE.Vector3(p.x, p.y, p.z), mesh, taken: false, phase: i * 0.7, baseY: p.y };
    });
  }

  function buildWorld() {
    const gen = generateWorld(state.seed);
    world = gen.world;
    meta = gen.meta;
    if (view) view.dispose();
    view = new WorldView(scene, world);
    if (!sky) sky = createSky(scene, state.seed);
    if (!petals) petals = createPetals(scene, 3);
    if (!butterflies) butterflies = createButterflies(scene, 9);
    if (!pollen) pollen = createPollen(scene, 21);
    if (!bursts) bursts = createBursts(scene);
    buildCrystals();
  }

  buildWorld();
  player.placeAt(meta.spawn.x, meta.spawn.y, meta.spawn.z);
  player.yaw = Math.PI; // face the plaza and the great pagoda
  player.pitch = -0.04;

  // ---- voxel raycast (Amanatides & Woo DDA) ----
  function raycastVoxel(origin, dir, maxDist) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = dir.x > 0 ? 1 : -1;
    const stepY = dir.y > 0 ? 1 : -1;
    const stepZ = dir.z > 0 ? 1 : -1;
    const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : Infinity;
    let tMaxX = dir.x !== 0 ? (dir.x > 0 ? (x + 1 - origin.x) : (origin.x - x)) * tDeltaX : Infinity;
    let tMaxY = dir.y !== 0 ? (dir.y > 0 ? (y + 1 - origin.y) : (origin.y - y)) * tDeltaY : Infinity;
    let tMaxZ = dir.z !== 0 ? (dir.z > 0 ? (z + 1 - origin.z) : (origin.z - z)) * tDeltaZ : Infinity;
    let nx = 0, ny = 0, nz = 0;
    let t = 0;
    for (let i = 0; i < 128; i++) {
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
      }
      if (t > maxDist) return null;
      const id = world.get(x, y, z);
      if (id !== AIR && defOf(id).solid) {
        return { x, y, z, nx, ny, nz, id, dist: t };
      }
    }
    return null;
  }

  function nearestCrystal() {
    const c = player.centre();
    let best = null, bestD = Infinity;
    for (const cr of crystalList) {
      if (cr.taken) continue;
      const d = cr.pos.distanceTo(c);
      if (d < bestD) { bestD = d; best = cr; }
    }
    return { crystal: best, dist: bestD };
  }

  function collectCrystal(cr) {
    cr.taken = true;
    cr.mesh.visible = false;
    state.crystals++;
    state.score += 100;
    audio.pickup();
    bursts.spawn(cr.pos.x, cr.pos.y, cr.pos.z, CRYSTAL_COLOR, player.gravityDir, 14);
    hud.setCrystals(state.crystals);
    hud.setScore(state.score);
    if (state.crystals >= GOAL_PETALS) {
      state.score += 500;
      state.won = true;
      hud.setScore(state.score);
      audio.win();
      hud.showWin(state.score);
      state.mode = 'title';
    } else {
      hud.toast(`🌸 Sky-crystal ${state.crystals}/${GOAL_PETALS} — ${GOAL_PETALS - state.crystals} to go!`);
      if (state.crystals === GOAL_PETALS - 1) audio.chime();
    }
  }

  function breakBlock() {
    const hit = raycastVoxel(player.eye(), player.look(), REACH);
    if (!hit) return;
    const def = defOf(hit.id);
    const prev = world.set(hit.x, hit.y, hit.z, AIR, 1);
    if (prev === AIR) return;
    view.refreshCell(hit.x, hit.y, hit.z);
    state.score += 5;
    const name = nameOf(hit.id);
    if (state.stock[name] !== undefined && state.stock[name] < 99) state.stock[name]++;
    audio.breakBlock();
    bursts.spawn(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, def.color, player.gravityDir, 8);
    hud.setScore(state.score);
  }

  function placeBlock() {
    const hit = raycastVoxel(player.eye(), player.look(), REACH);
    if (!hit) return;
    const name = HOTBAR[state.hotbarIndex];
    if (state.stock[name] <= 0) {
      audio.denied();
      hud.toast(`Out of ${name} — break some blocks to restock!`);
      return;
    }
    const px = hit.x + hit.nx, py = hit.y + hit.ny, pz = hit.z + hit.nz;
    if (world.get(px, py, pz) !== AIR) return;
    if (player.overlapsCell(px, py, pz)) return;
    world.set(px, py, pz, idOf(name), player.gravityDir);
    view.refreshCell(px, py, pz);
    state.stock[name]--;
    state.blocksPlaced++;
    state.score += 2;
    audio.placeBlock();
    bursts.spawn(px + 0.5, py + 0.5, pz + 0.5, defOf(idOf(name)).color, player.gravityDir, 5);
    hud.setBlocks(state.blocksPlaced);
    hud.setScore(state.score);
    hud.setHotbarStock(state.hotbarIndex, state.stock[name]);
  }

  function flipGravity() {
    player.flip();
    audio.flip();
    hud.setFlipped(player.gravityDir < 0);
    if (player.gravityDir < 0) {
      state.score += 10;
      hud.setScore(state.score);
      hud.banner('🌀 GRAVITY FLIPPED — you walk the underside now! Press F to flip back.');
    } else {
      hud.banner('🌀 Gravity restored — feet on the grass again.');
    }
  }

  function start() {
    if (state.started) return;
    state.started = true;
    state.mode = 'play';
    audio.resume();
    hud.hideTitle();
    canvas.requestPointerLock?.();
  }

  function restart() {
    buildWorld();
    player.placeAt(meta.spawn.x, meta.spawn.y, meta.spawn.z);
    player.yaw = Math.PI;
    player.pitch = -0.04;
    player.gravityDir = 1;
    state.score = 0;
    state.crystals = 0;
    state.blocksPlaced = 0;
    state.won = false;
    state.mode = state.started ? 'play' : 'title';
    HOTBAR.forEach((name, i) => {
      state.stock[name] = START_STOCK;
      hud.setHotbarStock(i, START_STOCK);
    });
    hud.setCrystals(0);
    hud.setScore(0);
    hud.setBlocks(0);
    hud.setFlipped(false);
    hud.setHotbar(state.hotbarIndex);
    if (!state.started) hud.showTitle();
    else hud.hideTitle();
    hud.toast('World rebuilt — fresh start!');
  }

  function setMode(m) {
    state.mode = m;
  }

  function wishVector() {
    const k = state.keys;
    let fx = 0, fz = 0;
    if (k['KeyW'] || k['ArrowUp']) fz += 1;
    if (k['KeyS'] || k['ArrowDown']) fz -= 1;
    if (k['KeyA'] || k['ArrowLeft']) fx -= 1;
    if (k['KeyD'] || k['ArrowRight']) fx += 1;
    const len = Math.hypot(fx, fz);
    if (len > 0) { fx /= len; fz /= len; }
    // Camera forward on the ground plane, from yaw. look() is +Z forward.
    const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    // forward = (sin yaw, cos yaw); right = forward × up = (-cos yaw, sin yaw)
    return { x: fz * sy - fx * cy, z: fz * cy + fx * sy };
  }

  function update(dt) {
    state.titleTime += dt;
    sky.update(dt);
    petals.update(dt);
    butterflies.update(dt);
    pollen.update(dt);
    bursts.update(dt);
    view.update(dt);
    const t = state.titleTime;
    for (const cr of crystalList) {
      if (cr.taken) continue;
      cr.mesh.rotation.y += dt * 1.4;
      cr.mesh.position.y = cr.baseY + Math.sin(t * 1.6 + cr.phase) * 0.25;
    }

    if (state.mode === 'title' && !state.won) {
      // Slow cinematic orbit over the whole archipelago.
      const a = t * 0.045;
      camera.position.set(Math.sin(a) * 96, 62 + Math.sin(t * 0.11) * 6, Math.cos(a) * 96 - 2);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 33, -2);
      avatar.visible = true;
      avatar.position.copy(player.pos);
      avatar.rotation.set(0, Math.PI * 0.75 + t * 0.1, 0);
      return;
    }

    // --- live play ---
    const jump = !!state.keys['Space'];
    const wish = wishVector();
    player.step(world, dt, wish, jump);
    if (jump) state.keys['Space'] = false;

    if (player.moving && player.onGround) {
      state.stepTimer += dt;
      if (state.stepTimer > 0.38) {
        state.stepTimer = 0;
        audio.footstep();
      }
    } else {
      state.stepTimer = 0.2;
    }

    // Fell off the world? Put the villager back on the plaza path.
    if (player.pos.y < CLOUD_SEA_Y - 12 || player.pos.y > VOID_Y) {
      player.placeAt(meta.spawn.x, meta.spawn.y, meta.spawn.z);
      player.gravityDir = 1;
      hud.setFlipped(false);
      hud.toast('You tumbled into the cloud sea — back to the plaza!');
    }

    const { crystal, dist } = nearestCrystal();
    if (crystal && dist < 1.7) collectCrystal(crystal);

    // Mode: hunt when a crystal is close, flip when upside-down, else play.
    if (!state.won) {
      if (crystal && dist < 9) {
        if (state.mode !== 'hunt') hud.setPrompt('🌸 A sky-crystal is near — reach for it!');
        state.mode = 'hunt';
      } else if (player.gravityDir < 0) {
        if (state.mode !== 'flip') hud.setPrompt('🌀 Upside-down! F flips gravity back.');
        state.mode = 'flip';
      } else {
        if (state.mode !== 'play') hud.setPrompt('');
        state.mode = 'play';
      }
    }

    // --- avatar ---
    const up = player.gravityDir;
    avatar.visible = state.thirdPerson;
    avatar.position.copy(player.pos);
    avatar.rotation.set(0, player.yaw + Math.PI, up < 0 ? Math.PI : 0);
    const swing = player.moving && player.onGround ? Math.sin(player.walkPhase) * 0.55 : 0;
    const u = avatar.userData;
    u.legL.rotation.x = swing;
    u.legR.rotation.x = -swing;
    u.armL.rotation.x = -swing * 0.8;
    u.armR.rotation.x = swing * 0.8;

    // --- camera ---
    const eye = player.eye();
    const look = player.look();
    camera.up.set(0, up, 0);
    if (state.thirdPerson) {
      const centre = player.centre();
      const back = new THREE.Vector3(-look.x, 0, -look.z).normalize();
      camera.position.copy(centre).addScaledVector(back, VIEW.thirdDistance);
      camera.position.y += up * VIEW.thirdHeight;
      const target = centre.clone().addScaledVector(look, 3);
      camera.lookAt(target);
    } else {
      camera.position.copy(eye);
      camera.lookAt(eye.clone().add(look));
    }
  }

  // ---- input ----
  function onKeyDown(e) {
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    state.keys[e.code] = true;
    if (e.code === 'KeyF' || e.code === 'KeyG') {
      if (state.mode !== 'title') flipGravity();
      return;
    }
    if (e.code === 'KeyV') {
      state.thirdPerson = !state.thirdPerson;
      hud.toast(state.thirdPerson ? 'Third-person camera' : 'First-person camera');
      return;
    }
    if (e.code === 'KeyR') { restart(); return; }
    if (e.code === 'KeyM') {
      audio.setMuted(!audio.isMuted());
      hud.toast(audio.isMuted() ? 'Sound muted' : 'Sound on');
      return;
    }
    if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' ||
        e.code === 'Digit4' || e.code === 'Digit5' || e.code === 'Digit6' ||
        e.code === 'Digit7') {
      state.hotbarIndex = Number(e.code.slice(-1)) - 1;
      hud.setHotbar(state.hotbarIndex);
      return;
    }
    if (state.mode === 'title' && !state.won) {
      if (e.code === 'Enter') start();
    }
  }
  function onKeyUp(e) {
    state.keys[e.code] = false;
  }
  function onMouseMove(e) {
    if (!state.pointerLocked || state.mode === 'title') return;
    player.yaw -= e.movementX * 0.0022;
    player.pitch -= e.movementY * 0.0022 * player.gravityDir;
    player.pitch = Math.max(-1.55, Math.min(1.55, player.pitch));
  }
  function onMouseDown(e) {
    if (state.mode === 'title') { start(); return; }
    if (!state.pointerLocked) {
      canvas.requestPointerLock?.();
      return;
    }
    audio.resume();
    if (e.button === 0) breakBlock();
    else if (e.button === 2) placeBlock();
  }
  function onWheel(e) {
    if (state.mode === 'title') return;
    const dir = e.deltaY > 0 ? 1 : -1;
    state.hotbarIndex = (state.hotbarIndex + dir + HOTBAR.length) % HOTBAR.length;
    hud.setHotbar(state.hotbarIndex);
  }
  function onPointerLockChange() {
    state.pointerLocked = document.pointerLockElement === canvas;
  }
  function onContextMenu(e) {
    e.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('wheel', onWheel, { passive: true });
  document.addEventListener('pointerlockchange', onPointerLockChange);
  canvas.addEventListener('contextmenu', onContextMenu);

  hud.setCrystals(0);
  hud.setScore(0);
  hud.setBlocks(0);
  hud.setHotbar(0);
  HOTBAR.forEach((name, i) => hud.setHotbarStock(i, START_STOCK));
  hud.showTitle();

  return {
    state, player, avatar, audio, hud,
    get world() { return world; },
    get meta() { return meta; },
    get view() { return view; },
    get crystals() { return crystalList; },
    get crystalGroup() { return crystalGroup; },
    start, restart, update, setMode, flipGravity, breakBlock, placeBlock,
    nearestCrystal, raycastVoxel,
  };
}

export { STEP };

// The run: mode, block edits, the gravity flip, the petal hunt and the two ways it ends. Drawing
// belongs to worldView, the small life of the isle to creatures, the flat layer to hud.

import * as THREE from '../vendor/three.module.min.js';
import {
  HOTBAR, START_STOCK, GOAL_PETALS, CLOUD_SEA_Y, VOID_Y, REACH, VIEW,
} from './config.js';
import { AIR, defOf, idOf, labelOf } from './blocks.js';
import { generateWorld } from './worldgen.js';
import { WorldView } from './worldView.js';
import { createPetals, createButterflies, createPollen, createBursts } from './creatures.js';
import { petalGeometry, spireGeometry } from './geometry.js';
import { Player } from './player.js';
import { createRandom } from './random.js';

const UP = new THREE.Vector3(0, 1, 0);

/** March a ray through the grid and return the first cell it enters that is not air. */
function castRay(world, origin, direction, limit) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const sx = direction.x < 0 ? -1 : 1;
  const sy = direction.y < 0 ? -1 : 1;
  const sz = direction.z < 0 ? -1 : 1;

  const dx = direction.x === 0 ? Infinity : Math.abs(1 / direction.x);
  const dy = direction.y === 0 ? Infinity : Math.abs(1 / direction.y);
  const dz = direction.z === 0 ? Infinity : Math.abs(1 / direction.z);

  let tx = direction.x === 0 ? Infinity : (sx > 0 ? x + 1 - origin.x : origin.x - x) * dx;
  let ty = direction.y === 0 ? Infinity : (sy > 0 ? y + 1 - origin.y : origin.y - y) * dy;
  let tz = direction.z === 0 ? Infinity : (sz > 0 ? z + 1 - origin.z : origin.z - z) * dz;

  let face = { nx: 0, ny: 0, nz: 0 };
  let gone = 0;

  for (let step = 0; step < 220; step += 1) {
    if (world.get(x, y, z) !== AIR) return { x, y, z, id: world.get(x, y, z), ...face };

    if (tx < ty && tx < tz) {
      x += sx;
      gone = tx;
      tx += dx;
      face = { nx: -sx, ny: 0, nz: 0 };
    } else if (ty < tz) {
      y += sy;
      gone = ty;
      ty += dy;
      face = { nx: 0, ny: -sy, nz: 0 };
    } else {
      z += sz;
      gone = tz;
      tz += dz;
      face = { nx: 0, ny: 0, nz: -sz };
    }
    if (gone > limit) return null;
  }
  return null;
}

/** The walker: indigo travelling coat, cream obi, straw hat and a paper lantern at the belt. */
function makeWanderer() {
  const group = new THREE.Group();
  group.name = 'wanderer';

  const indigo = new THREE.MeshStandardMaterial({ color: 0x35456b, roughness: 0.88, flatShading: true });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf0e3c9, roughness: 0.9, flatShading: true });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd7a07a, roughness: 0.9, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2230, roughness: 0.9, flatShading: true });
  const straw = new THREE.MeshStandardMaterial({ color: 0xd8b878, roughness: 0.95, flatShading: true });
  const eye = new THREE.MeshBasicMaterial({ color: 0x2a2230 });
  const warm = new THREE.MeshBasicMaterial({ color: 0xffd08a });

  const unit = new THREE.BoxGeometry(1, 1, 1);

  const piece = (material, sx, sy, sz, px, py, pz, parent = group) => {
    const mesh = new THREE.Mesh(unit, material);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.15, 0.6, 0);
    piece(cream, 0.24, 0.58, 0.26, 0, -0.29, 0, hip);
    piece(dark, 0.26, 0.09, 0.32, 0, -0.56, 0.03, hip);
    group.add(hip);
    legs.push(hip);
  }

  // Coat, obi and the coat's split skirt.
  piece(indigo, 0.64, 0.66, 0.44, 0, 0.98, 0);
  piece(indigo, 0.7, 0.24, 0.48, 0, 0.68, 0);
  piece(cream, 0.66, 0.12, 0.45, 0, 0.93, 0);
  piece(cream, 0.14, 0.3, 0.06, 0, 0.84, 0.24);
  piece(skin, 0.45, 0.42, 0.43, 0, 1.56, 0);
  piece(dark, 0.47, 0.2, 0.45, 0, 1.8, 0);
  piece(eye, 0.09, 0.07, 0.05, 0.1, 1.58, 0.23);
  piece(eye, 0.09, 0.07, 0.05, -0.1, 1.58, 0.23);

  // The straw hat: a wide brim with a low crown, as the travellers on the isle wear.
  const brim = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.2, 8), straw);
  brim.position.set(0, 1.94, 0);
  brim.castShadow = true;
  group.add(brim);
  const crown = new THREE.Mesh(spireGeometry(0.26, 0.2), straw);
  crown.position.set(0, 1.96, 0);
  group.add(crown);

  // The belt lantern: the walker carries his own pool of warm light, which matters most on the
  // unlit underside of the isle.
  piece(warm, 0.16, 0.18, 0.12, -0.32, 0.82, 0.2);
  const lantern = new THREE.PointLight(0xffb877, 2.0, 9, 2);
  lantern.position.set(-0.32, 0.86, 0.28);
  group.add(lantern);

  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.4, 1.28, 0);
    piece(indigo, 0.17, 0.58, 0.19, 0, -0.25, 0, shoulder);
    piece(skin, 0.15, 0.14, 0.16, 0, -0.57, 0, shoulder);
    group.add(shoulder);
    arms.push(shoulder);
  }

  group.userData.legs = legs;
  group.userData.arms = arms;
  return group;
}

export class Game {
  constructor({ scene, camera, hud, audio, seed }) {
    this.scene = scene;
    this.camera = camera;
    this.hud = hud;
    this.audio = audio;
    this.seed = seed;

    this.mode = 'title';
    this.viewMode = 'third';
    this.cameraOverride = null;
    this.onEnd = null;

    this.player = new Player();
    this.inventory = new Map();
    this.slot = 0;
    this.petalSpots = [];
    this.petalsFound = 0;
    this.score = 0;
    this.placed = 0;
    this.broken = 0;
    this.health = 100;
    this.time = 0;
    this.flipCooldown = 0;
    this.fallSpeed = 0;
    this.hurtCooldown = 0;

    this.view = null;
    this.world = null;
    this.meta = null;
    this.effects = null;

    this.avatar = makeWanderer();
    this.avatar.visible = false;
    this.scene.add(this.avatar);

    this.aim = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
      new THREE.LineBasicMaterial({ color: 0xfff0c4, transparent: true, opacity: 0.9 }),
    );
    this.aim.visible = false;
    this.scene.add(this.aim);

    this.reset(seed);
  }

  reset(seed = this.seed) {
    this.seed = seed;

    if (this.view) this.view.dispose();
    if (this.effects) this.effects.removeFromParent();

    this.effects = new THREE.Group();
    this.effects.name = 'life';
    this.scene.add(this.effects);

    const { world, meta } = generateWorld(seed);
    this.world = world;
    this.meta = meta;
    this.view = new WorldView(this.scene, world);

    this.spawnPetals();

    const rnd = createRandom(seed + 71);
    this.petalFall = createPetals(this.effects, seed + 3);
    this.butterflies = createButterflies(this.effects, seed + 9);
    this.pollen = createPollen(this.effects, seed + 21);
    this.bursts = createBursts(this.effects);

    // A warm lamp inside the central hall, so the room reads from the doorway and from outside.
    this.hallLight = new THREE.PointLight(0xffc27a, 4.2, 28, 1.4);
    this.hallLight.position.set(meta.hall.x, meta.hall.y, meta.hall.z);
    this.effects.add(this.hallLight);

    this.inventory = new Map();
    for (const name of HOTBAR) this.inventory.set(idOf(name), START_STOCK);

    this.slot = 0;
    this.petalsFound = 0;
    this.score = 0;
    this.placed = 0;
    this.broken = 0;
    this.health = 100;
    this.time = 0;
    this.flipCooldown = 0;
    this.fallSpeed = 0;
    this.hurtCooldown = 0;
    this.mode = 'title';
    this.viewMode = 'third';
    this.cameraOverride = null;

    this.player.gravityDir = 1;
    this.player.placeAt(meta.spawn.x, meta.spawn.y, meta.spawn.z);
    this.player.yaw = Math.PI;
    this.player.pitch = -0.03;
    this.aim.visible = false;

    this.hud.setMode('title');
    this.hud.setSelected(this.slot);
    this.hud.showOverlay('title');
    this.syncHud();
    this.updateCamera(0);
  }

  /** Nine blossoms of light: four in the halls, one under the gate, two on terraces, two below. */
  spawnPetals() {
    const body = new THREE.MeshStandardMaterial({
      color: 0xffd6e3,
      emissive: 0xf07ba0,
      emissiveIntensity: 1.9,
      metalness: 0.12,
      roughness: 0.25,
      flatShading: true,
    });
    const aura = new THREE.MeshBasicMaterial({
      color: 0xffb3ca,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const heart = new THREE.MeshBasicMaterial({ color: 0xffd9e4 });
    const shard = petalGeometry(0.46);
    const shell = petalGeometry(0.78);

    this.petalSpots = [];
    for (const spot of this.meta.petals) {
      const mesh = new THREE.Mesh(shard, body);
      mesh.position.set(spot.x, spot.y, spot.z);
      mesh.castShadow = true;
      mesh.add(new THREE.Mesh(shell, aura));
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), heart);
      core.position.y = 0.05;
      mesh.add(core);
      this.effects.add(mesh);
      this.petalSpots.push({
        x: spot.x,
        y: spot.y,
        z: spot.z,
        mesh,
        taken: false,
        phase: this.petalSpots.length * 1.9,
      });
    }
  }

  start() {
    this.mode = 'play';
    this.hud.setMode('play');
    this.hud.hideOverlay();
    this.audio.ensure();
    this.hud.banner('F or G turns gravity over — the isle has a second floor', 3.4);
  }

  restart() {
    this.reset(this.seed);
    this.start();
  }

  get selectedId() {
    return idOf(HOTBAR[this.slot]);
  }

  selectSlot(index) {
    this.slot = Math.max(0, Math.min(HOTBAR.length - 1, index));
    this.hud.setSelected(this.slot);
    this.syncHud();
  }

  cycleSlot(step) {
    this.selectSlot((this.slot + step + HOTBAR.length) % HOTBAR.length);
  }

  flipGravity() {
    if (this.mode !== 'play' || this.flipCooldown > 0) return;
    this.player.flip();
    this.flipCooldown = 0.22;
    this.fallSpeed = 0;
    this.audio.flip();
    this.hud.banner(
      this.player.gravityDir < 0 ? 'Gravity turned — you fall up' : 'Gravity righted — you fall down',
      1.8,
    );
    this.syncHud();
  }

  toggleView() {
    this.viewMode = this.viewMode === 'first' ? 'third' : 'first';
    this.hud.banner(this.viewMode === 'third' ? 'Third-person view' : 'First-person view', 1.1);
  }

  pick() {
    return castRay(this.world, this.player.eye(), this.player.look(), REACH);
  }

  primary() {
    if (this.mode !== 'play') return;
    const hit = this.pick();
    if (!hit) return;

    const id = this.world.get(hit.x, hit.y, hit.z);
    if (id === AIR) return;
    const def = defOf(id);

    this.world.set(hit.x, hit.y, hit.z, AIR);
    this.view.refreshCell(hit.x, hit.y, hit.z);
    this.broken += 1;
    this.score += 2;
    if (def.placeable) this.inventory.set(id, Math.min(99, (this.inventory.get(id) || 0) + 1));

    this.bursts.spawn(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, def.color, this.player.gravityDir, 8);
    this.audio.breakBlock();
    this.syncHud();
  }

  secondary() {
    if (this.mode !== 'play') return;
    const hit = this.pick();
    if (!hit) return;

    const x = hit.x + hit.nx;
    const y = hit.y + hit.ny;
    const z = hit.z + hit.nz;
    if (this.world.get(x, y, z) !== AIR) return;

    const id = this.selectedId;
    const stock = this.inventory.get(id) || 0;
    if (stock <= 0) {
      this.audio.deny();
      this.hud.banner(`No ${labelOf(id)} left — break some to restock`, 1.5);
      return;
    }
    if (this.player.overlapsCell(x, y, z)) return;

    this.world.set(x, y, z, id, this.player.gravityDir);
    this.view.refreshCell(x, y, z);
    this.inventory.set(id, stock - 1);
    this.placed += 1;
    this.score += 6;
    this.audio.placeBlock();
    this.syncHud();
  }

  collectPetals() {
    const centre = this.player.centre();
    for (const petal of this.petalSpots) {
      if (petal.taken) continue;
      const dx = petal.x - centre.x;
      const dy = petal.y - centre.y;
      const dz = petal.z - centre.z;
      if (dx * dx + dy * dy + dz * dz > 3.6) continue;

      petal.taken = true;
      petal.mesh.visible = false;
      this.petalsFound += 1;
      this.score += 150;
      this.audio.collect();
      this.bursts.spawn(petal.x, petal.y, petal.z, 0xf7a8c2, this.player.gravityDir, 14);
      this.hud.banner(`Petal ${this.petalsFound} of ${GOAL_PETALS}`, 1.7);
      this.syncHud();
      if (this.petalsFound >= GOAL_PETALS) this.win();
    }
  }

  /** A hard landing costs spirit; resting on solid ground gives it back. */
  land(travelled) {
    if (this.player.onGround) {
      if (this.fallSpeed > 18) {
        const lost = Math.min(40, (this.fallSpeed - 18) * 2.4);
        this.health -= lost;
        this.audio.hurt();
        this.hud.banner('That landing knocked the wind out of you', 1.4);
        if (this.health <= 0) {
          this.health = 0;
          this.lose('The fall broke your spirit on the stone.');
        }
      }
      this.fallSpeed = 0;
    } else if (Math.abs(this.player.vel.y) > this.fallSpeed) {
      this.fallSpeed = Math.abs(this.player.vel.y);
    }
    if (this.health > 0 && this.health < 100) this.health = Math.min(100, this.health + travelled * 2.2);
  }

  checkFall() {
    const y = this.player.pos.y;
    if (y < CLOUD_SEA_Y + 1) {
      this.lose('You missed the isle. The cloud sea closed over you.');
    } else if (y > VOID_Y) {
      this.lose('Gravity carried you up past the last petal into the empty sky.');
    }
  }

  win() {
    if (this.mode === 'won') return;
    this.mode = 'won';
    this.health = Math.max(this.health, 1);
    this.hud.setMode('won');
    this.hud.showOverlay('won', {
      summary: `Score ${this.score} · ${this.placed} blocks set · ${this.broken} broken`,
    });
    this.audio.win();
    if (this.onEnd) this.onEnd('won');
  }

  lose(reason) {
    if (this.mode === 'lost') return;
    this.mode = 'lost';
    this.hud.setMode('lost');
    this.hud.showOverlay('lost', {
      reason,
      summary: `Petals ${this.petalsFound} / ${GOAL_PETALS} · Score ${this.score} · ${this.placed} blocks set`,
    });
    this.audio.lose();
    if (this.onEnd) this.onEnd('lost');
  }

  syncHud() {
    this.hud.update({
      petals: this.petalsFound,
      goal: GOAL_PETALS,
      score: this.score,
      placed: this.placed,
      health: this.health,
      inventory: this.inventory,
      slot: this.slot,
    });
  }

  updateCamera() {
    const camera = this.camera;
    const setFov = (fov) => {
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    };

    if (this.cameraOverride) {
      camera.position.copy(this.cameraOverride.position);
      camera.lookAt(this.cameraOverride.target);
      setFov(this.cameraOverride.fov ?? VIEW.fov);
      return;
    }

    if (this.mode === 'title') {
      const sway = Math.sin(this.time * 0.08) * 8;
      camera.position.set(sway, 56 + Math.sin(this.time * 0.11) * 1.6, 104);
      camera.lookAt(0, 36, -6);
      setFov(56);
      return;
    }

    if (this.viewMode === 'third') {
      const around = this.player.centre();
      const view = this.player.look();
      camera.position.set(
        around.x - view.x * VIEW.thirdDistance,
        around.y - view.y * VIEW.thirdDistance + VIEW.thirdHeight,
        around.z - view.z * VIEW.thirdDistance,
      );
      camera.lookAt(around.x + view.x * 7, around.y + view.y * 7, around.z + view.z * 7);
      setFov(VIEW.fov);
    } else {
      camera.position.copy(this.player.eye());
      camera.rotation.set(this.player.pitch, this.player.yaw + Math.PI, 0, 'YXZ');
      setFov(VIEW.fov);
    }
  }

  updateAvatar() {
    const feet = this.player.pos;
    this.avatar.position.set(feet.x, feet.y, feet.z);
    this.avatar.rotation.set(this.player.gravityDir > 0 ? 0 : Math.PI, this.player.yaw, 0, 'YXZ');

    const swing = Math.sin(this.player.walkPhase) * 0.55;
    const { legs, arms } = this.avatar.userData;
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = -swing * 0.6;
    arms[1].rotation.x = swing * 0.6;

    this.avatar.visible = this.viewMode === 'third' || this.mode !== 'play';
  }

  animatePetals(dt) {
    for (const petal of this.petalSpots) {
      if (petal.taken) continue;
      petal.phase += dt;
      petal.mesh.rotation.y += dt * 0.9;
      petal.mesh.position.y = petal.y + Math.sin(petal.phase * 1.5) * 0.16;
      petal.mesh.position.x = petal.x + Math.sin(petal.phase * 0.6) * 0.05;
    }
  }

  update(dt, input) {
    this.time += dt;
    this.flipCooldown = Math.max(0, this.flipCooldown - dt);
    this.hud.tick(dt);

    this.view.update(dt);
    this.petalFall.update(dt);
    this.butterflies.update(dt);
    this.pollen.update(dt);
    this.bursts.update(dt);
    this.animatePetals(dt);

    const charged = this.petalsFound / GOAL_PETALS;
    this.hallLight.intensity = 3.8 + charged * 1.8 + Math.sin(this.time * 3.1) * 0.18;

    if (this.mode !== 'play') {
      this.updateAvatar();
      this.updateCamera();
      this.aim.visible = false;
      return;
    }

    const yaw = this.player.yaw;
    const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const right = new THREE.Vector3().crossVectors(forward, UP).normalize();
    const wish = new THREE.Vector3()
      .addScaledVector(forward, input.forward)
      .addScaledVector(right, input.right);
    if (wish.lengthSq() > 0) wish.normalize();

    this.player.step(this.world, dt, wish, input.jump);
    this.land(dt);
    if (this.mode !== 'play') {
      this.updateAvatar();
      this.updateCamera();
      return;
    }
    this.updateAvatar();
    this.updateCamera();

    this.collectPetals();
    this.checkFall();

    const hit = this.pick();
    if (hit) {
      this.aim.visible = true;
      this.aim.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else {
      this.aim.visible = false;
    }

    this.syncHud();
  }
}

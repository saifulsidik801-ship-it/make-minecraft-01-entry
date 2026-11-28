// The game itself: state machine, breaking and placing, the gravity flip, the sky-crystal hunt and
// the archipelago's two ways to end. Rendering of the world lives in worldView, creatures elsewhere.

import * as THREE from '../vendor/three.module.min.js';
import {
  HOTBAR, START_STOCK, GOAL_CRYSTALS, VOID_Y, REACH, VIEW,
} from './config.js';
import { BLOCK, AIR, defOf, idOf, labelOf } from './blocks.js';
import { generateWorld } from './worldgen.js';
import { WorldView } from './worldView.js';
import { createBirds, createMites, createParticles, createBursts, createCritters } from './creatures.js';
import { crystalGeometry } from './geometry.js';
import { Player } from './player.js';
import { createRandom } from './random.js';

const Y_AXIS = new THREE.Vector3(0, 1, 0);

function raycastVoxels(world, origin, direction, maxDistance) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const stepX = direction.x > 0 ? 1 : -1;
  const stepY = direction.y > 0 ? 1 : -1;
  const stepZ = direction.z > 0 ? 1 : -1;
  const deltaX = direction.x === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = direction.y === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = direction.z === 0 ? Infinity : Math.abs(1 / direction.z);
  let maxX = direction.x === 0 ? Infinity : (stepX > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
  let maxY = direction.y === 0 ? Infinity : (stepY > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
  let maxZ = direction.z === 0 ? Infinity : (stepZ > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ;
  let face = { nx: 0, ny: 0, nz: 0 };
  let travelled = 0;

  for (let step = 0; step < 256; step += 1) {
    const id = world.get(x, y, z);
    if (id !== AIR && id !== BLOCK.water) {
      return { x, y, z, id, ...face };
    }
    if (maxX < maxY && maxX < maxZ) {
      x += stepX;
      travelled = maxX;
      maxX += deltaX;
      face = { nx: -stepX, ny: 0, nz: 0 };
    } else if (maxY < maxZ) {
      y += stepY;
      travelled = maxY;
      maxY += deltaY;
      face = { nx: 0, ny: -stepY, nz: 0 };
    } else {
      z += stepZ;
      travelled = maxZ;
      maxZ += deltaZ;
      face = { nx: 0, ny: 0, nz: -stepZ };
    }
    if (travelled > maxDistance) return null;
  }
  return null;
}

function createExplorer() {
  const group = new THREE.Group();
  group.name = 'explorer';
  const cloak = new THREE.MeshStandardMaterial({ color: 0x3f7f83, roughness: 0.8, flatShading: true });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xd9c49c, roughness: 0.85, flatShading: true });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe8b48f, roughness: 0.9, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2b3c, roughness: 0.9, flatShading: true });
  const glow = new THREE.MeshBasicMaterial({ color: 0x9ff6ff });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const part = (material, sx, sy, sz, px, py, pz) => {
    const mesh = new THREE.Mesh(box, material);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, 0.62, 0);
    const shin = new THREE.Mesh(box, dark);
    shin.scale.set(0.2, 0.6, 0.24);
    shin.position.y = -0.3;
    shin.castShadow = true;
    leg.add(shin);
    group.add(leg);
    legs.push(leg);
  }
  part(cloak, 0.6, 0.68, 0.4, 0, 0.98, 0);
  part(cloth, 0.66, 0.12, 0.44, 0, 0.68, 0);
  part(skin, 0.44, 0.42, 0.42, 0, 1.55, 0);
  part(dark, 0.46, 0.14, 0.44, 0, 1.72, 0);
  part(glow, 0.1, 0.1, 0.06, 0.1, 1.58, 0.22);
  part(glow, 0.1, 0.1, 0.06, -0.1, 1.58, 0.22);
  part(cloth, 0.34, 0.3, 0.22, 0, 0.94, -0.28);
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.38, 1.28, 0);
    const limb = new THREE.Mesh(box, cloak);
    limb.scale.set(0.16, 0.56, 0.18);
    limb.position.y = -0.24;
    limb.castShadow = true;
    arm.add(limb);
    group.add(arm);
    arms.push(arm);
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
    this.viewMode = 'first';
    this.cameraOverride = null;
    this.onEnd = null;
    this.player = new Player();
    this.inventory = new Map();
    this.slot = 0;
    this.crystals = [];
    this.crystalFound = 0;
    this.score = 0;
    this.placed = 0;
    this.broken = 0;
    this.health = 100;
    this.time = 0;
    this.flipCooldown = 0;
    this.hurtCooldown = 0;
    this.view = null;
    this.world = null;
    this.meta = null;
    this.effects = null;

    this.avatar = createExplorer();
    this.avatar.visible = false;
    this.scene.add(this.avatar);

    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
      new THREE.LineBasicMaterial({ color: 0xffd9a4, transparent: true, opacity: 0.85 }),
    );
    this.highlight.visible = false;
    this.scene.add(this.highlight);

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

    this.spawnCrystals();
    this.birds = createBirds(this.effects, createRandom(seed + 3));
    this.mites = createMites(this.effects, world, meta, createRandom(seed + 17));
    this.particles = createParticles(this.effects, meta, createRandom(seed + 91));
    this.critters = createCritters(this.effects, world, meta, createRandom(seed + 41));
    this.bursts = createBursts(this.effects);

    this.inventory = new Map();
    for (const name of HOTBAR) this.inventory.set(idOf(name), START_STOCK);
    this.slot = 0;
    this.crystalFound = 0;
    this.score = 0;
    this.placed = 0;
    this.broken = 0;
    this.health = 100;
    this.time = 0;
    this.flipCooldown = 0;
    this.hurtCooldown = 0;
    this.mode = 'title';
    this.viewMode = 'first';
    this.cameraOverride = null;

    this.player.gravityDir = 1;
    this.player.placeAt(meta.spawn.x, meta.spawn.y, meta.spawn.z);
    this.player.yaw = Math.PI * 0.75;
    this.player.pitch = -0.06;
    this.highlight.visible = false;

    this.hud.setMode('title');
    this.hud.setSelected(this.slot);
    this.hud.showOverlay('title');
    this.syncHud();
    this.updateCamera(0);
  }

  spawnCrystals() {
    const geometry = crystalGeometry(0.42);
    const haloGeometry = crystalGeometry(0.64);
    this.crystals = [];
    for (const spot of this.meta.crystals) {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
        color: 0xbdf7ff,
        emissive: 0x36c9ee,
        emissiveIntensity: 1.35,
        metalness: 0.35,
        roughness: 0.16,
        flatShading: true,
      }));
      mesh.position.set(spot.x, spot.y, spot.z);
      mesh.castShadow = true;
      const halo = new THREE.Mesh(haloGeometry, new THREE.MeshBasicMaterial({
        color: 0x5cd8f2, transparent: true, opacity: 0.09,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      mesh.add(halo);
      this.effects.add(mesh);
      this.crystals.push({
        x: spot.x, y: spot.y, z: spot.z, mesh, taken: false, phase: this.crystals.length * 1.7,
      });
    }
  }

  start() {
    this.mode = 'play';
    this.hud.setMode('play');
    this.hud.hideOverlay();
    this.audio.ensure();
    this.hud.banner('Flip gravity with F — fall up to the hanging isle', 3.2);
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

  cycleSlot(direction) {
    this.selectSlot((this.slot + direction + HOTBAR.length) % HOTBAR.length);
  }

  flipGravity() {
    if (this.mode !== 'play' || this.flipCooldown > 0) return;
    this.player.flip();
    this.flipCooldown = 0.22;
    this.audio.flip();
    this.hud.banner(this.player.gravityDir < 0 ? 'Gravity flipped — you fall up' : 'Gravity restored — you fall down', 1.7);
    this.syncHud();
  }

  toggleView() {
    this.viewMode = this.viewMode === 'first' ? 'third' : 'first';
    this.hud.banner(this.viewMode === 'third' ? 'Third-person view' : 'First-person view', 1.1);
  }

  pick() {
    return raycastVoxels(this.world, this.player.eye(), this.player.look(), REACH);
  }

  primary() {
    if (this.mode !== 'play') return;
    const hit = this.pick();
    if (!hit) return;
    const id = this.world.get(hit.x, hit.y, hit.z);
    if (id === AIR || id === BLOCK.water) return;
    const def = defOf(id);
    this.world.set(hit.x, hit.y, hit.z, AIR);
    this.view.refreshCell(hit.x, hit.y, hit.z);
    this.broken += 1;
    this.score += 2;
    if (def.placeable) {
      this.inventory.set(id, Math.min(99, (this.inventory.get(id) || 0) + 1));
    }
    this.bursts.spawn(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, def.color, this.player.gravityDir, 8);
    this.audio.breakBlock();
    this.settle(hit.x, hit.y, hit.z);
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
      this.hud.banner(`No ${labelOf(id)} left — break some to restock`, 1.4);
      return;
    }
    if (this.player.overlapsCell(x, y, z)) return;
    const capDir = this.player.gravityDir;
    this.world.set(x, y, z, id, capDir);
    this.view.refreshCell(x, y, z);
    this.inventory.set(id, stock - 1);
    this.placed += 1;
    this.score += 6;
    this.audio.placeBlock();
    this.settle(x, y, z);
    this.syncHud();
  }

  /** Sand and other loose blocks fall the way gravity currently pulls — up, when it is flipped. */
  settle(x, y, z) {
    const pull = -this.player.gravityDir;
    const touched = new Set();
    for (let pass = 0; pass < 90; pass += 1) {
      let moved = false;
      for (let step = 0; step <= 26; step += 1) {
        const yy = pull > 0 ? y - 13 + step : y + 13 - step;
        for (let dx = -2; dx <= 2; dx += 1) {
          for (let dz = -2; dz <= 2; dz += 1) {
            const cx = x + dx;
            const cz = z + dz;
            if (this.world.get(cx, yy, cz) !== BLOCK.sand) continue;
            if (!this.world.isAir(cx, yy + pull, cz)) continue;
            this.world.set(cx, yy, cz, AIR);
            this.world.set(cx, yy + pull, cz, BLOCK.sand, 1);
            touched.add(`${cx},${yy},${cz}`);
            touched.add(`${cx},${yy + pull},${cz}`);
            moved = true;
          }
        }
      }
      if (!moved) break;
    }
    for (const key of touched) {
      const [cx, cy, cz] = key.split(',').map(Number);
      this.view.refreshCell(cx, cy, cz);
    }
  }

  collectCrystals() {
    const centre = this.player.centre();
    for (const crystal of this.crystals) {
      if (crystal.taken) continue;
      const dx = crystal.x - centre.x;
      const dy = crystal.y - centre.y;
      const dz = crystal.z - centre.z;
      if (dx * dx + dy * dy + dz * dz > 1.55) continue;
      crystal.taken = true;
      crystal.mesh.visible = false;
      this.crystalFound += 1;
      this.score += 140;
      this.audio.collect();
      this.bursts.spawn(crystal.x, crystal.y, crystal.z, 0x8ff2ff, this.player.gravityDir, 10);
      this.hud.banner(`Sky-crystal ${this.crystalFound} of ${GOAL_CRYSTALS}`, 1.6);
      this.syncHud();
      if (this.crystalFound >= GOAL_CRYSTALS) this.win();
    }
  }

  damage(dt) {
    if (this.hurtCooldown > 0) this.hurtCooldown -= dt;
    const box = this.player.bounds();
    let burn = 0;
    for (let x = Math.floor(box.minX); x <= Math.floor(box.maxX); x += 1) {
      for (let y = Math.floor(box.minY); y <= Math.floor(box.maxY); y += 1) {
        for (let z = Math.floor(box.minZ); z <= Math.floor(box.maxZ); z += 1) {
          burn = Math.max(burn, defOf(this.world.get(x, y, z)).damage);
        }
      }
    }
    if (burn > 0) {
      this.health -= burn * dt;
      if (this.hurtCooldown <= 0) {
        this.audio.hurt();
        this.hurtCooldown = 0.7;
        this.hud.banner('Emberflow burns — climb away', 1.2);
      }
      if (this.health <= 0) {
        this.health = 0;
        this.lose('The emberflow burned the last of your vitality.');
      }
    } else if (this.health < 100) {
      this.health = Math.min(100, this.health + dt * 1.6);
    }
  }

  checkVoid() {
    const y = this.player.pos.y;
    if (y < -VOID_Y || y > VOID_Y + 60) {
      this.lose(this.player.gravityDir < 0
        ? 'You fell up past the last island and the sky let you go.'
        : 'You slipped past the last island into the deep below.');
    }
  }

  win() {
    if (this.mode === 'won') return;
    this.mode = 'won';
    this.health = Math.max(this.health, 1);
    this.hud.setMode('won');
    this.hud.showOverlay('won', {
      summary: `Score ${this.score} · ${this.placed} blocks placed · ${this.broken} broken`,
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
      summary: `Crystals ${this.crystalFound} / ${GOAL_CRYSTALS} · Score ${this.score} · ${this.placed} blocks placed`,
    });
    this.audio.lose();
    if (this.onEnd) this.onEnd('lost');
  }

  syncHud() {
    this.hud.update({
      crystals: this.crystalFound,
      goal: GOAL_CRYSTALS,
      score: this.score,
      placed: this.placed,
      health: this.health,
      inventory: this.inventory,
      slot: this.slot,
    });
  }

  updateCamera() {
    const camera = this.camera;
    if (this.cameraOverride) {
      camera.position.copy(this.cameraOverride.position);
      camera.lookAt(this.cameraOverride.target);
      const fov = this.cameraOverride.fov ?? VIEW.fov;
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      return;
    }
    if (camera.fov !== VIEW.fov) {
      camera.fov = VIEW.fov;
      camera.updateProjectionMatrix();
    }
    const eye = this.player.eye();
    const look = this.player.look();
    if (this.viewMode === 'third') {
      const target = this.player.centre();
      camera.position.set(
        target.x - look.x * VIEW.thirdDistance,
        target.y - look.y * VIEW.thirdDistance + VIEW.thirdHeight,
        target.z - look.z * VIEW.thirdDistance,
      );
      camera.lookAt(target.x + look.x * 6, target.y + look.y * 6, target.z + look.z * 6);
    } else {
      camera.position.copy(eye);
      camera.rotation.set(this.player.pitch, this.player.yaw + Math.PI, 0, 'YXZ');
    }
  }

  updateAvatar() {
    const feet = this.player.pos;
    this.avatar.position.set(feet.x, feet.y, feet.z);
    this.avatar.rotation.set(this.player.gravityDir > 0 ? 0 : Math.PI, this.player.yaw, 0, 'YXZ');
    const swing = Math.sin(this.player.walkPhase) * 0.55;
    const legs = this.avatar.userData.legs;
    const arms = this.avatar.userData.arms;
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = -swing * 0.6;
    arms[1].rotation.x = swing * 0.6;
    this.avatar.visible = this.viewMode === 'third' || this.mode !== 'play';
  }

  animateCrystals(dt) {
    for (const crystal of this.crystals) {
      if (crystal.taken) continue;
      crystal.phase += dt;
      crystal.mesh.rotation.y += dt * 1.1;
      crystal.mesh.position.y = crystal.y + Math.sin(crystal.phase * 1.6) * 0.16;
      crystal.mesh.position.x = crystal.x + Math.sin(crystal.phase * 0.7) * 0.05;
    }
  }

  update(dt, input) {
    this.time += dt;
    this.flipCooldown = Math.max(0, this.flipCooldown - dt);
    this.hud.tick(dt);
    this.view.update(dt);
    this.birds.update(dt);
    this.mites.update(dt);
    if (this.critters) this.critters.update(dt);
    this.particles.update(dt, this.player.gravityDir);
    this.bursts.update(dt);
    this.animateCrystals(dt);

    if (this.mode !== 'play') {
      this.updateAvatar();
      this.updateCamera();
      this.highlight.visible = false;
      return;
    }

    const forward = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw));
    const right = new THREE.Vector3().crossVectors(forward, Y_AXIS).normalize();
    const wish = new THREE.Vector3()
      .addScaledVector(forward, input.forward)
      .addScaledVector(right, input.right);
    if (wish.lengthSq() > 0) wish.normalize();

    this.player.step(this.world, dt, wish, input.jump);
    this.updateAvatar();
    this.updateCamera();

    this.collectCrystals();
    this.damage(dt);
    this.checkVoid();

    const hit = this.pick();
    if (hit) {
      this.highlight.visible = true;
      this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else {
      this.highlight.visible = false;
    }

    this.syncHud();
  }
}


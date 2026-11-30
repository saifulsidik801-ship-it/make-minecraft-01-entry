import * as THREE from 'three';
import { B, BLOCK_DEFS } from './blocks.js';
import { CONFIG } from './config.js';

const SENS = 0.0025;

export class Player {
  constructor(world, view, config) {
    this.world = world;
    this.view = view;
    this.config = config || CONFIG;
    this.pos = new THREE.Vector3(48, 16, 48);
    this.vel = new THREE.Vector3(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.flipped = false;
    this.gravity = this.config.gravity || 22;
    this.game = null;
    this.spawn = new THREE.Vector3(48, 16, 48);
    this.keys = {};
    this.mouseLocked = false;
    this._bindInput();
    this.respawn();
  }

  _bindInput() {
    document.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'KeyF' || e.code === 'KeyG') {
        this.flipGravity();
      }
      if (e.code === (this.config.restartKey || 'KeyR')) {
        if (this.game) this.game.restart();
      }
    });
    document.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    document.addEventListener('mousemove', (e) => {
      if (!this.mouseLocked) return;
      this.yaw -= e.movementX * SENS;
      this.pitch -= e.movementY * SENS;
      const lim = 1.35;
      if (this.pitch > lim) this.pitch = lim;
      if (this.pitch < -lim) this.pitch = -lim;
    });
    document.addEventListener('pointerlockchange', () => {
      this.mouseLocked = (document.pointerLockElement !== null);
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.mouseLocked) return;
      if (e.button === 0) this.breakBlock();
      if (e.button === 2) this.placeBlock();
    });
    document.addEventListener('contextmenu', (e) => { if (this.mouseLocked) e.preventDefault(); });
  }

  respawn() {
    this.pos.copy(this.spawn);
    this.vel.set(0, 0, 0);
    this.onGround = false;
  }

  flipGravity() {
    this.flipped = !this.flipped;
    try { if (this.game && this.game.ctx && this.game.ctx.audio) this.game.ctx.audio.flip(); } catch (e) {}
    try { this.view.camera.up.set(0, this.flipped ? -1 : 1, 0); } catch (e) {}
  }

  update(dt, input) {
    if (input && input.keys) {
      for (const k in input.keys) this.keys[k] = input.keys[k];
    }
    const cfg = this.config;
    const speed = cfg.walkSpeed || 6;
    const jump = cfg.jumpSpeed || 9;
    const g = this.flipped ? -(cfg.gravity || 22) : (cfg.gravity || 22);
    // note: gravity down means +y? We'll treat gravity as downward acceleration on y: normal gravity pulls y down => -g
    // redefine: accelY = flipped ? +G : -G
    const accelY = this.flipped ? (cfg.gravity || 22) : -(cfg.gravity || 22);

    // movement input
    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3(0, 0, 0);
    if (this.keys['KeyW']) move.add(forward);
    if (this.keys['KeyS']) move.sub(forward);
    if (this.keys['KeyA']) move.sub(right);
    if (this.keys['KeyD']) move.add(right);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(speed);
    this.vel.x = move.x;
    this.vel.z = move.z;

    // jump
    if (this.keys['Space'] && this.onGround) {
      this.vel.y = this.flipped ? -jump : jump;
      this.onGround = false;
      this.keys['Space'] = false;
    }

    // gravity
    this.vel.y += accelY * dt;

    // move per axis with collision
    this._moveAxis('x', this.vel.x * dt);
    this._moveAxis('y', this.vel.y * dt);
    this._moveAxis('z', this.vel.z * dt);

    // ground check
    this.onGround = this._onGround();

    // camera update
    const cam = this.view.camera;
    const eye = this.pos.clone().add(new THREE.Vector3(0, this.flipped ? 0.2 : 1.6, 0));
    cam.position.copy(eye);
    cam.up.set(0, this.flipped ? -1 : 1, 0);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw;
    cam.rotation.x = this.pitch;
  }

  _half() { return { x: 0.3, y: 1.8, z: 0.3 }; }

  _collidesAt(px, py, pz) {
    const h = this._half();
    const minX = Math.floor(px - h.x), maxX = Math.floor(px + h.x);
    const minY = Math.floor(py), maxY = Math.floor(py + h.y);
    const minZ = Math.floor(pz - h.z), maxZ = Math.floor(pz + h.z);
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          const id = this.world.get(x, y, z);
          const def = id ? (BLOCK_DEFS[id]) : null;
          if (def && def.solid) return true;
        }
      }
    }
    return false;
  }

  _moveAxis(axis, delta) {
    if (delta === 0) return;
    const steps = Math.ceil(Math.abs(delta) / 0.1);
    const step = delta / steps;
    for (let i = 0; i < steps; i++) {
      const next = this.pos.clone();
      next[axis] += step;
      if (this._collidesAt(next.x, next.y, next.z)) {
        this.vel[axis] = 0;
        return;
      }
      this.pos[axis] = next[axis];
    }
  }

  _onGround() {
    // check just below feet
    const probe = this.pos.clone();
    probe.y -= 0.05;
    const was = this._collidesAt(probe.x, probe.y, probe.z);
    // ground exists if block below
    const below = this.pos.clone();
    below.y -= 0.1;
    // check if standing on solid: test a point just below feet
    const x = Math.floor(this.pos.x);
    const y = Math.floor(this.pos.y - 0.01);
    const z = Math.floor(this.pos.z);
    const id = this.world.get(x, y, z);
    const def = id ? BLOCK_DEFS[id] : null;
    if (def && def.solid) return true;
    return false;
  }

  breakBlock() {
    const hit = this._raycast(6);
    if (!hit) return;
    const id = this.world.get(hit.x, hit.y, hit.z);
    const def = id ? BLOCK_DEFS[id] : null;
    if (!def || !def.breakable) return;
    this.world.set(hit.x, hit.y, hit.z, 0);
    try { this.view.rebuildAt(hit.x, hit.z); } catch (e) {}
    try { if (this.game && this.game.ctx && this.game.ctx.audio) this.game.ctx.audio.break_(); } catch (e) {}
    try { if (this.game && this.game.collectPetal && id === B.PETAL_GLOW) this.game.collectPetal({ x: hit.x, y: hit.y, z: hit.z }); } catch (e) {}
  }

  placeBlock() {
    const hit = this._raycast(6);
    if (!hit) return;
    // adjacent air cell: previous position along ray
    const prev = hit.prev;
    if (!prev) return;
    if (!this.world.inBounds(prev.x, prev.y, prev.z)) return;
    if (this.world.get(prev.x, prev.y, prev.z) !== 0) return;
    // not intersecting player
    if (this._intersectsPlayer(prev.x, prev.y, prev.z)) return;
    const placeId = B.STONE;
    this.world.set(prev.x, prev.y, prev.z, placeId);
    try { this.view.rebuildAt(prev.x, prev.z); } catch (e) {}
    if (this.game) this.game.blocksPlaced = (this.game.blocksPlaced || 0) + 1;
    try { if (this.game && this.game.ctx && this.game.ctx.audio) this.game.ctx.audio.place(); } catch (e) {}
    try { if (this.game) this.game.hud.setScore(this.game.score()); } catch (e) {}
  }

  _intersectsPlayer(bx, by, bz) {
    // block occupies [bx,bx+1] etc; player AABB
    const px = this.pos.x, py = this.pos.y, pz = this.pos.z;
    const h = this._half();
    const overlapX = (px + h.x > bx && px - h.x < bx + 1);
    const overlapY = (py + h.y > by && py < by + 1);
    const overlapZ = (pz + h.z > bz && pz - h.z < bz + 1);
    return overlapX && overlapY && overlapZ;
  }

  _raycast(maxDist) {
    const cam = this.view.camera;
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const origin = cam.position.clone();
    const step = 0.1;
    let prev = null;
    for (let d = 0; d <= maxDist; d += step) {
      const pt = origin.clone().add(dir.clone().multiplyScalar(d));
      const x = Math.floor(pt.x), y = Math.floor(pt.y), z = Math.floor(pt.z);
      if (!this.world.inBounds(x, y, z)) { prev = { x, y, z }; continue; }
      const id = this.world.get(x, y, z);
      const def = id ? BLOCK_DEFS[id] : null;
      if (def && def.solid) {
        return { x, y, z, prev };
      }
      prev = { x, y, z };
    }
    return null;
  }

  requestPointerLock() {
    try { document.body.requestPointerLock(); } catch (e) {}
  }
}
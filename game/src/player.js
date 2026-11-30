import * as THREE from 'three';
import { PLAYER } from './config.js';

export class Player {
  constructor(world, camera) {
    this.world = world;
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.gravitySign = -1; // -1 normal (down -Y), +1 flipped
    this.grounded = false;
    this.keys = {};
    window.addEventListener('keydown', (e) => { this.keys[e.code] = true; });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement) {
        this.yaw -= e.movementX * 0.0025;
        this.pitch -= e.movementY * 0.0025;
        this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch));
      }
    });
  }
  setSpawn(spawn) {
    this.pos.set(spawn.x + 0.5, spawn.y, spawn.z + 0.5);
    this.vel.set(0, 0, 0);
  }
  flipGravity() {
    this.gravitySign *= -1;
    // reflect position across center Y
    const center = this.world.height / 2;
    this.pos.y = 2 * center - this.pos.y;
    this.vel.set(0, 0, 0);
  }
  isFlipped() { return this.gravitySign > 0; }
  update(dt) {
    // movement relative to yaw
    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    let mx = 0, mz = 0;
    if (this.keys['KeyW']) { mx += forward.x; mz += forward.z; }
    if (this.keys['KeyS']) { mx -= forward.x; mz -= forward.z; }
    if (this.keys['KeyA']) { mx -= right.x; mz -= right.z; }
    if (this.keys['KeyD']) { mx += right.x; mz += right.z; }
    const len = Math.hypot(mx, mz);
    if (len > 0) { mx /= len; mz /= len; }
    this.vel.x = mx * PLAYER.speed;
    this.vel.z = mz * PLAYER.speed;
    // gravity
    this.vel.y += this.gravitySign * PLAYER.gravity * dt;
    // jump
    if (this.keys['Space'] && this.grounded) {
      this.vel.y = -this.gravitySign * PLAYER.jump;
      this.grounded = false;
      this.keys['Space'] = false;
    }
    // collision resolve
    this.grounded = false;
    const w = PLAYER.width, h = PLAYER.height, d = PLAYER.width;
    // X
    let nx = this.pos.x + this.vel.x * dt;
    if (this.world.boxCollides(nx, this.pos.y, this.pos.z, w, h, d)) {
      this.vel.x = 0;
    } else {
      this.pos.x = nx;
    }
    // Z
    let nz = this.pos.z + this.vel.z * dt;
    if (this.world.boxCollides(this.pos.x, this.pos.y, nz, w, h, d)) {
      this.vel.z = 0;
    } else {
      this.pos.z = nz;
    }
    // Y
    let ny = this.pos.y + this.vel.y * dt;
    if (this.world.boxCollides(this.pos.x, ny, this.pos.z, w, h, d)) {
      this.vel.y = 0;
      // grounded if moving in gravity direction
      if (this.gravitySign > 0 ? this.vel.y >= 0 : this.vel.y <= 0) {
        // approximate: check velocity before zero already lost; set grounded true
        this.grounded = true;
      }
      this.grounded = true;
    } else {
      this.pos.y = ny;
    }
    // camera follow
    this.camera.position.set(this.pos.x, this.pos.y + 1.6, this.pos.z);
    const lookX = this.pos.x + Math.sin(this.yaw) * Math.cos(this.pitch);
    const lookY = this.pos.y + 1.6 + Math.sin(this.pitch);
    const lookZ = this.pos.z + Math.cos(this.yaw) * Math.cos(this.pitch);
    this.camera.lookAt(lookX, lookY, lookZ);
  }
  // place/break handled externally via raycast
}

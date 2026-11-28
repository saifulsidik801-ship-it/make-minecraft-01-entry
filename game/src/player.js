// The player's body: an axis-aligned box that walks on whichever side its gravity points at.
// pos.y is the contact edge (the feet plane when gravity pulls down, the head plane when it pulls
// up), so a flip only has to move the box to the other side of the same centre.

import * as THREE from '../vendor/three.module.min.js';
import { PLAYER } from './config.js';

const HALF = PLAYER.width / 2;
const SKIN = 1e-4;

export class Player {
  constructor() {
    this.pos = new THREE.Vector3(0, 20, 0);
    this.vel = new THREE.Vector3();
    this.gravityDir = 1;
    this.onGround = false;
    this.yaw = 0;
    this.pitch = 0;
    this.walkPhase = 0;
    this.moving = false;
  }

  placeAt(x, y, z) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.onGround = false;
  }

  bounds() {
    const y0 = this.gravityDir > 0 ? this.pos.y : this.pos.y - PLAYER.height;
    return {
      minX: this.pos.x - HALF,
      maxX: this.pos.x + HALF,
      minY: y0,
      maxY: y0 + PLAYER.height,
      minZ: this.pos.z - HALF,
      maxZ: this.pos.z + HALF,
    };
  }

  centre() {
    return new THREE.Vector3(this.pos.x, this.pos.y + this.gravityDir * PLAYER.height * 0.5, this.pos.z);
  }

  eye() {
    return new THREE.Vector3(this.pos.x, this.pos.y + this.gravityDir * PLAYER.eye, this.pos.z);
  }

  look() {
    const cosPitch = Math.cos(this.pitch);
    return new THREE.Vector3(
      Math.sin(this.yaw) * cosPitch,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * cosPitch,
    ).normalize();
  }

  /** One physics step. `wish` is a normalised world-space walk direction on x/z. */
  step(world, dt, wish, jump) {
    const accel = this.onGround ? 52 : 22;
    const targetX = wish.x * PLAYER.speed;
    const targetZ = wish.z * PLAYER.speed;
    this.vel.x += (targetX - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (targetZ - this.vel.z) * Math.min(1, accel * dt);
    if (Math.abs(this.vel.x) < 0.002) this.vel.x = 0;
    if (Math.abs(this.vel.z) < 0.002) this.vel.z = 0;

    if (jump && this.onGround) {
      this.vel.y = this.gravityDir * PLAYER.jump;
      this.onGround = false;
    }

    this.vel.y -= PLAYER.gravity * this.gravityDir * dt;
    this.vel.y = Math.max(-PLAYER.terminal, Math.min(PLAYER.terminal, this.vel.y));
    this.onGround = false;

    this.moveAxis(world, 'x', this.vel.x * dt);
    this.moveAxis(world, 'z', this.vel.z * dt);
    this.moveAxis(world, 'y', this.vel.y * dt);

    this.moving = Math.hypot(this.vel.x, this.vel.z) > 0.6;
    if (this.moving && this.onGround) this.walkPhase += dt * 9;
  }

  moveAxis(world, axis, delta) {
    if (delta === 0) return;
    if (axis === 'x') this.pos.x += delta;
    else if (axis === 'z') this.pos.z += delta;
    else this.pos.y += delta;

    const box = this.bounds();
    const x0 = Math.floor(box.minX + SKIN);
    const x1 = Math.floor(box.maxX - SKIN);
    const y0 = Math.floor(box.minY + SKIN);
    const y1 = Math.floor(box.maxY - SKIN);
    const z0 = Math.floor(box.minZ + SKIN);
    const z1 = Math.floor(box.maxZ - SKIN);

    for (let x = x0; x <= x1; x += 1) {
      for (let y = y0; y <= y1; y += 1) {
        for (let z = z0; z <= z1; z += 1) {
          if (!world.isSolid(x, y, z)) continue;
          if (axis === 'x') {
            if (delta > 0) this.pos.x = Math.min(this.pos.x, x - HALF - SKIN);
            else this.pos.x = Math.max(this.pos.x, x + 1 + HALF + SKIN);
            this.vel.x = 0;
          } else if (axis === 'z') {
            if (delta > 0) this.pos.z = Math.min(this.pos.z, z - HALF - SKIN);
            else this.pos.z = Math.max(this.pos.z, z + 1 + HALF + SKIN);
            this.vel.z = 0;
          } else if (delta > 0) {
            if (this.gravityDir > 0) this.pos.y = Math.min(this.pos.y, y - PLAYER.height - SKIN);
            else this.pos.y = Math.min(this.pos.y, y - SKIN);
            this.vel.y = 0;
            if (this.gravityDir < 0) this.onGround = true;
          } else {
            if (this.gravityDir > 0) this.pos.y = Math.max(this.pos.y, y + 1 + SKIN);
            else this.pos.y = Math.max(this.pos.y, y + 1 + PLAYER.height + SKIN);
            this.vel.y = 0;
            if (this.gravityDir > 0) this.onGround = true;
          }
        }
      }
    }
  }

  /** Pivot the body to the other side of its centre when gravity turns over. */
  flip() {
    this.pos.y += this.gravityDir * PLAYER.height;
    this.gravityDir *= -1;
    this.vel.y = this.gravityDir * 1.4;
    this.onGround = false;
  }

  /** Does the box overlap this voxel cell? Used to refuse placing a block inside yourself. */
  overlapsCell(x, y, z) {
    const box = this.bounds();
    return (
      box.maxX > x && box.minX < x + 1
      && box.maxY > y && box.minY < y + 1
      && box.maxZ > z && box.minZ < z + 1
    );
  }
}

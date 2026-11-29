// The traveller. A thin upright box that stands on whatever surface its gravity points at.
// `pos.y` is the touching edge: the soles when gravity pulls down, the crown when it pulls up.
// Flipping rolls the body over its middle, so the feet land on the ceiling overhead.

import * as THREE from '../vendor/three.module.min.js';
import { PLAYER } from './config.js';

const HALF = PLAYER.width / 2;
const SKIN = 1e-4;
const MID = PLAYER.height / 2;

export class Player {
  constructor() {
    this.pos = new THREE.Vector3(0, 26, 0);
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

  /** The collision box, hung from the contact edge in the current gravity. */
  bounds() {
    const low = this.gravityDir > 0 ? this.pos.y : this.pos.y - PLAYER.height;
    return {
      minX: this.pos.x - HALF,
      maxX: this.pos.x + HALF,
      minY: low,
      maxY: low + PLAYER.height,
      minZ: this.pos.z - HALF,
      maxZ: this.pos.z + HALF,
    };
  }

  centre() {
    return new THREE.Vector3(this.pos.x, this.pos.y + this.gravityDir * MID, this.pos.z);
  }

  eye() {
    return new THREE.Vector3(this.pos.x, this.pos.y + this.gravityDir * PLAYER.eye, this.pos.z);
  }

  look() {
    const flat = Math.cos(this.pitch);
    return new THREE.Vector3(
      Math.sin(this.yaw) * flat,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * flat,
    ).normalize();
  }

  /** Advance one fixed tick. `wish` is a normalised direction on the x/z plane. */
  step(world, dt, wish, jump) {
    const grip = this.onGround ? 54 : 20;
    const blend = Math.min(1, grip * dt);
    this.vel.x += (wish.x * PLAYER.speed - this.vel.x) * blend;
    this.vel.z += (wish.z * PLAYER.speed - this.vel.z) * blend;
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

  /** Slide along one axis, then push the box back out of any rock it entered. */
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
            this.pos.x = delta > 0
              ? Math.min(this.pos.x, x - HALF - SKIN)
              : Math.max(this.pos.x, x + 1 + HALF + SKIN);
            this.vel.x = 0;
          } else if (axis === 'z') {
            this.pos.z = delta > 0
              ? Math.min(this.pos.z, z - HALF - SKIN)
              : Math.max(this.pos.z, z + 1 + HALF + SKIN);
            this.vel.z = 0;
          } else if (delta > 0) {
            this.pos.y = this.gravityDir > 0
              ? Math.min(this.pos.y, y - PLAYER.height - SKIN)
              : Math.min(this.pos.y, y - SKIN);
            this.vel.y = 0;
            if (this.gravityDir < 0) this.onGround = true;
          } else {
            this.pos.y = this.gravityDir > 0
              ? Math.max(this.pos.y, y + 1 + SKIN)
              : Math.max(this.pos.y, y + 1 + PLAYER.height + SKIN);
            this.vel.y = 0;
            if (this.gravityDir > 0) this.onGround = true;
          }
        }
      }
    }
  }

  /** Turn the body over about its middle when gravity changes sign. */
  flip() {
    this.pos.y += this.gravityDir * PLAYER.height;
    this.gravityDir = -this.gravityDir;
    this.vel.y = this.gravityDir * 1.2;
    this.onGround = false;
  }

  /** Whether a block placed in this cell would land inside the body. */
  overlapsCell(x, y, z) {
    const b = this.bounds();
    return b.maxX > x && b.minX < x + 1
      && b.maxY > y && b.minY < y + 1
      && b.maxZ > z && b.minZ < z + 1;
  }
}

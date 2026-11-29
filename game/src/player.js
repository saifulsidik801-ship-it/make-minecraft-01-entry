import * as THREE from '../vendor/three.module.min.js';
import { PLAYER } from './config.js';

const HALF = PLAYER.width / 2;
const SKIN = 1e-4;
const MID = PLAYER.height / 2;

export class Player {
  constructor() {
    this.pos = new THREE.Vector3(0, 26, 0);
    this.vel = new THREE.Vector3(0, 0, 0);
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
    const min = new THREE.Vector3(this.pos.x - HALF, 0, this.pos.z - HALF);
    const max = new THREE.Vector3(this.pos.x + HALF, 0, this.pos.z + HALF);
    if (this.gravityDir > 0) {
      min.y = this.pos.y;
      max.y = this.pos.y + PLAYER.height;
    } else {
      min.y = this.pos.y - PLAYER.height;
      max.y = this.pos.y;
    }
    return { minX: min.x, maxX: max.x, minY: min.y, maxY: max.y, minZ: min.z, maxZ: max.z };
  }
  centre() {
    const c = this.pos.clone();
    c.y += this.gravityDir * MID;
    return c;
  }
  eye() {
    const e = this.pos.clone();
    e.y += this.gravityDir * PLAYER.eye;
    return e;
  }
  look() {
    const x = Math.sin(this.yaw) * Math.cos(this.pitch);
    const y = Math.sin(this.pitch);
    const z = Math.cos(this.yaw) * Math.cos(this.pitch);
    return new THREE.Vector3(x, y, z).normalize();
  }
  step(world, dt, wish, jump) {
    const wx = (wish && wish.x) || 0;
    const wz = (wish && (wish.z !== undefined ? wish.z : wish.y)) || 0;
    const grip = this.onGround ? 54 : 20;
    const blend = Math.min(1, grip * dt);
    const targetX = wx * PLAYER.speed;
    const targetZ = wz * PLAYER.speed;
    this.vel.x += (targetX - this.vel.x) * blend;
    this.vel.z += (targetZ - this.vel.z) * blend;
    if (Math.abs(this.vel.x) < 0.002) this.vel.x = 0;
    if (Math.abs(this.vel.z) < 0.002) this.vel.z = 0;
    if (jump && this.onGround) {
      this.vel.y = this.gravityDir * PLAYER.jump;
      this.onGround = false;
    }
    this.vel.y -= PLAYER.gravity * this.gravityDir * dt;
    if (this.vel.y > PLAYER.terminal) this.vel.y = PLAYER.terminal;
    if (this.vel.y < -PLAYER.terminal) this.vel.y = -PLAYER.terminal;
    this.onGround = false;
    this.moveAxis(world, 'x', this.vel.x * dt);
    this.moveAxis(world, 'z', this.vel.z * dt);
    this.moveAxis(world, 'y', this.vel.y * dt);
    const hspeed = Math.hypot(this.vel.x, this.vel.z);
    this.moving = hspeed > 0.6;
    if (this.moving && this.onGround) this.walkPhase += dt * 9;
  }
  moveAxis(world, axis, delta) {
    if (axis === 'x') this.pos.x += delta;
    else if (axis === 'y') this.pos.y += delta;
    else if (axis === 'z') this.pos.z += delta;

    const b = this.bounds();
    let xlo, xhi, ylo, yhi, zlo, zhi;
    if (axis === 'x') {
      xlo = Math.floor(b.minX + SKIN);
      xhi = Math.floor(b.maxX - SKIN);
      ylo = Math.floor(b.minY + SKIN);
      yhi = Math.floor(b.maxY - SKIN);
      zlo = Math.floor(b.minZ + SKIN);
      zhi = Math.floor(b.maxZ - SKIN);
    } else if (axis === 'y') {
      ylo = Math.floor(b.minY + SKIN);
      yhi = Math.floor(b.maxY - SKIN);
      xlo = Math.floor(b.minX + SKIN);
      xhi = Math.floor(b.maxX - SKIN);
      zlo = Math.floor(b.minZ + SKIN);
      zhi = Math.floor(b.maxZ - SKIN);
    } else {
      zlo = Math.floor(b.minZ + SKIN);
      zhi = Math.floor(b.maxZ - SKIN);
      xlo = Math.floor(b.minX + SKIN);
      xhi = Math.floor(b.maxX - SKIN);
      ylo = Math.floor(b.minY + SKIN);
      yhi = Math.floor(b.maxY - SKIN);
    }

    for (let xi = xlo; xi <= xhi; xi++) {
      for (let yi = ylo; yi <= yhi; yi++) {
        for (let zi = zlo; zi <= zhi; zi++) {
          if (!world.isSolid(xi, yi, zi)) continue;
          if (axis === 'x') {
            if (delta > 0) this.pos.x = xi - HALF - SKIN;
            else this.pos.x = xi + 1 + HALF + SKIN;
            this.vel.x = 0;
          } else if (axis === 'z') {
            if (delta > 0) this.pos.z = zi - HALF - SKIN;
            else this.pos.z = zi + 1 + HALF + SKIN;
            this.vel.z = 0;
          } else {
            if (delta > 0) {
              this.pos.y = yi - SKIN;
              this.vel.y = 0;
              if (this.gravityDir < 0) this.onGround = true;
            } else {
              this.pos.y = yi + 1 + SKIN;
              this.vel.y = 0;
              if (this.gravityDir > 0) this.onGround = true;
            }
          }
        }
      }
    }
  }
  flip() {
    this.pos.y += this.gravityDir * PLAYER.height;
    this.gravityDir = -this.gravityDir;
    this.vel.y = this.gravityDir * 1.2;
    this.onGround = false;
  }
  overlapsCell(x, y, z) {
    const b = this.bounds();
    return b.minX < x + 1 && b.maxX > x &&
      b.minY < y + 1 && b.maxY > y &&
      b.minZ < z + 1 && b.maxZ > z;
  }
}
import { WORLD, PLAYER, GRAVITY } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, onGround: false, gravitySign: 1 };
  const w = PLAYER.width, h = PLAYER.height;

  function spawn(x, y, z) {
    body.x = x; body.y = y; body.z = z;
    body.vx = 0; body.vy = 0; body.vz = 0;
    body.onGround = false;
  }

  function solid(x, y, z) { return world.solid(Math.floor(x), Math.floor(y), Math.floor(z)); }

  function collides(px, py, pz) {
    const x0 = Math.floor(px), x1 = Math.floor(px + w - 1e-4);
    const y0 = Math.floor(py), y1 = Math.floor(py + h - 1e-4);
    const z0 = Math.floor(pz), z1 = Math.floor(pz + w - 1e-4);
    for (let yy = y0; yy <= y1; yy++)
      for (let zz = z0; zz <= z1; zz++)
        for (let xx = x0; xx <= x1; xx++)
          if (solid(xx, yy, zz)) return true;
    return false;
  }

  function update(dt, input, gravitySign) {
    body.gravitySign = gravitySign;
    const g = gravitySign * GRAVITY;
    // horizontal movement relative to yaw
    const sin = Math.sin(body.yaw), cos = Math.cos(body.yaw);
    const moveX = (input.moveZ * sin + input.moveX * cos);
    const moveZ = (input.moveZ * cos - input.moveX * sin);
    const speed = PLAYER.speed;
    body.vx = moveX * speed;
    body.vz = moveZ * speed;
    if (input.jump && body.onGround) {
      body.vy = -gravitySign * PLAYER.jump;
      body.onGround = false;
    }
    body.vy += g * dt;
    body.vy = Math.max(-40, Math.min(40, body.vy));

    // X
    let nx = body.x + body.vx * dt;
    if (collides(nx, body.y, body.z)) { body.vx = 0; } else body.x = nx;
    // Z
    let nz = body.z + body.vz * dt;
    if (collides(body.x, body.y, nz)) { body.vz = 0; } else body.z = nz;
    // Y
    let ny = body.y + body.vy * dt;
    body.onGround = false;
    if (collides(body.x, ny, body.z)) {
      if (gravitySign > 0) {
        if (body.vy > 0) { body.y = Math.floor(ny + h) - h - 0.001; body.onGround = true; }
        else body.y = Math.ceil(ny);
      } else {
        if (body.vy < 0) { body.y = Math.ceil(ny); body.onGround = true; }
        else body.y = Math.floor(ny + h) - h - 0.001;
      }
      body.vy = 0;
    } else {
      body.y = ny;
    }
    // fell off world
    if (body.y < -5 || body.y > WORLD.h + 5) return true;
    return false;
  }

  function reaches(x, y, z) {
    const mx = body.x + w / 2, my = body.y + h / 2, mz = body.z + w / 2;
    return Math.hypot(x + 0.5 - mx, y + 0.5 - my, z + 0.5 - mz) <= PLAYER.reach;
  }

  function overlaps(x, y, z) {
    return x + 1 > body.x && x < body.x + w && y + 1 > body.y && y < body.y + h && z + 1 > body.z && z < body.z + w;
  }

  return { body, spawn, update, reaches, overlaps };
}
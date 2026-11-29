import { WORLD } from './config.js';

export function createWorld() {
  const W = WORLD.w, H = WORLD.h, D = WORLD.d;
  const cells = new Uint8Array(W * H * D);
  const idx = (x, y, z) => (y * D + z) * W + x;
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;
  const get = (x, y, z) => (inside(x, y, z) ? cells[idx(x, y, z)] : 0);
  const set = (x, y, z, id) => { if (inside(x, y, z)) cells[idx(x, y, z)] = id; };
  const solid = (x, y, z) => {
    const id = get(x, y, z);
    // treat non-air solid blocks; flowers/sakura/water/cushion not solid
    return id !== 0 && id !== 8 && id !== 9 && id !== 11 && id !== 16;
  };
  // raycast DDA
  function raycast(ox, oy, oz, dx, dy, dz, maxDist) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
    const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
    const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;
    let tMaxX = dx !== 0 ? ((dx > 0 ? (x + 1 - ox) : (ox - x)) * Math.abs(1 / dx)) : Infinity;
    let tMaxY = dy !== 0 ? ((dy > 0 ? (y + 1 - oy) : (oy - y)) * Math.abs(1 / dy)) : Infinity;
    let tMaxZ = dz !== 0 ? ((dz > 0 ? (z + 1 - oz) : (oz - z)) * Math.abs(1 / dz)) : Infinity;
    let prev = { x, y, z };
    let dist = 0;
    for (let i = 0; i < 300; i++) {
      if (dist > maxDist) return null;
      if (inside(x, y, z) && solid(x, y, z)) {
        return { hit: { x, y, z }, prev, dist };
      }
      prev = { x, y, z };
      if (tMaxX < tMaxY && tMaxX < tMaxZ) { x += stepX; dist = tMaxX; tMaxX += tDeltaX; }
      else if (tMaxY < tMaxZ) { y += stepY; dist = tMaxY; tMaxY += tDeltaY; }
      else { z += stepZ; dist = tMaxZ; tMaxZ += tDeltaZ; }
    }
    return null;
  }
  return { W, H, D, cells, get, set, solid, inside, idx, raycast };
}
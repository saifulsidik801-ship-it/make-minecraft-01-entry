import { B, BLOCK_DEFS } from './blocks.js';

const GRASS = B.GRASS, DIRT = B.DIRT, STONE = B.STONE, STONEBRICK = B.STONEBRICK;
const WOOD = B.WOOD, SAKURA_WOOD = B.SAKURA_WOOD, SAKURA_LEAVES = B.SAKURA_LEAVES;
const ROOF_RED = B.ROOF_RED, ROOF_DARK = B.ROOF_DARK, LANTERN = B.LANTERN;
const PATH_STONE = B.PATH_STONE, SAND = B.SAND, WATER = B.WATER;
const FLOWER_YELLOW = B.FLOWER_YELLOW, PETAL_GLOW = B.PETAL_GLOW, TORII_RED = B.TORII_RED;
const AIR = B.AIR;

function set(world, x, y, z, id) {
  if (world.inBounds(x, y, z)) world.set(x, y, z, id);
}

function top(world, x, z) { return world.heightAt(x, z); }

function flatten(world, x0, x1, z0, z1, y) {
  for (let x = x0; x <= x1; x++) {
    for (let z = z0; z <= z1; z++) {
      if (!world.inBounds(x, y, z)) continue;
      // clear above y
      for (let yy = y + 1; yy < world.sy; yy++) world.set(x, yy, z, AIR);
      // force solid stone/stonebrick layers (no dirt under plaza)
      for (let yy = 0; yy <= y; yy++) {
        if (yy >= y - 1) world.set(x, yy, z, (yy === y) ? STONEBRICK : STONE);
        else if (world.get(x, yy, z) === AIR) world.set(x, yy, z, STONE);
      }
    }
  }
}

export function generateWorld(world, rng) {
  const sx = world.sx, sy = world.sy, sz = world.sz;
  const cx = Math.floor(sx / 2);
  const cz = Math.floor(sz / 2);
  const petals = [];

  // 1. Main island terrain
  for (let x = 0; x < sx; x++) {
    for (let z = 0; z < sz; z++) {
      const dx = (x - cx) / 30;
      const dz = (z - cz) / 18;
      if (dx * dx + dz * dz > 1) continue;
      const d = Math.sqrt(dx * dx + dz * dz);
      let h;
      if (z > cz) {
        const step = Math.floor((z - cz) / 5);
        h = 15 - step * 2;
      } else {
        h = Math.round(15 - 4 * d + Math.sin(x * 0.4) * Math.cos(z * 0.37) * 1.2);
      }
      h = Math.max(8, Math.min(19, h));
      const thick = 4 + Math.round((1 - d) * 4);
      const bottom = Math.max(2, h - thick);
      for (let y = bottom; y <= h; y++) {
        if (y === h) world.set(x, y, z, GRASS);
        else if (y >= h - 2) world.set(x, y, z, DIRT);
        else world.set(x, y, z, STONE);
      }
      // stalactites
      if (rng.chance(0.18)) {
        const len = rng.int(1, 4);
        for (let i = 1; i <= len; i++) {
          const yy = bottom - i;
          if (yy >= 0) world.set(x, yy, z, STONE);
        }
      }
    }
  }

  // 2. Central plaza flatten
  flatten(world, cx - 6, cx + 6, cz - 6, cz + 6, 14);

  // fountain
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      const dist = Math.sqrt(dx * dx + dz * dz);
      const x = cx + dx, z = cz + dz;
      if (dist >= 1.6 && dist <= 2.2) {
        world.set(x, 14, z, STONEBRICK);
      } else if (dist < 1.6) {
        world.set(x, 13, z, STONE);
        world.set(x, 14, z, WATER);
      }
    }
  }
  // statue north of fountain
  for (let i = 0; i < 3; i++) world.set(cx, 14 + i, cz - 4, STONE);
  world.set(cx, 17, cz - 4, LANTERN);
  world.set(cx - 1, 14, cz - 4, STONEBRICK);
  world.set(cx + 1, 14, cz - 4, STONEBRICK);

  // 3. Big pagoda at plaza north edge
  const pgx = cx, pgz = cz - 14, pgy = 14;
  // base platform
  for (let dx = -4; dx <= 4; dx++)
    for (let dz = -4; dz <= 4; dz++)
      world.set(pgx + dx, pgy, pgz + dz, STONEBRICK);
  for (let tier = 0; tier < 4; tier++) {
    const s = 7 - tier * 2;
    const roof = s + 2;
    const floorY = pgy + 1 + tier * 3;
    const half = Math.floor(s / 2);
    const roHalf = Math.floor(roof / 2);
    // walls perimeter
    for (let dx = -half; dx <= half; dx++) {
      for (let dz = -half; dz <= half; dz++) {
        if (Math.abs(dx) === half || Math.abs(dz) === half) {
          world.set(pgx + dx, floorY, pgz + dz, WOOD);
          world.set(pgx + dx, floorY + 1, pgz + dz, WOOD);
        }
      }
    }
    // pillars at corners (extra)
    for (const [px, pz] of [[-half,-half],[-half,half],[half,-half],[half,half]]) {
      world.set(pgx + px, floorY, pgz + pz, WOOD);
      world.set(pgx + px, floorY + 1, pgz + pz, WOOD);
      world.set(pgx + px, floorY + 2, pgz + pz, ROOF_DARK);
    }
    // roof
    for (let dx = -roHalf; dx <= roHalf; dx++) {
      for (let dz = -roHalf; dz <= roHalf; dz++) {
        world.set(pgx + dx, floorY + 2, pgz + dz, ROOF_RED);
      }
    }
    // dark edge
    for (let dx = -roHalf; dx <= roHalf; dx++) {
      world.set(pgx + dx, floorY + 2, pgz - roHalf, ROOF_DARK);
      world.set(pgx + dx, floorY + 2, pgz + roHalf, ROOF_DARK);
    }
    for (let dz = -roHalf; dz <= roHalf; dz++) {
      world.set(pgx - roHalf, floorY + 2, pgz + dz, ROOF_DARK);
      world.set(pgx + roHalf, floorY + 2, pgz + dz, ROOF_DARK);
    }
  }
  // top cap
  world.set(pgx, pgy + 1 + 3 * 4 + 2, pgz, ROOF_DARK);

  // 4. Small shrines
  const shrineSpots = [
    [cx + 22, cz + 8],
    [cx - 24, cz + 10],
    [cx + 18, cz - 10],
  ];
  function shrine(sx, sz) {
    const g = top(world, sx, sz);
    if (g < 0) return;
    const b = g + 1;
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        world.set(sx + dx, b, sz + dz, STONEBRICK);
    for (const [px, pz] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
      world.set(sx + px, b + 1, sz + pz, WOOD);
      world.set(sx + px, b + 2, sz + pz, WOOD);
    }
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++)
        world.set(sx + dx, b + 3, sz + dz, ROOF_RED);
    // second tier
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        world.set(sx + dx, b + 4, sz + dz, ROOF_RED);
    world.set(sx, b + 5, sz, LANTERN);
  }
  for (const [sx, sz] of shrineSpots) shrine(sx, sz);

  // 5. Sakura trees
  function sakuraTree(tx, tz) {
    const g = top(world, tx, tz);
    if (g < 0) return false;
    const base = g + 1;
    const trunkH = rng.int(3, 5);
    for (let i = 0; i < trunkH; i++) world.set(tx, base + i, tz, SAKURA_WOOD);
    const clusters = rng.int(2, 3);
    for (let c = 0; c < clusters; c++) {
      const ox = rng.int(-2, 2);
      const oz = rng.int(-2, 2);
      const cy = base + trunkH - 1 + rng.int(0, 1);
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dy = -1; dy <= 1; dy++) {
            if (dx * dx + dz * dz + dy * dy <= 6) {
              const x = tx + ox + dx, y = cy + dy, z = tz + oz + dz;
              if (world.inBounds(x, y, z) && world.get(x, y, z) === AIR) {
                world.set(x, y, z, SAKURA_LEAVES);
              }
            }
          }
        }
      }
    }
    return true;
  }

  let treeCount = 0;
  while (treeCount < 17) {
    const x = cx + rng.int(-26, 26);
    const z = cz + rng.int(-15, 15);
    if (!world.inBounds(x, 0, z)) continue;
    const g = top(world, x, z);
    if (g < 0) continue;
    if (world.get(x, g, z) !== GRASS) continue;
    if (Math.abs(x - cx) < 9 && Math.abs(z - cz) < 9) continue;
    if (Math.abs(x - pgx) < 8 && Math.abs(z - pgz) < 8) continue;
    if (sakuraTree(x, z)) treeCount++;
  }

  // 6. Paths (paint pathStone on ground)
  function paintPath(x0, z0, x1, z1) {
    let x = x0, z = z0;
    const dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0);
    const sx = x0 < x1 ? 1 : -1, sz = z0 < z1 ? 1 : -1;
    let err = dx - dz;
    const pts = [];
    while (true) {
      pts.push([x, z]);
      if (x === x1 && z === z1) break;
      const e2 = 2 * err;
      if (e2 > -dz) { err -= dz; x += sx; }
      if (e2 < dx) { err += dx; z += sz; }
    }
    for (const [px, pz] of pts) {
      if (!world.inBounds(px, 0, pz)) continue;
      const g = top(world, px, pz);
      if (g >= 0 && world.get(px, g, pz) !== WATER) {
        world.set(px, g, pz, PATH_STONE);
      }
    }
  }
  // plaza to pagoda
  paintPath(cx, cz - 6, pgx, pgz + 4);
  // plaza to torii
  paintPath(cx, cz + 6, cx, cz + 9);
  // plaza to shrines
  for (const [sx, sz] of shrineSpots) paintPath(cx + 6, cz, sx - 1, sz);
  // plaza to flower field
  paintPath(cx - 6, cz, cx - 22, cz + 2);
  // plaza to pond
  paintPath(cx + 6, cz, cx + 20, cz - 2);
  // terraces south
  paintPath(cx, cz + 6, cx, cz + 16);
  paintPath(cx - 10, cz + 10, cx + 10, cz + 10);

  // 7. Stone lanterns along paths
  function lantern(lx, lz) {
    const g = top(world, lx, lz);
    if (g < 0) return;
    const b = g + 1;
    world.set(lx, b, lz, STONE);
    world.set(lx, b + 1, lz, LANTERN);
    world.set(lx, b + 2, lz, ROOF_DARK);
  }
  const lanternSpots = [
    [cx - 2, cz - 8], [cx + 2, cz - 8],
    [cx - 4, cz + 2], [cx + 4, cz + 2],
    [cx, cz + 8],
    [pgx - 3, pgz + 5], [pgx + 3, pgz + 5],
    [cx - 18, cz + 3], [cx + 18, cz - 3],
    [cx - 8, cz + 12], [cx + 8, cz + 12],
    [cx, cz - 2],
    [cx - 12, cz + 6], [cx + 12, cz + 6],
    [cx - 6, cz + 14], [cx + 6, cz + 14],
  ];
  for (const [lx, lz] of lanternSpots) lantern(lx, lz);

  // 8. Yellow flower field on west terrace
  for (let x = cx - 28; x <= cx - 16; x++) {
    for (let z = cz - 4; z <= cz + 8; z++) {
      if (!world.inBounds(x, 0, z)) continue;
      const g = top(world, x, z);
      if (g < 0) continue;
      if (world.get(x, g, z) !== GRASS && world.get(x, g, z) !== PATH_STONE) continue;
      if (rng.chance(0.65)) {
        world.set(x, g + 1, z, FLOWER_YELLOW);
      }
    }
  }

  // 9. Torii gate at plaza south entrance
  const tgx = cx, tgz = cz + 9;
  const tgg = top(world, tgx, tgz);
  const tgb = tgg + 1;
  for (let i = 0; i < 3; i++) {
    world.set(tgx - 2, tgb + i, tgz, TORII_RED);
    world.set(tgx + 2, tgb + i, tgz, TORII_RED);
  }
  for (let dx = -3; dx <= 3; dx++) {
    world.set(tgx + dx, tgb + 3, tgz, TORII_RED);
    world.set(tgx + dx, tgb + 4, tgz, TORII_RED);
  }

  // 10. Pond on east terrace
  const pdx = cx + 20, pdz = cz - 2;
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      const dist = Math.sqrt(dx * dx + dz * dz);
      const x = pdx + dx, z = pdz + dz;
      if (!world.inBounds(x, 0, z)) continue;
      // flatten to y=12
      for (let yy = 13; yy < sy; yy++) world.set(x, yy, z, AIR);
      if (dist <= 1.6) {
        world.set(x, 11, z, STONE);
        world.set(x, 12, z, WATER);
      } else if (dist <= 2.6) {
        world.set(x, 12, z, SAND);
      }
    }
  }

  // 11. Upside-down island
  const ux = cx, uz = cz, uy = 34;
  for (let dx = -15; dx <= 15; dx++) {
    for (let dz = -10; dz <= 10; dz++) {
      if ((dx / 15) ** 2 + (dz / 10) ** 2 > 1) continue;
      const edge = (dx / 15) ** 2 + (dz / 10) ** 2;
      const topH = uy + 2 + Math.round((1 - edge) * 4);
      // grass on underside
      world.set(ux + dx, uy, uz + dz, GRASS);
      for (let y = uy + 1; y <= topH; y++) world.set(ux + dx, y, uz + dz, STONE);
      // stalactites pointing down from underside? rock already; add hanging stone
      if (rng.chance(0.12)) {
        const len = rng.int(1, 3);
        for (let i = 1; i <= len; i++) {
          const yy = uy - i;
          if (yy >= 0) world.set(ux + dx, yy, uz + dz, STONE);
        }
      }
    }
  }
  // upside-down sakura trees (grow downward)
  for (let t = 0; t < 3; t++) {
    const tx = ux + rng.int(-8, 8);
    const tz = uz + rng.int(-5, 5);
    const g = uy;
    const trunkH = rng.int(3, 4);
    for (let i = 1; i <= trunkH; i++) world.set(tx, uy - i, tz, SAKURA_WOOD);
    const clusters = rng.int(2, 3);
    for (let c = 0; c < clusters; c++) {
      const ox = rng.int(-2, 2);
      const oz = rng.int(-2, 2);
      const cy = uy - trunkH;
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dy = -1; dy <= 1; dy++) {
            if (dx * dx + dz * dz + dy * dy <= 6) {
              const x = tx + ox + dx, y = cy + dy, z = tz + oz + dz;
              if (world.inBounds(x, y, z) && world.get(x, y, z) === AIR) {
                world.set(x, y, z, SAKURA_LEAVES);
              }
            }
          }
        }
      }
    }
  }
  // small shrine on underside (hanging)
  const usx = ux + 6, usz = uz - 4;
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++)
      world.set(usx + dx, uy - 1, usz + dz, STONEBRICK);
  for (const [px, pz] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
    world.set(usx + px, uy - 2, usz + pz, WOOD);
    world.set(usx + px, uy - 3, usz + pz, WOOD);
  }
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++)
      world.set(usx + dx, uy - 4, usz + dz, ROOF_RED);

  // 12. Distant islands
  const distant = [];
  const edgeSpots = [
    [8, 8], [sx - 9, 10], [10, sz - 9], [sx - 10, sz - 10],
    [sx / 2, 6], [6, sz / 2], [sx - 6, sz / 2 + 10],
  ];
  for (let i = 0; i < 6; i++) {
    const [ex, ez] = edgeSpots[i];
    const ix = Math.round(ex), iz = Math.round(ez);
    const iy = rng.int(10, 20);
    const r = rng.int(2, 3);
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (dx * dx + dz * dz > r * r + 1) continue;
        world.set(ix + dx, iy, iz + dz, GRASS);
        world.set(ix + dx, iy - 1, iz + dz, STONE);
        world.set(ix + dx, iy - 2, iz + dz, STONE);
      }
    }
    // one tree
    const tx = ix, tz = iz;
    const base = iy + 1;
    const th = rng.int(2, 4);
    for (let j = 0; j < th; j++) world.set(tx, base + j, tz, SAKURA_WOOD);
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dy = -1; dy <= 1; dy++)
          if (dx * dx + dz * dz + dy * dy <= 5) {
            const x = tx + dx, y = base + th - 1 + dy, z = tz + dz;
            if (world.inBounds(x, y, z) && world.get(x, y, z) === AIR) world.set(x, y, z, SAKURA_LEAVES);
          }
    distant.push({ x: ix, y: iy, z: iz });
  }

  // helper to place petal in air
  function placePetal(x, y, z) {
    if (!world.inBounds(x, y, z)) return;
    let yy = y;
    // find air
    while (yy < sy && world.get(x, yy, z) !== AIR) yy++;
    if (yy >= sy) return;
    world.set(x, yy, z, PETAL_GLOW);
    petals.push({ x, y: yy, z });
  }

  // 13. Petals (9)
  // pagoda top tier
  placePetal(pgx, pgy + 1 + 3 * 4 + 3, pgz);
  // shrine roof (first shrine)
  const [sx0, sz0] = shrineSpots[0];
  placePetal(sx0, top(world, sx0, sz0) + 1 + 4, sz0);
  // flower field centre
  placePetal(cx - 22, top(world, cx - 22, cz + 2) + 1, cz + 2);
  // pond edge
  placePetal(pdx + 3, 13, pdz);
  // torii top
  placePetal(tgx, tgb + 5, tgz);
  // upside-down island
  placePetal(ux, uy - 1, uz);
  // high tree canopy: pick a spot on main island
  placePetal(cx + 6, 22, cz - 6);
  // plaza fountain rim
  placePetal(cx + 2, 15, cz);
  // distant island
  if (distant.length) {
    const d0 = distant[0];
    placePetal(d0.x, d0.y + 4, d0.z);
  }

  // ensure exactly 9
  // (if any failed, fill extras)
  let extra = 0;
  while (petals.length < 9 && extra < 50) {
    extra++;
    const x = cx + rng.int(-20, 20);
    const z = cz + rng.int(-10, 10);
    const g = top(world, x, z);
    if (g < 0) continue;
    placePetal(x, g + 2, z);
    if (petals.length >= 9) break;
  }

  return { petals };
}

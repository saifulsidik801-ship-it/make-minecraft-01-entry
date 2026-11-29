import { AIR, GRASS, DIRT, STONE, WOOD, PLANK, ROOF, BRICK, FLOWER, SAKURA, LOG, WATER, TATAMI, TABLE, LANTERN, SHELF, CUSHION, STATUE, FOUNTAIN, WORLD } from './config.js';

export function generateWorld(world, random) {
  const W = world.W, H = world.H, D = world.D;
  const cx = Math.floor(W / 2), cz = Math.floor(D / 2);

  function set(x, y, z, id) { world.set(x, y, z, id); }
  function box(x0, y0, z0, x1, y1, z1, id) {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) set(x, y, z, id);
  }
  function pillar(x, z, y0, y1, id) { for (let y = y0; y <= y1; y++) set(x, y, z, id); }

  // terrain columns
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const dx = x - cx, dz = z - cz;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 29) continue;
      let h;
      if (dist < 9) h = 14;
      else if (dist < 17) h = 12;
      else if (dist < 24) h = 10;
      else h = 8;
      // small noise on outer ring
      if (dist > 20) h += Math.floor((random() - 0.5) * 2);
      h = Math.max(4, Math.min(H - 4, h));
      for (let y = 0; y <= h; y++) {
        if (y === h) set(x, y, z, GRASS);
        else if (y > h - 4) set(x, y, z, DIRT);
        else set(x, y, z, STONE);
      }
      set(x, 0, z, STONE);
    }
  }

  // small floating islands
  const islands = [[8, 18, 8], [62, 20, 10], [10, 22, 60], [60, 19, 58]];
  for (const [ix, iy, iz] of islands) {
    for (let dx = -3; dx <= 3; dx++)
      for (let dz = -3; dz <= 3; dz++) {
        if (dx * dx + dz * dz > 10) continue;
        set(ix + dx, iy, iz + dz, GRASS);
        set(ix + dx, iy - 1, iz + dz, DIRT);
        set(ix + dx, iy - 2, iz + dz, STONE);
      }
    // tree
    for (let y = 0; y < 4; y++) set(ix, iy + 1 + y, iz, LOG);
    for (let dx = -2; dx <= 2; dx++) for (let dy = 0; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++)
      if (dx * dx + dz * dz + dy * dy < 8) set(ix + dx, iy + 5 + dy, iz + dz, SAKURA);
  }

  // yellow flower field on left terrace
  for (let x = cx - 26; x <= cx - 16; x++)
    for (let z = cz - 6; z <= cz + 6; z++) {
      if (world.get(x, 10, z) === GRASS || world.get(x, 10, z) === AIR) {
        set(x, 11, z, FLOWER);
      }
    }
  // ensure ground under flowers
  for (let x = cx - 26; x <= cx - 16; x++)
    for (let z = cz - 6; z <= cz + 6; z++) {
      if (world.get(x, 10, z) === AIR) set(x, 10, z, GRASS);
    }

  // stone paths (brick) on central terrace
  for (let z = cz - 12; z <= cz + 12; z++) set(cx, 14, z, BRICK);
  for (let x = cx - 12; x <= cx + 12; x++) set(x, 14, cz, BRICK);
  // path to left/right shrines
  for (let x = cx - 20; x <= cx - 8; x++) set(x, 12, cz + 4, BRICK);
  for (let x = cx + 8; x <= cx + 20; x++) set(x, 12, cz + 4, BRICK);

  // central pagoda
  const px = cx, pz = cz;
  // base platform
  box(px - 6, 14, pz - 6, px + 6, 14, pz + 6, BRICK);
  // floor interior tatami
  box(px - 4, 14, pz - 4, px + 4, 14, pz + 4, TATAMI);
  // walls: wood pillars + plank
  for (let y = 15; y <= 17; y++) {
    for (let x = px - 5; x <= px + 5; x++) { set(x, y, pz - 5, PLANK); set(x, y, pz + 5, PLANK); }
    for (let z = pz - 5; z <= pz + 5; z++) { set(px - 5, y, z, PLANK); set(px + 5, y, z, PLANK); }
  }
  // door opening south
  for (let y = 15; y <= 16; y++) { set(px - 1, y, pz + 5, AIR); set(px, y, pz + 5, AIR); set(px + 1, y, pz + 5, AIR); }
  // roof eaves tier0
  box(px - 7, 18, pz - 7, px + 7, 18, pz + 7, ROOF);
  // tier1
  box(px - 3, 19, pz - 3, px + 3, 19, pz + 3, PLANK);
  for (let y = 20; y <= 21; y++) {
    for (let x = px - 3; x <= px + 3; x++) { set(x, y, pz - 3, PLANK); set(x, y, pz + 3, PLANK); }
    for (let z = pz - 3; z <= pz + 3; z++) { set(px - 3, y, z, PLANK); set(px + 3, y, z, PLANK); }
  }
  box(px - 4, 22, pz - 4, px + 4, 22, pz + 4, ROOF);
  // tier2
  box(px - 2, 23, pz - 2, px + 2, 23, pz + 2, PLANK);
  for (let y = 24; y <= 25; y++) {
    for (let x = px - 2; x <= px + 2; x++) { set(x, y, pz - 2, PLANK); set(x, y, pz + 2, PLANK); }
    for (let z = pz - 2; z <= pz + 2; z++) { set(px - 2, y, z, PLANK); set(px + 2, y, z, PLANK); }
  }
  box(px - 3, 26, pz - 3, px + 3, 26, pz + 3, ROOF);
  // spire
  pillar(px, pz, 27, 30, WOOD);
  set(px, 31, pz, ROOF);

  // furniture in pagoda
  set(px, 15, pz, TABLE);
  set(px - 1, 15, pz - 1, CUSHION);
  set(px + 1, 15, pz - 1, CUSHION);
  set(px - 1, 15, pz + 1, CUSHION);
  set(px + 1, 15, pz + 1, CUSHION);
  set(px - 4, 15, pz - 4, LANTERN);
  set(px + 4, 15, pz - 4, LANTERN);
  set(px - 4, 15, pz + 4, LANTERN);
  set(px + 4, 15, pz + 4, LANTERN);
  set(px - 4, 16, pz, SHELF);
  set(px + 4, 16, pz, SHELF);

  // shrines
  function shrine(sx, sz) {
    box(sx - 3, 12, sz - 3, sx + 3, 12, sz + 3, BRICK);
    box(sx - 2, 12, sz - 2, sx + 2, 12, sz + 2, TATAMI);
    for (let y = 13; y <= 14; y++) {
      for (let x = sx - 3; x <= sx + 3; x++) { set(x, y, sz - 3, PLANK); set(x, y, sz + 3, PLANK); }
      for (let z = sz - 3; z <= sz + 3; z++) { set(sx - 3, y, z, PLANK); set(sx + 3, y, z, PLANK); }
    }
    // door
    set(sx, 13, sz + 3, AIR); set(sx, 14, sz + 3, AIR);
    box(sx - 4, 15, sz - 4, sx + 4, 15, sz + 4, ROOF);
    // furniture
    set(sx, 13, sz, TABLE);
    set(sx - 1, 13, sz + 1, CUSHION);
    set(sx + 1, 13, sz + 1, CUSHION);
    set(sx - 2, 13, sz - 2, LANTERN);
    set(sx + 2, 13, sz - 2, LANTERN);
  }
  shrine(cx - 18, cz + 4);
  shrine(cx + 18, cz + 4);

  // fountain + statue in plaza (in front of pagoda)
  const fx = px, fz = pz - 10;
  // basin
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    if (Math.abs(dx) === 2 || Math.abs(dz) === 2) set(fx + dx, 14, fz + dz, FOUNTAIN);
    else { set(fx + dx, 13, fz + dz, FOUNTAIN); set(fx + dx, 14, fz + dz, WATER); }
  }
  // statue
  pillar(fx, fz, 15, 17, STATUE);
  set(fx, 18, fz, STATUE);
  set(fx - 1, 17, fz, STATUE);
  set(fx + 1, 17, fz, STATUE);

  // lanterns along paths
  const lanternSpots = [
    [cx - 4, cz], [cx + 4, cz], [cx, cz - 4], [cx, cz + 4],
    [cx - 12, cz + 4], [cx + 12, cz + 4], [cx - 18, cz], [cx + 18, cz],
  ];
  for (const [lx, lz] of lanternSpots) {
    set(lx, 15, lz, LANTERN);
    if (world.get(lx, 14, lz) !== AIR) {} else set(lx, 14, lz, BRICK);
  }

  // sakura trees scattered
  const treeSpots = [];
  for (let i = 0; i < 32; i++) {
    const tx = 6 + Math.floor(random() * (W - 12));
    const tz = 6 + Math.floor(random() * (D - 12));
    const ty = world.get(tx, 0, tz) ? null : null;
    // find ground height
    let ground = -1;
    for (let y = H - 1; y >= 0; y--) if (world.solid(tx, y, tz)) { ground = y; break; }
    if (ground < 6 || ground > 16) continue;
    if (Math.sqrt((tx - cx) ** 2 + (tz - cz) ** 2) < 7) continue;
    treeSpots.push([tx, ground, tz]);
  }
  for (const [tx, gy, tz] of treeSpots) {
    const h = 3 + Math.floor(random() * 2);
    for (let y = 1; y <= h; y++) set(tx, gy + y, tz, LOG);
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = 0; dy <= 2; dy++)
        for (let dz = -2; dz <= 2; dz++)
          if (dx * dx + dz * dz + dy * dy <= 6) {
            const b = world.get(tx + dx, gy + h + dy, tz + dz);
            if (b === AIR) set(tx + dx, gy + h + dy, tz + dz, SAKURA);
          }
  }

  // extra stone cliffs: thicken vertical drops already from terrain steps
}
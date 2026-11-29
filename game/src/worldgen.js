import { AIR, BLOCK, defOf, idOf } from './blocks.js';
import { World } from './world.js';
import { createRandom } from './random.js';
import { CLOUD_SEA_Y } from './config.js';

const CX = 0;
const CZ = -2;
const RX = 44;
const RZ = 34;
const SPAWN_Z = 31;
const PLATEAU = 34;
const COURT = 35;

function grain(x, z, salt = 0) {
  let h = Math.imul((x | 0) * 374761393 + (z | 0) * 668265263 + (salt | 0) * 1274126177, 0x94d049bb);
  h = (h ^ (h >>> 15)) >>> 0;
  return h / 4294967296;
}

function oval(x, z, cx, cz, rx, rz) {
  return Math.pow((x - cx) / rx, 2) + Math.pow((z - cz) / rz, 2);
}

function pathHeight(z) {
  // stair from plaza down to the south rim
  return PLATEAU - Math.round((z - 12) * 9 / 20);
}

function pathColumn(x, z) {
  return Math.abs(x) <= 2 && z >= 12 && z <= 32;
}

function reserved(x, z) {
  if (pathColumn(x, z)) return true;
  if (Math.abs(x) <= 12 && z >= -4 && z <= 13) return true;
  if (Math.abs(x) <= 10 && z >= -16 && z <= -3) return true;
  if (x >= -34 && x <= -18 && z >= 8 && z <= 24) return true;
  if (Math.abs(x + 26) <= 5 && Math.abs(z + 2) <= 5) return true;
  if (Math.abs(x - 24) <= 5 && Math.abs(z + 2) <= 5) return true;
  if (Math.abs(x - 15) <= 6 && Math.abs(z - 22) <= 6) return true;
  if (Math.abs(x + 31) <= 6 && Math.abs(z - 16) <= 6) return true;
  if (Math.abs(x) <= 7 && z >= 12 && z <= 17) return true;
  return false;
}

function baseHeight(x, z) {
  let h;
  if (Math.abs(x) <= 12 && z >= -4 && z <= 13) h = PLATEAU;
  else if (Math.abs(x) <= 10 && z >= -16 && z <= -3) h = COURT;
  else if (x >= -34 && x <= -18 && z >= 8 && z <= 24) h = 27;
  else if ((Math.abs(x + 26) <= 5 && Math.abs(z + 2) <= 5) || (Math.abs(x - 24) <= 5 && Math.abs(z + 2) <= 5)) h = 30;
  else if (Math.abs(x - 15) <= 6 && Math.abs(z - 22) <= 6) h = 31;
  else if (Math.abs(x + 31) <= 6 && Math.abs(z - 16) <= 6) h = 26;
  else {
    const r = oval(x, z, CX, CZ, RX, RZ);
    h = 34.8 - r * 18;
    if (z < -16) {
      const t = Math.min(1, (-16 - z) / 18);
      h += t * 6;
    }
  }
  if (pathColumn(x, z)) h = pathHeight(z);
  return Math.round(h);
}

function topId(x, z, r) {
  if (r > 0.9 && grain(x, z, 7) > 0.4) return idOf('cliff');
  const g = grain(x, z, 1);
  if (g < 0.15) return idOf('moss');
  if (g < 0.35) return idOf('dirt');
  return idOf('grass');
}

function fillIsland(world, rnd) {
  for (let x = -RX; x <= RX; x++) {
    for (let z = -RZ; z <= RZ; z++) {
      const r = oval(x, z, CX, CZ, RX, RZ);
      if (r > 1) continue;
      let h;
      if (pathColumn(x, z)) h = pathHeight(z);
      else h = baseHeight(x, z);
      const depth = 9 + Math.floor(grain(x, z, 2) * 5);
      const bottom = Math.max(CLOUD_SEA_Y + 8, h - depth);
      for (let y = bottom; y <= h; y++) {
        let id;
        if (y === h) {
          id = pathColumn(x, z) ? idOf('path') : topId(x, z, r);
        } else if (y >= h - 2) {
          id = idOf('dirt');
        } else if (y === bottom) {
          id = idOf('cliff');
        } else {
          id = grain(x, y, z + 3) > 0.5 ? idOf('cliff') : idOf('stone');
        }
        world.set(x, y, z, id, 1);
      }
      if (r > 0.82 && grain(x, z, 9) > 0.6) {
        const yy = h - 1 - Math.floor(grain(x, z, 10) * 2);
        if (yy > bottom && world.get(x, yy, z) === AIR) world.set(x, yy, z, idOf('moss'), -1);
      }
    }
  }
}

function carveUnderShelf(world) {
  for (let x = -14; x <= 14; x++) {
    for (let z = 11; z <= 32; z++) {
      for (let y = 8; y <= 17; y++) world.set(x, y, z, AIR, 1);
      // Pink blossom ceiling, not bare grey cliff: the underside is a
      // sakura grotto roof (blossom / leaves / gold glints). Only the
      // downward cap face is ever seen, from inside the shelf.
      const cr = grain(x, z, 11);
      world.set(x, 18, z, cr < 0.2 ? idOf('blossom') : cr < 0.27 ? idOf('gold') : idOf('sakuraleaves'), -1);
    }
  }
  for (let y = 8; y <= 18; y++) {
    for (let z = 11; z <= 32; z++) {
      // East/west walls read as a lit hall (plaster + vermillion
      // pillars) where they are buried in the island (z <= 30); the
      // rim courses stay stone so the outer cliff face is unchanged.
      const side = z <= 30 ? (z % 7 === 0 ? idOf('vermillion') : idOf('plaster')) : idOf('stone');
      world.set(-15, y, z, side, 1);
      world.set(15, y, z, side, 1);
    }
    for (let x = -14; x <= 14; x++) {
      world.set(x, y, 10, idOf('stone'), 1);
      world.set(x, y, 33, idOf('stone'), 1);
    }
  }
  // Dense hanging lantern garden under the pink ceiling: lanterns,
  // leaf chains, blossom clusters and gold glints, so the flipped
  // view is a lit grotto, never bare stone. Keep a clear pocket
  // around the staged flip player (4,24) and the camera sightline
  // (x 2..6, z 20..26) so the player and the crystal stay visible.
  for (let x = -13; x <= 13; x += 2) {
    for (let z = 12; z <= 31; z += 2) {
      if (x >= 2 && x <= 6 && z >= 20 && z <= 26) continue;
      const g = grain(x, z, 5);
      if (g < 0.3) {
        world.set(x, 17, z, idOf('lantern'), -1);
        world.set(x, 16, z, idOf('sakuraleaves'), -1);
      } else if (g < 0.62) {
        world.set(x, 17, z, idOf('sakuraleaves'), -1);
        world.set(x, 16, z, idOf('sakuraleaves'), -1);
        if (grain(x, z, 6) > 0.5) world.set(x, 15, z, idOf('blossom'), -1);
      } else if (g < 0.82) {
        world.set(x, 17, z, idOf('blossom'), -1);
        world.set(x, 16, z, idOf('sakuraleaves'), -1);
      } else {
        world.set(x, 17, z, idOf('gold'), -1);
        world.set(x, 16, z, idOf('blossom'), -1);
      }
    }
  }
  // Lanterns along the south wall's inner face (z=32) light the stone.
  for (let x = -12; x <= 12; x += 3) {
    if (x >= 2 && x <= 6) continue;
    world.set(x, 17, 32, idOf('lantern'), -1);
    world.set(x, 16, 32, idOf('sakuraleaves'), -1);
  }
  // Blossom hedge across the whole south wall face (y10-17, z=32):
  // the far wall reads as dense pink, not bare stone, in the flipped
  // frame's top band. Varied blossom / leaves / lanterns so it is a
  // hedge, not a flat slab. (Inside the shelf only — the stone wall
  // behind it is untouched, so the island's outer cliff face does not
  // change.)
  for (let x = -14; x <= 14; x++) {
    for (let y = 10; y <= 17; y++) {
      const g = grain(x, y, 21);
      world.set(x, y, 32, g < 0.55 ? idOf('blossom') : g < 0.8 ? idOf('sakuraleaves') : idOf('lantern'), -1);
    }
  }
}

function pave(world) {
  for (let x = -14; x <= 14; x++) {
    for (let z = -6; z <= 15; z++) {
      if (oval(x, z, 0, 5, 14, 10) <= 1) {
        const y = PLATEAU;
        world.set(x, y, z, idOf('path'), 1);
        for (let yy = y + 1; yy <= y + 6; yy++) world.set(x, yy, z, AIR, 1);
      }
    }
  }
  for (let z = 12; z <= 32; z++) {
    for (let x = -2; x <= 2; x++) {
      const y = pathHeight(z);
      world.set(x, y, z, idOf('path'), 1);
      for (let yy = y + 1; yy <= y + 4; yy++) world.set(x, yy, z, AIR, 1);
    }
    for (const x of [-3, 3]) {
      const y = pathHeight(z);
      world.set(x, y, z, idOf('statue'), 1);
    }
  }
  for (let z = -3; z <= -1; z++) {
    for (let x = -2; x <= 2; x++) {
      const y = COURT - (z + 3);
      world.set(x, y, z, idOf('path'), 1);
      for (let yy = y + 1; yy <= y + 4; yy++) world.set(x, yy, z, AIR, 1);
    }
  }
}

function paveRoute(world, ax, az, bx, bz) {
  const steps = Math.max(1, Math.max(Math.abs(bx - ax), Math.abs(bz - az)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(ax + (bx - ax) * t);
    const z = Math.round(az + (bz - az) * t);
    for (let w = -1; w <= 1; w++) {
      let px, pz;
      if (Math.abs(bx - ax) >= Math.abs(bz - az)) {
        px = x;
        pz = z + w;
      } else {
        px = x + w;
        pz = z;
      }
      const ground = baseHeight(px, pz);
      world.set(px, ground, pz, idOf('path'), 1);
      for (let yy = ground + 1; yy <= ground + 3; yy++) world.set(px, yy, pz, AIR, 1);
    }
  }
}

function trails(world, rnd) {
  const routes = [
    [0, 0, -26, -2],
    [0, 0, 24, -2],
    [0, 0, 15, 22],
    [-26, -2, -31, 16],
    [24, -2, 15, 22],
    [0, 0, 0, 12],
    [-26, -2, -14, 10],
    [24, -2, 14, 10],
    [0, 12, -6, 21],
    [0, 12, 6, 26],
  ];
  for (const r of routes) paveRoute(world, r[0], r[1], r[2], r[3]);
}

function lantern(world, x, ground, z) {
  world.set(x, ground, z, idOf('statue'), 1);
  world.set(x, ground + 1, z, idOf('statue'), 1);
  world.set(x, ground + 2, z, idOf('lantern'), 1);
  world.set(x, ground + 3, z, idOf('ridge'), 1);
  world.set(x, ground + 4, z, idOf('ridge'), 1);
}

function roof(world, cx, y, half, zc, isTop) {
  for (let dx = -half - 1; dx <= half + 1; dx++) {
    for (let dz = -half - 1; dz <= half + 1; dz++) {
      world.set(cx + dx, y, zc + dz, idOf('roof'), 1);
    }
  }
  for (const [dx, dz] of [[-half - 1, -half - 1], [half + 1, -half - 1], [-half - 1, half + 1], [half + 1, half + 1]]) {
    world.set(cx + dx, y + 1, zc + dz, idOf('gold'), 1);
    world.set(cx + dx, y, zc + dz, idOf('ridge'), 1);
  }
  if (isTop) {
    world.set(cx, y + 1, zc, idOf('gold'), 1);
  }
}

function tierOpening(dx, dz, k, half, height) {
  const onSouth = dz === half;
  const onNorth = dz === -half;
  const onEast = dx === half;
  const onWest = dx === -half;
  if (onSouth && k === 0 && Math.abs(dx) <= 1) return true;
  if ((onEast || onWest) && k === 1 && Math.abs(dz) <= 1 && dz !== 0) return true;
  if (onNorth && k === 1 && Math.abs(dx) <= 1 && dx !== 0) return true;
  if (onSouth && k === 2 && Math.abs(dx) === half - 1) return true;
  return false;
}

function tatamiFloor(world, cx, floorY, cz, half) {
  for (let dx = -half + 1; dx <= half - 1; dx++) {
    for (let dz = -half + 1; dz <= half - 1; dz++) {
      world.set(cx + dx, floorY, cz + dz, idOf('tatami'), 1);
    }
  }
  for (let dx = -half; dx <= half; dx++) {
    world.set(cx + dx, floorY, cz - half, idOf('darkwood'), 1);
    world.set(cx + dx, floorY, cz + half, idOf('darkwood'), 1);
  }
  for (let dz = -half + 1; dz <= half - 1; dz++) {
    world.set(cx - half, floorY, cz + dz, idOf('darkwood'), 1);
    world.set(cx + half, floorY, cz + dz, idOf('darkwood'), 1);
  }
}

function furnishHall(world, cx, floorY, cz, half) {
  tatamiFloor(world, cx, floorY, cz, half);
  for (let k = 1; k <= 5; k++) {
    for (let dx = -half + 1; dx <= half - 1; dx++) {
      for (let dz = -half + 1; dz <= half - 1; dz++) {
        world.set(cx + dx, floorY + k, cz + dz, AIR, 1);
      }
    }
  }
  const tx = cx, tz = cz;
  world.set(tx, floorY + 1, tz, idOf('darkwood'), 1);
  world.set(tx, floorY + 2, tz, idOf('gold'), 1);
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    world.set(cx + dx, floorY + 1, cz + dz, idOf('vermillion'), 1);
  }
  world.set(cx, floorY + 1, cz - half + 1, idOf('darkwood'), 1);
  world.set(cx - 1, floorY + 2, cz - half + 1, idOf('shoji'), 1);
  world.set(cx + 1, floorY + 2, cz - half + 1, idOf('shoji'), 1);
  world.set(cx, floorY + 2, cz - half + 2, idOf('blossom'), 1);
  world.set(cx - half + 1, floorY + 1, cz - 1, idOf('darkwood'), 1);
  world.set(cx - half + 1, floorY + 2, cz - 1, idOf('gold'), 1);
  world.set(cx - half + 1, floorY + 1, cz, idOf('statue'), 1);
  for (let dx = 0; dx < 2; dx++) world.set(cx + half - 2, floorY + 1, cz + dx, idOf('futon'), 1);
  for (const [dx, dz] of [[-half + 1, -half + 1], [half - 1, -half + 1], [-half + 1, half - 1], [half - 1, half - 1]]) {
    world.set(cx + dx, floorY + 3, cz + dz, idOf('lantern'), -1);
  }
  if (half >= 5) {
    world.set(cx + half - 2, floorY + 1, cz - half + 2, idOf('shoji'), 1);
    world.set(cx + half - 2, floorY + 2, cz - half + 2, idOf('shoji'), 1);
  }
}

function pagodaTier(world, cx, floorY, cz, half, height) {
  for (let k = 0; k < height; k++) {
    for (let dx = -half; dx <= half; dx++) {
      for (let dz = -half; dz <= half; dz++) {
        const onPerim = (Math.abs(dx) === half || Math.abs(dz) === half);
        if (!onPerim) continue;
        if (tierOpening(dx, dz, k, half, height)) {
          world.set(cx + dx, floorY + k, cz + dz, AIR, 1);
          continue;
        }
        let id = idOf('plaster');
        if (Math.abs(dx) === half && Math.abs(dz) === half) id = idOf('vermillion');
        if (k === 0 || k === height - 1) id = idOf('darkwood');
        if (k === 1 && ((dx + dz + half * 2) % 3 === 0)) id = idOf('gold');
        world.set(cx + dx, floorY + k, cz + dz, id, 1);
      }
    }
  }
  for (let dx = -half; dx <= half; dx++) {
    world.set(cx + dx, floorY + height, cz - half, idOf('darkwood'), 1);
    world.set(cx + dx, floorY + height, cz + half, idOf('darkwood'), 1);
  }
  for (let dz = -half + 1; dz <= half - 1; dz++) {
    world.set(cx - half, floorY + height, cz + dz, idOf('darkwood'), 1);
    world.set(cx + half, floorY + height, cz + dz, idOf('darkwood'), 1);
  }
  // interior air
  for (let k = 0; k <= height; k++) {
    for (let dx = -half + 1; dx <= half - 1; dx++) {
      for (let dz = -half + 1; dz <= half - 1; dz++) {
        world.set(cx + dx, floorY + k, cz + dz, AIR, 1);
      }
    }
  }
  furnishHall(world, cx, floorY, cz, half);
}

function pagoda(world, cx, floorY, cz, tiers, half0) {
  const plinthH = 2;
  for (let k = 0; k < plinthH; k++) {
    for (let dx = -half0 - 1; dx <= half0 + 1; dx++) {
      for (let dz = -half0 - 1; dz <= half0 + 1; dz++) {
        world.set(cx + dx, floorY - plinthH + k, cz + dz, idOf('statue'), 1);
      }
    }
  }
  for (let dx = -half0 - 2; dx <= half0 + 2; dx++) {
    for (let dz = -half0 - 2; dz <= half0 + 2; dz++) {
      if (world.get(cx + dx, floorY - plinthH, cz + dz) === AIR) {
        world.set(cx + dx, floorY - plinthH, cz + dz, idOf('path'), 1);
      }
    }
  }
  let y = floorY;
  let half = half0;
  for (let t = 0; t < tiers; t++) {
    const height = 4;
    pagodaTier(world, cx, y, cz, half, height);
    const isTop = (t === tiers - 1);
    roof(world, cx, y + height, half, cz, isTop);
    if (isTop) {
      world.set(cx, y + height + 1, cz, idOf('gold'), 1);
      world.set(cx, y + height + 2, cz, idOf('gold'), 1);
      world.set(cx, y + height + 3, cz, idOf('ridge'), 1);
    }
    y += height + 3;
    half = Math.max(2, half - 1);
  }
}

function shrine(world, cx, floorY, cz, tiers, half) {
  pagoda(world, cx, floorY, cz, tiers, half);
  for (const sx of [-3, 3]) lantern(world, cx + sx, floorY, cz + half + 2);
  for (const sx of [-2, 2]) {
    world.set(cx + sx, floorY + 1, cz + half + 1, idOf('darkwood'), 1);
    world.set(cx + sx, floorY + 2, cz + half + 1, idOf('blossom'), 1);
  }
}

function torii(world, cx, ground, cz) {
  for (let y = 0; y < 6; y++) {
    world.set(cx - 3, ground + y, cz, idOf('vermillion'), 1);
    world.set(cx + 3, ground + y, cz, idOf('vermillion'), 1);
  }
  world.set(cx - 3, ground + 5, cz, idOf('gold'), 1);
  world.set(cx + 3, ground + 5, cz, idOf('gold'), 1);
  for (let x = -4; x <= 4; x++) world.set(cx + x, ground + 4, cz, idOf('vermillion'), 1);
  for (let x = -4; x <= 4; x++) world.set(cx + x, ground + 6, cz, idOf('darkwood'), 1);
  for (let x = -4; x <= 4; x++) world.set(cx + x, ground + 7, cz, idOf('ridge'), 1);
  world.set(cx, ground + 6, cz, idOf('gold'), 1);
}

function gateHouse(world, cx, ground, cz) {
  for (let y = 0; y < 4; y++) {
    world.set(cx - 2, ground + y, cz, idOf('vermillion'), 1);
    world.set(cx + 2, ground + y, cz, idOf('vermillion'), 1);
  }
  for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) world.set(cx + x, ground + 4, cz + z, idOf('roof'), 1);
  for (let x = -3; x <= 3; x++) world.set(cx + x, ground + 5, cz, idOf('ridge'), 1);
  world.set(cx, ground + 4, cz, idOf('gold'), 1);
  world.set(cx - 4, ground + 1, cz, idOf('darkwood'), 1);
  world.set(cx - 4, ground + 2, cz, idOf('blossom'), 1);
  world.set(cx + 4, ground + 1, cz, idOf('shoji'), 1);
}

function fountain(world, cx, ground, cz) {
  const R = 4;
  for (let dx = -R; dx <= R; dx++) {
    for (let dz = -R; dz <= R; dz++) {
      if (dx * dx + dz * dz <= R * R) {
        if (dx * dx + dz * dz >= (R - 1) * (R - 1)) {
          world.set(cx + dx, ground, cz + dz, idOf('statue'), 1);
        } else {
          world.set(cx + dx, ground - 1, cz + dz, idOf('stone'), 1);
          world.set(cx + dx, ground, cz + dz, idOf('water'), 1);
          for (let yy = ground + 1; yy <= ground + 4; yy++) world.set(cx + dx, yy, cz + dz, AIR, 1);
        }
      }
    }
  }
  world.set(cx, ground + 1, cz, idOf('statue'), 1);
  world.set(cx, ground + 2, cz, idOf('statue'), 1);
  world.set(cx, ground + 3, cz, idOf('gold'), 1);
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) world.set(cx + dx, ground + 1, cz + dz, idOf('vermillion'), 1);
  world.set(cx, ground + 4, cz, idOf('water'), 1);
  world.set(cx, ground + 5, cz, idOf('water'), 1);
}

function bellTower(world, cx, ground, cz) {
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    for (let y = 0; y < 4; y++) world.set(cx + dx, ground + y, cz + dz, idOf('darkwood'), 1);
  }
  world.set(cx, ground, cz, idOf('darkwood'), 1);
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) world.set(cx + x, ground + 4, cz + z, idOf('roof'), 1);
  for (let x = -2; x <= 2; x++) world.set(cx + x, ground + 5, cz, idOf('ridge'), 1);
  for (let y = 1; y <= 3; y++) world.set(cx, ground + y + 2, cz, idOf('gold'), 1);
}

function clearHallOvergrowth(world, cx, floorY, cz, half) {
  for (let dx = -half + 1; dx <= half - 1; dx++) {
    for (let dz = -half + 1; dz <= half - 1; dz++) {
      for (let k = 1; k <= 6; k++) {
        if (world.get(cx + dx, floorY + k, cz + dz) === idOf('sakuraleaves')) {
          world.set(cx + dx, floorY + k, cz + dz, AIR, 1);
        }
      }
    }
  }
}

function blob(world, cx, cy, cz, rx, ry, rz) {
  for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let z = Math.floor(cz - rz - 1); z <= Math.ceil(cz + rz + 1); z++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        const dz = (z - cz) / rz;
        const d = dx * dx + dy * dy + dz * dz;
        if (d > 1) continue;
        if (grain(x, y, z + 100) > 0.85 && d > 0.6) continue;
        if (world.get(x, y, z) !== AIR) continue;
        const inner = dx * dx + dy * dy + dz * dz < 0.58 * 0.58;
        world.set(x, y, z, inner ? idOf('blossom') : idOf('sakuraleaves'), 1);
      }
    }
  }
}

function sakura(world, x, z, scale = 1, rnd) {
  const ground = baseHeight(x, z);
  const h = Math.round((4 + rnd.range(0, 3.5)) * scale);
  for (let y = 0; y < h; y++) world.set(x, ground + y, z, idOf('sakurawood'), 1);
  for (const side of [-1, 1]) {
    const by = ground + Math.floor(h * 0.6);
    world.set(x + side, by, z, idOf('sakurawood'), 1);
    world.set(x + side * 2, by + 1, z, idOf('sakurawood'), 1);
  }
  const cy = ground + h;
  for (let i = 0; i < 5; i++) {
    const bx = x + Math.round(rnd.range(-1.5, 1.5) * scale);
    const bz = z + Math.round(rnd.range(-1.5, 1.5) * scale);
    const by = cy + Math.round(rnd.range(-1, 1) * scale);
    blob(world, bx, by, bz, 2.2 * scale, 1.6 * scale, 2.2 * scale);
  }
  for (let i = 0; i < 6; i++) {
    const px = x + Math.floor(rnd.range(-3, 4));
    const pz = z + Math.floor(rnd.range(-3, 4));
    const py = baseHeight(px, pz);
    if (world.get(px, py, pz) === idOf('grass')) {
      world.set(px, py, pz, rnd.chance(0.5) ? idOf('blossom') : idOf('grass'), 1);
    }
  }
  for (let i = 0; i < 3; i++) {
    const hx = x + Math.floor(rnd.range(-2, 3));
    const hz = z + Math.floor(rnd.range(-2, 3));
    const hy = ground + h - 1 - Math.floor(rnd.range(0, 3));
    if (world.get(hx, hy, hz) === AIR) world.set(hx, hy, hz, idOf('sakuraleaves'), -1);
  }
}

function grove(world, rnd) {
  const trees = [];
  let attempts = 0;
  while (trees.length < 44 && attempts < 320) {
    attempts++;
    const x = Math.floor(rnd.range(-40, 41));
    const z = Math.floor(rnd.range(-30, 28));
    if (reserved(x, z)) continue;
    if (baseHeight(x, z) < 20) continue;
    const g = baseHeight(x, z);
    if (world.get(x, g, z) !== idOf('grass')) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5.6)) continue;
    trees.push({ x, z });
    sakura(world, x, z, 1, rnd);
  }
  const giants = [[-12, -16], [12, -16], [-14, -10], [14, -10], [-16, -4], [16, -4], [-4, 14], [4, 14], [-6, 20], [6, 20], [-8, 26], [8, 26]];
  for (const [x, z] of giants) {
    sakura(world, x, z, 1.6, rnd);
  }
}

function rapeseed(world) {
  for (let x = -33; x <= -19; x++) {
    for (let z = 9; z <= 23; z++) {
      const y = 27;
      if (world.get(x, y, z) === AIR) world.set(x, y, z, idOf('grass'), 1);
      if (((z - 9) % 2) === 0) world.set(x, y + 1, z, idOf('flowerYellow'), 1);
    }
  }
  for (let x = -33; x <= -19; x++) world.set(x, 28, 23, idOf('darkwood'), 1);
}

function pond(world) {
  const cx = -31, cz = 16, r = 4;
  for (let dx = -r - 1; dx <= r + 1; dx++) {
    for (let dz = -r - 1; dz <= r + 1; dz++) {
      const d = dx * dx + dz * dz;
      if (d <= r * r) {
        const y = 26;
        if (d >= (r - 1) * (r - 1)) {
          world.set(cx + dx, y, cz + dz, idOf('statue'), 1);
        } else {
          world.set(cx + dx, y - 1, cz + dz, idOf('stone'), 1);
          world.set(cx + dx, y, cz + dz, idOf('water'), 1);
          for (let yy = y + 1; yy <= y + 4; yy++) world.set(cx + dx, yy, cz + dz, AIR, 1);
        }
      }
    }
  }
  lantern(world, cx + r + 1, 26, cz);
  world.set(cx + r - 1, 26, cz + r - 1, idOf('moss'), 1);
  world.set(cx - r + 1, 26, cz - r + 1, idOf('stone'), 1);
}

function scatterFlowers(world, rnd) {
  let placed = 0, attempts = 0;
  while (placed < 900 && attempts < 2000) {
    attempts++;
    const x = Math.floor(rnd.range(-42, 43));
    const z = Math.floor(rnd.range(-32, 30));
    if (reserved(x, z)) continue;
    const y = baseHeight(x, z);
    if (world.get(x, y, z) !== idOf('grass')) continue;
    if (world.get(x, y + 1, z) !== AIR) continue;
    world.set(x, y + 1, z, rnd.chance(0.5) ? idOf('flowerWhite') : idOf('flowerYellow'), 1);
    placed++;
  }
}

function pathsAndLanterns(world) {
  for (let z = 12; z <= 32; z += 5) {
    for (const x of [-5, 5]) {
      const y = pathHeight(z);
      lantern(world, x, y, z);
    }
  }
  for (const [x, z] of [[-9, -10], [9, -10], [0, -14], [-8, 4], [8, 4], [0, 8]]) {
    const y = baseHeight(x, z);
    lantern(world, x, y, z);
  }
  gateHouse(world, 0, 25, 31);
  torii(world, 0, 33, 14);
  fountain(world, 0, PLATEAU, 6);
  bellTower(world, 0, COURT, -12);
}

const ISLETS = [
  { x: -90, y: 38, z: -40, rx: 17, rz: 13, depth: 9, trees: 3 },
  { x: 80, y: 42, z: -30, rx: 12, rz: 10, depth: 7, trees: 2 },
  { x: -70, y: 35, z: 40, rx: 14, rz: 11, depth: 8, trees: 2 },
  { x: 75, y: 40, z: 50, rx: 13, rz: 10, depth: 8, trees: 2 },
  { x: -50, y: 45, z: -70, rx: 11, rz: 9, depth: 6, trees: 1 },
  { x: 50, y: 44, z: -60, rx: 12, rz: 9, depth: 7, trees: 2 },
  { x: -30, y: 50, z: 80, rx: 10, rz: 8, depth: 6, trees: 1 },
  { x: 40, y: 46, z: 75, rx: 11, rz: 9, depth: 7, trees: 2 },
];

function islet(world, rnd, isle, meta) {
  const { x: cx, y: cy, z: cz, rx, rz, depth, trees } = isle;
  for (let dx = -rx; dx <= rx; dx++) {
    for (let dz = -rz; dz <= rz; dz++) {
      const r = Math.pow(dx / rx, 2) + Math.pow(dz / rz, 2);
      if (r > 1) continue;
      const h = Math.round(cy - r * 2);
      world.set(cx + dx, h, cz + dz, idOf('grass'), 1);
      world.set(cx + dx, h - 1, cz + dz, idOf('dirt'), 1);
      for (let y = h - depth; y <= h - 2; y++) {
        world.set(cx + dx, y, cz + dz, grain(dx, y, dz) > 0.5 ? idOf('stone') : idOf('cliff'), 1);
      }
    }
  }
  for (let i = 0; i < trees; i++) {
    const tx = cx + Math.floor(rnd.range(-rx + 2, rx - 1));
    const tz = cz + Math.floor(rnd.range(-rz + 2, rz - 1));
    sakura(world, tx, tz, 0.7, rnd);
  }
  lantern(world, cx, cy + 1, cz);
  meta.islands.push({ x: cx, y: cy, z: cz, r: Math.max(rx, rz) });
}

function skyIsles(world, rnd, meta) {
  for (const isle of ISLETS) islet(world, rnd, isle, meta);
}

function groundTop(world, x, z) {
  for (let y = 70; y >= -50; y--) {
    if (world.get(x, y, z) !== AIR) return y;
  }
  return null;
}

function petalPlinth(world, x, z, meta) {
  const g = groundTop(world, x, z);
  if (g === null) return;
  world.set(x, g, z, idOf('petalbase'), 1);
  world.set(x, g + 1, z, idOf('lantern'), 1);
  meta.petals.push({ x: x + 0.5, y: g + 2.4, z: z + 0.5 });
}

function hangingPetal(world, x, z, meta) {
  world.set(x, 18, z, idOf('petalbase'), -1);
  world.set(x, 17, z, idOf('lantern'), -1);
  meta.petals.push({ x: x + 0.5, y: 16.1, z: z + 0.5 });
}

function hallPetal(world, cx, floorY, cz, half, meta) {
  meta.petals.push({ x: cx + 0.5, y: floorY + 3.6, z: cz - half + 1.5 });
}

function petals(world, meta) {
  const halls = [
    { cx: 0, floorY: COURT, cz: -8, half: 7 },
    { cx: -26, floorY: 30, cz: -2, half: 4 },
    { cx: 24, floorY: 30, cz: -2, half: 4 },
    { cx: 15, floorY: 31, cz: 22, half: 5 },
    { cx: 0, floorY: 25, cz: 31, half: 2 },
  ];
  for (const h of halls) hallPetal(world, h.cx, h.floorY, h.cz, h.half, meta);
  petalPlinth(world, -1, 22, meta);
  petalPlinth(world, -27, 13, meta);
  hangingPetal(world, -6, 21, meta);
  hangingPetal(world, 6, 26, meta);
}

function undersidePass(world, rnd) {
  let placed = 0, attempts = 0;
  while (placed < 220 && attempts < 4000) {
    attempts++;
    const x = Math.floor(rnd.range(-40, 41));
    const z = Math.floor(rnd.range(-32, 30));
    const y = Math.floor(rnd.range(4, 18));
    if (world.get(x, y, z) !== AIR) continue;
    if (world.get(x, y + 1, z) === AIR) continue;
    const roll = rnd();
    if (roll < 0.14) world.set(x, y, z, idOf('lantern'), -1);
    else if (roll < 0.48) world.set(x, y, z, idOf('blossom'), -1);
    else if (roll < 0.60) {
      world.set(x, y, z, idOf('sakuraleaves'), -1);
      if (world.get(x, y - 1, z) === AIR) world.set(x, y - 1, z, idOf('sakuraleaves'), -1);
    } else continue;
    placed++;
  }
}

export function generateWorld(seed) {
  const world = new World();
  const rnd = createRandom(seed);
  const meta = {
    seed,
    petals: [],
    islands: [],
    ponds: [{ x: -31, y: 26, z: 16, r: 4 }],
    shrine: { x: 0.5, y: COURT + 2.6, z: -7.5 },
    hall: { x: 0.5, y: COURT + 2.4, z: -8.5 },
    spawn: { x: 0.5, y: pathHeight(31) + 1, z: 31.5, capDir: 1 },
    bounds: { cx: CX, cz: CZ, rx: RX, rz: RZ },
  };
  fillIsland(world, rnd);
  carveUnderShelf(world);
  pave(world);
  trails(world, rnd);
  pathsAndLanterns(world);
  pagoda(world, 0, COURT, -8, 5, 7);
  shrine(world, -26, 30, -2, 2, 4);
  shrine(world, 24, 30, -2, 2, 4);
  pagoda(world, 15, 31, 22, 3, 5);
  rapeseed(world);
  pond(world);
  grove(world, rnd);
  clearHallOvergrowth(world, 0, COURT, -8, 7);
  clearHallOvergrowth(world, -26, 30, -2, 4);
  clearHallOvergrowth(world, 24, 30, -2, 4);
  clearHallOvergrowth(world, 15, 31, 22, 5);
  scatterFlowers(world, rnd);
  skyIsles(world, rnd, meta);
  petals(world, meta);
  undersidePass(world, rnd);
  return { world, meta };
}
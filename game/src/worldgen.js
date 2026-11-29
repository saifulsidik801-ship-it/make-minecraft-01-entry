// Sakura Hollow, built a block at a time from a seed. A floating oval of green terraces held up by
// striated grey cliffs; a five-tier pagoda on the high court, smaller shrines on either hand, a
// spire pagoda near the south rim, cherry groves everywhere, a stone path with lanterns, a plaza
// with a fountain, a yellow rapeseed terrace, ponds, and little islets drifting in the blue.

import { CLOUD_SEA_Y } from './config.js';
import { BLOCK } from './blocks.js';
import { createRandom } from './random.js';
import { World } from './world.js';

const AIR = 0;

const CX = 0;
const CZ = -2;
const RX = 44;
const RZ = 34;

const SPAWN_Z = 31;
const PLATEAU = 34;
const COURT = 35;

/** Every hall on the isle: centre x, floor height, centre z, tiers, plinth half-width. */
const BUILDINGS = [
  [0, COURT, -8, 5, 7],
  [-26, 30, -2, 2, 4],
  [24, 30, -2, 2, 4],
  [15, 31, 22, 3, 5],
];

const at = (x, y, z, id, capDir = 1, world) => {
  world.set(Math.round(x), Math.round(y), Math.round(z), id, capDir);
};

/** A readable pseudo-noise from coordinates, stable for any seed. */
function grain(x, z, salt = 0) {
  let h = Math.imul(x * 374761393 + z * 668265263 + salt * 1274126177, 1274126177);
  h ^= h >>> 13;
  return ((h >>> 0) % 10000) / 10000;
}

function oval(x, z, cx, cz, rx, rz) {
  const nx = (x - cx) / rx;
  const nz = (z - cz) / rz;
  return nx * nx + nz * nz;
}

/** Height of the natural ground before anything is planted on it. */
function baseHeight(x, z) {
  const nx = x / RX;
  const nz = (z - CZ) / RZ;
  const r = Math.min(1.25, Math.hypot(nx, nz));
  let h = 34.8 - 10.8 * Math.pow(r, 1.42);
  if (z < -16) h += Math.min(6, (-16 - z) * 0.34);

  if (Math.abs(x) <= 12 && z >= -4 && z <= 13) h = PLATEAU;
  if (Math.abs(x) <= 10 && z >= -16 && z <= -3) h = COURT;
  if (oval(x, z, -27, 10, 10, 8) <= 1) h = 27;
  if (oval(x, z, 24, -2, 8, 7) <= 1) h = 30;
  if (oval(x, z, -26, -2, 8, 7) <= 1) h = 30;
  if (oval(x, z, 15, 22, 9, 8) <= 1) h = 31;
  if (oval(x, z, -31, 16, 6, 5) <= 1) h = 26;

  return Math.round(h);
}

/** The stone stair that climbs from the south rim to the plaza. */
const pathHeight = (z) => PLATEAU - Math.round((z - 12) * 9 / 20);

function pathColumn(x, z) {
  return Math.abs(x) <= 2 && z >= 12 && z <= 32;
}

function reserved(x, z) {
  if (pathColumn(x, z)) return true;
  if (Math.abs(x) <= 12 && z >= -4 && z <= 13) return true;
  if (Math.abs(x) <= 10 && z >= -16 && z <= -3) return true;
  if (oval(x, z, -27, 10, 11, 9) <= 1) return true;
  if (oval(x, z, 15, 22, 10, 9) <= 1) return true;
  if (oval(x, z, -26, -2, 9, 8) <= 1) return true;
  if (oval(x, z, 24, -2, 9, 8) <= 1) return true;
  if (oval(x, z, -31, 16, 7, 6) <= 1) return true;
  if (z >= 12 && z <= 17 && Math.abs(x) <= 7) return true; // torii and entry
  return false;
}

function topId(x, z, r) {
  if (r > 0.9 && grain(x, z, 7) > 0.42) return BLOCK.cliff;
  const roll = grain(x, z, 3);
  if (roll > 0.83) return BLOCK.moss;
  if (roll > 0.76) return BLOCK.dirt;
  return BLOCK.grass;
}

// ---------------------------------------------------------------- terrain

function fillIsland(world) {
  for (let x = -RX; x <= RX; x += 1) {
    for (let z = CZ - RZ; z <= CZ + RZ; z += 1) {
      const r = Math.sqrt(oval(x, z, CX, CZ, RX, RZ));
      if (r > 1) continue;

      let top = baseHeight(x, z);
      if (pathColumn(x, z)) top = pathHeight(z);

      // Ragged underside: deep in the middle, thinning to the rim.
      const depth = 9 + Math.round(4 * (1 - Math.min(1, r))) + (grain(x, z, 11) > 0.6 ? 1 : 0);
      const bottom = Math.max(CLOUD_SEA_Y + 8, top - depth);

      for (let y = top; y >= bottom; y -= 1) {
        const d = top - y;
        let id;
        if (pathColumn(x, z) && y === top) id = BLOCK.path;
        else if (d === 0) id = topId(x, z, r);
        else if (d <= 2) id = BLOCK.dirt;
        else if (y <= bottom + 1) id = BLOCK.cliff;
        else id = grain(x + y, z, 5) > 0.58 ? BLOCK.cliff : BLOCK.stone;
        at(x, y, z, id, 1, world);
      }

      // Hanging roots and moss under the rim.
      if (bottom < SPAWN_Z && grain(x, z, 13) > 0.93) {
        const drop = 1 + Math.floor(grain(x, z, 17) * 3);
        for (let k = 1; k <= drop; k += 1) {
          at(x, bottom - k, z, k === drop ? BLOCK.moss : BLOCK.cliff, -1, world);
        }
      }
    }
  }
}

/** Cut a flat roof under the south rim for the flipped walk and hang lanterns there. */
function carveUnderShelf(world) {
  for (let x = -14; x <= 14; x += 1) {
    for (let z = 11; z <= 32; z += 1) {
      const lowest = 14;
      for (let y = 8; y < 18; y += 1) world.set(x, y, z, AIR);
      at(x, 18, z, world.isAir(x, 18, z) ? BLOCK.cliff : world.get(x, 18, z), -1, world);
      // A stone fascia around the shelf so it reads as built, not torn.
      if (Math.abs(x) === 14 || z === 11 || z === 32) {
        for (let y = lowest; y <= 18; y += 1) at(x, y, z, BLOCK.cliff, -1, world);
      }
    }
  }
  for (let x = -8; x <= 8; x += 4) {
    at(x, 17, 20, BLOCK.lantern, -1, world);
    if (x !== 0) at(x, 17, 27, BLOCK.lantern, -1, world);
  }
  for (let i = 0; i < 12; i += 1) {
    const x = -12 + Math.round(grain(i, 2, 21) * 24);
    const z = 13 + Math.round(grain(i, 3, 23) * 18);
    at(x, 16, z, BLOCK.sakuraleaves, -1, world);
  }
}

// ---------------------------------------------------------------- paving

function clearAbove(world, x, z, from, height = 6) {
  for (let y = from; y <= from + height; y += 1) world.set(x, y, z, AIR);
}

function pave(world) {
  // Plaza floor.
  for (let x = -12; x <= 12; x += 1) {
    for (let z = -4; z <= 13; z += 1) {
      if (oval(x, z, 0, 4, 13, 10) > 1.05) continue;
      world.set(x, PLATEAU, z, BLOCK.path, 1);
      const under = world.get(x, PLATEAU - 1, z);
      if (under === AIR) world.set(x, PLATEAU - 1, z, BLOCK.statue, 1);
      clearAbove(world, x, z, PLATEAU + 1, 4);
    }
  }

  // The rainbow stair south to the rim.
  for (let z = 12; z <= 32; z += 1) {
    const y = pathHeight(z);
    for (let x = -2; x <= 2; x += 1) {
      world.set(x, y, z, Math.abs(x) === 2 ? BLOCK.statue : BLOCK.path, 1);
      clearAbove(world, x, z, y + 1, 5);
      // Kerbs and a moss edge.
      if (Math.abs(x) === 3) {
        world.set(x, y, z, BLOCK.moss, 1);
        clearAbove(world, x, z, y + 1, 4);
      }
    }
  }

  // A short stair from the plaza up to the court between the pagoda and the gate.
  for (let z = -3; z <= 0; z += 1) {
    for (let x = -4; x <= 4; x += 1) {
      world.set(x, COURT, z, BLOCK.path, 1);
      clearAbove(world, x, z, COURT + 1, 3);
    }
  }
}

/** A three-wide walkway laid over the terrain, used for shrine approaches. */
function trail(world, ax, az, bx, bz) {
  const steps = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az)));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = Math.round(ax + (bx - ax) * t);
    const z = Math.round(az + (bz - az) * t);
    const y = baseHeight(x, z);
    for (let dx = -1; dx <= 1; dx += 1) {
      const cx = x + dx;
      world.set(cx, y, z, BLOCK.path, 1);
      clearAbove(world, cx, z, y + 1, 5);
    }
  }
}

function trails(world) {
  trail(world, 9, 4, 22, 1);
  trail(world, 20, -1, 23, -2);
  trail(world, -9, 4, -24, 0);
  trail(world, -23, -1, -25, -2);
  trail(world, -9, 8, -24, 9);
  trail(world, -22, 10, -26, 11);
  trail(world, 3, 22, 9, 23);
  trail(world, -8, 14, -10, 10);
  trail(world, 10, 12, 22, 10);
  trail(world, 20, 8, 26, 8);
}

// ---------------------------------------------------------------- architecture

function lantern(world, x, ground, z) {
  at(x, ground, z, BLOCK.statue, 1, world);
  at(x, ground + 1, z, BLOCK.statue, 1, world);
  at(x, ground + 2, z, BLOCK.lantern, 1, world);
  at(x, ground + 3, z, BLOCK.ridge, 1, world);
  at(x, ground + 4, z, BLOCK.ridge, 1, world);
}

function roof(world, cx, y, cz, half, id = BLOCK.roof) {
  for (let x = -half; x <= half; x += 1) {
    for (let z = -half; z <= half; z += 1) {
      if (Math.abs(x) === half && Math.abs(z) === half) continue;
      at(cx + x, y, cz + z, id, 1, world);
    }
  }
}

function pagodaRoof(world, cx, y, cz, half) {
  roof(world, cx, y, cz, half);
  roof(world, cx, y + 1, cz, half - 1, BLOCK.roof);
  // Upturned eaves at the four corners.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      at(cx + sx * half, y + 1, cz + sz * half, BLOCK.ridge, 1, world);
      at(cx + sx * (half + 1), y + 1, cz + sz * half, BLOCK.roof, 1, world);
      at(cx + sx * half, y + 1, cz + sz * (half + 1), BLOCK.roof, 1, world);
      at(cx + sx * (half + 1), y + 2, cz + sz * (half + 1), BLOCK.ridge, 1, world);
      at(cx + sx * (half + 1), y, cz + sz * (half + 1), BLOCK.gold, 1, world);
    }
  }
  // A gold finial on the ridge line.
  at(cx, y + 2, cz, BLOCK.gold, 1, world);
  at(cx, y + 3, cz, BLOCK.gold, 1, world);
}

/** A wall cell that is left open, so a hall is seen from the path and walked into. */
function tierOpening(dx, dz, k, half, height) {
  const inView = k >= 1 && k <= Math.min(2, height - 2);
  const corner = Math.abs(dx) === half && Math.abs(dz) === half;
  if (corner) return false;
  // South face: a three-wide doorway down to the floor.
  if (dz === half && Math.abs(dx) <= 1 && k <= 1) return true;
  if (!inView) return false;
  // Window bays in the middle of every face, and paired side lights on the long faces.
  if (Math.abs(dz) === half && Math.abs(dx) <= 1) return true;
  if (Math.abs(dx) === half && Math.abs(dz) <= 1) return true;
  if (Math.abs(dz) === half && Math.abs(dx) === half - 2) return true;
  if (Math.abs(dx) === half && Math.abs(dz) === half - 2) return true;
  return false;
}

function pagodaTier(world, cx, y, cz, half, height) {
  for (let x = -half; x <= half; x += 1) {
    for (let z = -half; z <= half; z += 1) {
      const edge = Math.abs(x) === half || Math.abs(z) === half;
      if (!edge) continue;
      const corner = Math.abs(x) === half && Math.abs(z) === half;
      for (let k = 0; k < height; k += 1) {
        if (tierOpening(x, z, k, half, height)) continue;
        let id = BLOCK.plaster;
        if (corner) id = BLOCK.vermillion;
        if (k === 0 || k === height - 1) id = BLOCK.darkwood;
        if (k === 2 && !corner && (x + z) % 3 === 0) id = BLOCK.gold;
        at(cx + x, y + k, cz + z, id, 1, world);
      }
      // Balcony rail.
      if (z === half || x === half) at(cx + x, y + height - 1, cz + z, BLOCK.darkwood, 1, world);
    }
  }
  // A cedar lintel over the doorway and gold posts either side of it.
  for (let x = -1; x <= 1; x += 1) at(cx + x, y + 2, cz + half, BLOCK.darkwood, 1, world);
  for (const side of [-1, 1]) {
    for (let k = 0; k <= 2; k += 1) at(cx + side * 2, y + k, cz + half, BLOCK.gold, 1, world);
  }
}

/** Lay a mat floor inside the walls, replacing whatever the plinth left there. */
function tatamiFloor(world, cx, floorY, cz, half) {
  const n = half - 1;
  for (let x = -n; x <= n; x += 1) {
    for (let z = -n; z <= n; z += 1) {
      const trim = Math.abs(x) === n || Math.abs(z) === n;
      at(cx + x, floorY, cz + z, trim ? BLOCK.darkwood : BLOCK.tatami, 1, world);
    }
  }
}

/**
 * A lived-in hall: mats, a low table with its tea set and cushions, hanging lanterns, a scroll
 * alcove, a shelf of jars and a rolled futon. Everything sits inside the walls, so it reads
 * through the open windows and the doorway from the path.
 */
function furnishHall(world, cx, floorY, cz, half) {
  const n = half - 1;
  if (n < 1) return;
  tatamiFloor(world, cx, floorY, cz, half);
  for (let y = floorY + 1; y <= floorY + 4; y += 1) {
    for (let x = -n; x <= n; x += 1) {
      for (let z = -n; z <= n; z += 1) world.set(cx + x, y, cz + z, AIR);
    }
  }

  const wide = n >= 5;
  const tx = cx;
  const tz = cz - (wide ? 2 : 1);
  const span = wide ? 1 : 0;

  // Low table, tea pot and cushions.
  for (let x = -span; x <= span; x += 1) {
    for (let z = -span; z <= span; z += 1) at(tx + x, floorY + 1, tz + z, BLOCK.darkwood, 1, world);
  }
  at(tx, floorY + 2, tz, BLOCK.gold, 1, world);
  at(tx - span - 1, floorY + 1, tz, BLOCK.vermillion, 1, world);
  at(tx + span + 1, floorY + 1, tz, BLOCK.vermillion, 1, world);
  at(tx, floorY + 1, tz + span + 1, BLOCK.vermillion, 1, world);

  // Tokonoma against the north wall: raised cedar shelf, paper scroll and a blossom vase.
  for (let x = -1; x <= 1; x += 1) at(cx + x, floorY + 1, cz - n, BLOCK.darkwood, 1, world);
  at(cx - 1, floorY + 2, cz - n, BLOCK.shoji, 1, world);
  at(cx + 1, floorY + 2, cz - n, BLOCK.shoji, 1, world);
  at(cx, floorY + 2, cz - n, BLOCK.blossom, 1, world);

  // Shelf of jars on the west wall and a rolled futon along the east one.
  at(cx - n, floorY + 1, cz + 1, BLOCK.darkwood, 1, world);
  at(cx - n, floorY + 1, cz + 2, BLOCK.darkwood, 1, world);
  at(cx - n, floorY + 2, cz + 1, BLOCK.gold, 1, world);
  at(cx - n, floorY + 2, cz + 2, BLOCK.statue, 1, world);
  for (let z = 1; z <= (wide ? 3 : 2); z += 1) at(cx + n, floorY + 1, cz + z, BLOCK.futon, 1, world);
  at(cx + n, floorY + 1, cz, BLOCK.vermillion, 1, world);

  // Hanging lanterns under the beams, and a low screen in the north-east corner.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      at(cx + sx * (n - 1), floorY + 3, cz + sz * (n - 1), BLOCK.lantern, 1, world);
    }
  }
  if (wide) {
    at(cx + n - 1, floorY + 1, cz - n + 1, BLOCK.gold, 1, world);
    at(cx + n - 1, floorY + 2, cz - n + 1, BLOCK.gold, 1, world);
  }
}

function pagoda(world, cx, base, cz, tiers, foot) {
  // One-block stone plinth, level with the terrace so the doorway can be walked through.
  for (let x = -foot; x <= foot; x += 1) {
    for (let z = -foot; z <= foot; z += 1) {
      at(cx + x, base, cz + z, BLOCK.statue, 1, world);
    }
  }
  // A paved apron in front of the door.
  for (let x = -3; x <= 3; x += 1) {
    for (let z = 1; z <= 2; z += 1) {
      at(cx + x, base, cz + foot + z, BLOCK.path, 1, world);
      clearAbove(world, cx + x, cz + foot + z, base + 1, 4);
    }
  }

  let y = base + 1;
  let half = foot - 1;
  for (let tier = 0; tier < tiers; tier += 1) {
    const height = 4;
    pagodaTier(world, cx, y, cz, half, height);
    furnishHall(world, cx, y - 1, cz, half);
    y += height;
    pagodaRoof(world, cx, y, cz, half + 2);
    y += 3;
    half = Math.max(2, half - 1);
    if (tier === tiers - 1) {
      at(cx, y, cz, BLOCK.gold, 1, world);
      at(cx, y + 1, cz, BLOCK.gold, 1, world);
      at(cx, y + 2, cz, BLOCK.ridge, 1, world);
    }
  }
}

function shrine(world, cx, base, cz) {
  pagoda(world, cx, base, cz, 2, 4);
  at(cx - 3, base + 1, cz + 4, BLOCK.lantern, 1, world);
  at(cx + 3, base + 1, cz + 4, BLOCK.lantern, 1, world);
  // Offering shelves flanking the approach, with a blossom bowl on each.
  for (const side of [-1, 1]) {
    at(cx + side * 2, base + 1, cz + 5, BLOCK.darkwood, 1, world);
    at(cx + side * 2, base + 2, cz + 5, BLOCK.blossom, 1, world);
  }
}

function torii(world, cx, ground, cz) {
  const h = 6;
  for (const side of [-1, 1]) {
    for (let k = 0; k < h; k += 1) {
      at(cx + side * 4, ground + k, cz, BLOCK.vermillion, 1, world);
    }
    at(cx + side * 4, ground + 2, cz, BLOCK.gold, 1, world);
    at(cx + side * 4, ground + 5, cz, BLOCK.ridge, 1, world);
  }
  for (let x = -6; x <= 6; x += 1) at(cx + x, ground + h, cz, BLOCK.darkwood, 1, world);
  for (let x = -5; x <= 5; x += 1) at(cx + x, ground + h - 2, cz, BLOCK.vermillion, 1, world);
  for (let x = -7; x <= 7; x += 1) at(cx + x, ground + h + 1, cz, BLOCK.ridge, 1, world);
  for (let x = -1; x <= 1; x += 1) at(cx + x, ground + h - 1, cz, BLOCK.gold, 1, world);
}

function gateHouse(world, cx, ground, cz) {
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k += 1) at(cx + side * 3, ground + k, cz, BLOCK.vermillion, 1, world);
  }
  for (let x = -4; x <= 4; x += 1) {
    for (let z = -1; z <= 1; z += 1) at(cx + x, ground + 4, cz + z, BLOCK.roof, 1, world);
    at(cx + x, ground + 5, cz, BLOCK.ridge, 1, world);
  }
  for (const sx of [-1, 1]) {
    at(cx + sx * 4, ground + 4, cz + 1, BLOCK.ridge, 1, world);
    at(cx + sx * 5, ground + 5, cz + 1, BLOCK.ridge, 1, world);
  }
  at(cx, ground + 5, cz, BLOCK.gold, 1, world);
  // Offering shelves beside the walkway: a blossom bowl on cedar and a paper light.
  at(cx - 2, ground + 1, cz, BLOCK.darkwood, 1, world);
  at(cx - 2, ground + 2, cz, BLOCK.blossom, 1, world);
  at(cx + 2, ground + 1, cz, BLOCK.darkwood, 1, world);
  at(cx + 2, ground + 2, cz, BLOCK.shoji, 1, world);
}

function fountain(world, cx, ground, cz) {
  const r = 4;
  for (let x = -r; x <= r; x += 1) {
    for (let z = -r; z <= r; z += 1) {
      const d = Math.hypot(x, z);
      if (d > r) continue;
      if (d > r - 1.2) {
        at(cx + x, ground, cz + z, BLOCK.statue, 1, world);
      } else {
        at(cx + x, ground, cz + z, BLOCK.water, 1, world);
      }
    }
  }
  // The little blue shrine figure holding a bowl.
  at(cx, ground + 1, cz, BLOCK.statue, 1, world);
  at(cx, ground + 2, cz, BLOCK.statue, 1, world);
  at(cx - 1, ground + 2, cz, BLOCK.statue, 1, world);
  at(cx + 1, ground + 2, cz, BLOCK.statue, 1, world);
  at(cx, ground + 3, cz, BLOCK.gold, 1, world);
  at(cx, ground + 4, cz, BLOCK.water, 1, world);
  at(cx - 1, ground + 3, cz, BLOCK.vermillion, 1, world);
  at(cx + 1, ground + 3, cz, BLOCK.vermillion, 1, world);
  // A short spout, not a glass column: two blocks of water falling into the bowl.
  at(cx, ground + 5, cz, BLOCK.water, 1, world);
  at(cx, ground + 6, cz, BLOCK.water, 1, world);
}

function bellTower(world, cx, ground, cz) {
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k += 1) {
      at(cx + side * 2, ground + k, cz, BLOCK.darkwood, 1, world);
    }
  }
  for (let x = -3; x <= 3; x += 1) {
    for (let z = -2; z <= 2; z += 1) at(cx + x, ground + 4, cz + z, BLOCK.roof, 1, world);
  }
  for (let x = -4; x <= 4; x += 1) at(cx + x, ground + 5, cz, BLOCK.ridge, 1, world);
  at(cx, ground + 3, cz, BLOCK.gold, 1, world);
  at(cx, ground + 2, cz, BLOCK.gold, 1, world);
  at(cx, ground + 1, cz, BLOCK.gold, 1, world);
}

/** Sweep blossom that a nearby crown dropped through a window, so halls stay rooms. */
function clearHallOvergrowth(world, cx, base, cz, tiers, foot) {
  let half = foot - 1;
  let y = base + 1;
  for (let tier = 0; tier < tiers; tier += 1) {
    for (let x = -half; x <= half; x += 1) {
      for (let z = -half; z <= half; z += 1) {
        for (let k = 1; k <= 3; k += 1) {
          if (world.get(cx + x, y + k, cz + z) === BLOCK.sakuraleaves) {
            world.set(cx + x, y + k, cz + z, AIR);
          }
        }
      }
    }
    y += 7;
    half = Math.max(2, half - 1);
  }
}

// ---------------------------------------------------------------- trees

function blob(world, cx, cy, cz, r, seed) {
  const flat = 0.62;
  const reach = Math.ceil(r);
  for (let x = -reach; x <= reach; x += 1) {
    for (let z = -reach; z <= reach; z += 1) {
      for (let y = -reach; y <= reach; y += 1) {
        const d = Math.hypot(x, y / flat, z);
        if (d > r) continue;
        if (d > r - 0.7 && grain(cx + x, cz + z + y * 7, seed) < 0.35) continue;
        if (!world.isAir(cx + x, cy + y, cz + z)) continue;
        at(cx + x, cy + y, cz + z, d < r * 0.58 ? BLOCK.blossom : BLOCK.sakuraleaves, 1, world);
      }
    }
  }
}

function sakura(world, x, z, scale = 1) {
  const ground = baseHeight(x, z);
  const height = Math.round((4 + grain(x, z, 31) * 3.5) * scale);
  for (let k = 1; k <= height; k += 1) {
    at(x, ground + k, z, BLOCK.sakurawood, 1, world);
  }
  // Two elbows, so the crown is wider than the trunk.
  const lean = grain(x, z, 41) > 0.5 ? 1 : -1;
  at(x + lean, ground + height - 1, z, BLOCK.sakurawood, 1, world);
  at(x + lean * 2, ground + height - 2, z, BLOCK.sakurawood, 1, world);
  at(x, ground + height, z + 1, BLOCK.sakurawood, 1, world);

  const crown = ground + height + 1;
  const big = 2.5 + grain(x, z, 43) * 1.4;
  blob(world, x, crown, z, big * scale, x * 13 + z);
  blob(world, x + 2, crown + 1, z - 1, big * 0.8 * scale, x + 17);
  blob(world, x - 2, crown, z + 2, big * 0.78 * scale, z + 29);
  blob(world, x + lean * 2, crown - 1, z + lean, big * 0.7 * scale, x + z + 5);
  blob(world, x, crown + 2, z + 1, big * 0.62 * scale, x + 31);

  // Fallen petals on the grass and a few hanging strands.
  for (let i = 0; i < 14; i += 1) {
    const px = x + Math.round((grain(x + i, z, 47) - 0.5) * 9);
    const pz = z + Math.round((grain(x, z + i, 53) - 0.5) * 9);
    if (world.isAir(px, ground + 1, pz) && sealTop(world, px, ground, pz) === BLOCK.grass) {
      world.set(px, ground, pz, grain(px, pz, 59) > 0.45 ? BLOCK.blossom : BLOCK.grass, 1);
    }
  }
  for (let i = 0; i < 5; i += 1) {
    const px = x + Math.round((grain(x, z + i, 61) - 0.5) * 5);
    const pz = z + Math.round((grain(x + i, z, 67) - 0.5) * 5);
    const y = crown - 2 - Math.floor(grain(i, x + z, 71) * 3);
    if (world.isAir(px, y, pz)) at(px, y, pz, BLOCK.sakuraleaves, 1, world);
  }
}

function sealTop(world, x, y, z) {
  return world.get(x, y, z);
}

function grove(world) {
  const trees = [];
  for (let attempt = 0; attempt < 320 && trees.length < 44; attempt += 1) {
    const a = grain(attempt, 3, 73) * Math.PI * 2;
    const rad = Math.sqrt(grain(attempt, 7, 79)) * 0.93;
    const x = Math.round(Math.cos(a) * rad * RX);
    const z = Math.round(CZ + Math.sin(a) * rad * RZ);
    if (oval(x, z, CX, CZ, RX, RZ) > 0.9) continue;
    if (reserved(x, z)) continue;
    if (trees.some((t) => Math.hypot(t[0] - x, t[1] - z) < 5.6)) continue;
    if (world.get(x, baseHeight(x, z), z) !== BLOCK.grass) continue;
    trees.push([x, z]);
    sakura(world, x, z, 0.9 + grain(x, z, 83) * 0.45);
  }

  // Hand-set giants framing the court and the south stair, as in the reference.
  for (const [x, z, s] of [
    [-11, 12, 1.35], [12, 13, 1.25], [-15, -6, 1.3], [16, -8, 1.2],
    [4, 21, 1.15], [-9, 24, 1.1], [21, 14, 1.2], [-22, 16, 1.1],
    [-6, -20, 1.2], [8, -22, 1.15], [30, -8, 1.0], [-32, -6, 1.0],
  ]) {
    if (!reserved(x, z)) sakura(world, x, z, s);
  }
}

// ---------------------------------------------------------------- gardens

function rapeseed(world) {
  // Stepped yellow field on the west terrace: rows following the terrace, as in the photograph.
  for (let x = -37; x <= -17; x += 1) {
    for (let z = 3; z <= 18; z += 1) {
      if (oval(x, z, -27, 10, 11, 9) > 1) continue;
      const y = baseHeight(x, z);
      if (world.get(x, y, z) === BLOCK.water) continue;
      world.set(x, y, z, BLOCK.grass, 1);
      clearAbove(world, x, z, y + 1, 2);
      if ((z % 2 === 0) && (x + z) % 5 !== 0) at(x, y + 1, z, BLOCK.flowerYellow, 1, world);
    }
  }
  // A cedar rail along the terrace lip.
  for (let z = 3; z <= 18; z += 1) {
    at(-16, baseHeight(-16, z) + 1, z, BLOCK.darkwood, 1, world);
  }
}

function pond(world) {
  const cx = -31;
  const cz = 16;
  for (let x = cx - 5; x <= cx + 5; x += 1) {
    for (let z = cz - 4; z <= cz + 4; z += 1) {
      const d = Math.hypot(x - cx, z - cz);
      if (d > 4.6) continue;
      if (d > 3.4) {
        world.set(x, 26, z, BLOCK.statue, 1);
        world.set(x, 27, z, AIR);
      } else {
        world.set(x, 26, z, BLOCK.water, 1);
        world.set(x, 25, z, BLOCK.stone, 1);
      }
      clearAbove(world, x, z, 28, 3);
    }
  }
  // Small stone lantern at the water's edge and a rock garden.
  lantern(world, cx + 4, 26, cz + 3);
  world.set(cx - 3, 26, cz - 3, BLOCK.moss, 1);
  world.set(cx - 2, 26, cz - 2, BLOCK.moss, 1);
  world.set(cx - 2, 27, cz - 2, BLOCK.stone, 1);
}

function scatterFlowers(world) {
  for (let i = 0; i < 900; i += 1) {
    const x = Math.round((grain(i, 1, 89) - 0.5) * 84);
    const z = Math.round(CZ + (grain(i, 2, 97) - 0.5) * 64);
    if (oval(x, z, CX, CZ, RX, RZ) > 1) continue;
    const y = baseHeight(x, z);
    if (!world.isAir(x, y + 1, z)) continue;
    if (world.get(x, y, z) !== BLOCK.grass) continue;
    if (pathColumn(x, z) || reserved(x, z)) continue;
    const pick = grain(x, z, 101);
    at(x, y + 1, z, pick > 0.72 ? BLOCK.flowerWhite : pick > 0.6 ? BLOCK.flowerYellow : BLOCK.flowerWhite, 1, world);
  }
}

function pathsAndLanterns(world) {
  // Lanterns climb the main stair in pairs.
  for (let z = 14; z <= 30; z += 5) {
    const y = pathHeight(z);
    lantern(world, -4, y, z);
    lantern(world, 4, y, z);
  }
  // Court lanterns and the plaza gate.
  for (const x of [-8, 8]) lantern(world, x, PLATEAU, 11);
  for (const x of [-7, 7]) lantern(world, x, COURT, -2);
  gateHouse(world, 0, 25, 31);
  torii(world, 0, 33, 14);
  fountain(world, 0, PLATEAU, 6);
}

// ---------------------------------------------------------------- distant isles

function islet(world, cx, cy, cz, rx, rz, depth, trees) {
  for (let x = -rx; x <= rx; x += 1) {
    for (let z = -rz; z <= rz; z += 1) {
      const q = oval(x, z, 0, 0, rx, rz);
      if (q > 1) continue;
      const deep = depth + Math.round((1 - q) * 3);
      for (let y = 0; y >= -deep; y -= 1) {
        let id = BLOCK.cliff;
        if (y === 0) id = q > 0.9 && grain(cx + x, cz + z, 103) > 0.5 ? BLOCK.cliff : BLOCK.grass;
        else if (y > -3) id = BLOCK.dirt;
        else if (y < -deep + 2) id = BLOCK.cliff;
        else id = grain(cx + x + y, cz + z, 107) > 0.5 ? BLOCK.stone : BLOCK.cliff;
        world.set(cx + x, cy + y, cz + z, id, 1);
      }
    }
  }
  for (let t = 0; t < trees; t += 1) {
    const a = grain(cx + t, cz, 109) * Math.PI * 2;
    const rad = 0.15 + grain(t, cx + cz, 113) * 0.6;
    const tx = Math.round(cx + Math.cos(a) * rx * rad);
    const tz = Math.round(cz + Math.sin(a) * rz * rad);
    // A miniature version of the island tree: short trunk, pink crown.
    const height = 3 + Math.round(grain(tx, tz, 127) * 2);
    for (let k = 1; k <= height; k += 1) world.set(tx, cy + k, tz, BLOCK.sakurawood, 1);
    blob(world, tx, cy + height + 1, tz, 2.4, tx + tz + 7);
  }
  world.set(cx, cy + 1, cz, BLOCK.lantern, 1);
}

function skyIsles(world, meta) {
  const specs = [
    [-90, 38, -40, 17, 13, 9, 3],
    [86, 44, -46, 14, 11, 8, 2],
    [-102, 24, 26, 12, 9, 7, 2],
    [98, 30, 34, 12, 9, 7, 2],
    [-56, 60, -92, 10, 8, 6, 1],
    [62, 64, -104, 9, 7, 6, 1],
    [-124, 32, 2, 8, 6, 5, 1],
    [126, 36, -8, 8, 6, 5, 1],
  ];
  for (const [x, y, z, rx, rz, depth, trees] of specs) {
    islet(world, x, y, z, rx, rz, depth, trees);
    meta.islands.push({ x, y, z, r: Math.max(rx, rz) });
  }
}

// ---------------------------------------------------------------- petals

function groundTop(world, x, z, from = 70) {
  for (let y = from; y >= CLOUD_SEA_Y; y -= 1) {
    if (world.isSolid(x, y, z)) return y;
  }
  return null;
}

function petalPlinth(world, meta, x, z) {
  const ground = groundTop(world, x, z);
  if (ground === null) return;
  at(x, ground, z, BLOCK.petalbase, 1, world);
  at(x, ground + 1, z, BLOCK.lantern, 1, world);
  meta.petals.push({ x: x + 0.5, y: ground + 2.4, z: z + 0.5 });
}

function hangingPetal(world, meta, x, z) {
  world.set(x, 18, z, BLOCK.petalbase, -1);
  world.set(x, 17, z, BLOCK.lantern, -1);
  for (let y = 16; y >= 15; y -= 1) world.set(x, y, z, AIR);
  meta.petals.push({ x: x + 0.5, y: 16.1, z: z + 0.5 });
}

/** A petal hanging over the scroll alcove of a hall, so the hunt leads indoors. */
function hallPetal(meta, x, floorY, z) {
  meta.petals.push({ x: x + 0.5, y: floorY + 3.6, z: z + 0.5 });
}

function petals(world, meta) {
  // Four petals wait inside the halls, above the scroll alcoves.
  hallPetal(meta, 0, COURT, -13); // central pagoda
  hallPetal(meta, -26, 30, -4); // west shrine
  hallPetal(meta, 24, 30, -4); // east shrine
  hallPetal(meta, 15, 31, 19); // rim pagoda
  hallPetal(meta, 0, 25, 31); // gate box

  petalPlinth(world, meta, -1, 22);
  petalPlinth(world, meta, -27, 13);
  hangingPetal(world, meta, -6, 21);
  hangingPetal(world, meta, 6, 26);
}

// ---------------------------------------------------------------- build

export function generateWorld(seed) {
  const rnd = createRandom(seed);
  const world = new World();

  const meta = {
    seed,
    petals: [],
    islands: [],
    ponds: [{ x: -31, y: 26, z: 16, r: 4 }],
    shrine: { x: 0.5, y: COURT + 2.6, z: -7.5 },
    hall: { x: 0.5, y: COURT + 2.4, z: -8.5 },
    spawn: { x: 0.5, y: pathHeight(SPAWN_Z) + 1, z: SPAWN_Z + 0.5, capDir: 1 },
    bounds: { cx: CX, cz: CZ, rx: RX, rz: RZ },
  };

  fillIsland(world);
  carveUnderShelf(world);
  pave(world);
  trails(world);
  pathsAndLanterns(world);
  for (const [cx, base, cz, tiers, foot] of BUILDINGS) {
    if (tiers === 2) shrine(world, cx, base, cz);
    else pagoda(world, cx, base, cz, tiers, foot);
  }
  rapeseed(world);
  pond(world);
  grove(world);
  for (const [cx, base, cz, tiers, foot] of BUILDINGS) clearHallOvergrowth(world, cx, base, cz, tiers, foot);
  scatterFlowers(world);
  skyIsles(world, meta);
  petals(world, meta);

  // Underside seams: glow and pink drapery beneath the rim so the flip reads.
  for (let i = 0; i < 220; i += 1) {
    const a = rnd.range(0, Math.PI * 2);
    const rad = Math.sqrt(rnd.range(0.1, 0.95));
    const x = Math.round(Math.cos(a) * rad * RX);
    const z = Math.round(CZ + Math.sin(a) * rad * RZ);
    let y = null;
    for (let probe = 30; probe >= CLOUD_SEA_Y + 6; probe -= 1) {
      if (world.isSolid(x, probe, z)) { y = probe; break; }
    }
    if (y === null || world.isSolid(x, y + 1, z)) continue;
    if (rnd.chance(0.14)) world.set(x, y, z, BLOCK.lantern, -1);
    else if (rnd.chance(0.34)) world.set(x, y, z, BLOCK.blossom, -1);
    if (rnd.chance(0.12)) {
      for (let k = 1; k <= rnd.int(1, 4); k += 1) world.set(x, y - k, z, BLOCK.sakuraleaves, -1);
    }
  }

  return { world, meta };
}

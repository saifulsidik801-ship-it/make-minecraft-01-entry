// The archipelago generator. Every rock, tree, keep and crystal is placed from a seed, so the same
// seed always builds the same isles. Nothing here touches three.js: it fills the World grid and
// reports where the interesting things are (crystals, canopies, lava, torches, pens, falls, spawn).

import { World } from './world.js';
import { BLOCK } from './blocks.js';
import { createRandom } from './random.js';

const AIR = 0;

function makeNoise(seed) {
  const wob = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7 + seed * 0.017) * 43758.5453;
    return n - Math.floor(n);
  };
  return (x, z) => (
    0.55 * wob(x * 0.42, z * 0.42)
    + 0.3 * wob(x * 0.91 + 4.2, z * 0.91 - 2.7)
    + 0.15 * wob(x * 1.73 - 8.1, z * 1.73 + 5.4)
  );
}

/** Build one floating disc of blocks and return its surface cells (x, face block y, z). */
function buildIsland(world, noise, options) {
  const {
    cx, cy, cz, rx, rz,
    depth = 6, rise = 2.4, capDir = 1,
    surface = BLOCK.meadow, soil = BLOCK.loam, under = BLOCK.stone,
    rimSpikes = 0,
  } = options;
  const spots = [];
  const inner = [];
  for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
    for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z += 1) {
      const nx = (x - cx) / rx;
      const nz = (z - cz) / rz;
      const d = nx * nx + nz * nz;
      if (d > 1) continue;
      const edge = 1 - Math.sqrt(d);
      const grain = noise(x, z);
      const hill = Math.round(Math.pow(edge, 0.85) * rise * (0.5 + grain));
      const top = cy + hill;
      let thick = Math.round(1 + Math.pow(edge, 0.7) * depth);
      if (rimSpikes > 0 && edge < 0.55 && grain > 0.82 && thick > 2) thick += 1 + Math.floor(grain * rimSpikes);
      for (let k = 0; k < thick; k += 1) {
        const y = top - capDir * k;
        let id = under;
        if (k === 0) id = surface;
        else if (k <= 2) id = soil;
        world.set(x, y, z, id, capDir);
      }
      // Occasionally break the rim so the silhouette is ragged rather than a smooth disc.
      if (edge < 0.06 && grain > 0.72) world.set(x, top, z, AIR, capDir);
      else {
        spots.push({ x, y: top, z, edge, capDir });
        if (edge > 0.24) inner.push({ x, y: top, z, edge, capDir });
      }
    }
  }
  return { spots, inner };
}

function pod(world, meta, x, y, z, capDir) {
  world.set(x, y, z, BLOCK.crystalbase, capDir);
  meta.crystals.push({ x: x + 0.5, y: y + 0.5 + capDir * 0.9, z: z + 0.5 });
}

function broadleaf(world, meta, x, y, z, rnd, capDir) {
  const dir = capDir;
  const height = rnd.int(3, 5);
  for (let k = 1; k <= height; k += 1) world.set(x, y + dir * k, z, BLOCK.wood, capDir);
  const crown = y + dir * (height + 1);
  const radius = rnd.range(1.9, 2.7);
  for (let dx = -3; dx <= 3; dx += 1) {
    for (let dz = -3; dz <= 3; dz += 1) {
      for (let dy = -1; dy <= 2; dy += 1) {
        const dist = Math.hypot(dx, dz, dy * 1.35);
        if (dist > radius) continue;
        if (dist > radius - 0.7 && rnd.chance(0.35)) continue;
        const px = x + dx;
        const py = crown + dir * dy;
        const pz = z + dz;
        if (world.isAir(px, py, pz)) world.set(px, py, pz, BLOCK.leaf, capDir);
      }
    }
  }
  meta.canopies.push({ x, y: crown, z, r: radius + 0.4, dir });
  meta.trunks.push({ x, y: y + dir, z, dir, height });
}

function pine(world, meta, x, y, z, rnd, capDir) {
  const dir = capDir;
  const height = rnd.int(4, 7);
  for (let k = 1; k <= height; k += 1) world.set(x, y + dir * k, z, BLOCK.wood, capDir);
  for (let ring = 0; ring < 3; ring += 1) {
    const level = y + dir * (height - 2 + ring);
    const radius = 2.4 - ring * 0.7;
    for (let dx = -2; dx <= 2; dx += 1) {
      for (let dz = -2; dz <= 2; dz += 1) {
        if (Math.hypot(dx, dz) > radius) continue;
        if (world.isAir(x + dx, level + dir * (ring === 2 ? 1 : 0), z + dz)) {
          world.set(x + dx, level + dir * (ring === 2 ? 1 : 0), z + dz, BLOCK.leaf, capDir);
        }
      }
    }
  }
  world.set(x, y + dir * (height + 1), z, BLOCK.snow, capDir);
  meta.canopies.push({ x, y: y + dir * height, z, r: 2.1, dir });
}

function palm(world, meta, x, y, z, rnd, capDir) {
  const dir = capDir;
  const lean = rnd.chance(0.5) ? 1 : -1;
  const height = rnd.int(4, 6);
  for (let k = 1; k <= height; k += 1) {
    const drift = k > 2 ? lean * (k - 2) * 0.5 : 0;
    world.set(x + Math.round(drift), y + dir * k, z, BLOCK.wood, capDir);
  }
  const topY = y + dir * (height + 1);
  const topX = x + Math.round(lean * (height - 2) * 0.5);
  for (let dx = -3; dx <= 3; dx += 1) {
    for (let dz = -3; dz <= 3; dz += 1) {
      const reach = Math.abs(dx) + Math.abs(dz);
      if (reach > 3 || reach === 0) continue;
      if (reach === 3 && rnd.chance(0.5)) continue;
      if (world.isAir(topX + dx, topY, z + dz)) world.set(topX + dx, topY, z + dz, BLOCK.leaf, capDir);
    }
  }
  meta.canopies.push({ x: topX, y: topY, z, r: 2.8, dir });
}

function hut(world, meta, x, y, z, capDir) {
  const w = 5;
  for (let dx = 0; dx < w; dx += 1) {
    for (let dz = 0; dz < w; dz += 1) {
      const edge = dx === 0 || dz === 0 || dx === w - 1 || dz === w - 1;
      if (!edge) {
        world.set(x + dx, y, z + dz, BLOCK.planks, capDir);
        continue;
      }
      for (let dy = 1; dy <= 3; dy += 1) {
        const doorway = dz === 0 && dx === 2 && dy <= 2;
        if (doorway) continue;
        const pane = (dx === 2 && (dz === 0 || dz === w - 1) && dy === 2);
        world.set(x + dx, y + dy, z + dz, pane ? BLOCK.window : BLOCK.planks, capDir);
      }
    }
  }
  for (let dx = -1; dx <= w; dx += 1) {
    for (let dz = -1; dz <= w; dz += 1) {
      const ring = dx < 0 || dz < 0 || dx > w - 1 || dz > w - 1;
      world.set(x + dx, y + 4, z + dz, BLOCK.roof, capDir);
      if (!ring) world.set(x + dx, y + 5, z + dz, BLOCK.roof, capDir);
    }
  }
  world.set(x + 1, y + 6, z + 2, BLOCK.roof, capDir);
  world.set(x + 2, y + 6, z + 2, BLOCK.roof, capDir);
  world.set(x, y + 1, z - 1, BLOCK.torch, capDir);
  world.set(x + w - 1, y + 1, z - 1, BLOCK.torch, capDir);
  world.set(x + 1, y + 3, z + 2, BLOCK.lantern, capDir);
  meta.torches.push({ x: x + 2, y: y + 3, z, capDir });
  meta.huts.push({ x: x + 2, y: y + 2, z: z + 2 });
}

function tower(world, meta, x, y, z, capDir) {
  const height = 11;
  for (let dy = 0; dy < height; dy += 1) {
    for (let dx = 0; dx < 3; dx += 1) {
      for (let dz = 0; dz < 3; dz += 1) {
        const ring = dx === 0 || dz === 0 || dx === 2 || dz === 2;
        if (!ring) continue;
        const slit = (dy % 4 === 2) && (dx === 1) && (dz === 0 || dz === 2);
        world.set(x + dx, y + dy, z + dz, slit ? BLOCK.window : BLOCK.stone, capDir);
      }
    }
  }
  for (let dx = -1; dx <= 3; dx += 1) {
    for (let dz = -1; dz <= 3; dz += 1) {
      world.set(x + dx, y + height, z + dz, BLOCK.planks, capDir);
    }
  }
  for (let dx = 0; dx < 3; dx += 1) {
    for (let dz = 0; dz < 3; dz += 1) {
      const ring = dx === 0 || dz === 0 || dx === 2 || dz === 2;
      if (ring) world.set(x + dx, y + height + 1, z + dz, BLOCK.planks, capDir);
    }
  }
  world.set(x + 1, y + height + 1, z + 1, BLOCK.torch, capDir);
  world.set(x + 1, y + height + 2, z + 1, BLOCK.roof, capDir);
  meta.torches.push({ x: x + 1, y: y + height + 1, z: z + 1, capDir });
}

/** A wide plank bridge between two islands, climbing or falling with the heights it joins. */
function bridge(world, from, to, fromY, toY) {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.z - from.z));
  if (steps < 1) return;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dz) || 1;
  // The span's own perpendicular, so the deck can be three blocks wide and railed on both edges.
  const sideX = -dz / len;
  const sideZ = dx / len;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = Math.round(from.x + dx * t);
    const z = Math.round(from.z + dz * t);
    const y = Math.round(fromY + (toY - fromY) * t + Math.sin(t * Math.PI) * 1.6);
    for (let o = -1; o <= 1; o += 1) {
      const bx = Math.round(x + sideX * o);
      const bz = Math.round(z + sideZ * o);
      if (world.isAir(bx, y, bz)) world.set(bx, y, bz, BLOCK.planks, 1);
      // A second course above the deck so the walkway reads solid from across the gap.
      if (i % 4 === 0 && world.isAir(bx, y - 1, bz)) world.set(bx, y - 1, bz, BLOCK.wood, 1);
    }
    // Wooden handrails down both edges: fence posts every third step, a plank rail between them.
    for (const side of [-2, 2]) {
      const rx = Math.round(x + sideX * side);
      const rz = Math.round(z + sideZ * side);
      if (i % 3 === 0) {
        if (world.isAir(rx, y + 1, rz)) world.set(rx, y + 1, rz, BLOCK.fence, 1);
        if (world.isAir(rx, y + 2, rz)) world.set(rx, y + 2, rz, BLOCK.fence, 1);
      } else if (world.isAir(rx, y + 1, rz)) {
        world.set(rx, y + 1, rz, BLOCK.wood, 1);
      }
      // Lanterns on the rail, alternating sides so each gap glows from one edge.
      if (i % 9 === 0 && side === (i % 18 === 0 ? -2 : 2) && world.isAir(rx, y + 3, rz)) {
        world.set(rx, y + 3, rz, BLOCK.lantern, 1);
      }
    }
    // A brace under the span, not a ladder dangling into the sky.
    if (i % 8 === 0) {
      for (let k = 1; k <= 2; k += 1) {
        if (!world.isAir(x, y - k, z)) break;
        world.set(x, y - k, z, BLOCK.wood, 1);
      }
    }
  }
}

function pool(world, spots, cx, cz, radius, id, rimId, depth) {
  for (const spot of spots) {
    const d = Math.hypot(spot.x - cx, spot.z - cz);
    if (d > radius + 1.2) continue;
    if (d > radius) {
      if (world.get(spot.x, spot.y, spot.z) === BLOCK.meadow) world.set(spot.x, spot.y, spot.z, rimId, spot.capDir);
      continue;
    }
    world.set(spot.x, spot.y, spot.z, AIR, spot.capDir);
    for (let k = 1; k <= depth; k += 1) world.set(spot.x, spot.y - k, spot.z, id, spot.capDir);
    world.set(spot.x, spot.y - depth - 1, spot.z, BLOCK.stone, spot.capDir);
  }
}

function cave(world, meta, x0, y0, z0, rnd) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let x = clamp(x0, -17, 17);
  let y = y0;
  let z = clamp(z0, -13, 13);

  // A tunnel that only ever carves solid rock, and stays well inside the isle's footprint, so it
  // can never break out into the void and leave a chamber floating in mid-air.
  for (let step = 0; step < 16; step += 1) {
    for (let dx = 0; dx < 2; dx += 1) {
      for (let dz = 0; dz < 2; dz += 1) {
        for (let dy = 0; dy < 3; dy += 1) {
          if (world.isSolid(x + dx, y + dy, z + dz)) world.set(x + dx, y + dy, z + dz, AIR);
        }
      }
    }
    z = clamp(z + (rnd.chance(0.62) ? 1 : -1), -13, 13);
    if (step % 3 === 2) x = clamp(x + (rnd.chance(0.5) ? 1 : -1), -17, 17);
    if (step % 4 === 3) y -= 1;
  }

  // The grotto: hollow out only cells the rock already fills, then light it from its own walls.
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dz = -2; dz <= 2; dz += 1) {
      for (let dy = 0; dy <= 3; dy += 1) {
        if (world.isSolid(x + dx, y + dy, z + dz)) world.set(x + dx, y + dy, z + dz, AIR);
      }
    }
  }

  let floor = y - 1;
  for (let probe = y; probe > -4; probe -= 1) {
    if (world.isSolid(x, probe, z)) { floor = probe; break; }
  }
  world.set(x, floor, z, BLOCK.planks, 1);
  pod(world, meta, x, floor + 1, z, 1);

  const torchAt = (tx, ty, tz, id = BLOCK.torch) => {
    if (world.get(tx, ty, tz) === AIR) world.set(tx, ty, tz, id);
  };
  torchAt(x - 2, floor + 2, z - 2);
  torchAt(x + 2, floor + 2, z + 2);
  torchAt(x - 2, floor + 2, z + 2, BLOCK.window);
  meta.torches.push({ x, y: floor + 2, z, capDir: 1 });
  meta.caves.push({ x, y: floor + 2, z });
}

/* ------------------------------------------------------------------ settlement pieces */

function topNear(world, x, z, fromY) {
  for (let y = Math.floor(fromY); y > fromY - 14; y -= 1) {
    if (world.isSolid(x, y, z)) return y;
  }
  return null;
}

/** Carve a flat terrace at y across a rectangle, filling dips and cutting the hill down. */
function terrace(world, x0, z0, w, d, y, topId = BLOCK.meadow) {
  for (let x = x0; x < x0 + w; x += 1) {
    for (let z = z0; z < z0 + d; z += 1) {
      const top = topNear(world, x, z, y + 7);
      if (top === null) continue;
      if (top > y) {
        for (let yy = y + 1; yy <= top; yy += 1) if (world.isSolid(x, yy, z)) world.set(x, yy, z, AIR);
      } else if (top < y) {
        for (let yy = top + 1; yy <= y; yy += 1) world.set(x, yy, z, BLOCK.loam);
      }
      world.set(x, y, z, topId, 1);
    }
  }
}

/** Rows of golden wheat with a water channel and hay bales at the ends. */
function farm(world, x0, z0, w, d, y) {
  for (let x = x0; x < x0 + w; x += 1) {
    for (let z = z0; z < z0 + d; z += 1) {
      const row = (x - x0) % 4;
      if (row === 2) {
        world.set(x, y, z, BLOCK.water, 1);
        continue;
      }
      world.set(x, y, z, BLOCK.loam, 1);
      if (world.isAir(x, y + 1, z)) world.set(x, y + 1, z, BLOCK.wheat, 1);
    }
  }
  for (let x = x0; x < x0 + w; x += 6) {
    world.set(x, y + 1, z0 - 1, BLOCK.hay, 1);
    world.set(x, y + 1, z0 + d, BLOCK.hay, 1);
  }
}

function greenhouse(world, x0, z0, w, d, y) {
  for (let x = x0; x <= x0 + w; x += 1) {
    for (let z = z0; z <= z0 + d; z += 1) {
      world.set(x, y, z, BLOCK.loam, 1);
      const edge = x === x0 || z === z0 || x === x0 + w || z === z0 + d;
      for (let h = 1; h <= 3; h += 1) {
        if (edge) world.set(x, y + h, z, BLOCK.glass, 1);
        else if (h === 1) world.set(x, y + h, z, (x + z) % 3 === 0 ? BLOCK.wheat : BLOCK.leaf, 1);
      }
      if (edge) world.set(x, y + 4, z, BLOCK.glass, 1);
    }
  }
  // Doorway on the near side.
  const door = x0 + Math.floor(w / 2);
  world.set(door, y + 1, z0 + d, AIR);
  world.set(door, y + 2, z0 + d, AIR);
  world.set(door, y + 3, z0 + d, BLOCK.glass);
  world.set(x0 - 1, y + 1, z0 + d + 1, BLOCK.lantern, 1);
}

function pen(world, x0, z0, w, d, y) {
  for (let x = x0; x <= x0 + w; x += 1) {
    for (let z = z0; z <= z0 + d; z += 1) {
      const edge = x === x0 || z === z0 || x === x0 + w || z === z0 + d;
      if (edge) world.set(x, y + 1, z, BLOCK.fence, 1);
      else world.set(x, y, z, BLOCK.meadow, 1);
    }
  }
  world.set(x0 + 2, y + 1, z0, BLOCK.hay, 1);
  world.set(x0 + 3, y + 1, z0 + 1, BLOCK.hay, 1);
  world.set(x0 + w - 2, y + 2, z0 + d - 2, BLOCK.lantern, 1);
  // Gate gap.
  world.set(x0 + 1, y + 1, z0, AIR);
}

function stall(world, x, y, z, awning) {
  for (const [dx, dz] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
    world.set(x + dx, y + 1, z + dz, BLOCK.fence, 1);
    world.set(x + dx, y + 2, z + dz, BLOCK.fence, 1);
  }
  for (let dx = -1; dx <= 3; dx += 1) {
    for (let dz = -1; dz <= 3; dz += 1) {
      world.set(x + dx, y + 3, z + dz, awning, 1);
    }
  }
  world.set(x, y + 1, z + 2, BLOCK.planks, 1);
  world.set(x + 1, y + 1, z + 2, BLOCK.planks, 1);
  world.set(x + 2, y + 1, z + 2, BLOCK.planks, 1);
  world.set(x + 1, y + 2, z + 1, BLOCK.hay, 1);
  world.set(x - 1, y + 1, z - 1, BLOCK.lantern, 1);
  world.set(x + 3, y + 1, z + 3, BLOCK.lantern, 1);
}

function windmill(world, x, y, z) {
  for (let dy = 0; dy < 7; dy += 1) {
    for (let dx = 0; dx < 5; dx += 1) {
      for (let dz = 0; dz < 5; dz += 1) {
        const ring = dx === 0 || dz === 0 || dx === 4 || dz === 4;
        if (!ring) continue;
        const pane = dy === 3 && dx === 2 && dz === 0;
        world.set(x + dx, y + 1 + dy, z + dz, pane ? BLOCK.window : (dy === 6 ? BLOCK.planks : BLOCK.stone), 1);
      }
    }
  }
  world.set(x + 2, y + 1, z, AIR);
  world.set(x + 2, y + 2, z, AIR);
  world.set(x + 2, y + 8, z + 2, BLOCK.planks, 1);
  world.set(x + 1, y + 8, z + 2, BLOCK.roof, 1);
  world.set(x + 3, y + 8, z + 2, BLOCK.roof, 1);

  const hubX = x + 2;
  const hubY = y + 9;
  const hubZ = z - 1;
  world.set(hubX, hubY, hubZ, BLOCK.window, 1);
  for (let i = 0; i < 4; i += 1) {
    const ax = [1, 0, -1, 0][i];
    const ay = [0, 1, 0, -1][i];
    for (let k = 1; k <= 5; k += 1) {
      world.set(hubX + ax * k, hubY + ay * k, hubZ, BLOCK.wood, 1);
    }
    // A narrow sail of planks instead of a wall of hay, so the wheel reads as a wheel.
    for (let k = 2; k <= 4; k += 1) {
      world.set(hubX + ax * k + (ay !== 0 ? 1 : 0), hubY + ay * k + (ax !== 0 ? 1 : 0), hubZ, BLOCK.planks, 1);
    }
  }
}

function keep(world, x, y, z, size, height, banner, wall = BLOCK.stone) {
  const mid = size >> 1;
  for (let dy = 1; dy <= height; dy += 1) {
    for (let dx = 0; dx < size; dx += 1) {
      for (let dz = 0; dz < size; dz += 1) {
        if (dx === 0 || dz === 0 || dx === size - 1 || dz === size - 1) {
          const slit = dy % 5 === 3 && (dx === mid) && (dz === 0 || dz === size - 1);
          world.set(x + dx, y + dy, z + dz, slit ? BLOCK.window : wall, 1);
        }
      }
    }
  }
  // Turret ring and flag mast: the castle has to read as blue or red from across the sky.
  for (let dx = -1; dx <= size; dx += 1) {
    for (let dz = -1; dz <= size; dz += 1) {
      const edge = dx === -1 || dz === -1 || dx === size || dz === size;
      if (edge && (dx + dz) % 2 === 0) world.set(x + dx, y + height + 1, z + dz, wall, 1);
    }
  }
  for (const dx of [1, size - 2]) world.set(x + dx, y + height - 2, z - 1, banner, 1);
  world.set(x + mid, y + height + 1, z + mid, BLOCK.fence, 1);
  world.set(x + mid, y + height + 2, z + mid, BLOCK.fence, 1);
  world.set(x + mid, y + height + 3, z + mid, banner, 1);
  world.set(x + mid + 1, y + height + 2, z + mid, banner, 1);
  world.set(x + mid - 1, y + height + 2, z + mid, banner, 1);
  world.set(x + mid + 2, y + height + 3, z + mid, banner, 1);
  world.set(x, y + 1, z + mid, BLOCK.torch, 1);
  world.set(x + size - 1, y + 1, z + mid, BLOCK.torch, 1);
}

function citadel(world, cx, cy, cz, banner, wall) {
  keep(world, cx - 4, cy, cz - 4, 9, 15, banner, wall);
  keep(world, cx - 12, cy, cz + 3, 5, 9, banner, wall);
  keep(world, cx + 8, cy, cz - 1, 6, 11, banner, wall);
  // A low curtain wall linking the towers.
  for (let x = -12; x <= 14; x += 1) {
    for (let dz = 0; dz <= 1; dz += 1) {
      const wx = cx + x;
      const wz = cz + 8 + dz;
      if (Math.abs(x) % 3 === 0) world.set(wx, cy + 4, wz, BLOCK.fence, 1);
      if (Math.abs(x) % 6 === 0) world.set(wx, cy + 5, wz, banner, 1);
      world.set(wx, cy + 3, wz, wall, 1);
    }
  }
  world.set(cx - 3, cy + 1, cz + 7, BLOCK.lantern, 1);
  world.set(cx + 4, cy + 1, cz + 7, BLOCK.lantern, 1);
}

function giantTree(world, meta, cx, cy, cz, rnd) {
  const trunkTop = cy + 14;
  for (let y = cy + 1; y <= trunkTop; y += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        world.set(cx + dx, y, cz + dz, BLOCK.wood, 1);
      }
    }
  }
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let k = 1; k <= 5; k += 1) {
      const off = 1 + Math.floor(k / 2);
      world.set(cx + ax * off, trunkTop - 4 + k, cz + az * off, BLOCK.wood, 1);
    }
  }
  const r = 10;
  for (let dx = -r; dx <= r; dx += 1) {
    for (let dz = -r; dz <= r; dz += 1) {
      for (let dy = -4; dy <= 4; dy += 1) {
        const dist = Math.hypot(dx, dz, dy * 1.5);
        if (dist > r) continue;
        if (dist > r - 1.6 && rnd.chance(0.32)) continue;
        if (world.isAir(cx + dx, trunkTop + dy, cz + dz)) {
          world.set(cx + dx, trunkTop + dy, cz + dz, BLOCK.leaf, 1);
        }
      }
    }
  }
  for (let i = 0; i < 16; i += 1) {
    const a = rnd.range(0, Math.PI * 2);
    const rr = rnd.range(3, 8);
    const lx = Math.round(cx + Math.cos(a) * rr);
    const lz = Math.round(cz + Math.sin(a) * rr);
    if (world.isAir(lx, trunkTop - 2, lz)) world.set(lx, trunkTop - 2, lz, BLOCK.lantern, 1);
  }
  meta.canopies.push({ x: cx, y: trunkTop, z: cz, r, dir: 1 });
}

function portalGate(world, x, y, z) {
  for (let dx = -1; dx <= 5; dx += 1) {
    world.set(x + dx, y, z + 1, BLOCK.obsidian, 1);
    world.set(x + dx, y + 1, z, BLOCK.obsidian, 1);
    world.set(x + dx, y + 7, z, BLOCK.obsidian, 1);
  }
  for (let dy = 1; dy <= 7; dy += 1) {
    world.set(x, y + dy, z, BLOCK.obsidian, 1);
    world.set(x + 4, y + dy, z, BLOCK.obsidian, 1);
  }
  for (let dx = 1; dx <= 3; dx += 1) {
    for (let dy = 2; dy <= 6; dy += 1) {
      world.set(x + dx, y + dy, z, BLOCK.portal, 1);
    }
  }
  world.set(x - 1, y + 1, z - 1, BLOCK.lantern, 1);
  world.set(x + 5, y + 1, z - 1, BLOCK.lantern, 1);
}

function waterfall(world, meta, x, y, z, depth) {
  // A three-wide curtain spilling off the rim, its middle column falling furthest.
  for (let dx = -1; dx <= 1; dx += 1) {
    const drop = dx === 0 ? depth : depth - 3;
    world.set(x + dx, y, z, BLOCK.water);
    world.set(x + dx, y - 1, z, BLOCK.water);
    for (let k = 2; k <= drop; k += 1) {
      if (world.get(x + dx, y - k, z) === AIR) world.set(x + dx, y - k, z, BLOCK.water);
    }
    if (world.isAir(x + dx, y, z + 1)) world.set(x + dx, y, z + 1, BLOCK.water);
  }
  meta.falls.push({ x: x + 0.5, y: y - depth * 0.5, z: z + 0.5, depth });
}

function lanternPost(world, x, y, z) {
  world.set(x, y, z, BLOCK.fence);
  world.set(x, y + 1, z, BLOCK.fence);
  world.set(x, y + 2, z, BLOCK.lantern);
}

/** Build the whole archipelago for a seed. */
export function generateWorld(seed) {
  const rnd = createRandom(seed);
  const noise = makeNoise(seed);
  const world = new World();
  const meta = {
    seed,
    crystals: [],
    canopies: [],
    trunks: [],
    torches: [],
    huts: [],
    caves: [],
    pools: [],
    falls: [],
    pens: [],
    lanes: [],
    spawn: { x: 0.5, y: 12, z: 0.5, capDir: 1 },
    islands: [],
  };

  // The home isle: a broad settlement plateau in front of everything.
  const main = buildIsland(world, noise, {
    cx: 0, cy: 12, cz: 0, rx: 30, rz: 24, depth: 9, rise: 3.6,
    surface: BLOCK.meadow, soil: BLOCK.loam, under: BLOCK.stone, rimSpikes: 2,
  });
  meta.islands.push({ cx: 0, cy: 12, cz: 0, rx: 30, rz: 24, capDir: 1 });

  const upside = buildIsland(world, noise, {
    cx: -4, cy: 58, cz: 2, rx: 24, rz: 18, depth: 8, rise: 3.4, capDir: -1,
    surface: BLOCK.meadow, soil: BLOCK.loam, under: BLOCK.stone, rimSpikes: 2,
  });
  meta.islands.push({ cx: -4, cy: 58, cz: 2, rx: 24, rz: 18, capDir: -1 });

  // Satellites: farm isle west, windmill isle east, a keep on each flank, the great tree behind.
  const wheat = buildIsland(world, noise, {
    cx: -46, cy: 14, cz: 26, rx: 14, rz: 12, depth: 6, rise: 2.4,
    surface: BLOCK.meadow, soil: BLOCK.loam, under: BLOCK.stone, rimSpikes: 1,
  });
  meta.islands.push({ cx: -46, cy: 14, cz: 26, rx: 14, rz: 12, capDir: 1 });

  const mill = buildIsland(world, noise, {
    cx: 48, cy: 16, cz: 24, rx: 13, rz: 11, depth: 5, rise: 2.2,
    surface: BLOCK.meadow, soil: BLOCK.loam, under: BLOCK.stone, rimSpikes: 1,
  });
  meta.islands.push({ cx: 48, cy: 16, cz: 24, rx: 13, rz: 11, capDir: 1 });

  const blue = buildIsland(world, noise, {
    cx: -66, cy: 22, cz: -8, rx: 18, rz: 14, depth: 6, rise: 2.6,
    surface: BLOCK.meadow, soil: BLOCK.loam, under: BLOCK.stone, rimSpikes: 2,
  });
  meta.islands.push({ cx: -66, cy: 22, cz: -8, rx: 18, rz: 14, capDir: 1 });

  const red = buildIsland(world, noise, {
    cx: 70, cy: 24, cz: -10, rx: 17, rz: 13, depth: 6, rise: 2.8,
    surface: BLOCK.meadow, soil: BLOCK.loam, under: BLOCK.stone, rimSpikes: 2,
  });
  meta.islands.push({ cx: 70, cy: 24, cz: -10, rx: 17, rz: 13, capDir: 1 });

  const tree = buildIsland(world, noise, {
    cx: -2, cy: 44, cz: -46, rx: 17, rz: 14, depth: 6, rise: 2.4,
    surface: BLOCK.meadow, soil: BLOCK.loam, under: BLOCK.stone, rimSpikes: 1,
  });
  meta.islands.push({ cx: -2, cy: 44, cz: -46, rx: 17, rz: 14, capDir: 1 });

  const portal = buildIsland(world, noise, {
    cx: 84, cy: 44, cz: 12, rx: 11, rz: 9, depth: 4, rise: 1.8,
    surface: BLOCK.obsidian, soil: BLOCK.stone, under: BLOCK.stone,
  });
  meta.islands.push({ cx: 84, cy: 44, cz: 12, rx: 11, rz: 9, capDir: 1 });

  const snow = buildIsland(world, noise, {
    cx: 18, cy: 38, cz: -34, rx: 12, rz: 10, depth: 4, rise: 2,
    surface: BLOCK.snow, soil: BLOCK.snow, under: BLOCK.stone,
  });
  meta.islands.push({ cx: 18, cy: 38, cz: -34, rx: 12, rz: 10, capDir: 1 });

  const orchard = buildIsland(world, noise, {
    cx: -84, cy: 36, cz: 26, rx: 10, rz: 8, depth: 4, rise: 1.8,
  });
  meta.islands.push({ cx: -84, cy: 36, cz: 26, rx: 10, rz: 8, capDir: 1 });

  const isletSpecs = [
    { cx: 34, cy: 30, cz: -26, rx: 7, rz: 6, depth: 4, rise: 2 },
    { cx: -30, cy: 34, cz: 44, rx: 6, rz: 5, depth: 3, rise: 1.6 },
    { cx: 60, cy: 36, cz: -40, rx: 7, rz: 6, depth: 4, rise: 2 },
    { cx: -60, cy: 46, cz: 50, rx: 6, rz: 5, depth: 3, rise: 1.6 },
    { cx: 96, cy: 26, cz: -30, rx: 5, rz: 4, depth: 3, rise: 1.4, surface: BLOCK.sand, soil: BLOCK.sand },
    { cx: -96, cy: 30, cz: -6, rx: 6, rz: 5, depth: 3, rise: 1.6 },
    { cx: 6, cy: 52, cz: -20, rx: 5, rz: 4, depth: 3, rise: 1.4 },
  ];
  const islets = isletSpecs.map((spec) => buildIsland(world, noise, { rimSpikes: 1, ...spec }));
  for (const spec of isletSpecs) meta.islands.push({ ...spec, capDir: 1 });

  // Drifting boulders in the gaps, so the space between islands reads as a place, not a void.
  for (let i = 0; i < 22; i += 1) {
    const angle = rnd.range(0, Math.PI * 2);
    const radius = rnd.range(28, 100);
    const bx = Math.round(Math.cos(angle) * radius);
    const bz = Math.round(Math.sin(angle) * radius) - 6;
    const by = Math.round(rnd.range(20, 60));
    const r = rnd.int(1, 3);
    for (let dx = -r; dx <= r; dx += 1) {
      for (let dz = -r; dz <= r; dz += 1) {
        if (dx * dx + dz * dz > r * r) continue;
        if (world.isAir(bx + dx, by, bz + dz)) {
          world.set(bx + dx, by, bz + dz, rnd.chance(0.25) ? BLOCK.snow : BLOCK.stone);
        }
      }
    }
  }

  // Water and ember pools.
  pool(world, main.spots, 16, 8, 4.6, BLOCK.water, BLOCK.sand, 2);
  pool(world, main.spots, -20, -14, 3.2, BLOCK.lava, BLOCK.stone, 1);
  pool(world, mill.spots, 52, 30, 3.2, BLOCK.water, BLOCK.sand, 2);
  meta.pools.push({ x: 16, y: 12, z: 8 }, { x: -20, y: 12, z: -14 }, { x: 52, y: 16, z: 30 });

  // Flatten the village terrace on the home isle.
  const seat = nearest(main.inner, 0, 0);
  const my = seat.y;
  terrace(world, -20, -15, 42, 30, my);

  // --- the home settlement: farm, greenhouse, cattle pen, houses, market, watchtower
  farm(world, -17, -12, 16, 8, my);
  greenhouse(world, -15, 3, 9, 6, my);
  pen(world, 8, -11, 9, 7, my);
  meta.pens.push({ x: 12.5, z: -7.5, r: 3.2 });
  hut(world, meta, -13, my, -14, 1);
  hut(world, meta, 10, my, 4, 1);
  hut(world, meta, -19, my, -2, 1);
  hut(world, meta, 16, my, 6, 1);
  hut(world, meta, 14, my, -15, 1);
  stall(world, -6, my, 10, BLOCK.bannerBlue);
  stall(world, 0, my, 10, BLOCK.bannerRed);
  stall(world, 5, my, 11, BLOCK.bannerBlue);
  stall(world, 9, my, 10, BLOCK.bannerRed);
  stall(world, -13, my, 10, BLOCK.bannerRed);
  tower(world, meta, -7, my + 1, -16, 1);
  for (let i = -18; i <= 20; i += 6) {
    lanternPost(world, i, my + 1, 8);
    lanternPost(world, i, my + 1, -3);
    lanternPost(world, i, my + 1, 13);
  }
  lanternPost(world, -18, my + 1, 2);
  lanternPost(world, 20, my + 1, 2);
  for (let i = -16; i <= 16; i += 8) {
    lanternPost(world, i, my + 1, 4);
  }
  farm(world, -1, -15, 11, 4, my);
  for (let t = 0; t < 8; t += 1) {
    const spot = nearest(main.inner, 20 - t * 5, 14 + (t % 3) * 4);
    if (spot && world.isAir(spot.x, spot.y + 1, spot.z)) world.set(spot.x, spot.y + 1, spot.z, BLOCK.lantern);
  }
  // Market-square paving and villagers' lanes.
  for (let x = -8; x <= 8; x += 1) {
    for (let z = 6; z <= 9; z += 1) world.set(x, my, z, BLOCK.planks, 1);
  }
  meta.lanes.push({ x: -8, z: 7 }, { x: 8, z: 7 }, { x: 0, z: 12 }, { x: 12, z: 6 });

  // --- the farm isle
  const wheatSeat = nearest(wheat.inner, -46, 26);
  const wy = wheatSeat.y;
  terrace(world, -54, 19, 17, 13, wy);
  farm(world, -53, 21, 14, 8, wy);
  hut(world, meta, -50, wy, 17, 1);
  for (let x = -54; x <= -38; x += 5) lanternPost(world, x, wy + 1, 30);
  meta.pens.push({ x: -44, z: 30, r: 2.4 });
  for (let i = 0; i < 4; i += 1) {
    const spot = pickClear(wheat.inner, rnd);
    if (spot) broadleaf(world, meta, spot.x, spot.y, spot.z, rnd, spot.capDir);
  }

  // --- the windmill isle
  const millSeat = nearest(mill.inner, 48, 24);
  const miy = millSeat.y;
  terrace(world, 41, 17, 15, 12, miy);
  windmill(world, 45, miy, 20);
  hut(world, meta, 54, miy, 27, 1);
  farm(world, 41, 26, 8, 5, miy);
  lanternPost(world, 56, miy + 1, 18);
  for (let i = 0; i < 3; i += 1) {
    const spot = pickClear(mill.inner, rnd);
    if (spot) broadleaf(world, meta, spot.x, spot.y, spot.z, rnd, spot.capDir);
  }

  // --- the keeps
  const blueSeat = nearest(blue.inner, -66, -8);
  terrace(world, -74, -15, 16, 14, blueSeat.y);
  citadel(world, -66, blueSeat.y, -8, BLOCK.bannerBlue, BLOCK.bricksBlue);
  for (let i = 0; i < 4; i += 1) {
    const spot = pickClear(blue.inner, rnd);
    if (spot) pine(world, meta, spot.x, spot.y, spot.z, rnd, spot.capDir);
  }

  const redSeat = nearest(red.inner, 70, -10);
  terrace(world, 62, -17, 16, 14, redSeat.y);
  citadel(world, 70, redSeat.y, -10, BLOCK.bannerRed, BLOCK.bricksRed);
  for (let i = 0; i < 3; i += 1) {
    const spot = pickClear(red.inner, rnd);
    if (spot) broadleaf(world, meta, spot.x, spot.y, spot.z, rnd, spot.capDir);
  }

  // --- the great tree isle
  const treeSeat = nearest(tree.inner, -2, -46);
  giantTree(world, meta, -2, treeSeat.y, -46, rnd);

  // --- the portal isle
  const portalSeat = nearest(portal.inner, 84, 12);
  portalGate(world, 81, portalSeat.y, 8);
  for (let i = 0; i < 6; i += 1) {
    lanternPost(world, 78 + i * 2, portalSeat.y + 1, 16);
  }

  // --- snow and orchard
  const snowSeat = nearest(snow.inner, 18, -34);
  hut(world, meta, 16, snowSeat.y, -37, 1);
  for (let i = 0; i < 5; i += 1) {
    const spot = pickClear(snow.inner, rnd);
    if (spot) pine(world, meta, spot.x, spot.y, spot.z, rnd, spot.capDir);
  }
  const orchardSeat = nearest(orchard.inner, -84, 26);
  for (let i = 0; i < 6; i += 1) {
    const spot = pickClear(orchard.inner, rnd);
    if (spot) broadleaf(world, meta, spot.x, spot.y, spot.z, rnd, spot.capDir);
  }
  lanternPost(world, orchardSeat.x, orchardSeat.y + 1, orchardSeat.z);

  // --- trees on every isle
  for (let i = 0; i < 14; i += 1) {
    const spot = pickClear(main.inner, rnd);
    if (spot) broadleaf(world, meta, spot.x, spot.y, spot.z, rnd, spot.capDir);
  }
  for (let i = 0; i < 4; i += 1) {
    const spot = pickClear(upside.inner, rnd);
    if (spot) broadleaf(world, meta, spot.x, spot.y, spot.z, rnd, -1);
  }
  for (const islet of islets) {
    if (rnd.chance(0.8)) {
      const spot = pickClear(islet.inner, rnd);
      if (spot) broadleaf(world, meta, spot.x, spot.y, spot.z, rnd, spot.capDir);
    }
    // No islet is bare: each one carries a lantern post or a hay store so it has a purpose.
    const perch = pickClear(islet.inner, rnd);
    if (perch) {
      if (rnd.chance(0.55)) {
        lanternPost(world, perch.x, perch.y + 1, perch.z);
      } else {
        world.set(perch.x, perch.y + 1, perch.z, BLOCK.hay, 1);
        world.set(perch.x + 1, perch.y + 1, perch.z, BLOCK.hay, 1);
        const lit = nearest(islet.inner, perch.x + 3, perch.z + 2);
        if (lit) lanternPost(world, lit.x, lit.y + 1, lit.z);
      }
    }
  }

  // --- bridges between the isles
  bridge(world, { x: -24, z: 18 }, { x: -34, z: 24 }, my + 1, wy + 1);
  bridge(world, { x: 26, z: 12 }, { x: 37, z: 22 }, my + 1, miy + 1);
  bridge(world, { x: -26, z: -10 }, { x: -50, z: -8 }, my + 1, blueSeat.y + 2);
  bridge(world, { x: 26, z: -14 }, { x: 55, z: -10 }, my + 1, redSeat.y + 2);

  // --- waterfalls off the rim of five isles
  const fallsAt = [
    [main, 28, -6], [main, -20, -22], [wheat, -40, 20],
    [blue, -74, -2], [red, 78, -2], [tree, 6, -40], [mill, 52, 16],
  ];
  for (const [island, fx, fz] of fallsAt) {
    const lip = nearest(island.spots, fx, fz);
    if (lip) waterfall(world, meta, lip.x, lip.y - 1, lip.z, 14 + Math.round(lip.edge * 20));
  }

  // --- the cave under the home isle, with the first crystal inside it.
  const caveMouth = nearest(main.inner, -18, 10);
  cave(world, meta, Math.round(caveMouth.x), caveMouth.y - 1, Math.round(caveMouth.z), rnd);

  // --- nine crystals, each on ground the player can actually walk to.
  const mainCrystal = nearest(main.inner, 20, -6);
  pod(world, meta, mainCrystal.x, mainCrystal.y + 1, mainCrystal.z, 1);
  world.set(mainCrystal.x + 1, mainCrystal.y + 1, mainCrystal.z, BLOCK.lantern, 1);

  for (const spot of twoSpots(wheat.inner)) pod(world, meta, spot.x, spot.y + 1, spot.z, spot.capDir);
  pod(world, meta, nearest(mill.inner, 52, 30).x, nearest(mill.inner, 52, 30).y + 1, nearest(mill.inner, 52, 30).z, 1);

  const blueCrystal = nearest(blue.inner, -60, -2);
  pod(world, meta, blueCrystal.x, blueCrystal.y + 1, blueCrystal.z, 1);
  const redCrystal = nearest(red.inner, 66, -4);
  pod(world, meta, redCrystal.x, redCrystal.y + 1, redCrystal.z, 1);

  const hangSpots = [nearest(upside.inner, -12, 2), nearest(upside.inner, 6, 12)];
  for (const spot of hangSpots) {
    pod(world, meta, spot.x, spot.y - 1, spot.z, -1);
    world.set(spot.x, spot.y - 2, spot.z, BLOCK.torch, -1);
    meta.torches.push({ x: spot.x, y: spot.y - 2, z: spot.z, capDir: -1 });
  }

  // Ember drips and torches along the underside rim, so the hanging isle reads from below.
  for (const spot of upside.spots) {
    if (spot.edge < 0.1 && rnd.chance(0.05)) {
      world.set(spot.x, spot.y - 1, spot.z, BLOCK.lava, -1);
      meta.pools.push({ x: spot.x, y: spot.y - 1, z: spot.z });
    }
    if (spot.edge < 0.18 && spot.edge > 0.1 && rnd.chance(0.05)) {
      world.set(spot.x, spot.y - 1, spot.z, BLOCK.torch, -1);
      meta.torches.push({ x: spot.x, y: spot.y - 1, z: spot.z, capDir: -1 });
    }
  }

  // Spawn on the home isle, by the market.
  const spawnSpot = nearest(main.inner, 2, 6);
  meta.spawn = { x: spawnSpot.x + 0.5, y: spawnSpot.y + 1, z: spawnSpot.z + 0.5, capDir: 1 };

  return { world, meta };
}

function nearest(spots, x, z) {
  let best = spots[0];
  let bestDistance = Infinity;
  for (const spot of spots) {
    const d = (spot.x - x) ** 2 + (spot.z - z) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = spot;
    }
  }
  return best;
}

function pickClear(spots, rnd) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const spot = spots[Math.floor(rnd() * spots.length)];
    if (spot && spot.edge > 0.28) return spot;
  }
  return null;
}

function twoSpots(spots) {
  const sorted = spots.slice().sort((a, b) => (a.x + a.z) - (b.x + b.z));
  return [sorted[Math.floor(sorted.length * 0.3)], sorted[Math.floor(sorted.length * 0.72)]];
}

import { WORLD } from './config.js';
import { makeRng } from './random.js';
import { isSolid } from './blocks.js';

const SIZE = WORLD.size;
const HEIGHT = WORLD.height;

function idx(x, y, z) {
  return (y * SIZE + z) * SIZE + x;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const blocks = new Uint8Array(SIZE * SIZE * HEIGHT);

  function set(x, y, z, id) {
    if (x < 0 || y < 0 || z < 0 || x >= SIZE || y >= HEIGHT || z >= SIZE) return;
    blocks[idx(x, y, z)] = id;
  }
  function get(x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= SIZE || y >= HEIGHT || z >= SIZE) return 0;
    return blocks[idx(x, y, z)];
  }

  const cx = Math.floor(SIZE / 2);
  const cz = Math.floor(SIZE / 2);

  // Main island slab
  const R = 19;
  for (let z = 0; z < SIZE; z++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (x - cx) / R;
      const dz = (z - cz) / R;
      const r2 = dx * dx + dz * dz;
      if (r2 > 1) continue;
      const noise = Math.floor(rng.random() * 3);
      const topY = 33 + noise;
      const bottomY = 24;
      for (let y = bottomY; y <= topY; y++) {
        let id = 3; // stone
        if (y === topY) id = 1; // grass
        else if (y >= topY - 2) id = 2; // dirt
        set(x, y, z, id);
      }
    }
  }

  // Koi pond (carve water) on top
  const pondCx = cx + 6, pondCz = cz - 4;
  const pondR = 4;
  for (let z = pondCz - pondR; z <= pondCz + pondR; z++) {
    for (let x = pondCx - pondR; x <= pondCx + pondR; x++) {
      const dx = (x - pondCx) / pondR;
      const dz = (z - pondCz) / pondR;
      if (dx * dx + dz * dz > 1) continue;
      // remove top grass/dirt to water level
      for (let y = 30; y <= 36; y++) set(x, y, z, 0);
      set(x, 29, z, 13); // water
      set(x, 28, z, 3); // stone bottom
    }
  }

  // Wooden bridge over pond
  for (let x = pondCx - pondR - 2; x <= pondCx + pondR + 2; x++) {
    const z = pondCz;
    set(x, 30, z, 4); // wood deck
    set(x, 29, z, 4);
  }

  // Paths (stone) connecting center to edges
  for (let i = 0; i < 40; i++) {
    const x = cx + Math.floor(rng.random() * 12) - 6;
    const z = cz + Math.floor(rng.random() * 12) - 6;
    set(x, 33 + (get(x, 33, z) === 1 ? 0 : 0), z, 16);
  }

  // Pagoda at center
  buildPagoda(set, get, cx, cz, 34);

  // Torii gate
  buildTorii(set, get, cx - 12, cz + 10, 33);

  // Sakura trees (12+ big)
  const treeSpots = [];
  for (let i = 0; i < 16; i++) {
    const x = cx + Math.floor(rng.random() * 26) - 13;
    const z = cz + Math.floor(rng.random() * 26) - 13;
    if (get(x, 33, z) !== 1 && get(x, 34, z) !== 1 && get(x, 32, z) !== 1) {
      // ensure ground
      if (get(x, 30, z) === 0) continue;
    }
    treeSpots.push([x, z]);
  }
  for (const [tx, tz] of treeSpots) {
    // find ground y
    let gy = -1;
    for (let y = HEIGHT - 1; y >= 0; y--) {
      if (get(tx, y, tz) === 1) { gy = y; break; }
    }
    if (gy < 0) continue;
    buildTree(set, get, tx, gy + 1, tz, rng);
  }

  // Bamboo clusters
  for (let i = 0; i < 8; i++) {
    const bx = cx + Math.floor(rng.random() * 20) - 10;
    const bz = cz + Math.floor(rng.random() * 20) - 10;
    let gy = -1;
    for (let y = HEIGHT - 1; y >= 0; y--) {
      if (get(bx, y, bz) === 1) { gy = y; break; }
    }
    if (gy < 0) continue;
    for (let k = 0; k < 4; k++) {
      const x = bx + Math.floor(rng.random() * 3) - 1;
      const z = bz + Math.floor(rng.random() * 3) - 1;
      let g2 = -1;
      for (let y = HEIGHT - 1; y >= 0; y--) {
        if (get(x, y, z) === 1) { g2 = y; break; }
      }
      if (g2 < 0) continue;
      const h = 3 + Math.floor(rng.random() * 3);
      for (let y = g2 + 1; y <= g2 + h; y++) set(x, y, z, 7);
    }
  }

  // Flower meadow (dense)
  for (let z = 0; z < SIZE; z++) {
    for (let x = 0; x < SIZE; x++) {
      let gy = -1;
      for (let y = HEIGHT - 1; y >= 0; y--) {
        if (get(x, y, z) === 1) { gy = y; break; }
      }
      if (gy < 0) continue;
      if (rng.random() < 0.35) {
        set(x, gy + 1, z, rng.random() < 0.6 ? 11 : 12);
      }
    }
  }

  // Stone lanterns along paths
  for (let i = 0; i < 12; i++) {
    const x = cx + Math.floor(rng.random() * 20) - 10;
    const z = cz + Math.floor(rng.random() * 20) - 10;
    let gy = -1;
    for (let y = HEIGHT - 1; y >= 0; y--) {
      if (get(x, y, z) === 1) { gy = y; break; }
    }
    if (gy < 0) continue;
    set(x, gy + 1, z, 10);
    set(x, gy + 2, z, 17);
  }

  // Underside decorations: crystals + hanging lanterns + upside-down trees
  for (let i = 0; i < 20; i++) {
    const x = cx + Math.floor(rng.random() * 24) - 12;
    const z = cz + Math.floor(rng.random() * 24) - 12;
    // bottom of slab y around 24; place crystals below
    let by = 23;
    if (get(x, 24, z) === 0) continue;
    set(x, by, z, 14);
    if (rng.random() < 0.5) set(x, by - 1, z, 17);
  }
  // upside-down sakura trees hanging
  for (let i = 0; i < 6; i++) {
    const tx = cx + Math.floor(rng.random() * 20) - 10;
    const tz = cz + Math.floor(rng.random() * 20) - 10;
    if (get(tx, 24, tz) === 0) continue;
    // trunk downward
    const h = 4 + Math.floor(rng.random() * 3);
    for (let k = 1; k <= h; k++) set(tx, 24 - k, tz, 4);
    // canopy downward sphere
    const cy = 24 - h;
    const cr = 3;
    for (let dz = -cr; dz <= cr; dz++)
      for (let dx = -cr; dx <= cr; dx++)
        for (let dy = -cr; dy <= cr; dy++) {
          if (dx * dx + dy * dy + dz * dz > cr * cr) continue;
          const x = tx + dx, y = cy + dy, z = tz + dz;
          if (get(x, y, z) === 0) set(x, y, z, rng.random() < 0.5 ? 5 : 6);
        }
  }
  // mirrored mini-pagoda on underside
  buildPagodaUnder(set, get, cx + 8, cz - 6, 23);

  // Background islets
  const islets = [
    { x: 8, z: 8 }, { x: 56, z: 10 }, { x: 10, z: 56 }, { x: 54, z: 54 },
  ];
  for (const it of islets) {
    const r = 5;
    for (let z = it.z - r; z <= it.z + r; z++) {
      for (let x = it.x - r; x <= it.x + r; x++) {
        const dx = (x - it.x) / r, dz = (z - it.z) / r;
        if (dx * dx + dz * dz > 1) continue;
        const topY = 30 + Math.floor(rng.random() * 2);
        for (let y = 26; y <= topY; y++) {
          set(x, y, z, y === topY ? 1 : (y >= topY - 1 ? 2 : 3));
        }
      }
    }
    // tree on islet
    buildTree(set, get, it.x, 31, it.z, rng);
  }

  // Petals (9 glowing) positions
  const petals = [];
  const petalSpots = [
    [cx, 35, cz],
    [cx - 8, 34, cz + 6],
    [cx + 10, 34, cz - 4],
    [pondCx, 31, pondCz],
    [cx - 14, 34, cz - 10],
    [cx + 4, 22, cz + 2],   // underside
    [cx - 6, 21, cz - 8],
    [cx + 12, 20, cz + 6],
    [cx, 23, cz + 10],
  ];
  for (const [x, y, z] of petalSpots) petals.push({ x, y, z });

  const spawn = { x: cx, y: 36, z: cz + 4 };
  const flipSpawn = { x: cx, y: 22, z: cz + 4 };

  return { size: SIZE, height: HEIGHT, blocks, petals, spawn, flipSpawn, pondCenter: { x: pondCx, z: pondCz } };
}

function buildTree(set, get, tx, baseY, tz, rng) {
  const trunkH = 5 + Math.floor(rng.random() * 3);
  for (let y = baseY; y < baseY + trunkH; y++) set(tx, y, tz, 4);
  const cy = baseY + trunkH;
  const cr = 4;
  for (let dz = -cr; dz <= cr; dz++)
    for (let dx = -cr; dx <= cr; dx++)
      for (let dy = -2; dy <= 2; dy++) {
        if (dx * dx + dy * dy * 2 + dz * dz > cr * cr) continue;
        const x = tx + dx, y = cy + dy, z = tz + dz;
        if (get(x, y, z) === 0) set(x, y, z, rng.random() < 0.5 ? 5 : 6);
      }
}

function buildPagoda(set, get, cx, cz, baseY) {
  // tiers
  const tiers = [
    { w: 7, h: 2, y: baseY },
    { w: 5, h: 2, y: baseY + 2 },
    { w: 3, h: 2, y: baseY + 4 },
  ];
  for (const t of tiers) {
    for (let z = cz - t.w; z <= cz + t.w; z++) {
      for (let x = cx - t.w; x <= cx + t.w; x++) {
        // only perimeter-ish solid floor + walls? simple: fill platform
        set(x, t.y, z, 8);
        set(x, t.y + 1, z, x === cx - t.w || x === cx + t.w || z === cz - t.w || z === cz + t.w ? 8 : 0);
      }
    }
    // roof trim gold
    for (let z = cz - t.w - 1; z <= cz + t.w + 1; z++) {
      for (let x = cx - t.w - 1; x <= cx + t.w + 1; x++) {
        if (x === cx - t.w - 1 || x === cx + t.w + 1 || z === cz - t.w - 1 || z === cz + t.w + 1) {
          set(x, t.y + 2, z, 15);
        }
      }
    }
  }
  // lanterns
  set(cx - 4, baseY + 1, cz - 4, 17);
  set(cx + 4, baseY + 1, cz - 4, 17);
  set(cx - 4, baseY + 1, cz + 4, 17);
  set(cx + 4, baseY + 1, cz + 4, 17);
  // gold spire
  for (let y = baseY + 8; y <= baseY + 11; y++) set(cx, y, cz, 9);
}

function buildTorii(set, get, x, z, baseY) {
  // pillars
  for (let y = baseY; y <= baseY + 6; y++) {
    set(x, y, z, 8);
    set(x + 6, y, z, 8);
  }
  // top beam
  for (let dx = -1; dx <= 7; dx++) {
    set(x + dx, baseY + 5, z, 8);
    set(x + dx, baseY + 6, z, 8);
  }
}

function buildPagodaUnder(set, get, cx, cz, baseY) {
  // small upside-down: roof at baseY, going down
  for (let z = cz - 4; z <= cz + 4; z++) {
    for (let x = cx - 4; x <= cx + 4; x++) {
      set(x, baseY, z, 15);
    }
  }
  for (let y = baseY - 1; y >= baseY - 3; y--) {
    for (let z = cz - 3; z <= cz + 3; z++) {
      for (let x = cx - 3; x <= cx + 3; x++) {
        if (x === cx - 3 || x === cx + 3 || z === cz - 3 || z === cz + 3) set(x, y, z, 8);
      }
    }
  }
  set(cx, baseY - 4, cz, 14);
}

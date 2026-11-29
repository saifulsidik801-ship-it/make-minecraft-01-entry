// blocks.js — every block type in Sakura Hollow.
// The world generator, the world view and the hotbar all speak in these ids.
// AIR is 0; every other block gets a small integer id, a display name, a base
// colour, an optional cap colour (the top face of grass, roofs, blossom...),
// solidity, and a glow amount (0 = matte, 1 = fully glowing).

export const AIR = 0;

const DEFS = [
  // name, colour, cap, solid, glow
  ['grass', 0x58a13e, 0x6fbf4f, true, 0],
  ['dirt', 0x8a6a45, 0x8a6a45, true, 0],
  ['stone', 0x8d8d94, 0x9a9aa2, true, 0],
  ['cliff', 0x76767e, 0x83838c, true, 0],
  ['moss', 0x4e8f3a, 0x5da244, true, 0],
  ['path', 0xc9bd9c, 0xd8cdb0, true, 0],
  ['statue', 0x9aa0a8, 0xa8aeb6, true, 0],
  ['lantern', 0x8a7a5a, 0xffd49a, true, 0.8],
  ['sakuraleaves', 0xef9ec4, 0xf7c2da, true, 0],
  ['sakurawood', 0x6b4a2f, 0x7d5a3a, true, 0],
  ['roof', 0xa83226, 0xc0392b, true, 0],
  ['ridge', 0x5a3a28, 0x6e4630, true, 0],
  ['gold', 0xf2c14e, 0xffd97a, true, 0.9],
  ['plaster', 0xf2e8d5, 0xfaf3e6, true, 0],
  ['vermillion', 0xc0392b, 0xd94a38, true, 0],
  ['darkwood', 0x4a3220, 0x5a3d28, true, 0],
  ['tatami', 0xc9b458, 0xd8c46a, true, 0],
  ['shoji', 0xf5f0dc, 0xfffaf0, true, 0],
  ['blossom', 0xffc0d4, 0xffd9e8, true, 0],
  ['futon', 0x7a9cc6, 0x8fb0d8, true, 0],
  ['water', 0x5aa8d8, 0x7cc0e8, false, 0],
  ['flowerYellow', 0xf2d13d, 0xffe066, false, 0],
  ['flowerWhite', 0xffffff, 0xffffff, false, 0],
  ['petalbase', 0xd8c8d0, 0xf3a9bd, true, 0.4],
];

export const BLOCK = {};
const BY_ID = [];

for (let i = 0; i < DEFS.length; i++) {
  const [name, color, cap, solid, glow] = DEFS[i];
  const id = i + 1;
  BLOCK[name] = id;
  BY_ID[id] = { id, name, color, cap, solid, glow };
}

const AIR_DEF = { id: AIR, name: 'air', color: 0x000000, cap: 0x000000, solid: false, glow: 0 };

// The hotbar order lives in config.js; these are all the placeable block names.
export const BLOCK_NAMES = DEFS.map((d) => d[0]);

export function idOf(name) {
  const id = BLOCK[name];
  return id === undefined ? AIR : id;
}

export function defOf(id) {
  return BY_ID[id] || AIR_DEF;
}

export function nameOf(id) {
  return (BY_ID[id] || AIR_DEF).name;
}

// The two little flowers that grow on the grass are drawn as crossed quads,
// not solid cubes — the world view checks this set before meshing.
export const PLANTED_IDS = new Set([BLOCK.flowerYellow, BLOCK.flowerWhite]);

export function isPlantId(id) {
  return PLANTED_IDS.has(id);
}

// A small swatch for the hotbar UI: the block's display colour as #rrggbb.
export function cssColor(id) {
  const c = defOf(id).color;
  return '#' + c.toString(16).padStart(6, '0');
}

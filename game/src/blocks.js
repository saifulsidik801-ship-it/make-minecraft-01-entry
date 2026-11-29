// The palette of Sakura Hollow. Ids stay small so a cell is cheap; each entry describes the
// colour, whether it stops a body, the cap plate that catches light on top, and whether it
// glows. Water and flowers are handled specially by the renderer.

export const AIR = 0;

export const BLOCK = {
  grass: 1,
  dirt: 2,
  stone: 3,
  moss: 4,
  path: 5,
  cliff: 6,
  sakurawood: 7,
  sakuraleaves: 8,
  blossom: 9,
  darkwood: 10,
  plaster: 11,
  vermillion: 12,
  roof: 13,
  ridge: 14,
  lantern: 15,
  water: 16,
  flowerYellow: 17,
  flowerWhite: 18,
  bamboo: 19,
  gold: 20,
  statue: 21,
  petalbase: 22,
  tatami: 23,
  shoji: 24,
  futon: 25,
};

// id, name, base colour, then the fields that differ from the quiet defaults.
const PALETTE = [
  [BLOCK.grass, 'Grass', 0x6f9448, { cap: 0x8cb35c, placeable: true, label: 'Grass' }],
  [BLOCK.dirt, 'Earth', 0x7a5a3e, { cap: 0x8d6b4a, placeable: true, label: 'Earth' }],
  [BLOCK.stone, 'Stone', 0x8d918f, { cap: 0xa9aca7, placeable: true, label: 'Stone' }],
  [BLOCK.moss, 'Moss stone', 0x5f7e4f, { cap: 0x799a60, placeable: true, label: 'Moss' }],
  [BLOCK.path, 'Path slab', 0xb9b3a4, { cap: 0xd2ccbd, placeable: true, label: 'Path' }],
  [BLOCK.cliff, 'Cliff rock', 0x7f8a94, { cap: 0x9aa4ab, placeable: true, label: 'Cliff' }],
  [BLOCK.sakurawood, 'Sakura trunk', 0x513a37, { cap: 0x6b4a44, placeable: true, label: 'Trunk' }],
  [BLOCK.sakuraleaves, 'Sakura bough', 0xf2b6c7, { cap: 0xfbd2dd, glow: 0.1, placeable: true, label: 'Sakura' }],
  [BLOCK.blossom, 'Blossom', 0xe895ad, { cap: 0xf7bccd, glow: 0.16, placeable: true, label: 'Blossom' }],
  [BLOCK.darkwood, 'Cedar beam', 0x3a2b28, { cap: 0x4c3a34, placeable: true, label: 'Cedar' }],
  [BLOCK.plaster, 'Washi wall', 0xe9dfc8, { cap: 0xf5edda, placeable: true, label: 'Washi' }],
  [BLOCK.vermillion, 'Vermillion', 0xb84a36, { cap: 0xd06449, placeable: true, label: 'Vermillion' }],
  [BLOCK.roof, 'Roof tile', 0x9a4a37, { cap: 0xba6449, placeable: true, label: 'Roof' }],
  [BLOCK.ridge, 'Roof ridge', 0x4a2f28, { cap: 0x6b473a, placeable: true, label: 'Ridge' }],
  [BLOCK.lantern, 'Stone lantern', 0xa79c88, { cap: 0xffd89a, glow: 1.15, placeable: true, label: 'Lantern' }],
  [BLOCK.water, 'Pond water', 0x6fb6c9, { solid: false, opacity: 0.72, glow: 0.1, label: 'Water' }],
  [BLOCK.flowerYellow, 'Rapeseed', 0xf0cf4a, { solid: false, glow: 0.16, label: 'Rapeseed' }],
  [BLOCK.flowerWhite, 'White bloom', 0xf2ede2, { solid: false, label: 'Bloom' }],
  [BLOCK.bamboo, 'Bamboo', 0x7fa45a, { cap: 0x9cbd6d, placeable: true, label: 'Bamboo' }],
  [BLOCK.gold, 'Gold trim', 0xd0a24f, { cap: 0xf0c978, glow: 0.55, placeable: true, label: 'Gold' }],
  [BLOCK.statue, 'Shrine stone', 0xa9b2b6, { cap: 0xc4cccd, placeable: true, label: 'Shrine stone' }],
  [BLOCK.petalbase, 'Petal pedestal', 0x9c5a6b, { cap: 0xc47c8e, placeable: true, label: 'Pedestal' }],
  [BLOCK.tatami, 'Tatami', 0xbcb27a, { cap: 0xd3c893, placeable: true, label: 'Tatami' }],
  [BLOCK.shoji, 'Shoji paper', 0xf5edd9, { cap: 0xfff8e8, glow: 0.55, placeable: true, label: 'Shoji' }],
  [BLOCK.futon, 'Rolled futon', 0xeee6d6, { cap: 0xfbf6ec, placeable: true, label: 'Futon' }],
];

const BASE = { solid: true, opacity: 1, damage: 0, glow: 0, cap: 0 };

export const BLOCK_DEFS = [];

for (const [id, name, color, extra] of PALETTE) {
  BLOCK_DEFS[id] = { id, name, color, ...BASE, ...extra };
}

/** A definition for any id, with a harmless stand-in for air or an unknown block. */
export function defOf(id) {
  return BLOCK_DEFS[id] || {
    id: AIR, name: 'Air', color: 0x000000, solid: false, opacity: 1, damage: 0, glow: 0, cap: 0,
  };
}

export function idOf(name) {
  return Object.hasOwn(BLOCK, name) ? BLOCK[name] : AIR;
}

/** The words the hotbar and banners use for a block. */
export function labelOf(id) {
  const def = defOf(id);
  return def.label || def.name;
}
// restored from 09186b6

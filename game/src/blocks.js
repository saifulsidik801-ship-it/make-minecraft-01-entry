// The handful of block kinds the archipelago is made of, each with its own colour, gloss and
// behaviour. Ids are small numbers so the world grid stays cheap; `solid` decides collision.

export const AIR = 0;

export const BLOCK = {
  meadow: 1,
  loam: 2,
  stone: 3,
  snow: 4,
  sand: 5,
  wood: 6,
  leaf: 7,
  planks: 8,
  roof: 9,
  window: 10,
  torch: 11,
  lava: 12,
  water: 13,
  crystalbase: 14,
  wheat: 15,
  hay: 16,
  glass: 17,
  bannerBlue: 18,
  bannerRed: 19,
  portal: 20,
  obsidian: 21,
  lantern: 22,
  fence: 23,
  bricksBlue: 24,
  bricksRed: 25,
};

const DEFS = [];

function define(id, name, color, extra = {}) {
  DEFS[id] = { id, name, color, solid: true, opacity: 1, damage: 0, glow: 0, cap: 0, ...extra };
}

define(BLOCK.meadow, 'Meadow', 0x74a85a, { cap: 0xa2d473, placeable: true, label: 'Meadow' });
define(BLOCK.loam, 'Loam', 0x8a6240, { placeable: true, label: 'Loam' });
define(BLOCK.stone, 'Stone', 0x8f877c, { placeable: true, label: 'Stone' });
define(BLOCK.snow, 'Snow', 0xf1f0ea, { cap: 0xffffff, placeable: true, label: 'Snow' });
define(BLOCK.sand, 'Sand', 0xe2bf82, { cap: 0xf4dca8, placeable: true, label: 'Sand', faller: true });
define(BLOCK.wood, 'Bark', 0x7a5439, { placeable: true, label: 'Bark' });
define(BLOCK.leaf, 'Canopy', 0x4f9a5f, { label: 'Canopy' });
define(BLOCK.planks, 'Planks', 0xc79a66, { placeable: true, label: 'Planks' });
define(BLOCK.roof, 'Roof', 0xc05c43, { label: 'Roof' });
define(BLOCK.window, 'Window', 0xffd39a, { glow: 1.0, label: 'Window' });
define(BLOCK.torch, 'Torch', 0xffb469, { solid: false, glow: 1.5, placeable: true, label: 'Torch' });
define(BLOCK.lava, 'Emberflow', 0xff8442, { glow: 1.35, damage: 26, label: 'Emberflow' });
define(BLOCK.water, 'Pool', 0x55b8d6, { solid: false, opacity: 0.55, label: 'Pool' });
define(BLOCK.crystalbase, 'Plinth', 0x6a74a8, { label: 'Plinth' });
define(BLOCK.wheat, 'Wheat', 0xd9b23f, { solid: false, label: 'Wheat' });
define(BLOCK.hay, 'Hay', 0xd6a938, { cap: 0xe7c35a, placeable: true, label: 'Hay' });
define(BLOCK.glass, 'Glass', 0xbfe6f2, { opacity: 0.28, label: 'Glass' });
define(BLOCK.bannerBlue, 'Banner', 0x3f6fd8, { solid: false, glow: 0.25, label: 'Banner' });
define(BLOCK.bannerRed, 'Banner', 0xc8453f, { solid: false, glow: 0.25, label: 'Banner' });
define(BLOCK.portal, 'Portal', 0xa05cff, { solid: false, glow: 2.6, label: 'Portal' });
define(BLOCK.obsidian, 'Nightstone', 0x3a3350, { label: 'Nightstone' });
define(BLOCK.lantern, 'Lantern', 0xffc978, { solid: false, glow: 2.0, label: 'Lantern' });
define(BLOCK.fence, 'Rail', 0x8a6a45, { solid: false, label: 'Rail' });
define(BLOCK.bricksBlue, 'Bluestone', 0x4667a6, { label: 'Bluestone' });
define(BLOCK.bricksRed, 'Redstone', 0x9e4238, { label: 'Redstone' });

export const BLOCK_DEFS = DEFS;

export function defOf(id) {
  return DEFS[id] || DEFS[0] || { id: 0, name: 'Air', color: 0x000000, solid: false, opacity: 1, damage: 0, glow: 0, cap: 0 };
}

export function idOf(name) {
  return BLOCK[name] ?? AIR;
}

export function labelOf(id) {
  const def = defOf(id);
  return def.label || def.name;
}

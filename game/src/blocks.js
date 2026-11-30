// Block type table: id -> { name, color (hex), emissive, transparent }
export const BLOCKS = {
  0: { name: 'air', color: 0x000000, transparent: true },
  1: { name: 'grass', color: 0x4caf50 },
  2: { name: 'dirt', color: 0x8d6e63 },
  3: { name: 'stone', color: 0x9e9e9e },
  4: { name: 'wood', color: 0x6d4c41 },
  5: { name: 'sakura_leaf', color: 0xff9ec7 },
  6: { name: 'sakura_leaf2', color: 0xffb7d9 },
  7: { name: 'bamboo', color: 0x7cb342 },
  8: { name: 'pagoda_red', color: 0xd42b2b },
  9: { name: 'gold', color: 0xffd54f, emissive: 0x332200 },
  10: { name: 'stone_lantern', color: 0xbdbdbd },
  11: { name: 'flower_pink', color: 0xff80ab },
  12: { name: 'flower_white', color: 0xfff8e1 },
  13: { name: 'water', color: 0x26c6da, transparent: true },
  14: { name: 'crystal', color: 0xb388ff, emissive: 0x442266 },
  15: { name: 'roof_tile', color: 0x8e2a2a },
  16: { name: 'path', color: 0xcfd8dc },
  17: { name: 'lantern', color: 0xffb74d, emissive: 0x663300 },
  18: { name: 'glow_petal', color: 0xff80ab, emissive: 0x882244 },
};

export function blockInfo(id) {
  return BLOCKS[id] || BLOCKS[0];
}

export function isSolid(id) {
  return id !== 0 && id !== 13;
}

export function isTransparent(id) {
  return id === 0 || id === 13 || id === 5 || id === 6 || id === 11 || id === 12;
}

// Sakura Hollow — configuration constants
export const SEED_DEFAULT = 12345;

export const WORLD = {
  size: 64,
  height: 64,
};

export const BLOCK_SIZE = 1;

// Player
export const PLAYER = {
  width: 0.6,
  height: 1.8,
  speed: 5.5,
  jump: 8.0,
  gravity: 22.0,
  reach: 6.0,
};

// Timer
export const TIMER_SECONDS = 600;
export const PETAL_COUNT = 9;

// Palette (hex numbers for Three.js)
export const PALETTE = {
  skyTop: 0xffb088,
  skyBottom: 0x7ec8e3,
  sun: 0xfff2cc,
  grass: 0x4caf50,
  grassLight: 0x66bb6a,
  dirt: 0x8d6e63,
  stone: 0x9e9e9e,
  wood: 0x6d4c41,
  woodLight: 0x8d6e63,
  sakuraLeaf: 0xff9ec7,
  sakuraLeaf2: 0xffb7d9,
  bamboo: 0x7cb342,
  pagodaRed: 0xd42b2b,
  gold: 0xffd54f,
  lantern: 0xffb74d,
  flowerPink: 0xff80ab,
  flowerWhite: 0xfff8e1,
  water: 0x26c6da,
  crystal: 0xb388ff,
  stoneLantern: 0xbdbdbd,
  roofTile: 0x8e2a2a,
  path: 0xcfd8dc,
  petalGlow: 0xff80ab,
};

export const FOG_COLOR = 0xffc8a2;
export const FOG_NEAR = 40;
export const FOG_FAR = 120;

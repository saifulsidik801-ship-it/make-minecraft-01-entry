// Sakura Hollow tuning: world size, blocks, player, gravity.
export const STEP = 1 / 60;
export const VIEW = { width: 1280, height: 720 };
export const FOV = 70;
export const WORLD = { w: 72, h: 48, d: 72 };
export const GRAVITY = 26;
export const PLAYER = { width: 0.6, height: 1.7, speed: 5.2, jump: 8.5, reach: 7.0 };
export const REACH = 6.0;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const WOOD = 4;
export const PLANK = 5;
export const ROOF = 6;
export const BRICK = 7;
export const FLOWER = 8;
export const SAKURA = 9;
export const LOG = 10;
export const WATER = 11;
export const TATAMI = 12;
export const TABLE = 13;
export const LANTERN = 14;
export const SHELF = 15;
export const CUSHION = 16;
export const STATUE = 17;
export const FOUNTAIN = 18;

export const BLOCKS = [
  { name: 'Air', color: null, solid: false },
  { name: 'Grass', color: 0x5fa84a, solid: true },
  { name: 'Dirt', color: 0x8a6240, solid: true },
  { name: 'Stone', color: 0x7a7f87, solid: true },
  { name: 'Wood', color: 0x8b5a2b, solid: true },
  { name: 'Plank', color: 0xc9a26a, solid: true },
  { name: 'Roof', color: 0xb33a2b, solid: true },
  { name: 'Brick', color: 0x9a938a, solid: true },
  { name: 'Flower', color: 0xf2d43a, solid: false },
  { name: 'Sakura', color: 0xf2a7c4, solid: false },
  { name: 'Log', color: 0x5a3a1f, solid: true },
  { name: 'Water', color: 0x3a86c9, solid: false },
  { name: 'Tatami', color: 0xc9b27a, solid: true },
  { name: 'Table', color: 0x6b4423, solid: true },
  { name: 'Lantern', color: 0xffd27a, solid: true },
  { name: 'Shelf', color: 0x7a5230, solid: true },
  { name: 'Cushion', color: 0xc94a5a, solid: false },
  { name: 'Statue', color: 0xb8b0a0, solid: true },
  { name: 'Fountain', color: 0x8a8f96, solid: true },
];

export const HOTBAR = [PLANK, BRICK, WOOD, STONE, LANTERN];
export const BEST_KEY = 'sakura-hollow-best';
export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_LOST = 'lost';
export const MODE_WON = 'won';
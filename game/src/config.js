// The numbers the whole game shares: the fixed step, the player's body and the goal.

export const STEP = 1 / 60;
export const DEFAULT_SEED = 20261128;

/** How far the player can break or place from the eye. */
export const REACH = 6.2;

/** Crystals to gather before the run is won. */
export const GOAL_CRYSTALS = 9;

/** The void starts this far beyond the isles, in either gravity direction. */
export const VOID_Y = 128;

export const PLAYER = {
  width: 0.62,
  height: 1.78,
  eye: 1.56,
  speed: 6.1,
  jump: 8.7,
  gravity: 27,
  terminal: 42,
};

export const START_STOCK = 18;

export const TITLE = 'Tumble Isles';

/** Hotbar order and the starting stock of each block. */
export const HOTBAR = ['meadow', 'loam', 'stone', 'sand', 'wood', 'planks', 'torch'];

export const VIEW = {
  fov: 62,
  near: 0.08,
  far: 1800,
  thirdDistance: 8.5,
  thirdHeight: 2.2,
};

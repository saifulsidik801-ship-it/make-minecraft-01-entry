// Shared constants. Anything two modules must agree on sits here: the simulation tick, the
// cloud sea that ends a fall, the walker's body, the reach, the petal goal and the camera.

/** Fixed simulation step in seconds. */
export const STEP = 1 / 60;

/** Seed used when the address bar does not name one. */
export const DEFAULT_SEED = 20261128;

/** How far the pick reaches from the eye. */
export const REACH = 6.0;

/** The pagoda bell rings once this many petals are home. */
export const GOAL_PETALS = 9;

/** Top of the cloud sea. Sink under it and the wind carries you back to the path. */
export const CLOUD_SEA_Y = -22;

/** Above this the sky is empty. */
export const VOID_Y = 190;

/** The walker: a slim box in a travelling coat, plus the forces that move it. */
export const PLAYER = {
  width: 0.62,
  height: 1.78,
  eye: 1.56,
  speed: 6.15,
  jump: 8.8,
  gravity: 27,
  terminal: 44,
};

/** Blocks of each kind given out at the start of a run. */
export const START_STOCK = 18;

export const TITLE = 'Sakura Hollow';

/** Seven placeable kinds, in hotbar order. */
export const HOTBAR = ['grass', 'stone', 'path', 'sakurawood', 'sakuraleaves', 'lantern', 'roof'];

/** Camera settings shared by the live view and screenshot staging. */
export const VIEW = {
  fov: 61,
  near: 0.08,
  far: 2600,
  thirdDistance: 9.0,
  thirdHeight: 2.4,
};
// restored from commit 09186b6

export const SEED = 7;

export const CONFIG = Object.freeze({
  worldSize: { x: 96, y: 48, z: 96 },
  blockSize: 1,
  seed: SEED,
  gravity: 22,
  jumpSpeed: 9,
  walkSpeed: 6,
  flipKeys: ['KeyF', 'KeyG'],
  breakKey: 'mouse-left',
  placeKey: 'mouse-right',
  restartKey: 'KeyR',
  petalGoal: 9,
  dayLength: 300,
  renderDistance: 64,
  fogNear: 40,
  fogFar: 90,
  fogColor: 0xa8d4f0,
  chunkSize: 16,
});

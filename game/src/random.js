export function createRandom(seed) {
  let state = seed >>> 0;
  const draw = function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  draw.range = (lo, hi) => lo + draw() * (hi - lo);
  draw.int = (lo, hi) => Math.floor(lo + draw() * (hi - lo + 1)); // inclusive both ends
  draw.chance = (p) => draw() < p;
  draw.pick = (list) => list[Math.floor(draw() * list.length)];
  draw.shuffle = (list) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(draw() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  };
  return draw;
}
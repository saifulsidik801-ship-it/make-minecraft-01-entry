// A tiny deterministic PRNG (mulberry32) so a seed always builds the same archipelago.

export function createRandom(seed) {
  let a = seed >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rnd.range = (lo, hi) => lo + (hi - lo) * rnd();
  rnd.int = (lo, hi) => Math.floor(rnd.range(lo, hi + 1));
  rnd.chance = (p) => rnd() < p;
  rnd.pick = (list) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
  return rnd;
}

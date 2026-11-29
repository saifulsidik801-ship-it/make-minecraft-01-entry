// One tiny deterministic generator (mulberry32) for the whole island. The same seed always grows
// the same trees, so the screenshot seeds and a player's restart stay honest.

export function createRandom(seed) {
  let word = seed >>> 0;

  function draw() {
    word = (word + 0x6d2b79f5) | 0;
    let mix = word;
    mix = Math.imul(mix ^ (mix >>> 15), mix | 1);
    mix ^= mix + Math.imul(mix ^ (mix >>> 7), mix | 61);
    return ((mix ^ (mix >>> 14)) >>> 0) / 4294967296;
  }

  /** A real number in [lo, hi). */
  draw.range = (lo, hi) => lo + (hi - lo) * draw();

  /** A whole number in [lo, hi]. */
  draw.int = (lo, hi) => Math.floor(draw.range(lo, hi + 1));

  /** True with probability p. */
  draw.chance = (p) => draw() < p;

  /** One element of a non-empty list. */
  draw.pick = (list) => list[Math.min(list.length - 1, Math.floor(draw() * list.length))];

  /** A fresh copy of list in random order. */
  draw.shuffle = (list) => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(draw() * (i + 1));
      const swap = out[i];
      out[i] = out[j];
      out[j] = swap;
    }
    return out;
  };

  return draw;
}

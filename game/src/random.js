export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const rnd = mulberry32(seed);
  return {
    next() { return rnd(); },
    range(a, b) { return a + (b - a) * rnd(); },
    int(a, b) { return Math.floor(a + rnd() * (b - a + 1)); },
    pick(arr) { return arr[Math.floor(rnd() * arr.length)]; },
    chance(p) { return rnd() < p; },
  };
}

// Seeded RNG (mulberry32). Deterministic for ?seed=N.
export function mulberry32(seed) {
  let t = (seed >>> 0) || 1;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const r = mulberry32(seed);
  return {
    random: () => r(),
    int: (min, max) => min + Math.floor(r() * (max - min + 1)),
    float: (min, max) => min + r() * (max - min),
    pick: (arr) => arr[Math.floor(r() * arr.length)],
    bool: (p = 0.5) => r() < p,
  };
}

export function seedFromUrl() {
  try {
    const u = new URL(window.location.href);
    const s = u.searchParams.get('seed');
    if (s !== null) return parseInt(s, 10) || 1;
  } catch (e) {}
  return null;
}

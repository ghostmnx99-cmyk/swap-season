// Seeded random numbers. Every match gets its own stream from (season seed, fixture),
// so the same seed and the same decisions always replay the same season.
export function hash(...parts) {
  let h = 2166136261;
  for (const c of parts.join('|')) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (n) => Math.floor(r() * n);
  r.norm = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307 * r());
  r.pois = (l) => {
    const L = Math.exp(-l);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= r();
    } while (p > L);
    return k - 1;
  };
  r.pick = (list, w) => {
    let t = 0;
    const ws = list.map(w);
    for (const x of ws) t += x;
    if (t <= 0) return null;
    let q = r() * t;
    for (let i = 0; i < list.length; i++) {
      q -= ws[i];
      if (q < 0) return list[i];
    }
    return list[list.length - 1];
  };
  return r;
}

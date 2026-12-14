export type Random = () => number;

export function randomSource(seed?: number): Random {
  if (seed !== undefined) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pool = new Uint32Array(4096);
  let i = pool.length;
  return () => {
    if (i === pool.length) {
      globalThis.crypto.getRandomValues(pool);
      i = 0;
    }
    return pool[i++] / 4294967296;
  };
}

export function sampleIndices(
  indices: number[],
  count: number,
  random: Random,
) {
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (indices.length - i));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, count);
}

import type { DeterministicConfig } from './types';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function readDeterministicConfig(): DeterministicConfig {
  if (typeof window === 'undefined') return { seed: 397, frozenTimeSec: null };
  try {
    const params = new URLSearchParams(window.location.search);
    const rawSeed = params.get('seed');
    const rawT = params.get('t');
    const seed = rawSeed && /^\d+$/.test(rawSeed) ? Number(rawSeed) : 397;
    const frozenTimeSec = rawT !== null && !Number.isNaN(Number(rawT)) ? Number(rawT) : null;
    return { seed, frozenTimeSec };
  } catch {
    return { seed: 397, frozenTimeSec: null };
  }
}

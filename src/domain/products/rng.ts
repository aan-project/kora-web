// A small deterministic random source for the demo data of the product catalogue (the same text always gives the same numbers).
export function hash(s: string): number { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
export function rng(seed: string): () => number {
  let a = hash(seed) || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const between = (r: () => number, a: number, b: number, d = 2): number => Math.round((a + (b - a) * r()) * 10 ** d) / 10 ** d;

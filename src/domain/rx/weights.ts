// Score weights and star mapping of the recommendation engine (prototype RX_F, RXW_DEF, rxwOk, STAR_MIN, starsOf).
export const RX_F = ['needs', 'signal', 'outcome', 'timing', 'data'] as const;
export type RxFactor = (typeof RX_F)[number];
export type RxWeights = Record<RxFactor, number>;
export const RXW_DEF: Readonly<RxWeights> = { needs: 30, signal: 25, outcome: 20, timing: 15, data: 10 };
/** Weights are valid when every factor is an integer 0..100 and they add up to exactly 100. */
export const rxwOk = (w: unknown): w is RxWeights => {
  const o = w as Record<string, number> | null;
  return !!o && RX_F.every((k) => Number.isInteger(o[k]) && o[k] >= 0 && o[k] <= 100) && RX_F.reduce((n, k) => n + o[k], 0) === 100;
};
export const STAR_MIN = [85, 70, 55, 40] as const;
export const starsOf = (s: number | null): number => (s == null ? 0 : 5 - STAR_MIN.filter((m) => s < m).length);

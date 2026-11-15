// Saved recommendation configuration (prototype RXW / RXW_KEY / rxwSave and PCAT / PCAT_KEY / savePcat / the product rate handler). Stored under the React keys `rxw` and `pcat`.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import type { Product } from './catalog.ts';
import { RXW_DEF, RX_F, rxwOk, type RxWeights } from './weights.ts';

export const RXW_KEY = 'rxw';
export const PCAT_KEY = 'pcat';

/** The saved weights when they are valid (integers 0..100 adding up to 100), otherwise the defaults. */
export function loadWeights(): RxWeights {
  const w = readJSON<unknown>(RXW_KEY, null);
  return rxwOk(w) ? { ...w } : { ...RXW_DEF };
}
export const saveWeights = (w: RxWeights): void => { writeJSON(RXW_KEY, w); };
/** Activity-log diff of a weights change: only the factors that changed, as "30%" -> "40%". */
export const weightsDiff = (cur: RxWeights, next: RxWeights): [string, string, string][] =>
  RX_F.filter((k) => cur[k] !== next[k]).map((k) => ['rx.f.' + k, cur[k] + '%', next[k] + '%']);
/** What the form holds -> numbers (prototype: Number(W.v[k])); an empty field is 0. */
export const weightsOf = (v: Record<string, string | number>): RxWeights => Object.fromEntries(RX_F.map((k) => [k, Number(v[k])])) as RxWeights;

type Saved = Record<string, { avail?: unknown } | undefined>;
/** Applies the saved availability to the catalogue (rule PD-02: rates are not applied). */
export function applyPcat(cat: Product[]): void {
  const o = readJSON<Saved | null>(PCAT_KEY, {});
  cat.forEach((p) => {
    const x = o && typeof o === 'object' ? o[p.code] : undefined;
    if (!x) return;
    if (typeof x.avail === 'boolean') p.avail = x.avail;   // rule PD-02: a saved rate of an older version is ignored; rates come from the source and are never changed here
  });
}
export function savePcat(cat: readonly Product[]): void {
  const o: Record<string, { avail: boolean }> = {};
  cat.forEach((p) => { o[p.code] = { avail: p.avail }; });   // rule PD-02: only the availability is saved
  writeJSON(PCAT_KEY, o);
}

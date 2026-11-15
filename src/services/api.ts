// Fake API of the prototype: api(scr, make). Latency and outcome come from the live scenario state.
// The delay is chosen when called; the outcome is decided when the timer fires (prototype order, see apiPlan).
import { apiPlan, scOn, type Active } from '../scenarios/model';

export type Fx = (effect: string) => boolean;
export type ApiMake<T> = (fx: Fx) => T;
export type ApiFn = <T>(scr: string, make: ApiMake<T>) => Promise<T>;

/** `getActive` is read at call time (delay) and again at fire time (outcome), so a scenario toggled mid-flight counts. */
export function createApi(getActive: () => Active): ApiFn {
  return <T,>(scr: string, make: ApiMake<T>) =>
    new Promise<T>((resolve, reject) => {
      const fxNow: Fx = (x) => scOn(getActive(), scr, x);
      setTimeout(() => {
        const { reject: why } = apiPlan(fxNow);
        if (why !== null) { reject(why); return; }
        try { resolve(make(fxNow)); } catch (e) { reject(e); }
      }, apiPlan(fxNow).delay);
    });
}

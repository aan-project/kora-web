// Shared, mutable application records (prototype OPPS / ACTS / OUTS / RXSEL / RXDEC, in memory only: the prototype does not persist them either).
// One HomeData lives for the signed-in session; screens read it and flows (take, outcome, assign, dismiss) change it through `mutate`, which bumps `rev` so readers re-render.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { saveLeave } from '../../domain/handover/leave.ts';
import { hoSync } from '../../domain/handover/plan.ts';
import { loadHomeData, type HomeData } from '../../domain/home/data.ts';
import { runSync, saveRunState } from '../../domain/rules/runStore.ts';

interface AppDataApi { data: HomeData; rev: number; mutate: (fn: (d: HomeData) => void) => void; reset: () => void }
const Ctx = createContext<AppDataApi | null>(null);

/** HO-04: what happened to a handed task (done, a new date, assigned again) is written on its record; nothing is done when there is none. */
function syncLeave(d: HomeData): void {
  if (!d.leave.items.length) return;
  const h = hoSync(d.leave, d.seed.ACTS, d.seed.OPPS);
  d.leave = h.state;
  if (h.acts.some((a, i) => a !== d.seed.ACTS[i])) d.seed = { ...d.seed, ACTS: h.acts };
}

export function AppDataProvider({ children, initial }: { children: ReactNode; initial?: HomeData }) {
  const ref = useRef<HomeData>(initial ?? loadHomeData());
  const [rev, setRev] = useState(0);
  // PM-10: what happens to the opportunities of the daily run (status, owner, activities, outcomes) is kept as an overlay in the run state; nothing is written when there is no such opportunity
  const mutate = useCallback((fn: (d: HomeData) => void) => { const was = ref.current.leave; fn(ref.current); syncLeave(ref.current); if (ref.current.leave !== was) saveLeave(ref.current.leave); const o = runSync(ref.current.seed, ref.current.run); if (o) { ref.current.run = o; saveRunState(o); } setRev((r) => r + 1); }, []);
  const reset = useCallback(() => { ref.current = loadHomeData(); setRev((r) => r + 1); }, []);
  const api = useMemo<AppDataApi>(() => ({ data: ref.current, rev, mutate, reset }), [rev, mutate, reset]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
export function useAppDataOptional(): AppDataApi | null { return useContext(Ctx); }
export function useAppData(): AppDataApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppData must be used inside <AppDataProvider>');
  return v;
}

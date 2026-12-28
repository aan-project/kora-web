// Whether the page on screen holds input that is not saved (rule PT-03). The page reports it, the workspace tabs read it. One page is on screen at a time, so there is one value.
import { useEffect, useSyncExternalStore } from 'react';

/** `guarded`: the page asks by itself before it is left (the signal rule editor), so a tab does not ask a second time. */
export interface PageDirty { dirty: boolean; guarded: boolean }
const CLEAN: PageDirty = { dirty: false, guarded: false };
let state = CLEAN;
const subs = new Set<() => void>();
const set = (n: PageDirty) => { if (n.dirty === state.dirty && n.guarded === state.guarded) return; state = n; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function useReportDirty(dirty: boolean, guarded = false): void {
  useEffect(() => { set({ dirty, guarded }); }, [dirty, guarded]);
  useEffect(() => () => set(CLEAN), []);
}
export const usePageDirty = (): PageDirty => useSyncExternalStore(subscribe, () => state);

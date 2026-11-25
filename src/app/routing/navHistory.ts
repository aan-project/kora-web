// The Back icon of a detail or editor page goes to the screen the person came from (rule BK-01), not to a fixed parent. The router is a hash router, so the
// browser keeps no index of its own: every entry that is made while the app runs is stamped with its depth (`history.state.idx`, 0 = the entry the app was
// opened on). A page opened from a link, a refresh of a stamped entry or a new tab has no earlier in-app entry (depth 0), so Back goes to the logical parent.
interface Stamp { idx?: number }
let started = false, last = 0, delta = 0, replacing = false;

const stateOf = (): Stamp | null => (window.history.state && typeof window.history.state === 'object' ? (window.history.state as Stamp) : null);
const stamp = (idx: number) => { last = idx; try { window.history.replaceState({ ...(stateOf() ?? {}), idx }, ''); } catch { /* a sandbox that forbids replaceState: Back falls back to the parent */ } };

/** Call once at start: stamps the first entry and the entries the person adds (hashchange: a pushed entry has no stamp, a back / forward move to a stamped entry has). */
export function startNavHistory(): void {
  if (started) return; started = true;
  try { window.history.scrollRestoration = 'manual'; } catch { /* NV-04: the browser must not put the old scroll back on Back; AppShell scrolls to the top on every route change */ }
  const s = stateOf();
  if (s && typeof s.idx === 'number') last = s.idx; else stamp(0);
  window.addEventListener('hashchange', () => {
    if (replacing) { replacing = false; stamp(last); delta = 0; return; }   // a replaced entry is not a new one
    const n = stateOf(), prev = last; if (n && typeof n.idx === 'number') last = n.idx; else stamp(last + 1); delta = last - prev; });
}
/** How far the last navigation moved in the history: +1 for a new entry, -1 for Back, 0 when unknown. */
export const lastDelta = (): number => delta;
/** Undoes the last navigation (a guard that holds a route back): a new entry goes back one, a Back goes forward one. */
export function undoNav(): void { if (delta) window.history.go(-delta); else window.history.back(); }
/** True when the entry before this one was made inside the app. */
export const canGoBack = (): boolean => (stateOf()?.idx ?? 0) > 0;
/** Back to the previous screen; with no earlier in-app entry (a link, a refresh on the first entry) to `parent`, which replaces the page in the history so that Back from the parent does not return to the page that was left. */
export function goBack(parent: string): void {
  if (canGoBack()) { window.history.back(); return; }
  if (started && parent !== window.location.hash) { replacing = true; window.location.replace(parent); } else window.location.hash = parent;
}

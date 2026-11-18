// A list page remembers what the person set on it (rule LS-01, owner 2026-11-18): the tab, the sub class, the search, the filters, the sort, the page and the view. They stay while the person opens a detail or an action from the list
// and comes back with Back (or the menu), so a person who was on the tab Stocks of Products & rates and opened a product returns to the tab Stocks, not to the first tab.
// The memory lives in the application (a Map in the provider, not in the page that unmounts); it starts fresh when another person signs in or the role changes, and a reload starts fresh too. Without the provider (a test that
// mounts one page) `useRemembered` is a plain `useState`. A seed queued by another page (a shortcut from Home that opens a list filtered) wins over what was remembered.
import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { useSessionOptional } from '../app/providers/SessionProvider';

const Ctx = createContext<Map<string, unknown> | null>(null);

export function ListMemoryProvider({ children }: { children: ReactNode }) {
  const S = useSessionOptional(), who = (S?.sess?.name ?? '') + '|' + (S?.role ?? '');
  const ref = useRef<{ who: string; m: Map<string, unknown> }>({ who, m: new Map() });
  if (ref.current.who !== who) ref.current = { who, m: new Map() };   // another person, or another role: the lists start fresh
  return <Ctx.Provider value={ref.current.m}>{children}</Ctx.Provider>;
}

/** Like `useState`, but the value survives the page: `key` names the list page. `init` is the state of a first visit; `seed` returns a partial state queued by another page, which is laid over what was remembered. */
export function useRemembered<T extends object>(key: string, init: () => T, seed?: () => Partial<T> | null): [T, Dispatch<SetStateAction<T>>] {
  const m = useContext(Ctx);
  const [v, setV] = useState<T>(() => (m && m.has(key) ? { ...(m.get(key) as T), ...(seed?.() ?? {}) } : init()));
  useEffect(() => { m?.set(key, v); }, [m, key, v]);
  return [v, setV];
}

/** The same for one plain value (a tab of a page): `useRememberedValue('rules-tab', 'lib')`. */
export function useRememberedValue<V>(key: string, init: V | (() => V)): [V, (v: V | ((o: V) => V)) => void] {
  const [o, set] = useRemembered<{ v: V }>(key, () => ({ v: typeof init === 'function' ? (init as () => V)() : init }));
  return [o.v, (n) => set((s) => ({ v: typeof n === 'function' ? (n as (o: V) => V)(s.v) : n }))];
}

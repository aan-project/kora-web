// The master default of the quiet period after an outcome (rules FZ-02, FZ-07), kept under `kora.react.freeze`. The days of a Signal rule belong to the rule (FZ-03).
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { clearFreeze, emptyFreeze, freezeSetDefaults, loadFreeze, saveFreeze, type FreezeCmd, type FreezeDays, type FreezeState } from '../../domain/freeze/freeze';
import { useSession } from './SessionProvider';

export interface FreezeApi {
  state: FreezeState;
  setDefaults: (days: FreezeDays) => FreezeCmd;
  /** "Reset demo data": the master default goes back to the start */
  reset: () => void;
}
const Ctx = createContext<FreezeApi | null>(null);

export function FreezeProvider({ children }: { children: ReactNode }) {
  const { role } = useSession();
  const [state, setState] = useState<FreezeState>(loadFreeze);
  const apply = useCallback((c: FreezeCmd): FreezeCmd => { if (c.ok) { saveFreeze(c.state); setState(c.state); } return c; }, []);
  const api = useMemo<FreezeApi>(() => ({
    state,
    setDefaults: (days) => apply(freezeSetDefaults(state, role, days)),
    reset: () => { clearFreeze(); setState(emptyFreeze()); },
  }), [state, role, apply]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

/** The state when there is a provider, otherwise null (pages drawn without it, such as the static markup of the golden tests). */
export const useFreezeOptional = (): FreezeApi | null => useContext(Ctx);
export function useFreeze(): FreezeApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFreeze must be used inside <FreezeProvider>');
  return v;
}

// The state of the freeze after an outcome (rules FZ-01 to FZ-08): the master default, the days of one opportunity and the requests, kept under `kora.react.freeze`.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { clearFreeze, emptyFreeze, freezeDecide, freezeRequest, freezeSetDefaults, freezeSetOpp, loadFreeze, saveFreeze, type FreezeCmd, type FreezeDays, type FreezeState } from '../../domain/freeze/freeze';
import { useSession } from './SessionProvider';

export interface FreezeApi {
  state: FreezeState;
  setDefaults: (days: FreezeDays) => FreezeCmd;
  setOpp: (oppId: string, days: FreezeDays) => FreezeCmd;
  request: (oppId: string, days: FreezeDays, reason: string) => FreezeCmd;
  decide: (id: string, approve: boolean) => FreezeCmd;
  /** "Reset demo data": the master default, the days and the requests go back to the start */
  reset: () => void;
}
const Ctx = createContext<FreezeApi | null>(null);

export function FreezeProvider({ children }: { children: ReactNode }) {
  const { role, sess } = useSession();
  const [state, setState] = useState<FreezeState>(loadFreeze);
  const who = sess?.name ?? '';
  const apply = useCallback((c: FreezeCmd): FreezeCmd => { if (c.ok) { saveFreeze(c.state); setState(c.state); } return c; }, []);
  const api = useMemo<FreezeApi>(() => ({
    state,
    setDefaults: (days) => apply(freezeSetDefaults(state, role, days)),
    setOpp: (oppId, days) => apply(freezeSetOpp(state, role, oppId, days)),
    request: (oppId, days, reason) => apply(freezeRequest(state, role, who, oppId, days, reason)),
    decide: (id, approve) => apply(freezeDecide(state, role, id, approve, who)),
    reset: () => { clearFreeze(); setState(emptyFreeze()); },
  }), [state, role, who, apply]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

/** The freeze state when there is a provider, otherwise null (pages drawn without it, such as the static markup of the golden tests). */
export const useFreezeOptional = (): FreezeApi | null => useContext(Ctx);
export function useFreeze(): FreezeApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFreeze must be used inside <FreezeProvider>');
  return v;
}

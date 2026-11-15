// In-memory active-scenario set (prototype SC.active) + sc-on / sc-off / sc-all / scHeal, with hooks for feature pages.
// Never persisted. Cleared on sign-out; login scenarios are dropped after a successful sign-in (prototype 'login' flow).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSession } from '../app/providers/SessionProvider';
import { createApi, type ApiFn } from '../services/api';
import { SCEN } from './registry';
import { scAny, scHeal, scOn, type Active } from './model';

/** Feature milestones register what the prototype's scApply / scUndo / reloadScreen did for their own screens. */
export interface ScenarioHooks {
  onApply?: (id: string) => void;
  onUndo?: (id: string) => void;
  /** After any apply / undo / restore-all (prototype reloadScreen). */
  onChange?: () => void;
}

export interface ScenarioApi {
  active: Active;
  activate: (id: string) => void;
  restore: (id: string) => void;
  restoreAll: () => void;
  /** Retry / refresh healing for one screen (prototype scHeal). */
  heal: (scr: string) => void;
  /** Silent removal with no hooks (prototype SC.active.delete(...) inside page actions). */
  drop: (...ids: string[]) => void;
  isOn: (scr: string, fx: string) => boolean;
  /** Live prototype scAny(fx): is any screen's scenario with that effect active right now. */
  isAny: (fx: string) => boolean;
  registerHooks: (h: ScenarioHooks) => () => void;
  api: ApiFn;
  /** QA drawer (prototype ui.qa / ui.qaSeen). `panelSeen` is false until the open drawer has rendered once. */
  panelOpen: boolean; panelSeen: boolean;
  openPanel: () => void; closePanel: () => void; markPanelSeen: () => void;
  /** Id of the feature drawer that is open (prototype ui.drawer.id), so the panel lists that drawer's scenarios. Features set it. */
  drawerId: string | null; setDrawerId: (id: string | null) => void;
  /** A screen the page asks the panel to list on a route it shares (the Monitoring tab of Signal rules). */
  screenHint: string | null; setScreenHint: (id: string | null) => void;
}
const Ctx = createContext<ScenarioApi | null>(null);

/** `initialActive` seeds the set (static-markup tests; the app starts empty). */
export function ScenarioProvider({ children, initialActive }: { children: ReactNode; initialActive?: Iterable<string> }) {
  const { signedIn } = useSession();
  const [active, setActive] = useState<Active>(() => new Set<string>(initialActive));
  const ref = useRef<Active>(active);          // live mirror: api() reads it when its timer fires
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelSeen, setPanelSeen] = useState(false);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [screenHint, setScreenHint] = useState<string | null>(null);
  const openPanel = useCallback(() => { setPanelSeen(false); setPanelOpen(true); }, []);
  const closePanel = useCallback(() => setPanelOpen(false), []);
  const markPanelSeen = useCallback(() => setPanelSeen(true), []);
  const hooks = useRef(new Set<ScenarioHooks>());

  const commit = useCallback((next: Active) => { ref.current = next; setActive(next); }, []);
  const each = (f: (h: ScenarioHooks) => void) => hooks.current.forEach(f);

  const activate = useCallback((id: string) => {
    commit(new Set(ref.current).add(id));
    each((h) => h.onApply?.(id)); each((h) => h.onChange?.());
  }, [commit]);
  const restore = useCallback((id: string) => {
    each((h) => h.onUndo?.(id));
    const n = new Set(ref.current); n.delete(id); commit(n);
    each((h) => h.onChange?.());
  }, [commit]);
  const restoreAll = useCallback(() => {
    [...ref.current].forEach((id) => each((h) => h.onUndo?.(id)));
    commit(new Set()); each((h) => h.onChange?.());
  }, [commit]);
  const heal = useCallback((scr: string) => commit(scHeal(ref.current, scr)), [commit]);
  const drop = useCallback((...ids: string[]) => { const n = new Set(ref.current); ids.forEach((i) => n.delete(i)); commit(n); }, [commit]);
  const registerHooks = useCallback((h: ScenarioHooks) => { hooks.current.add(h); return () => { hooks.current.delete(h); }; }, []);
  const isOn = useCallback((scr: string, fx: string) => scOn(ref.current, scr, fx), []);
  const isAny = useCallback((fx: string) => scAny(ref.current, fx), []);
  const api = useMemo(() => createApi(() => ref.current), []);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!signedIn) { commit(new Set()); setPanelOpen(false); setDrawerId(null); }  // logout: SC.active.clear(), ui.qa=false, ui.drawer=null
    else { const n = new Set(ref.current); SCEN.filter((x) => x[1] === 'login').forEach((x) => n.delete(x[0])); commit(n); } // login ok
  }, [signedIn, commit]);

  const value = useMemo<ScenarioApi>(() => ({ active, activate, restore, restoreAll, heal, drop, isOn, isAny, registerHooks, api, panelOpen, panelSeen, openPanel, closePanel, markPanelSeen, drawerId, setDrawerId, screenHint, setScreenHint }),
    [active, activate, restore, restoreAll, heal, drop, isOn, isAny, registerHooks, api, panelOpen, panelSeen, openPanel, closePanel, markPanelSeen, drawerId, screenHint]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useScenario(): ScenarioApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useScenario must be used inside <ScenarioProvider>');
  return v;
}

/** For tooling that must stay harmless where no provider is mounted (the QA button renders nothing then). */
export function useScenarioOptional(): ScenarioApi | null { return useContext(Ctx); }

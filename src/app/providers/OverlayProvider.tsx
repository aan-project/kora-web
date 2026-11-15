// STRUCTURE ONLY (M1). Holds a stack of overlays and renders them into <div id="overlay"> like the prototype's #overlay.
// Real Drawer/Dialog components (focus return, scrim, Escape, scroll restore) arrive with the UI kit (M3).
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface Entry { id: string; node: ReactNode }
interface OverlayApi { open: (id: string, node: ReactNode) => void; close: (id: string) => void; ids: string[] }
const Ctx = createContext<OverlayApi | null>(null);

export function OverlayProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Entry[]>([]);
  const open = useCallback((id: string, node: ReactNode) => setStack((s) => [...s.filter((e) => e.id !== id), { id, node }]), []);
  const close = useCallback((id: string) => setStack((s) => s.filter((e) => e.id !== id)), []);
  const api = useMemo(() => ({ open, close, ids: stack.map((e) => e.id) }), [open, close, stack]);
  const host = typeof document !== 'undefined' ? document.getElementById('overlay') : null;
  const layer = <>{stack.map((e) => <div key={e.id} data-overlay={e.id}>{e.node}</div>)}</>;
  return (
    <Ctx.Provider value={api}>
      {children}
      {host ? createPortal(layer, host) : layer}
    </Ctx.Provider>
  );
}

export function useOverlay(): OverlayApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useOverlay must be used inside <OverlayProvider>');
  return v;
}

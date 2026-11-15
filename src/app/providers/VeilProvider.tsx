// Page transition veil (prototype pageVeil): cover (VEIL.in), swap the page underneath, hold, reveal (VEIL.out).
// Reduced motion or no matchMedia: no wipe, the swap happens at once. A second run() while busy is ignored.
// Markup/classes match #pgVeil / #pgVeilLive. Clicks are blocked while it runs by the CSS (.pgveil.on { pointer-events:auto }).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LogoOnBrand, useLogo } from '../../design-system/components/Logo';
import { usePrefs } from './PrefsProvider';

export const VEIL = { in: 420, hold: 260, out: 460 } as const;
type Phase = 'off' | 'on' | 'in' | 'out';
interface VeilApi { run: (key: string, swap: () => void, after?: () => void) => void }
const Ctx = createContext<VeilApi | null>(null);

const reduced = (): boolean => (typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : true);

export function VeilProvider({ children }: { children: ReactNode }) {
  const { t, brand } = usePrefs(), logo = useLogo();
  const [phase, setPhase] = useState<Phase>('off');
  const [text, setText] = useState('');
  const [live, setLive] = useState('');
  const busy = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const tt = useRef(t); tt.current = t;
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };

  const run = useCallback<VeilApi['run']>((key, swap, after) => {
    setLive(tt.current(key));
    if (reduced()) { swap(); after?.(); return; }
    if (busy.current) return;
    busy.current = true;
    setText(tt.current(key));
    setPhase('on');
    later(() => setPhase('in'), 20);
    later(() => {
      try { swap(); } catch (x) { console.error(x); }
      window.scrollTo?.(0, 0);
      later(() => {
        setPhase('out');
        later(() => { setPhase('off'); busy.current = false; after?.(); }, VEIL.out + 40);
      }, VEIL.hold);
    }, VEIL.in + 40);
  }, []);

  const api = useMemo(() => ({ run }), [run]);
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className={`pgveil${phase === 'off' ? '' : ' on'}${phase === 'in' ? ' in' : ''}${phase === 'out' ? ' out' : ''}${logo.ob ? ' full' : ''}`} id="pgVeil" aria-hidden="true">
        <div className="pgveil-c"><span className="pgveil-lg"><LogoOnBrand h={44} /></span>
          <span className="fw6 pgveil-n">{logo.ob ? '' : brand.appName}</span><span className="pgveil-t">{text}</span><span className="pgveil-bar"><i /></span></div>
      </div>
      <div className="sr-only" id="pgVeilLive" aria-live="polite">{live}</div>
    </Ctx.Provider>
  );
}

export function useVeil(): VeilApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useVeil must be used inside <VeilProvider>');
  return v;
}

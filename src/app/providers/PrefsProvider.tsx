// Holds brand + preference overrides (persisted under kora.react.*) and applies them to the document, like the prototype's applyAll().
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import type { Brand } from '../../design-system/tokens/palette';
import { BDEF } from '../../design-system/tokens/palette';
import { translate } from '../../i18n';
import { readJSON, removeKey, writeJSON } from '../../lib/reactStorage';
import { applyAppearance } from './appearance';
import { applyBrandPatch, effPrefs, normalizeBrand, sanitizeOverrides, type PrefOverrides, type Prefs } from './prefsModel';

interface PrefsApi {
  prefs: Prefs;
  /** the sidebar choice as stored: 'auto' (collapse on detail pages and narrow windows; nothing stored), 'expanded' or 'collapsed' (rule SB-28) */ sidebarMode: 'auto' | 'expanded' | 'collapsed';
  /** the theme as chosen: 'system' is Auto, which follows the device (PP-11) */ modeChoice: 'light' | 'dark' | 'system';
  brand: Brand;
  setPref: <K extends 'mode' | 'fs' | 'lang' | 'sidebar' | 'table' | 'items' | 'cards' | 'rowSummary' | 'pageTabs'>(key: K, value: NonNullable<PrefOverrides[K]>) => void;
  setBrand: (patch: Partial<Brand>) => { ok: boolean; error?: string };
  resetBrand: () => void;
  /** Prototype act 'reset': clears every personal override (brand is untouched). */
  resetPrefs: () => void;
  t: (key: string) => string;
}

const Ctx = createContext<PrefsApi | null>(null);

/** The storage key of the preferences of the person who is signed in (rule PP-07, owner 2026-11-17): one key for each person, so what one person sets is never seen by another on the same device.
 *  Without a session (the sign-in page) the preferences are the shared ones, `prefs`; they are also the base under the personal ones. */
export const prefsKeyOf = (): string | null => {
  const s = readJSON<{ email?: string; name?: string } | null>('sess', null, 'session');
  const id = (s?.email || s?.name || '').trim().toLowerCase();
  return id ? 'prefs.u.' + id.replace(/[^a-z0-9]+/g, '_') : null;   // a storage key is letters, digits and _ . -
};
export const SESSION_EVENT = 'kora-session';

const darkQuery = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [base, setBase] = useState<PrefOverrides>(() => sanitizeOverrides(readJSON<unknown>('prefs', {})));
  const [mine, setMine] = useState<PrefOverrides>(() => { const k = prefsKeyOf(); return k ? sanitizeOverrides(readJSON<unknown>(k, {})) : {}; });
  const ovr = useMemo<PrefOverrides>(() => ({ ...base, ...mine }), [base, mine]);
  useEffect(() => {   // a person signs in or out: their own preferences are read
    const on = () => { const k = prefsKeyOf(); setMine(k ? sanitizeOverrides(readJSON<unknown>(k, {})) : {}); };
    window.addEventListener(SESSION_EVENT, on); return () => window.removeEventListener(SESSION_EVENT, on);
  }, []);
  const [brand, setBrandState] = useState<Brand>(() => normalizeBrand(readJSON<unknown>('brand', {})));
  const [systemDark, setSystemDark] = useState(() => darkQuery()?.matches ?? false);
  useEffect(() => {
    const m = darkQuery(); if (!m) return undefined;
    const f = () => setSystemDark(m.matches); f(); m.addEventListener?.('change', f);
    return () => m.removeEventListener?.('change', f);
  }, []);
  const prefs = useMemo(() => effPrefs(brand, ovr, systemDark), [brand, ovr, systemDark]);
  const modeChoice = ovr.mode === 'system' ? 'system' : prefs.mode;
  const sidebarMode = ovr.sidebar === 'expanded' || ovr.sidebar === 'collapsed' ? ovr.sidebar : 'auto';

  // Layout effect: the CSS variables must be written before any child effect reads them (ApexChart builds its colours from them).
  useLayoutEffect(() => { applyAppearance(document, brand, prefs); }, [brand, prefs]);

  const setPref = useCallback<PrefsApi['setPref']>((key, value) => {
    const k = prefsKeyOf();
    if (k) setMine((o) => { const n = { ...o, [key]: value }; writeJSON(k, n); return n; });
    else setBase((o) => { const n = { ...o, [key]: value }; writeJSON('prefs', n); return n; });
  }, []);
  const setBrand = useCallback<PrefsApi['setBrand']>((patch) => {
    const r = applyBrandPatch(brand, patch);
    if (!r.ok) return { ok: false, error: r.error };
    writeJSON('brand', r.brand); setBrandState(r.brand);
    return { ok: true };
  }, [brand]);
  const resetBrand = useCallback(() => { removeKey('brand'); setBrandState({ ...BDEF }); }, []);
  const resetPrefs = useCallback(() => { const k = prefsKeyOf(); if (k) { writeJSON(k, {}); setMine({}); } else { writeJSON('prefs', {}); setBase({}); } }, []);
  const t = useCallback((key: string) => translate(prefs.lang, key), [prefs.lang]);

  const api = useMemo<PrefsApi>(() => ({ prefs, sidebarMode, modeChoice, brand, setPref, setBrand, resetBrand, resetPrefs, t }), [prefs, sidebarMode, modeChoice, brand, setPref, setBrand, resetBrand, resetPrefs, t]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function usePrefs(): PrefsApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePrefs must be used inside <PrefsProvider>');
  return v;
}

/** Like usePrefs, but returns null outside a provider (adapters that must stay usable in isolation). */
export function usePrefsOptional(): PrefsApi | null {
  return useContext(Ctx);
}

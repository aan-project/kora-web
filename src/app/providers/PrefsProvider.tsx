// Holds brand + preference overrides (persisted under kora.react.*) and applies them to the document, like the prototype's applyAll().
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import type { Brand } from '../../design-system/tokens/palette';
import { BDEF } from '../../design-system/tokens/palette';
import { translate } from '../../i18n';
import { readJSON, removeKey, writeJSON } from '../../lib/reactStorage';
import { applyAppearance } from './appearance';
import { applyBrandPatch, effPrefs, normalizeBrand, sanitizeOverrides, type PrefOverrides, type Prefs } from './prefsModel';

interface PrefsApi {
  prefs: Prefs;
  /** the sidebar choice as stored: 'auto' (collapse on detail pages and narrow windows; nothing stored), 'expanded' or 'collapsed' (rule SB-28) */ sidebarMode: 'auto' | 'expanded' | 'collapsed';
  brand: Brand;
  setPref: <K extends 'mode' | 'fs' | 'lang' | 'sidebar' | 'table' | 'items' | 'cards'>(key: K, value: NonNullable<PrefOverrides[K]>) => void;
  setBrand: (patch: Partial<Brand>) => { ok: boolean; error?: string };
  resetBrand: () => void;
  /** Prototype act 'reset': clears every personal override (brand is untouched). */
  resetPrefs: () => void;
  t: (key: string) => string;
}

const Ctx = createContext<PrefsApi | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [ovr, setOvr] = useState<PrefOverrides>(() => sanitizeOverrides(readJSON<unknown>('prefs', {})));
  const [brand, setBrandState] = useState<Brand>(() => normalizeBrand(readJSON<unknown>('brand', {})));
  const prefs = useMemo(() => effPrefs(brand, ovr), [brand, ovr]);
  const sidebarMode = ovr.sidebar === 'expanded' || ovr.sidebar === 'collapsed' ? ovr.sidebar : 'auto';

  // Layout effect: the CSS variables must be written before any child effect reads them (ApexChart builds its colours from them).
  useLayoutEffect(() => { applyAppearance(document, brand, prefs); }, [brand, prefs]);

  const setPref = useCallback<PrefsApi['setPref']>((key, value) => {
    setOvr((o) => { const n = { ...o, [key]: value }; writeJSON('prefs', n); return n; });
  }, []);
  const setBrand = useCallback<PrefsApi['setBrand']>((patch) => {
    const r = applyBrandPatch(brand, patch);
    if (!r.ok) return { ok: false, error: r.error };
    writeJSON('brand', r.brand); setBrandState(r.brand);
    return { ok: true };
  }, [brand]);
  const resetBrand = useCallback(() => { removeKey('brand'); setBrandState({ ...BDEF }); }, []);
  const resetPrefs = useCallback(() => { writeJSON('prefs', {}); setOvr({}); }, []);
  const t = useCallback((key: string) => translate(prefs.lang, key), [prefs.lang]);

  const api = useMemo<PrefsApi>(() => ({ prefs, sidebarMode, brand, setPref, setBrand, resetBrand, resetPrefs, t }), [prefs, sidebarMode, brand, setPref, setBrand, resetBrand, resetPrefs, t]);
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

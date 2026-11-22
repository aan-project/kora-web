// The environment of the briefing files and emails (rule SH-01) from the records of the page that asks for them.
import { useMemo } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useLogo } from '../../design-system/components/Logo';
import { rxPerf, type HomeData } from '../../domain/home/data.ts';
import { TODAY } from '../../domain/data/dates.ts';
import type { BriefCtx } from '../../domain/briefing';
import { logoPng, type SheetLogo } from '../../domain/sheet/logo.ts';
import { useEffect, useState } from 'react';

/** The context of a briefing: the language, the records, the catalogue and the recommendation environment. */
export function useBriefCtx(HD: HomeData, rev = 0): BriefCtx {
  const { prefs } = usePrefs(), lang = prefs.lang, D = HD.seed;
  return useMemo<BriefCtx>(() => ({ lang, seed: D, catalog: HD.catalog, today: TODAY, rxEnv: { lang, flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, perf: rxPerf(HD) } }), [lang, HD, D, rev]);   // eslint-disable-line react-hooks/exhaustive-deps
}
/** The brand logo as PNG for the PDF (null when there is none; undefined while it is being read) and the app name. */
export function useBriefLogo(): { logo: SheetLogo | null | undefined; brand: string } {
  const L = useLogo(), [logo, setLogo] = useState<SheetLogo | null | undefined>(undefined);
  useEffect(() => { let live = true; logoPng(L.url).then((l) => { if (live) setLogo(l); }); return () => { live = false; }; }, [L.url]);
  return { logo, brand: L.brand.appName };
}
/** Saves a file made in memory. */
export function saveBlob(name: string, blob: Blob): void { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); }

// The state of the product catalogue the pages share: the availability (the engine's ten products live in the app data and `pcat`, the others in `pdavail`) and the sub classes an Administrator added (`pdsub`). Rule PD-01, PD-03, PD-10.
import { useCallback, useState } from 'react';
import { useAppData } from '../../app/providers/AppDataProvider';
import { DIRECTORY, type ProductInfo } from '../../domain/products/directory.ts';
import { loadAvail, saveAvail } from '../../domain/products/state.ts';
import { addSubError, loadCustomSubs, saveCustomSubs, subCode, type CustomSub, type ProductCat } from '../../domain/products/taxonomy.ts';
import { savePcat } from '../../domain/rx/config.ts';
import { prodOf } from '../../domain/rx/catalog.ts';

export function useProductState() {
  const { data, mutate } = useAppData();
  const [custom, setCustom] = useState<CustomSub[]>(loadCustomSubs), [extra, setExtra] = useState<Record<string, boolean>>(loadAvail);
  const availOf = useCallback((code: string): boolean => {
    const p = DIRECTORY.find((x) => x.code === code);
    return p?.engine ? !!prodOf(data.catalog, code)?.avail : extra[code] !== false;
  }, [data.catalog, extra]);
  const setAvail = useCallback((codes: readonly string[], on: boolean) => {
    const eng = codes.filter((c) => DIRECTORY.find((p) => p.code === c)?.engine), oth = codes.filter((c) => !eng.includes(c));
    if (eng.length) mutate((d) => { eng.forEach((c) => { const q = prodOf(d.catalog, c); if (q) q.avail = on; }); savePcat(d.catalog); });
    if (oth.length) { const m = { ...extra }; oth.forEach((c) => { m[c] = on; }); setExtra(m); saveAvail(m); }
  }, [mutate, extra]);
  const addSub = useCallback((cat: ProductCat, en: string, id: string): '' | 'empty' | 'dup' => {
    const err = addSubError(cat, en, id, custom); if (err) return err;
    const l = [...custom, { cat, code: subCode(en), en: en.trim(), id: id.trim() }]; setCustom(l); saveCustomSubs(l); return '';
  }, [custom]);
  const byCode = useCallback((code: string): ProductInfo | undefined => DIRECTORY.find((p) => p.code === code), []);
  return { data, custom, availOf, setAvail, addSub, byCode };
}

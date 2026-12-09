// Shared by the Take Action tests: renders a golden case of tools/m7_capture_take.py (the drawer in the state the oracle held).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { createHomeData } from '../../../src/domain/home/data';
import { canTakeOpp, takeFromSel, type TakeForm, initTake } from '../../../src/domain/opportunities';
import { can, inScope } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { rxFor, rxSnap, RXW_DEF, type RxEnv, type RxSel } from '../../../src/domain/rx';
import { translate } from '../../../src/i18n';
import { RMS } from '../../../src/domain/data/seed';
import { TODAY } from '../../../src/domain/data/dates';
import { detailFlags } from '../../../src/features/opportunities/OppDetailView';
import { TakeDrawer } from '../../../src/features/opportunities/TakeDrawer';

import { protoCan } from './protoPerms';
export const TK_NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
export interface TakeCase { oid: string; role: string; lang: string; fx: string[]; set: Partial<TakeForm>; sel: { idx: number[]; status: string } | null; done: string | null; actId?: string; recIds?: string[]; html: string; take: TakeForm }
const noop = () => undefined;
export function renderTakeCase(c: TakeCase): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang }));
  const HD = createHomeData(), D = HD.seed, role = c.role as RoleKey, lang = c.lang as 'en' | 'id', t = (k: string) => translate(lang, k), name = TK_NAMES[c.role]!;
  const on = (scr: string, f: string) => c.fx.includes(scr + ':' + f);
  const od = detailFlags((f) => on('opportunity-detail', f)), o = D.OPPS.find((z) => z.id === c.oid)!, cust = D.CUS.find((z) => z.id === o.cid)!;
  const env: RxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS };
  let sel: RxSel | undefined = HD.rxsel[c.oid], T: TakeForm = initTake(o, lang);
  if (c.sel) {
    const R = rxFor(o, env), ids = c.recIds ?? [];
    sel = { recIds: ids, snap: ids.map((id) => rxSnap(R.ranked.find((r) => r.id === id)!)), status: 'pending', by: name, at: TODAY, actId: '' };
    T = takeFromSel(o, sel, R, D.OPPS, HD.catalog, lang, t);
  }
  T = { ...T, ...c.set };
  if (c.done) T.done = c.actId!;
  const doneAct = c.done ? D.ACTS.find((a) => a.id === c.actId) : undefined;
  const rms = RMS.filter((r) => r === T.rm || inScope(role, r, name));
  const af = { actdeny: false };
  const body = <TakeDrawer o={o} customer={cust} T={T} flags={{ forbidden: on('take-action', 'forbidden'), canTakeOpp: canTakeOpp(o, od), canTake: protoCan(role, 'opp.take', af), canAssign: can(role, 'opp.assign', af) }} rms={rms} opps={D.OPPS} catalog={HD.catalog}
    sel={T.recIds ? sel : undefined} doneAct={doneAct} onChange={noop} onClose={noop} onConfirm={noop} onRetry={noop} onBackRecs={noop} onView={noop} />;
  return renderToStaticMarkup(<PrefsProvider>{body}</PrefsProvider>);
}

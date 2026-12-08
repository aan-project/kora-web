// Shared by the recommendation panel tests: renders a golden case (list / detail drawer / compare drawer / no-recommendation drawer) the way tools/m7_capture_rx.py captured it.
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { TODAY } from '../../../src/domain/data/dates';
import { createHomeData } from '../../../src/domain/home/data';
import { canTakeOpp } from '../../../src/domain/opportunities';
import { can, roleHas } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { rxFor, rxSnap, RXW_DEF, type RxEnv, type RxSel } from '../../../src/domain/rx';
import { detailFlags } from '../../../src/features/opportunities/OppDetailView';
import { RxCompareDrawer, RxDetailDrawer, RxListCard, RxNoDrawer, type RxPerms } from '../../../src/features/rx/RxPanel';

import { protoCan, protoHas } from './protoPerms';
export const RX_NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
export interface RxCase {
  kind: 'list' | 'detail' | 'compare' | 'no'; oid: string; role: string; lang: string; fx: string[]; showX: boolean; rxErr: string; cap: boolean; ranked: string[]; rid?: string; tab: string; planIds?: string[];
  sel: { idx: number[]; status: string } | null; dec: { reason: string; note: string; fu: string } | null; no: { reason: string; note: string; fu: string; touched: boolean } | null; html: string;
}
const noop = () => undefined;
export function renderRxCase(c: RxCase): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang }));
  const HD = createHomeData(), D = HD.seed, role = c.role as RoleKey, on = (f: string) => c.fx.includes(f), lang = c.lang as 'en' | 'id';
  const fx = detailFlags(on), o = D.OPPS.find((z) => z.id === c.oid)!;
  const env: RxEnv = { lang, flags: fx.rx, weights: RXW_DEF, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, capped: c.cap ? new Set([c.oid]) : undefined };
  const R = rxFor(o, env), af = { actdeny: fx.actdeny };
  const perms: RxPerms = { select: roleHas(role, 'rx.select'), canSelect: can(role, 'rx.select', af), take: protoHas(role, 'opp.take'), canTake: protoCan(role, 'opp.take', af), canTakeOpp: canTakeOpp(o, fx) };
  const data = { opps: D.OPPS, catalog: HD.catalog, customers: D.CUS };
  let sel: RxSel | undefined = HD.rxsel[c.oid];
  if (c.sel) { const ids = c.sel.idx.map((i) => c.ranked[i]).filter(Boolean) as string[]; sel = { recIds: ids, snap: ids.map((id) => rxSnap(R.ranked.find((r) => r.id === id)!)), status: c.sel.status, by: RX_NAMES[c.role]!, at: TODAY, actId: '' }; }
  const dec = c.dec ? { ...c.dec, by: 'Andi Wijaya', at: TODAY } : undefined;
  const body = c.kind === 'list' ? <RxListCard o={o} R={R} data={data} sel={sel} dec={dec ?? HD.rxdec[c.oid]} rxErr={c.rxErr} showX={c.showX} perms={perms} flags={{ noscore: !!fx.rx.noscore, norate: !!fx.rx.norate, noheld: !!fx.rx.noheld, riskexp: !!fx.rx.riskexp }} />
    : c.kind === 'detail' ? <RxDetailDrawer o={o} R={R} id={c.rid!} tab={c.tab} data={data} sel={sel} perms={perms} onTab={noop} onClose={noop} />
    : c.kind === 'compare' ? <RxCompareDrawer o={o} R={R} sel={sel} ids={new Set(c.planIds ?? [])} data={data} perms={perms} onToggle={noop} onClose={noop} />
    : <RxNoDrawer o={o} customer={D.CUS.find((z) => z.id === o.cid)} N={c.no!} canSelect={perms.canSelect} onChange={noop} onClose={noop} onSave={noop} />;
  return renderToStaticMarkup(<PrefsProvider>{body}</PrefsProvider>);
}

// M10 slice 10.5: the Marketing Workspace page head, tabs / stat cards / tables, filter and columns drawers and row menu equal the prototype's
// (baseline/golden/marketing-view.json, tools/m10_capture_view.py).
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/marketing-view.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { createSeed } from '../../src/domain/data';
import { can, permOf, roleHas } from '../../src/domain/roles/access';
import { createMkt, initialKit, kitList, mktMenuItems, type KitPre, type KitState, type MktStore } from '../../src/domain/marketing';
import { KitColsDrawer, KitFilterDrawer } from '../../src/features/marketing/KitTable';
import { MarketingView, MwHead, type MwTab } from '../../src/features/marketing/MarketingView';
import { ActionMenu } from '../../src/features/opportunities/OppDrawers';
import { canon } from './helpers/canon';

const D = createSeed();
type S = { q: string; field: string; f: Record<string, string>; cols: Record<string, number>; sel: string[]; page: number; rpp: number };
interface Case { role: any; lang: 'en' | 'id'; table: string; sc: string[]; tab: MwTab; data: string; menu: string; drawer: string; patch: { seg?: string; brief?: string }; res: { head?: string; html: string; mk: { segs: any[]; briefs: any[]; reqs: any[] } | null; state: Record<KitPre, S> } }
const cases = golden.cases as unknown as Case[];
const noop = () => undefined;
const acts = { onField: noop, onQuery: noop, onClearQuery: noop, onFilters: noop, onCols: noop, onExport: noop, onBulk: noop, onSel: noop, onSelAll: noop, onPage: noop, onRpp: noop, onOrder: noop, onClear: noop, onMenu: noop, onDtFail: noop, onEditSeg: noop, onBriefFromSeg: noop, onOpenBrief: noop, onOpenReq: noop };
// yield a macrotask between cases: a long run of synchronous tests would otherwise starve the worker's RPC ("Timeout calling onTaskUpdate")
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });
beforeEach(() => { localStorage.clear(); });

function mktOf(c: Case): MktStore {
  const mk = createMkt();
  if (c.res.mk) Object.assign(mk, { segs: c.res.mk.segs, briefs: c.res.mk.briefs, reqs: c.res.mk.reqs });
  return mk;
}
const stateOf = (pre: KitPre, c: Case): KitState => { const s = c.res.state[pre]; return { ...initialKit(pre), q: s.q, field: s.field, f: s.f, cols: Object.fromEntries(Object.entries(s.cols).map(([k, v]) => [k, !!v])), sel: new Set(s.sel), page: s.page, rpp: s.rpp }; };
const prefs = (c: Case) => localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table }));
const IDS = D.CUS;
void IDS;

function renderView(c: Case): string {
  prefs(c);
  const mk = mktOf(c), T = {} as Record<KitPre, { rows: { id: string }[]; state: KitState; actions: typeof acts }>;
  (['sg', 'br', 'rq'] as const).forEach((pre) => { const st = stateOf(pre, c); T[pre] = { rows: kitList(pre, mk, st), state: st, actions: acts }; });
  return renderToStaticMarkup(<PrefsProvider><MarketingView tab={c.tab} role={c.role} lang={c.lang} seed={D} mkt={mk} briefDown={c.sc.includes('mw-briefs')} statusDown={c.sc.includes('mw-status')} tables={T} dtFail={false} rebuild={0} dtLib={null} onTab={noop} onRetry={noop} /></PrefsProvider>);
}
function renderHead(c: Case): string { prefs(c); return renderToStaticMarkup(<PrefsProvider><MwHead role={c.role} onAud={noop} onBrief={noop} /></PrefsProvider>); }
function renderDrawer(c: Case): string {
  prefs(c);
  const [kd, pre] = c.drawer.split('-') as [string, KitPre], mk = mktOf(c), st = stateOf(pre, c);
  return renderToStaticMarkup(<PrefsProvider>{kd === 'kfilter'
    ? <KitFilterDrawer pre={pre} state={st} lang={c.lang} seed={D} mkt={mk} onFilter={noop} onReset={noop} onClose={noop} />
    : <KitColsDrawer pre={pre} state={st} lang={c.lang} seed={D} mkt={mk} onToggle={noop} onReset={noop} onClose={noop} />}</PrefsProvider>);
}
function renderMenu(c: Case): string {
  prefs(c);
  const mk = createMkt();
  if (c.patch.seg) mk.segs.find((x) => x.id === c.menu)!.status = c.patch.seg as 'archived';
  if (c.patch.brief) mk.briefs.find((x) => x.id === c.menu)!.status = c.patch.brief as 'draft';
  const items = mktMenuItems(mk, c.menu).filter((x) => roleHas(c.role, permOf(x[0])));
  return renderToStaticMarkup(<PrefsProvider><ActionMenu pos={{ id: c.menu, top: 120, right: 40 }} items={items} perm={(a) => can(c.role, permOf(a))} danger={['dismiss', 'archive', 'cancelBrief']} onPick={noop} onClose={noop} /></PrefsProvider>);
}

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(cases.length).toBe(612); }); });
describe('workspace equals the oracle', () => {
  cases.forEach((c, i) => {
    const name = `${i} ${c.role} ${c.lang} ${c.tab} ${c.drawer || c.menu || ''} ${c.sc.join('+')} ${c.data} ${c.table}`;
    if (c.drawer) it(name, () => { expect(canon(renderDrawer(c))).toBe(canon(c.res.html)); });
    else if (c.menu) it(name, () => { expect(canon(renderMenu(c))).toBe(canon(c.res.html)); });
    else it(name, () => { expect(canon(renderHead(c))).toBe(canon(c.res.head!)); expect(canon(renderView(c))).toBe(canon(c.res.html)); });
  });
});

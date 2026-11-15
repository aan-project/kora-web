// M9 slice 9.3c: the Export drawer equals the prototype's expDrawer() (baseline/golden/export-drawer.json, tools/m9_capture_exportdrawer.py) for every export kind in many states.
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/export-drawer.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { anFilt, anPeriod, emptyAnFilters, perApply } from '../../src/domain/analytics/anState';
import { perfModel, type PerfEnv } from '../../src/domain/analytics/perf';
import { detailFilt } from '../../src/domain/export/build';
import { openExport, type ExpCtx, type ExpKind, type ExpReq } from '../../src/domain/export/model';
import { createHomeData } from '../../src/domain/home/data';
import type { RoleKey } from '../../src/domain/roles/roles';
import { RXW_DEF, type RxEnv } from '../../src/domain/rx';
import { ExportDrawer } from '../../src/features/export/ExportDrawer';
import { canon } from './helpers/canon';

const HD = createHomeData();
const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
interface Case { kind: string; role: string; lang: string; sc: string[]; n: number; selN: number; per: string; f: Record<string, string>; table: string; res: any }
const cases = golden.cases as unknown as Case[];
const noop = () => undefined;
// yield a macrotask between cases: a long run of synchronous tests would otherwise starve the worker's RPC ("Timeout calling onTaskUpdate")
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });

beforeEach(() => { localStorage.clear(); });

function setup(c: Case) {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table }));
  const lang = c.lang as 'en' | 'id', rxEnv: RxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: HD.seed.CUS, opps: HD.seed.OPPS };
  const env: PerfEnv = { lang, role: c.role as RoleKey, sessName: NAMES[c.role]!, flags: {}, active: new Set(c.sc), seed: HD.seed, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: new Date(2026, 9, 3, 10, 15) };
  const r = c.res, e = r.E;
  const kind = (e.kind) as ExpKind, S = HD.seed;
  const rows0: any[] | null = r.rows ?? null;
  const all = rows0 ?? (r.allIds ? r.allIds.map((id: string) => (kind === 'opps' ? S.OPPS : kind === 'acts' ? S.ACTS : S.CUS).find((x) => x.id === id)) : []);
  let M: ReturnType<typeof perfModel> | undefined, perf: ExpCtx['perf'];
  if (kind === 'an') { const A = perApply({ per: 'last30', f: emptyAnFilters() }, c.per); A.f = { ...A.f, ...c.f }; const P = anPeriod(A); M = perfModel(env, P, anFilt(A)); perf = { empty: M.empty, none: !!P.none, from: P.from, to: P.to }; }
  const filt = kind === 'opp' || kind === 'c360' || kind === 'an' ? detailFilt(env, kind, M) : r.filt;
  const ctx: ExpCtx = { env, all, sel: new Set<string>(r.sel ?? []), filt, perf };
  const E: ExpReq = openExport(kind, { pre: e.pre, id: r.id ?? '', ids: [], sel: c.selN > 0, pageIds: r.pageIds, order: null }, ctx);
  Object.assign(E, { scope: e.scope, mode: e.mode, fmt: e.fmt, fmts: e.fmt ? [e.fmt] : [], cols: new Set<string>(e.cols), secs: e.secs ? new Set<string>(e.secs) : null, related: e.related, name: e.name, file: e.file, touched: e.touched, err: e.err, busy: e.busy, done: e.done });
  return { ctx, E };
}
const actions = { onName: noop, onFile: noop, onScope: noop, onFmt: noop, onFmts: noop, onVia: noop, onTo: noop, onSubject: noop, onBody: noop, onCol: noop, onColsSet: noop, onEdit: noop, onSec: noop, onSecs: noop, onMode: noop, onRel: noop, onRmPerm: noop, onFmtFix: noop, onHeal: noop, onRun: noop, onAgain: noop, onClose: noop };
const render = (c: Case) => { const { ctx, E } = setup(c); return renderToStaticMarkup(<PrefsProvider><ExportDrawer E={E} ctx={ctx} actions={actions} /></PrefsProvider>); };

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(cases.length).toBe(848); }); });
describe('drawer equals expDrawer()', () => {
  cases.forEach((c, i) => {
    if (!c.res.can || c.res.none) return;
    it(`${i} ${c.kind} ${c.role} ${c.lang} ${c.sc.join('+')}`, () => { expect(canon(render(c))).toBe(canon(c.res.html)); });
  });
});

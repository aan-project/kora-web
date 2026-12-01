// M9 slice 9.3b: the export of one opportunity, one customer (360) and Analytics equals the prototype's (baseline/golden/export-detail.json, tools/m9_capture_exportdetail.py).
import { foldAsg, normAs } from './helpers/canon';
import { translate } from '../../src/i18n';
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/export-detail.json';
import { anFilt, anPeriod, perApply, emptyAnFilters, type AnState } from '../../src/domain/analytics/anState';
import { dataAsOf, perfModel, type PerfEnv } from '../../src/domain/analytics/perf';
import { buildDetail, detailFilt } from '../../src/domain/export/build';
import { expFmts, expIssues, expRecords, expScopes, expSecs, openExport, type ExpCtx, type ExpKind, type ExpReq } from '../../src/domain/export/model';
import { createHomeData } from '../../src/domain/home/data';
import type { RoleKey } from '../../src/domain/roles/roles';
import { RXW_DEF, type RxEnv } from '../../src/domain/rx';

const HD = createHomeData();
const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
interface Case { kind: string; role: string; lang: string; sc: string[]; n: number; mode: 'summary' | 'detailed'; secs: string[] | null; per: string; f: Record<string, string>; res: any }
const cases = golden.cases as unknown as Case[];
const stable = (v: unknown): string => JSON.stringify(foldAsg(JSON.parse(normAs(JSON.stringify(v ?? null)))), (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const snap = (E: ExpReq) => ({ kind: E.kind, scope: E.scope, mode: E.mode, fmt: E.fmt, cols: [...E.cols], secs: E.secs ? [...E.secs] : null, related: E.related, name: E.name, file: E.file });
function envOf(c: Case): PerfEnv {
  const lang = c.lang as 'en' | 'id', rxEnv: RxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: HD.seed.CUS, opps: HD.seed.OPPS };
  return { lang, role: c.role as RoleKey, sessName: NAMES[c.role]!, flags: {}, active: new Set(c.sc), seed: HD.seed, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: new Date(2026, 9, 3, 10, 15) };
}
// DA-02 (owner 2026-11-19, 2.139.0): the portfolio section of the export of a customer is the holdings of the catalogue by category, no longer the six classes of the oracle; that section is left out on both sides (its content is guarded in tests/unit/rules/portfolio.rules.test.tsx).
const noPf = (x: any, lang: 'en' | 'id'): any => {
  if (!x || typeof x !== 'object') return x;
  const h = translate(lang, 'ex.s.pf'), y = JSON.parse(JSON.stringify(x));
  if (Array.isArray(y.sheets)) y.sheets = y.sheets.filter((z: any) => z.name !== h);
  if (y.json) delete y.json.pf;
  if (y.doc && Array.isArray(y.doc.blocks)) { const i = y.doc.blocks.findIndex((b: any) => b.t === 'h' && b.text === h); if (i >= 0) y.doc.blocks.splice(i, 2); }
  return y;
};
describe('detail export equals the prototype', () => {
  it('golden has the expected shape', () => { expect(cases.length).toBe(582); expect(golden.meta.pageErrors).toEqual([]); });
  for (const kind of ['opp', 'c360', 'an']) {
    const list = cases.filter((c) => c.kind === kind);
    it(`${kind}: defaults, sections, issues and built dataset (${list.length} cases)`, () => {
      const bad: string[] = [];
      list.forEach((c, i) => {
        const r = c.res; if (!r.can || r.none) return;
        const env = envOf(c), tag = `${i} ${c.role} ${c.lang} n=${c.n} ${c.mode} ${c.secs?.join(',') ?? '-'} ${c.per} ${JSON.stringify(c.f)} ${c.sc.join('+')}`;
        const chk = (what: string, a: unknown, b: unknown) => { if (stable(a) !== stable(b)) { const x = stable(a), y = stable(b); let k = 0; while (k < Math.min(x.length, y.length) && x[k] === y[k]) k++; bad.push(`${tag} ${what} @${k}: ${x.slice(Math.max(0, k - 80), k + 120)} != ${y.slice(Math.max(0, k - 80), k + 120)}`); } };
        let A: AnState | null = null, M: ReturnType<typeof perfModel> | undefined, perf: ExpCtx['perf'];
        if (kind === 'an') { A = perApply({ per: 'last30', f: emptyAnFilters() }, c.per); A.f = { ...A.f, ...c.f }; const P = anPeriod(A); M = perfModel(env, P, anFilt(A)); perf = { empty: M.empty, none: !!P.none, from: P.from, to: P.to }; chk('P', { none: !!P.none, from: P.from, to: P.to }, r.P); }
        const ctx: ExpCtx = { env, all: [], sel: new Set(), filt: detailFilt(env, kind as 'opp' | 'c360' | 'an', M), perf };
        const E = openExport(kind as ExpKind, { id: r.id }, ctx);
        E.mode = c.mode; if (c.secs) E.secs = new Set(c.secs);
        chk('init', snap(E), r.init); chk('scopes', expScopes(E, ctx), r.scopes); chk('fmts', expFmts(E), r.fmts); chk('secsDef', expSecs(env, E), r.secsDef);
        chk('filt', ctx.filt, r.filt); chk('nrec', expRecords(E, ctx).length, r.nrec); chk('issues', plain(expIssues(E, ctx)), plain(r.issues)); chk('asof', dataAsOf(env), r.asof);
        let out: unknown; try { out = plain(buildDetail(E, ctx, M)); } catch (e) { out = undefined; if (!r.buildErr) bad.push(`${tag} threw ${String(e)}`); }
        if (out !== undefined) chk('build', kind === 'c360' ? noPf(out, c.lang as 'en' | 'id') : out, kind === 'c360' ? noPf(r.build, c.lang as 'en' | 'id') : r.build); else if (r.build) bad.push(`${tag} expected a build`);
      });
      expect(bad.slice(0, 5)).toEqual([]);
    }, 60000);   // the Analytics cases build the model of 90 customers 348 times: about 7 s alone, more than the default 20 s when the whole suite runs in parallel
  }
});

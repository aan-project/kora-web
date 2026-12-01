// M9 slice 9.3a: the export model of the list kinds equals the prototype's (baseline/golden/export-model.json, tools/m9_capture_exportmodel.py): drawer defaults, scopes, fields, issues and the built dataset
// (sheets, JSON, PDF document) for Opportunities, Activities, Customers and the Transactions / RM tables.
import { foldAsg, normAs } from './helpers/canon';
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/export-model.json';
import { aboutRows, buildList, expFields, expFmtOff, expFmts, expIssues, expRecords, expScopes, expSecs, filtTextOf, openExport, type ExpCtx, type ExpFmt, type ExpKind, type ExpReq } from '../../src/domain/export/model';
import type { PerfEnv } from '../../src/domain/analytics/perf';
import { createHomeData } from '../../src/domain/home/data';
import type { RoleKey } from '../../src/domain/roles/roles';
import { RXW_DEF, type RxEnv } from '../../src/domain/rx';
import { dataAsOf } from '../../src/domain/analytics/perf';

const HD = createHomeData();
const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
interface Case { kind: string; name: string; role: string; lang: string; sc: string[]; st: Record<string, any>; selN: number; scope: string | null; related: boolean; cols: string; pageN: number; rev: boolean; fmt: string | null; res: any }
const cases = golden.cases as unknown as Case[];
const envOf = (c: Case): PerfEnv => {
  const lang = c.lang as 'en' | 'id', rxEnv: RxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: HD.seed.CUS, opps: HD.seed.OPPS };
  return { lang, role: c.role as RoleKey, sessName: NAMES[c.role]!, flags: {}, active: new Set(c.sc), seed: HD.seed, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: new Date(2026, 9, 3, 10, 15) };
};
const kindOf = (k: string): { kind: ExpKind; pre: string } => (k === 'kitx' ? { kind: 'kit', pre: 'x' } : k === 'kitr' ? { kind: 'kit', pre: 'r' } : { kind: k as ExpKind, pre: '' });
const stable = (v: unknown): string => JSON.stringify(foldAsg(JSON.parse(normAs(JSON.stringify(v ?? null)))), (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const filtKind = (k: string) => (k === 'opps' || k === 'acts' ? k : 'cust') as 'opps' | 'acts' | 'cust';
const snap = (E: ExpReq) => ({ kind: E.kind, pre: E.pre, scope: E.scope, mode: E.mode, fmt: E.fmt, cols: [...E.cols], secs: E.secs ? [...E.secs] : null, related: E.related, name: E.name, file: E.file, ids: E.ids });

function run(c: Case) {
  const env = envOf(c), r = c.res, { kind, pre } = kindOf(c.kind), S = env.seed;
  const ids0: string[] = c.rev ? [...r.allIds].reverse() : r.allIds;
  const rows0: any[] | null = r.rows ? (c.rev ? [...r.rows].reverse() : r.rows) : null;
  const all = rows0 ?? ids0.map((id) => (kind === 'opps' ? S.OPPS : kind === 'acts' ? S.ACTS : S.CUS).find((x) => x.id === id));
  const st = c.st, f = { ...(st.f ?? {}) } as Record<string, string>;
  const fs = c.kind === 'opps' ? { type: '', pri: '', status: '', rm: '', date: '', product: '', seg: '', ...f } : c.kind === 'acts' ? { ch: '', type: '', due: '', ...f } : c.kind === 'cust' ? { seg: '', risk: '', rm: '', status: '', ...f } : c.kind === 'kitx' ? { type: '', cat: '', status: '', ...f } : f;
  const filt = filtTextOf(env, filtKind(c.kind), { q: st.q ?? '', f: fs, sf: st.sf ?? '', tab: st.tab ?? 'tasks' });
  const ctx: ExpCtx = { env, all, sel: new Set<string>(r.sel), filt };
  const E = openExport(kind, { pre, ids: [], sel: c.selN > 0, pageIds: r.pageIds, order: r.order }, ctx);
  return { env, ctx, E, filt };
}
describe('export model equals the prototype', () => {
  it('golden has the expected shape', () => { expect(cases.length).toBe(310); expect(golden.meta.pageErrors).toEqual([]); });
  const groups = new Map<string, Case[]>();
  for (const c of cases) groups.set(c.kind, [...(groups.get(c.kind) ?? []), c]);
  for (const [kind, list] of groups) {
    it(`${kind}: defaults, scopes, fields, issues and built dataset (${list.length} cases)`, () => {
      const bad: string[] = [];
      list.forEach((c, i) => {
        const r = c.res;
        if (!r.can) return;
        if (c.kind === 'acts' && (c.st.tab === 'fu' || c.st.tab === 'over')) return;   // AS-01 (2026-12-01, owner): the tab Follow-ups is gone (it is My Tasks); the oracle's text of that tab is not compared, tests/unit/rules/mytasks.rules.test.tsx guards the new one
        const { env, ctx, E, filt } = run(c);
        const tag = `${i} ${c.name} ${c.role} ${c.lang} ${c.sc.join('+')}`;
        const chk = (what: string, a: unknown, b: unknown) => { if (stable(a) !== stable(b)) bad.push(`${tag} ${what}: ${stable(a).slice(0, 160)} != ${stable(b).slice(0, 160)}`); };
        chk('init', snap(E), r.init);
        if (c.scope && expScopes(E, ctx).some((x) => x[0] === c.scope)) E.scope = c.scope as ExpReq['scope'];
        E.related = c.related; if (c.fmt) { E.fmt = c.fmt as ExpReq['fmt']; E.fmts = [E.fmt as ExpFmt]; }
        if (c.cols === 'min') E.cols = new Set(expFields(env, E).slice(0, 2).map((x) => x.k));
        chk('scopes', expScopes(E, ctx), r.scopes); chk('fmts', expFmts(E), r.fmts); chk('fmtOff', ['csv', 'xlsx', 'json', 'pdf'].map((x) => expFmtOff(env, x)), r.fmtOff);
        chk('fields', expFields(env, E).map((x) => [x.k, x.l, !!x.ok, !!x.pii]), r.fields); chk('secs', expSecs(env, E), r.secsDef); chk('cfg', snap(E), r.cfg);
        chk('filt', filt, r.filt); chk('nrec', expRecords(E, ctx).length, r.nrec); chk('issues', plain(expIssues(E, ctx)), plain(r.issues)); chk('asof', dataAsOf(env), r.asof);
        let out: unknown; try { out = plain(buildList(E, ctx)); } catch (e) { out = undefined; if (!r.buildErr) bad.push(`${tag} threw ${String(e)}`); }
        if (out !== undefined) chk('build', out, r.build);
        void aboutRows;
      });
      expect(bad.slice(0, 5)).toEqual([]);
    });
  }
});

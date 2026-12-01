// M9 slice 9.4: the Reports export equals the prototype's (baseline/golden/export-rep.json, tools/m9_capture_exportrep.py): defaults, sections, issues, the built dataset and the Export drawer.
import { foldAsg, normAs } from './helpers/canon';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/export-rep.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { dataAsOf, type PerfEnv } from '../../src/domain/analytics/perf';
import { buildDetail, repFiltText } from '../../src/domain/export/build';
import { expFmts, expIssues, expRecords, expScopes, expSecs, openExport, type ExpCtx, type ExpReq } from '../../src/domain/export/model';
import { createHomeData } from '../../src/domain/home/data';
import { REP_SECS, repModel, repSecOk, type RepPreview } from '../../src/domain/reports/model';
import type { RoleKey } from '../../src/domain/roles/roles';
import { RXW_DEF, type RxEnv } from '../../src/domain/rx';
import { ExportDrawer } from '../../src/features/export/ExportDrawer';
import { canon } from './helpers/canon';

const HD = createHomeData();
const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
interface Case { role: string; lang: string; sc: string[]; fmt: string | null; name: string | null; file: string | null; cols: string[] | null; touched: boolean; err: string; busy: boolean; done: { file: string; bytes: number; n: number } | null; res: any }
const cases = golden.cases as unknown as Case[];
const stable = (v: unknown): string => JSON.stringify(foldAsg(JSON.parse(normAs(JSON.stringify(v ?? null)))), (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const snap = (E: ExpReq) => ({ kind: E.kind, scope: E.scope, mode: E.mode, fmt: E.fmt, cols: [...E.cols], secs: E.secs ? [...E.secs] : null, related: E.related, name: E.name, file: E.file });
const noop = () => undefined;
// yield a macrotask between cases: a long run of synchronous tests would otherwise starve the worker's RPC ("Timeout calling onTaskUpdate")
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });

const actions = { onName: noop, onFile: noop, onScope: noop, onFmt: noop, onFmts: noop, onVia: noop, onTo: noop, onSubject: noop, onBody: noop, onCol: noop, onColsSet: noop, onEdit: noop, onSec: noop, onSecs: noop, onMode: noop, onRel: noop, onRmPerm: noop, onFmtFix: noop, onHeal: noop, onRun: noop, onAgain: noop, onClose: noop };

function setup(c: Case) {
  localStorage.clear(); localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: 'md' }));
  const lang = c.lang as 'en' | 'id', rxEnv: RxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: HD.seed.CUS, opps: HD.seed.OPPS };
  const env: PerfEnv = { lang, role: c.role as RoleKey, sessName: NAMES[c.role]!, flags: {}, active: new Set(c.sc), seed: HD.seed, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: new Date(2026, 9, 3, 10, 15) };
  const R = c.res.prev as RepPreview, M = repModel(env, R), P = M.P;
  const ctx: ExpCtx = { env, all: [], sel: new Set(), filt: repFiltText(env, R), perf: { empty: M.empty, none: !!P.none, from: P.from, to: P.to, cfgFile: R.cfg.file, scopeLabel: R.scopeLabel } };
  const rep = { all: REP_SECS, ok: (k: string) => repSecOk(env, k), sections: R.cfg.sections };
  const E = openExport('rep', {}, ctx, rep);
  return { env, R, M, ctx, rep, E };
}
describe('Reports export equals the prototype', () => {
  it('golden has the expected shape', () => { expect(cases.length).toBe(294); expect(golden.meta.pageErrors).toEqual([]); });
  cases.forEach((c, i) => {
    const r = c.res; if (!r.can || !r.rv || r.noopen) return;
    it(`${i} ${c.role} ${c.lang} ${c.sc.join('+')} defaults, issues, build`, () => {
      const bad: string[] = [];
      const { env, R, M, ctx, rep, E } = setup(c);
      const chk = (what: string, a: unknown, b: unknown) => { if (stable(a) !== stable(b)) { const x = stable(a), y = stable(b); let k = 0; while (k < Math.min(x.length, y.length) && x[k] === y[k]) k++; bad.push(`${what} @${k}: ${x.slice(Math.max(0, k - 80), k + 120)} != ${y.slice(Math.max(0, k - 80), k + 120)}`); } };
      chk('init', snap(E), r.init); chk('scopes', expScopes(E, ctx), r.scopes); chk('fmts', expFmts(E), r.fmts); chk('secsDef', expSecs(env, E, rep), r.secsDef);
      chk('filt', ctx.filt, r.filt); chk('nrec', expRecords(E, ctx).length, r.nrec); chk('issues', plain(expIssues(E, ctx, rep)), plain(r.issues)); chk('asof', dataAsOf(env), r.asof); chk('empty', M.empty, r.M.empty);
      if (r.build !== undefined || r.buildErr) {
        let out: unknown; try { out = plain(buildDetail(E, ctx, M, R)); } catch (e) { out = undefined; if (!r.buildErr) bad.push(`threw ${String(e)}`); }
        if (out !== undefined) chk('build', out, r.build); else if (r.build) bad.push('expected a build');
      }
      expect(bad.slice(0, 5)).toEqual([]);
    });
  });
  cases.forEach((c, i) => {
    if (!c.res.can || !c.res.rv || c.res.noopen) return;
    it(`${i} ${c.role} ${c.lang} ${c.sc.join('+')} drawer`, () => {
      const { ctx, rep, E } = setup(c);
      Object.assign(E, { fmt: c.res.E.fmt, fmts: c.res.E.fmt ? [c.res.E.fmt] : [], name: c.res.E.name, file: c.res.E.file, cols: new Set<string>(c.res.E.cols), touched: c.touched, err: c.err, busy: c.busy, done: c.done });
      expect(canon(renderToStaticMarkup(<PrefsProvider><ExportDrawer E={E} ctx={ctx} rep={rep} actions={actions} /></PrefsProvider>))).toBe(canon(c.res.html));
    });
  });
});

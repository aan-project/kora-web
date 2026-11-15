// M9 slice 9.4: the Reports page equals the prototype (baseline/golden/reports-view.json, tools/m9_capture_reports.py): page head, reportsView() with and without a preview, the saved-configurations drawer
// and the history drawer, across roles, languages, table sizes, configurations and scenarios. The configuration drawer of the oracle (`cfgD`) is the page Configure a report since DS 2.66 (rule DK-01, owner decision
// 2026-11-11): it is no longer rendered here; the page is covered by tests/unit/reportsPage.test.tsx.
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/reports-view.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import type { PerfEnv } from '../../src/domain/analytics/perf';
import { createHomeData } from '../../src/domain/home/data';
import { repCfgs, repIssues, repRuns, type RepCfg, type RepPreview, type RepRun } from '../../src/domain/reports/model';
import type { RoleKey } from '../../src/domain/roles/roles';
import { RXW_DEF, type RxEnv } from '../../src/domain/rx';
import { RepCfgsDrawer, RepRunsDrawer } from '../../src/features/reports/RepDrawers';
import { ReportsHead, ReportsView } from '../../src/features/reports/ReportsView';
import { canon } from './helpers/canon';

const HD = createHomeData();
const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
interface Case { role: string; lang: string; table: string; sc: string[]; runs: RepRun[]; cfg: unknown; touched: boolean; busy: boolean; err: string; res: any }
const cases = golden.cases as unknown as Case[];
const noop = () => undefined;
// yield a macrotask between cases: a long run of synchronous tests would otherwise starve the worker's RPC ("Timeout calling onTaskUpdate")
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });

beforeEach(() => { localStorage.clear(); });

function setup(c: Case) {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table }));
  const lang = c.lang as 'en' | 'id', rxEnv: RxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: HD.seed.CUS, opps: HD.seed.OPPS };
  const env: PerfEnv = { lang, role: c.role as RoleKey, sessName: NAMES[c.role]!, flags: {}, active: new Set(c.sc), seed: HD.seed, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: new Date(2026, 9, 3, 10, 15) };
  return env;
}
const A = { onNav: noop, onHeal: noop, onCrit: noop, onOpen: noop, onEdit: noop, onCfgs: noop, onRuns: noop, onExport: noop };
const L = { onUse: noop, onDel: noop, onOpen: noop, onClose: noop };
const wrap = (n: ReactElement) => renderToStaticMarkup(<PrefsProvider>{n}</PrefsProvider>);

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(cases.length).toBe(584); }); });
describe('Reports equals the prototype', () => {
  cases.forEach((c, i) => {
    const r = c.res, tag = `${i} ${c.role} ${c.lang} ${c.sc.join('+')}`;
    it(`${tag} head + view`, () => {
      const env = setup(c), cf = r.cfgsC as RepCfg[], st = { cfgs: cf, runs: c.runs };
      expect(canon(wrap(<ReportsHead />))).toBe(canon(r.head));
      expect(canon(wrap(<ReportsView env={env} R={(r.prevC as RepPreview) ?? null} nCfgs={repCfgs(st, c.role).length} nRuns={repRuns(st, c.role).length} A={A} />))).toBe(canon(r.view));
    });
    it(`${tag} drawers`, () => {
      const env = setup(c), cf = r.cfgsC as RepCfg[], st = { cfgs: cf, runs: c.runs };
      expect(canon(wrap(<RepCfgsDrawer env={env} cfgs={repCfgs(st, c.role)} actions={L} />))).toBe(canon(r.cfgsD));
      expect(canon(wrap(<RepRunsDrawer runs={repRuns(st, c.role)} onClose={noop} />))).toBe(canon(r.runsD));
      if (r.cfgC) {
        const I = repIssues(env, r.cfgC as RepCfg);
        expect(JSON.stringify(I, Object.keys(I).sort())).toBe(JSON.stringify(r.issues, Object.keys(r.issues).sort()));
      }
    });
  });
});

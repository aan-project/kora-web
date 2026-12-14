// M11 slice 11.6: the Rules configuration pages (Scoring, Catalog, Detection, Log policy, Integration) and their heads equal the prototype's
// (baseline/golden/rules-cfg.json, tools/m11_capture_rules_cfg.py); the config rules (weights diff, rate parsing, saved catalogue) are checked against the actions.
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/rules-cfg.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { can } from '../../src/domain/roles/access.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';
import { createSeed } from '../../src/domain/data/seed.ts';
import { weightsDiff, weightsOf } from '../../src/domain/rx/config.ts';
import { RXW_DEF, rxwOk, type RxWeights } from '../../src/domain/rx/weights.ts';
import { DetectionView, IntegrationView, LogPolicyView, RulesCfgHead, ScoringView, type RulesCfgRoute } from '../../src/features/admin/RulesCfgView';
import { canon } from './helpers/canon';

interface Case { k: 'view'; lang: 'en' | 'id'; role: RoleKey; page: RulesCfgRoute; W: { v: Record<string, string>; touched: boolean } | null; rxw: RxWeights | null; pc: Record<string, { avail?: boolean; rate?: number | null }>; table: string; res: { head: string; html: string } }
const g = golden as unknown as { meta: { pageErrors: string[]; counts: number[] }; cases: Case[]; acts: { k: string; role: RoleKey; v?: Record<string, number>; code?: string; val?: string; res: any }[] };
const noop = () => undefined;
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });
beforeEach(() => { localStorage.clear(); });
const same = (a: string, b: string) => { const got = canon(a), want = canon(b); if (got !== want) { let k = 0; while (k < got.length && got[k] === want[k]) k++; throw new Error('differs at ' + k + '\n got: ' + got.slice(Math.max(0, k - 80), k + 160) + '\nwant: ' + want.slice(Math.max(0, k - 80), k + 160)); } };

/** The cards of a jump rail without the rail: what is inside each `.anv-g` section, in order (DS 2.73). */
const withoutRail = (html: string): string => { const d = document.createElement('div'); d.innerHTML = html; const jl = d.querySelector('.anv'); if (jl) jl.replaceWith(...Array.from(jl.querySelectorAll('.anv-g')).flatMap((g) => Array.from(g.childNodes))); return d.innerHTML; };

function body(c: Case): ReactElement | null {
  const saved: RxWeights = c.rxw ?? { ...RXW_DEF }, canAct = can(c.role, 'adm.rules');
  if (c.page === 'scoring') return <ScoringView role={c.role} canAct={canAct} saved={saved} draft={c.W ?? { v: { ...saved }, touched: false }} onField={noop} onReset={noop} onDiscard={noop} onSave={noop} />;
  if (c.page === 'detection') return <DetectionView opps={createSeed().OPPS} />;
  if (c.page === 'logpolicy') return <LogPolicyView />;
  return <IntegrationView />;
}
const render = (c: Case, el: ReactElement | null) => { localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table })); return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>); };

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length + g.acts.length).toBe(g.meta.counts.reduce((a, b) => a + b, 0)); }); });
describe('rules configuration pages equal the oracle', () => {
  g.cases.forEach((c, i) => {
    if ((c.page as string) === 'catalog') return;   // the old catalogue page (a table with an editable rate) is replaced by Products & rates (owner decision 2026-11-09, rules PD-01, PD-02, PD-04): tests/unit/rules/products.rules.test.ts
    it(`${i} ${c.page} ${c.role} ${c.lang} ${c.table} head`, () => { same(render(c, <RulesCfgHead route={c.page} role={c.role} />), c.res.head); });
    // DS 2.73 (owner revision 2026-11-12): the Opportunity detection page is the List pattern (stat cards, ListTable; its own guard: revision273.rules.test.tsx) and the Activity log policy has a jump rail: the cards are compared without the rail (its markup is guarded by SQ / JL tests)
    if (c.page === 'detection') return;
    it(`${i} ${c.page} ${c.role} ${c.lang} ${c.table} ${c.W ? JSON.stringify(c.W.v).slice(0, 40) : ''} ${Object.keys(c.pc).join(',')}`, () => { same(withoutRail(render(c, body(c))), c.res.html); });
  });
});

describe('config rules equal the oracle actions', () => {
  g.acts.filter((a) => a.k === 'rxwsave' && a.role === 'adm').forEach((a, i) => it(`weights save ${i} ${JSON.stringify(a.v)}`, () => {
    const v = weightsOf(a.v!), r = a.res, valid = !r.touched;
    expect(rxwOk(v)).toBe(valid);
    if (valid) expect(weightsDiff(r.log.length ? RXW_DEF : r.rxw, v)).toEqual(r.log.length ? r.log[0].d : []);
    else expect(r.log).toEqual([]);
  }));
});

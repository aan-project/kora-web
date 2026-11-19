// M12 slice 12.4a: the Signal-rule detail page (header, tabs Overview / Logic / Review / Versions / Activity, live-vs-revision switch, decision panel, comparison, scenarios) equals the prototype's
// (baseline/golden/rules-detail.json, tools/m12_capture_detail.py). The prototype's change lists are the "[object Object]" word-diff (OQ-M12-1), so the test injects that function through `diff`;
// the intended change list has its own test below.
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/rules-detail.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { createSeed } from '../../src/domain/data/seed.ts';
import { RXW_DEF } from '../../src/domain/rx/weights.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';
import { inScope } from '../../src/domain/roles/access.ts';
import { srSeed, srSeedMemoReset, srContentDiff, type SrListCtx, type SrRule } from '../../src/domain/rules';
import { RuleDetailHead, RuleDetailView, type RuleDetailActions } from '../../src/features/rules/RuleDetailView';
import { canon } from './helpers/canon';
import { itOracle } from './helpers/rl02';
import { inlineFor } from './helpers/ruleInline';

interface Case { role: RoleKey; lang: 'en' | 'id'; table: string; sc: string[]; id: string; tab: string; show: string; srv: any; cmp: any; pre: [string, string, unknown][]; name: string; res: { head?: string; html: string; err?: string } }
const g = golden as unknown as { meta: { pageErrors: string[] }; cases: Case[] };
const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const FL: Record<string, string> = { 'rd-gone': 'srgone', 'rd-resfail': 'srresfail', 'rd-deny': 'actdeny', 'rd-rb': 'srrbfail', 'rd-run': 'srrun' };
const NAMES: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni' };
g.cases.forEach((c) => { c.name = NAMES[c.role] as string; });
const noop = () => undefined;
beforeEach(() => { srSeedMemoReset(); });
// the Overview tab holds the result (DT-10), whose "calculated in N ms" line shows a measured run time that is not reproducible
const ms = (x: string) => x.replace(/\d+ ms/g, 'N ms');
const same = (a: string, b: string) => { const got = ms(canon(a)), want = ms(canon(b)); if (got !== want) { let k = 0; while (k < got.length && got[k] === want[k]) k++; throw new Error('differs at ' + k + '\n got: ' + got.slice(Math.max(0, k - 120), k + 200) + '\nwant: ' + want.slice(Math.max(0, k - 120), k + 200)); } };
const render = (c: Case, el: ReactElement) => { localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table })); return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>); };
const A: RuleDetailActions = { onTab: noop, onShow: noop, onResult: noop, onToggle: noop, onPrimary: noop, onReason: noop, onReject: noop, onPublish: noop, onApprove: noop, onEdit: noop, onWithdraw: noop, onDelete: noop, onRestore: noop, onCmp: noop, onRetry: noop, onBack: noop };
const oracleDiff = () => ['[object Object]', '[object Object]'] as any;

function setup(c: Case): { ctx: SrListCtx; rules: SrRule[] } {
  const rules = srSeed(); c.pre.forEach(([id, key, v]) => { ((rules.find((x) => x.id === id) as unknown) as Record<string, unknown>)[key] = v; });
  const on = new Set(c.sc.map((x) => FL[x]));
  return { rules, ctx: { rules, role: c.role, actor: c.name, fx: (k) => on.has(k), d: D, lang: c.lang } };
}
const props = (c: Case) => {
  const { ctx } = setup(c), deny = ctx.fx('actdeny');
  return { ctx, deny, inline: inlineFor(ctx.rules as SrRule[], c.lang), id: c.id, tab: c.tab, show: (c.show || '') as '' | 'rev', srv: { err: '', busy: false, touched: false, reason: '', ...c.srv }, cmp: { a: '', b: '', ...c.cmp }, weights: RXW_DEF,
    inScope: (rm: string) => inScope(c.role, rm, c.name), actions: A };
};

describe('golden provenance', () => { it('oracle, no page errors, no render errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length).toBe(485); expect(g.cases.filter((c) => c.res.err).length).toBe(0); }); });
describe('rule detail equals the oracle', () => {
  g.cases.forEach((c, i) => {
    const label = `${i} ${c.role} ${c.lang} ${c.table} ${c.id} ${c.tab || 'default'} ${c.sc.join('+')} ${c.show}${c.srv && Object.keys(c.srv).length ? ' srv ' + JSON.stringify(c.srv) : ''}${c.cmp && Object.keys(c.cmp).length ? ' cmp ' + JSON.stringify(c.cmp) : ''}`;
    itOracle('rulesDetailView', label + ' head', () => { const p = props(c); same(render(c, <RuleDetailHead ctx={p.ctx} id={c.id} deny={p.deny} actions={A} />), c.res.head!); });
    itOracle('rulesDetailView', label, () => { same(render(c, <RuleDetailView {...props(c)} diff={oracleDiff} />), c.res.html); });
  });
});
describe('the intended change list (OQ-M12-1)', () => {
  it('lists the changed fields between two versions', () => {
    const r = srSeed().find((x) => x.id === 'SRL-004') as any, a = r.hist[0].snap, b = Object.assign({}, a, { name: 'Renamed', sev: 'low' });
    const rows = srContentDiff(a, b, 'en');
    expect(rows.length).toBe(2); expect(rows[0]![2]).toBe('Renamed');
  });
});

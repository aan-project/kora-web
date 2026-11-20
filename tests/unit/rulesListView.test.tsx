// M12 slice 12.3: the Signal-rules list (head, alerts, stat cards, library / review queue / monitoring, table state, scenarios, row menu, filter / columns drawers, confirmation dialog)
// equals the prototype's (baseline/golden/rules-list.json, tools/m12_capture_list.py).
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/rules-list.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { dAdd } from '../../src/domain/data/dates.ts';
import { createSeed } from '../../src/domain/data/seed.ts';
import { srSeed, srKitInit, srMenuItems, srSeedMemoReset, srVisible, type SrListCtx, type SrRule } from '../../src/domain/rules';
import { can, permOf, roleHas } from '../../src/domain/roles/access.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';
import type { KitState } from '../../src/domain/marketing/workspace.ts';
import { ActionMenu } from '../../src/features/opportunities/OppDrawers';
import { RulesColsDrawer, RulesFilterDrawer, type RulesKitActions } from '../../src/features/rules/RulesKitTable';
import { RulesConfirm, RulesListHead, RulesListView, type SrConfirm } from '../../src/features/rules/RulesListView';
import { canon } from './helpers/canon';
import { itOracle } from './helpers/rl02';

interface Case { role: RoleKey; lang: 'en' | 'id'; table: string; sc: string[]; tab: 'lib' | 'mon'; sr: any; data: string; menu: string; drawer: string; cf: any; pre: [string, string, unknown][]; rec: boolean; recDone: boolean; name: string; res: { head?: string; html: string; err?: string } }
const g = golden as unknown as { meta: { pageErrors: string[] }; cases: Case[] };
const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const SC: Record<string, string> = { 'sr-empty': 'srempty', 'sr-run': 'srrun', 'sr-src': 'srsrc', 'sr-store': 'srstore' };
const NAMES: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni' };
g.cases.forEach((c) => { c.name = NAMES[c.role] as string; });
const noop = () => undefined;
/** The seven statuses of the oracle (the prototype has no "approved" until rule RL-02 of 2026-11-19): the generated rules of the case "many" keep their distribution. */
const ORACLE_STS = ['draft', 'proposed', 'rejected', 'scheduled', 'active', 'paused', 'archived'] as const;
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); srSeedMemoReset(); });
const same = (a: string, b: string) => { const got = canon(a), want = canon(b); if (got !== want) { let k = 0; while (k < got.length && got[k] === want[k]) k++; throw new Error('differs at ' + k + '\n got: ' + got.slice(Math.max(0, k - 120), k + 200) + '\nwant: ' + want.slice(Math.max(0, k - 120), k + 200)); } };

function rulesOf(c: Case): SrRule[] {
  const R = srSeed(); c.pre.forEach(([id, key, v]) => { ((R.find((x) => x.id === id) as unknown) as Record<string, unknown>)[key] = v; });
  if (c.data === 'many') {
    const n = R.length;
    for (let i = 0; i < 23; i++) {
      const a: any = JSON.parse(JSON.stringify(R[i % n])); a.id = 'SRL-9' + String(i).padStart(2, '0'); a.name = a.name + ' ' + i; a.status = ORACLE_STS[i % ORACLE_STS.length];
      if (['proposed', 'rejected'].includes(a.status)) a.rev = null;
      a.updated = dAdd(-(i % 9)); R.push(a);
    }
  }
  return R;
}
function kitOf(c: Case): Record<'sr', KitState> {
  const mk = (pre: 'sr'): KitState => {
    const O: any = srKitInit(pre), p = c[pre];
    if (p) Object.keys(p).forEach((x) => { if (x === 'f') Object.assign(O.f, p.f); else if (x === 'cols') Object.keys(p.cols).forEach((k) => { O.cols[k] = !!p.cols[k]; }); else O[x] = p[x]; });
    return O;
  };
  return { sr: mk('sr') };
}
const ctxOf = (c: Case, rules: SrRule[]): SrListCtx => { const on = new Set(c.sc.map((x) => SC[x])); return { rules, role: c.role, actor: c.name, fx: (k) => on.has(k), d: D, lang: c.lang }; };
const AC: RulesKitActions = { onField: noop, onQuery: noop, onClearQuery: noop, onFilters: noop, onCols: noop, onPage: noop, onRpp: noop, onOrder: noop, onClear: noop, onMenu: noop, onDtFail: noop, onResult: noop, onGo: noop };
const render = (c: Case, el: ReactElement) => { localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table })); return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>); };

function body(c: Case): ReactElement | null {
  const rules = rulesOf(c), ctx = ctxOf(c, rules), kit = kitOf(c);
  if (c.drawer) {
    const [kd, pre] = c.drawer.split('-') as [string, 'sr'];
    return kd === 'kfilter' ? <RulesFilterDrawer pre={pre} state={kit[pre]} onFilter={noop} onReset={noop} onClose={noop} /> : <RulesColsDrawer pre={pre} state={kit[pre]} onToggle={noop} onReset={noop} onClose={noop} />;
  }
  if (c.menu) {
    const items = srMenuItems(rules.find((r) => r.id === c.menu), c.role, c.name).filter((x) => x[0] !== 'srSub' && roleHas(c.role, permOf(x[0])));   // DS 2.147 (AR-05): the item Propose a sub rule is new, the prototype has none
    return <ActionMenu pos={{ id: c.menu, top: 120, right: 40 }} items={items} perm={(a) => can(c.role, permOf(a))} danger={['dismiss', 'archive', 'cancelBrief', 'srDiscard', 'srArchive', 'srReject']} onPick={noop} onClose={noop} />;
  }
  if (c.cf) { const cf = c.cf as SrConfirm, r = cf.id ? rules.find((x) => x.id === cf.id) : null; return <RulesConfirm cf={cf} name={r ? r.name : ''} onOk={noop} onCancel={noop} />; }
  return <RulesListView ctx={ctx} tab={c.tab} kit={kit} actions={{ sr: AC }} recovered={c.rec && !c.recDone} dtFail={false} rebuild={0} dtLib={null} onTab={noop} onRecOk={noop} onNew={noop} />;
}

describe('golden provenance', () => { it('oracle, no page errors, no render errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length).toBe(380); expect(g.cases.filter((c) => c.res.err).length).toBe(0); }); });
describe('rules list equals the oracle', () => {
  g.cases.forEach((c, i) => {
    const label = `${i} ${c.role} ${c.lang} ${c.table} ${c.tab} ${c.sc.join('+')} ${c.data}${c.menu ? ' menu ' + c.menu : ''}${c.drawer ? ' ' + c.drawer : ''}${c.cf ? ' cf ' + c.cf.k : ''}${c.rec ? ' recovered' : ''}`;
    if (c.res.head !== undefined) itOracle('rulesListView', label + ' head', () => {
      const rules = rulesOf(c), ctx = ctxOf(c, rules);
      same(render(c, <RulesListHead role={c.role} anyRule={rules.some((r) => srVisible(r, c.role, c.name))} empty={ctx.fx('srempty')} onNew={noop} />), c.res.head!);
    });
    // DS 2.69 (TB-24, owner decision 2026-11-11): the table of the Monitoring tab is the table of the List pattern, not the bare table of the prototype; only what comes before it is compared (the toolbar, the table and the Pagination are guarded by tests/unit/rules/revision269.rules.test.ts)
    itOracle('rulesListView', label, () => { const cut = (h: string) => { if (c.tab !== 'mon') return h; const i = h.search(/<div class="(tb|tw)[ "]/); return i < 0 ? h : h.slice(0, i); }; same(cut(render(c, body(c)!)), cut(c.res.html)); });
  });
});

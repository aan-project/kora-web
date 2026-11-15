// M12 slice 12.4b: the result drawer ("View result"; the governance drawer was removed with the maker-checker, RL-02) equals the prototype's (baseline/golden/rules-drawers.json, tools/m12_capture_drawers.py).
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/rules-drawers.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { createSeed } from '../../src/domain/data/seed.ts';
import { createHomeData } from '../../src/domain/home/data.ts';
import { inScope } from '../../src/domain/roles/access.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';
import type { RxEnv } from '../../src/domain/rx/engine.ts';
import { srSeed, srSeedMemoReset, type SrListCtx } from '../../src/domain/rules';
import { SrResDrawer, srResBaseOf, srResNew, type SrResActions } from '../../src/features/rules/RulesDrawers';
import { canon } from './helpers/canon';

interface Case { kind: 'res'; role: RoleKey; lang: 'en' | 'id'; table: string; sc: string[]; id: string; X: any; openN: number; name: string; res: { html: string; err?: string } }
const g = golden as unknown as { meta: { pageErrors: string[] }; cases: Case[] };
const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const HD = createHomeData();
const FL: Record<string, string> = { 'rd-resfail': 'srresfail', 'sr-src': 'srsrc', 'rd-run': 'srrun' };
const NAMES: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', apr: 'Siti Nurhaliza', aud: 'Bambang Hartono' };
g.cases.forEach((c) => { c.name = NAMES[c.role] as string; });
const noop = () => undefined;
beforeEach(() => { srSeedMemoReset(); });
// the "calculated in N ms" line shows a measured run time, which is not reproducible
const ms = (x: string) => x.replace(/\d+ ms/g, 'N ms');
const same = (a: string, b: string) => { const got = ms(canon(a)), want = ms(canon(b)); if (got !== want) { let k = 0; while (k < got.length && got[k] === want[k]) k++; throw new Error('differs at ' + k + '\n got: ' + got.slice(Math.max(0, k - 120), k + 200) + '\nwant: ' + want.slice(Math.max(0, k - 120), k + 200)); } };
const render = (c: Case, el: ReactElement) => { localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table })); return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>); };
const A: SrResActions = { onClose: noop, onRetry: noop, onPreset: noop, onRefresh: noop, onTab: noop, onQ: noop, onFilt: noop, onPage: noop };

function drawer(c: Case): ReactElement {
  const rules = srSeed(), on = new Set(c.sc.map((x) => FL[x]));
  const ctx: SrListCtx = { rules, role: c.role, actor: c.name, fx: (k) => on.has(k), d: D, lang: c.lang };
  const X = { ...srResNew(c.id, false), ...c.X }, B = srResBaseOf(rules, X);
  const env: RxEnv = { lang: c.lang, flags: {}, weights: HD.weights, rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, capped: new Set() } as any;
  // the prototype opened the first N customer cards (openN); the drawer has the table of the Overview tab since 2.29 (rule DT-14), so every case renders the table
  return <SrResDrawer B={B} X={X} ctx={ctx} env={env} inScope={(rm) => inScope(c.role, rm, c.name)} actions={A} />;
}

describe('golden provenance', () => { it('oracle, no page errors, no render errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length).toBe(230); expect(g.cases.filter((c) => c.res.err).length).toBe(0); }); });
describe('rules drawers equal the oracle', () => {
  g.cases.forEach((c, i) => {
    it(`${i} ${c.kind} ${c.role} ${c.lang} ${c.table} ${c.id} ${c.sc.join('+')} ${JSON.stringify(c.X)}${c.openN ? ' open' + c.openN : ''}`, () => { same(render(c, drawer(c)), c.res.html); });
  });
});

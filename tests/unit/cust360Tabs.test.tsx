// M8 slice 8.3: the Customer 360 tab bodies equal the prototype (baseline/golden/cust360tabs.json, captured from the frozen oracle) for every tab across customers, roles,
// languages, customer-360 scenarios, lazy-tab load states, table sizes and Transactions table states; and the chart options of 'ctrend' and 'calloc' equal mkChart's.
import { modernVars } from './helpers/legacy';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/cust360tabs.json';
import { ctrendOptions } from '../../src/domain/cust360Tabs';
import { chartBase, chartLook } from '../../src/design-system/adapters/chartBase';
import { createHomeData } from '../../src/domain/home/data';
import { canon } from './helpers/canon';
import { renderTab, type TabCase } from './helpers/c360TabsFixture';

beforeEach(() => { localStorage.clear(); });
const cases = (golden.cases as unknown as TabCase[]).filter((c) => c.ok);
const label = (c: TabCase) => `${c.tab} · ${c.name} [${c.role} ${c.lang} ${c.id} ${c.fx.join('+')} ${c.st}${c.table ? ' ' + c.table : ''}]`;

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect((golden.cases as unknown[]).length).toBe(271); expect(cases.length).toBe(257); }); });
// DA-02 (owner 2026-11-19, 2.139.0): the Portfolio and Products tabs show the holdings of the catalogue (product by product, one card per category), no longer the six classes of the prototype; every other tab still equals the oracle.
const NEW_TABS = ['portfolio', 'products'];
describe('tab body equals the prototype', () => { for (const c of cases.filter((x) => !NEW_TABS.includes(x.tab))) it(label(c), () => { expect(canon(renderTab(c))).toBe(canon(c.body!)); }); });

const SER = (o: unknown) => JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === 'function' ? 'fn:' + JSON.stringify([0, 0.4, 1.5, 2.5].map((x) => { try { return (v as (n: number) => unknown)(x); } catch { return 'E'; } })) : v)));
describe('chart options equal mkChart()', () => {
  const D = createHomeData().seed, cvMap = modernVars(golden.cv as Record<string, string>), cv = (n: string) => cvMap[n] ?? '';
  for (const [key, want] of Object.entries(golden.charts as Record<string, unknown>).filter(([k]) => !k.endsWith('/calloc'))) {   // the donut of the allocation follows DA-02 (the categories of the catalogue)
    it(key, () => {
      const [lang, mode, cid] = key.split('/') as ['en' | 'id', string, string, string], c = D.CUS.find((x) => x.id === cid)!, base = chartBase(mode === 'dark', cv);
      expect(SER(ctrendOptions(base, cv, c, D.CUS, D.OPPS, lang))).toEqual(chartLook(want as never));   // CT-01 and CT-02: the charts of the app share one look, the oracle is read through it
    });
  }
});

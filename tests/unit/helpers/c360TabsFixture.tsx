// Shared by the Customer 360 tab tests: renders a tab body the way baseline/golden/cust360tabs.json was captured (role, language, table size, customer-360 flags,
// lazy-tab load state and the Transactions table state come from the case).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { c360Flags } from '../../../src/domain/cust360';
import { defaultTxCols, emptyTxFilters, initialTx, txList, type TxState } from '../../../src/domain/cust360Tabs';
import { txOf } from '../../../src/domain/data/seed';
import { createHomeData } from '../../../src/domain/home/data';
import { can, inScope, roleHas } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { RXW_DEF } from '../../../src/domain/rx';
import { EngagementTab, OverviewTab, PortfolioTab, ProductsTab, RiskTab, SignalsTab, TabState, type TabCtx, type TabLoad } from '../../../src/features/customers/Cust360Tabs';
import { TxTab } from '../../../src/features/customers/Cust360Tx';
import { NAMES } from './c360Fixture';

import { protoCan, protoHas } from './protoPerms';
export interface TabCase {
  name: string; tab: string; role: string; lang: string; id: string; fx: string[]; st: string; table: string | null;
  x: { q?: string; field?: string; sf?: string; rpp?: number; page?: number; f?: Record<string, string>; cols?: Record<string, number>; sel?: number };
  ok: boolean; body?: string; nTx?: number;
}
const noop = () => undefined;
export const loadOf = (st: string): TabLoad => (st === 'ok' ? { status: 'ok', err: '' } : st === 'loading' ? { status: 'loading', err: '' } : { status: 'error', err: st.split(':')[1]! });

export function tabSetup(c: TabCase) {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table ?? 'md' }));
  const HD = createHomeData(), D = HD.seed, role = c.role as RoleKey, cust = D.CUS.find((x) => x.id === c.id) ?? null, lang = c.lang as 'en' | 'id';
  const flags = c360Flags((s, e) => s === 'customer-360' && c.fx.includes(e));
  const x: TabCtx = { c: cust!, data: D, reqs: HD.exec.reqs, flags, lang, onTab: noop, onChartRetry: noop };
  const rxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS };
  return { HD, D, role, cust, x, flags, lang, rxEnv, shown: !!cust && inScope(role, cust.rm, NAMES[c.role]!) };
}
export function txStateOf(c: TabCase, base: readonly { id: string }[]): TxState {
  const o = c.x, s = initialTx(), cols = defaultTxCols();
  for (const [k, v] of Object.entries(o.cols ?? {})) (cols as Record<string, boolean>)[k] = !!v;
  return { ...s, q: o.q ?? '', field: (o.field ?? 'product') as TxState['field'], sf: o.sf ?? '', rpp: o.rpp ?? 10, page: o.page ?? 1, f: { ...emptyTxFilters(), ...(o.f ?? {}) }, cols, sel: new Set(base.slice(0, o.sel ?? 0).map((r) => r.id)) };
}
export function renderTab(c: TabCase): string {
  const s = tabSetup(c), st = loadOf(c.st), role = s.role;
  let el;
  switch (c.tab) {
    case 'overview': el = <OverviewTab x={s.x} />; break;
    case 'portfolio': el = <PortfolioTab x={s.x} st={st} onTabRetry={noop} />; break;
    case 'products': el = <ProductsTab x={s.x} st={st} onTabRetry={noop} />; break;
    case 'risk': el = <RiskTab x={s.x} />; break;
    case 'engagement': el = <EngagementTab x={s.x} st={st} onTabRetry={noop} />; break;
    case 'signals': el = <SignalsTab x={s.x} st={st} onTabRetry={noop} rxEnv={s.rxEnv} perms={{ rxView: roleHas(role, 'rx.view'), take: protoHas(role, 'opp.take'), canTake: protoCan(role, 'opp.take') }} onTake={noop} />; break;
    default: {
      const base = s.flags.txEmpty ? [] : txOf(s.D.TXN, c.id), O = txStateOf(c, base), fx = { empty: s.flags.txEmpty };
      el = c.st === 'ok'
        ? <TxTab base={base} all={txList(base, O, s.lang, fx)} state={O} fx={fx} perms={{ export: roleHas(role, 'export'), canExport: can(role, 'export') }} dtFail={false} rebuild={0} dtLib={null} actions={{ onField: noop, onQuery: noop, onClearQuery: noop, onStat: noop, onFilters: noop, onCols: noop, onExport: noop, onBulk: noop, onSel: noop, onSelAll: noop, onPage: noop, onRpp: noop, onOrder: noop, onClear: noop, onDtFail: noop }} />
        : <TabState tab="transactions" st={st} onRetry={noop} />;
    }
  }
  return withoutResponseCard(renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>));
}
/** Rules RS-06 to RS-08 (owner decision 2026-11-19): the Overview has a card the prototype never had, "Response history". It is taken out of the markup so the rest of the tab is still compared with the oracle. */
function withoutResponseCard(html: string): string {
  const t = document.createElement('template'); t.innerHTML = html;
  const titles = ['Response history', 'Riwayat respons'];
  t.content.querySelectorAll('.card').forEach((c) => { const h = c.querySelector('h2, h3, .cht, .ct'); if (h && titles.includes((h.textContent ?? '').trim())) c.remove(); });
  return t.innerHTML;
}

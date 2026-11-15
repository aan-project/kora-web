// Shared by the customer-list tests: renders the list the way the golden was captured (role + session name from the case, list state patched like the oracle, plain table: no library).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { clist, initialCustList, loadCustRows, type CustListState } from '../../../src/domain/custList';
import { createHomeData } from '../../../src/domain/home/data';
import { can, permOf, roleHas } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { CustListView, type CustListActions, type CustListPerms, type CustListStatus } from '../../../src/features/customers/CustListView';

export const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan', apr: 'Siti Nurhaliza', aud: 'Bambang Hartono' };
export interface CustCase { name: string; role: string; lang: string; fx: string[]; o: Record<string, unknown>; status: string | null; listStatus?: string; err?: string }
const noop = () => undefined;
export const NO_ACTIONS: CustListActions = { onField: noop, onQuery: noop, onClearQuery: noop, onStat: noop, onFilters: noop, onCols: noop, onExport: noop, onBulk: noop, onSel: noop, onSelAll: noop, onOpps: noop, onMenu: noop,
  onPage: noop, onRpp: noop, onOrder: noop, onClear: noop, onReset: noop, onRefresh: noop, onRetryLoad: noop, onDtFail: noop };
export const custPerms = (role: RoleKey): CustListPerms => ({ export: roleHas(role, 'export'), canExport: can(role, 'export'), audience: roleHas(role, permOf('audience')), canAudience: can(role, permOf('audience')) });
export function custState(c: CustCase, all: readonly { id: string }[]): CustListState {
  const s = initialCustList();
  const { f, cols, sel, ...rest } = c.o as { f?: object; cols?: Record<string, number>; sel?: string[] | 'ALL' };
  return { ...s, ...(rest as object), f: { ...s.f, ...(f ?? {}) }, cols: { ...s.cols, ...Object.fromEntries(Object.entries(cols ?? {}).map(([k, v]) => [k, !!v])) }, sel: new Set(sel === 'ALL' ? all.map((x) => x.id) : sel ?? []) } as CustListState;
}
export function renderCustCase(c: CustCase): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang }));
  const HD = createHomeData(), role = c.role as RoleKey, on = (f: string) => c.fx.includes(f);
  const rows = loadCustRows(HD.seed.CUS, role, NAMES[c.role]!, { empty: on('empty'), noowner: on('noowner'), partial: on('partial'), dup: on('dup') });
  const state = custState(c, rows), fx = { noresult: on('noresult'), conflict: on('conflict'), dup: on('dup') };
  const status = (c.status ?? c.listStatus ?? 'ok') as CustListStatus;
  const all = status === 'ok' ? clist(rows, state, HD.seed.OPPS, fx) : [];
  // 'select all' in the golden is taken over the filtered list, as KT.c.list() does
  const st = (c.o as { sel?: unknown }).sel === 'ALL' ? custState(c, all) : state;
  return renderToStaticMarkup(<PrefsProvider><CustListView state={st} status={status} err={c.err || 'error'} rows={rows} all={all} opps={HD.seed.OPPS} lang={c.lang as 'en' | 'id'} fx={fx} perms={custPerms(role)} dtFail={false} rebuild={0} dtLib={null} actions={NO_ACTIONS} /></PrefsProvider>);
}

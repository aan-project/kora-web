// Shared by the opportunity-list tests: renders the list the way the golden was captured (role + session name from the case, list state patched like the oracle, plain table: no library).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { createHomeData } from '../../../src/domain/home/data';
import { initialOppList, loadOppRows, olist, type OppListEnv, type OppListState } from '../../../src/domain/opportunities';
import { can, roleHas } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { rxFor, RXW_DEF, type RxEnv } from '../../../src/domain/rx';
import { OppListView, type ListStatus, type OppListActions, type OppListPerms } from '../../../src/features/opportunities/OppListView';

import { protoCan, protoHas } from './protoPerms';
export const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan', apr: 'Siti Nurhaliza', aud: 'Bambang Hartono' };
export interface OppCase { name: string; role: string; lang: string; fx: string[]; o: Record<string, unknown>; status: string | null; rxdec: string[]; listStatus?: string; err?: string }
const noop = () => undefined;
export const NO_ACTIONS: OppListActions = { onField: noop, onQuery: noop, onClearQuery: noop, onFilters: noop, onCols: noop, onExport: noop, onBulk: noop, onSel: noop, onSelAll: noop, onTake: noop, onRow: noop, onMenu: noop,
  onPage: noop, onRpp: noop, onOrder: noop, onClear: noop, onRefresh: noop, onRetryLoad: noop, onRetryPage: noop, onRetrySort: noop, onDtFail: noop };

export function oppPerms(role: RoleKey, actdeny: boolean): OppListPerms {
  const af = { actdeny };
  return { take: protoHas(role, 'opp.take'), canTake: protoCan(role, 'opp.take', af), assign: roleHas(role, 'opp.assign'), canAssign: can(role, 'opp.assign', af), dismiss: roleHas(role, 'opp.dismiss'), canDismiss: can(role, 'opp.dismiss', af), export: roleHas(role, 'export'), canExport: can(role, 'export', af) };
}
export function oppState(c: OppCase, all: readonly { id: string }[]): OppListState {
  const o = c.o as Record<string, unknown>, s = initialOppList();
  const { f, cols, sel, pgErr: _p, sortErr: _s, ...rest } = o as { f?: object; cols?: Record<string, number>; sel?: string[] | 'ALL'; pgErr?: string; sortErr?: boolean };
  const st: OppListState = { ...s, view: 'table', ...(rest as object), f: { ...s.f, ...(f ?? {}) }, cols: { ...s.cols, ...Object.fromEntries(Object.entries(cols ?? {}).map(([k, v]) => [k, !!v])) }, sel: new Set(sel === 'ALL' ? all.map((x) => x.id) : sel ?? []) } as OppListState;
  return st;
}
export function renderOppCase(c: OppCase): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang }));
  const HD = createHomeData(), role = c.role as RoleKey, on = (f: string) => c.fx.includes(f);
  HD.seed.OPPS = HD.seed.OPPS.slice(0, 19); HD.seed.CUS = HD.seed.CUS.slice(0, 19);   // the golden is the prototype's list of 19 customers; since 2.25 the seed has 60 (the list tests of the app use the whole seed)
  c.rxdec.forEach((id) => { HD.rxdec[id] = { reason: 'x', note: '', fu: '', by: 'x', at: '2026-10-03' }; });
  const rows = loadOppRows(HD.seed.OPPS, role, NAMES[c.role]!, { empty: on('empty'), noowner: on('noowner'), partial: on('partial'), dup: on('dup') }, { actdeny: on('actdeny') });
  const lang = c.lang as 'en' | 'id', env: OppListEnv = { opps: HD.seed.OPPS, acts: HD.seed.ACTS, customers: HD.seed.CUS, rxdec: HD.rxdec, catalog: HD.catalog, lang };
  const rxEnv: RxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: HD.seed.CUS, opps: HD.seed.OPPS };
  const state = oppState(c, rows);
  const status = (c.status ?? c.listStatus ?? 'ok') as ListStatus;
  const all = status === 'ok' ? olist(rows, state, env, on('noresult')) : [];
  const el = (
    <OppListView state={state} status={status} err={c.err || 'error'} rows={rows} all={all} env={env} fx={{ noresult: on('noresult'), conflict: on('conflict'), dup: on('dup') }} perms={oppPerms(role, on('actdeny'))}
      rx={(o) => rxFor(o, rxEnv)} pgErr={(c.o.pgErr as string) ?? null} sortErr={!!c.o.sortErr} dtFail={false} rebuild={0} dtLib={null} actions={NO_ACTIONS} />);
  return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>);
}

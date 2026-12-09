// Shared by the Customer 360 tests: renders the head, the page body and the branches the way the golden was captured (role + session name, language and scenario flags from the case).
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { c360Flags } from '../../../src/domain/cust360';
import { createHomeData } from '../../../src/domain/home/data';
import { lgHistFor, lgSeed } from '../../../src/domain/log';
import { inScope, roleHas } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { RXW_DEF } from '../../../src/domain/rx';
import { C360Branch, Cust360Head } from '../../../src/features/customers/Cust360Page';
import { Cust360View, type C360Actions } from '../../../src/features/customers/Cust360View';
import { HistCard } from '../../../src/features/log/LogList';

import { protoCan, protoHas } from './protoPerms';
export const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan', apr: 'Siti Nurhaliza', aud: 'Bambang Hartono' };
export interface C360Case {
  name: string; role: string; lang: string; id: string; fx: string[]; lt: string; tab: string; state: string | null; err: string | null;
  status: string; ok: boolean; head: string; page: string; left?: string; right?: string; tabs?: string; stale?: string; histN?: number;
}
const noop = () => undefined;
export const NO_ACTIONS: C360Actions = { onTab: noop, onLt: noop, onQuick: noop, onRetry: noop, onSideRetry: noop };
const flagsOf = (c: C360Case) => c360Flags((s, e) => s === 'customer-360' && c.fx.includes(e));

export function setup(c: C360Case) {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang }));
  const HD = createHomeData(), D = HD.seed, role = c.role as RoleKey, cust = D.CUS.find((x) => x.id === c.id) ?? null;
  const shown = !!cust && inScope(role, cust.rm, NAMES[c.role]!);
  const lang = c.lang as 'en' | 'id', rx = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS };
  const logEnv = { lang, opps: D.OPPS, acts: D.ACTS, customers: D.CUS, rx };
  const hist = cust ? lgHistFor('cus', cust.id, lgSeed(logEnv), D.OPPS, D.ACTS) : [];
  return { HD, D, role, cust, shown, logEnv, hist };
}
export const wrap = (el: ReactElement) => renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>);
export const renderHead = (c: C360Case) => { const s = setup(c); return wrap(<Cust360Head id={c.id} shown={c.status === 'ok' && s.shown} role={s.role} onBack={noop} />); };
export function renderView(c: C360Case, body: ReactElement | null): string {
  const s = setup(c);
  return wrap(<Cust360View c={s.cust!} data={s.D} flags={flagsOf(c)} perms={{ quick: protoHas(s.role, 'opp.take'), canTake: protoCan(s.role, 'opp.take'), source: roleHas(s.role, 'cust.source'), actView: roleHas(s.role, 'act.view') }} tab={c.tab} lt={c.lt} histN={s.hist.length} body={body} actions={NO_ACTIONS} />);
}
export function renderPage(c: C360Case): string {
  const s = setup(c);
  const view = c.ok ? <Cust360View c={s.cust!} data={s.D} flags={flagsOf(c)} perms={{ quick: protoHas(s.role, 'opp.take'), canTake: protoCan(s.role, 'opp.take'), source: roleHas(s.role, 'cust.source'), actView: roleHas(s.role, 'act.view') }} tab={c.tab} lt={c.lt} histN={s.hist.length} body={c.tab === 'history' ? <HistCard entries={s.hist} env={s.logEnv} /> : null} actions={NO_ACTIONS} /> : null;
  return wrap(<C360Branch id={c.id} role={c.role} status={c.status as 'loading' | 'ok' | 'error'} err={c.err ?? ''} found={!!s.cust} shown={c.ok} view={view} />);
}

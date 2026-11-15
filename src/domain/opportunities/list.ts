// Opportunities list model (prototype listView / olist / oFc / loadList): state, loader transform, filtering.
// Pure: language, role, flags and data are passed in. Sorting and paging of the visible rows belong to the DataTable adapter (or, without it, to the plain page slice).
import { diff } from '../data/dates.ts';
import { isActive } from '../data/derive.ts';
import { oTitle } from '../data/format.ts';
import type { Customer, Opportunity, Activity } from '../data/types.ts';
import type { Lang } from '../../i18n';
import { inScope, type AccessFlags } from '../roles/access.ts';
import type { RoleKey } from '../roles/roles.ts';
import type { Product } from '../rx/catalog.ts';

export interface OppRow extends Opportunity { partial?: boolean; dupe?: boolean; noowner?: boolean }
export const OCOLS = ['opp', 'reason', 'top', 'value', 'pri', 'rm', 'due', 'status'] as const;
export type OCol = (typeof OCOLS)[number];
export const OFIELDS = ['cust', 'opp', 'id', 'rm', 'product'] as const;
export type OField = (typeof OFIELDS)[number];
export interface OppFilters { type: string; pri: string; status: string; rm: string; date: string; product: string; seg: string }
export interface OppListState { view: 'kanban' | 'table'; sf: string; q: string; field: OField; f: OppFilters; cols: Record<OCol, boolean>; sel: ReadonlySet<string>; page: number; rpp: number; order: readonly [string, 'asc' | 'desc'] }
export const emptyFilters = (): OppFilters => ({ type: '', pri: '', status: '', rm: '', date: '', product: '', seg: '' });
export const defaultCols = (): Record<OCol, boolean> => ({ opp: true, reason: true, top: true, value: true, pri: true, rm: true, due: true, status: true });
export const initialOppList = (): OppListState => ({ view: 'kanban', sf: '', q: '', field: 'cust', f: emptyFilters(), cols: defaultCols(), sel: new Set(), page: 1, rpp: 10, order: ['pri', 'desc'] });

/** Quick filters (prototype SFO). `acts` and `rxdec` are the live activity list and RX decisions. */
export function sfoTest(sf: string, o: Opportunity, opps: readonly Opportunity[], acts: readonly Activity[], rxdec: Readonly<Record<string, unknown>>): boolean {
  switch (sf) {
    case 'noacthi': return isActive(o) && o.pri === 'high' && !acts.some((a) => a.oi === opps.indexOf(o));
    case 'rxdec': return !!rxdec[o.id];
    case 'active': return isActive(o);
    case 'high': return isActive(o) && o.pri === 'high';
    case 'closed': return o.status === 'dismissed' || o.status === 'expired';
    default: return true;
  }
}

export interface OppListFlags { empty?: boolean; noowner?: boolean; partial?: boolean; dup?: boolean; noresult?: boolean; conflict?: boolean; actdeny?: boolean }
/** What api('opportunity-list') returns for the signed-in role (prototype loadList). */
export function loadOppRows(opps: readonly Opportunity[], role: RoleKey, sessName: string | null, fx: OppListFlags, af: AccessFlags = {}): OppRow[] {
  if (fx.empty) return [];
  const r = opps.filter((o) => inScope(role, o.rm, sessName, af)).map((o, i): OppRow => (fx.noowner && i % 5 === 1 ? { ...o, rm: '', noowner: true } : o)).map((o, i): OppRow => (fx.partial && i % 3 === 0 ? { ...o, partial: true } : o));
  return fx.dup ? r.reduce<OppRow[]>((a, o, i) => { a.push(o); if (i === 0 || i === 2) a.push({ ...o, dupe: true }); return a; }, []) : r;
}

export interface OppListEnv { opps: readonly Opportunity[]; acts: readonly Activity[]; customers: readonly Customer[]; rxdec: Readonly<Record<string, unknown>>; catalog: readonly Product[]; lang: Lang }
/** Filtered rows (prototype olist). */
export function olist(rows: readonly OppRow[], O: OppListState, env: OppListEnv, noresult = false): OppRow[] {
  if (noresult) return [];
  const q = O.q.trim().toLowerCase(), F = O.f, cus = (id: string) => env.customers.find((c) => c.id === id) as Customer;
  return rows.filter((o) => {
    const c = cus(o.cid), fv = { cust: c.name, opp: oTitle(o, env.lang), id: o.id, rm: o.rm, product: o.product }[O.field];
    if (q && !String(fv).toLowerCase().includes(q)) return false;
    return (!F.type || o.type === F.type) && (!F.pri || o.pri === F.pri) && (!F.status || o.status === F.status) && (!F.rm || o.rm === F.rm) && (!F.product || o.product === F.product) && (!F.seg || c.seg === F.seg)
      && (!F.date || diff(o.created) >= -Number(F.date)) && (!O.sf || sfoTest(O.sf, o, env.opps, env.acts, env.rxdec));
  });
}
export const oFc = (O: OppListState): number => Object.values(O.f).filter(Boolean).length;

/** Page slice of the filtered rows (prototype listView). */
export function pageOf<T>(all: readonly T[], page: number, rpp: number): { pages: number; page: number; start: number; rows: T[] } {
  const pages = Math.max(1, Math.ceil(all.length / rpp)), p = Math.min(page, pages), start = (p - 1) * rpp;
  return { pages, page: p, start, rows: all.slice(start, start + rpp) };
}

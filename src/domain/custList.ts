// Customer list model (prototype loadCList / KT.c / cStats / statOn / applyStat for scope 'c'): state, loader transform, filtering, stat cards.
// Pure: data, role and flags are passed in. Sorting and paging of the visible rows belong to the DataTable adapter (or, without it, to the plain page slice).
import { isActive } from './data/derive.ts';
import type { Customer, Opportunity } from './data/types.ts';
import { pctOf } from './marketing';
import { inScope, type AccessFlags } from './roles/access.ts';
import type { RoleKey } from './roles/roles.ts';

export interface CustRow extends Customer { partial?: boolean; dupe?: boolean; noowner?: boolean }
export const CCOLS = ['seg', 'aum', 'risk', 'opps', 'rm', 'status'] as const;
export type CCol = (typeof CCOLS)[number];
export const CFIELDS = ['name', 'id', 'seg', 'rm'] as const;
export type CField = (typeof CFIELDS)[number];
export interface CustFilters { seg: string; risk: string; rm: string; status: string }
export interface CustListState { sf: string; q: string; field: CField; f: CustFilters; cols: Record<CCol, boolean>; sel: ReadonlySet<string>; page: number; rpp: number; order: readonly [string, 'asc' | 'desc'] }
export const emptyCustFilters = (): CustFilters => ({ seg: '', risk: '', rm: '', status: '' });
export const defaultCustCols = (): Record<CCol, boolean> => ({ seg: true, aum: true, risk: true, opps: true, rm: true, status: true });
export const initialCustList = (): CustListState => ({ sf: '', q: '', field: 'name', f: emptyCustFilters(), cols: defaultCustCols(), sel: new Set(), page: 1, rpp: 10, order: ['name', 'asc'] });

export const cOpps = (c: Customer, opps: readonly Opportunity[]): Opportunity[] => opps.filter((o) => o.cid === c.id);
export const cActive = (c: Customer, opps: readonly Opportunity[]): Opportunity[] => cOpps(c, opps).filter(isActive);

export interface CustLoadFlags { empty?: boolean; noowner?: boolean; partial?: boolean; dup?: boolean }
/** What api('customer-list') returns for the signed-in role (prototype loadCList). */
export function loadCustRows(cus: readonly Customer[], role: RoleKey, sessName: string | null, fx: CustLoadFlags, af: AccessFlags = {}): CustRow[] {
  if (fx.empty) return [];
  const r = cus.filter((c) => inScope(role, c.rm, sessName, af)).map((c, i): CustRow => (fx.noowner && i % 4 === 1 ? { ...c, rm: '', noowner: true } : c)).map((c, i): CustRow => (fx.partial && i % 3 === 0 ? { ...c, partial: true } : c));
  return fx.dup ? r.reduce<CustRow[]>((a, c, i) => { a.push(c); if (i === 0 || i === 2) a.push({ ...c, dupe: true }); return a; }, []) : r;
}

export interface CustListFx { noresult?: boolean; conflict?: boolean; dup?: boolean }
/** True when the "Re-engagement" quick filter meets Status = Inactive (prototype KT.c.conflict + list). */
export const custConflict = (O: CustListState, fx: CustListFx): boolean => !!fx.conflict && O.sf === 'reeng' && O.f.status === 'inactive';
/** Filtered rows (prototype KT.c.list). */
export function clist(rows: readonly CustRow[], O: CustListState, opps: readonly Opportunity[], fx: CustListFx = {}): CustRow[] {
  const q = O.q.trim().toLowerCase(), F = O.f;
  if (fx.noresult || custConflict(O, fx)) return [];
  return rows.filter((c) => {
    const fv = { name: c.name, id: c.id, seg: c.seg, rm: c.rm }[O.field];
    if (q && !String(fv).toLowerCase().includes(q)) return false;
    return (!F.seg || c.seg === F.seg) && (!F.risk || c.risk === F.risk) && (!F.rm || c.rm === F.rm) && (!F.status || c.status === F.status)
      && (!O.sf || (O.sf === 'withopp' && cActive(c, opps).length > 0) || (O.sf === 'reeng' && cActive(c, opps).some((o) => o.type === 'inactivity' || o.type === 'retention')));
  });
}
export const cFc = (O: CustListState): number => Object.values(O.f).filter(Boolean).length;

/** Stat card state (prototype STATM.c / statOn / applyStat). */
const STATM: Record<string, readonly [keyof CustFilters, string]> = { active: ['status', 'active'], inactive: ['status', 'inactive'], priority: ['seg', 'Priority'] };
export function cStatOn(O: CustListState, key: string): boolean {
  const fs = (Object.keys(O.f) as (keyof CustFilters)[]).filter((k) => O.f[k]);
  if (key === 'all') return !O.sf && !fs.length;
  const m = STATM[key];
  return m ? !O.sf && fs.length === 1 && O.f[m[0]] === m[1] : O.sf === key && !fs.length;
}
export function cApplyStat(O: CustListState, key: string): CustListState {
  const off = cStatOn(O, key), n: CustListState = { ...O, f: emptyCustFilters(), sf: '', page: 1 };
  if (off || key === 'all') return n;
  const m = STATM[key];
  if (m) n.f[m[0]] = m[1]; else n.sf = key;
  return n;
}
export interface CustStat { k: string; on: boolean; icon: string; intent: string; n: number; labelKey: string; pct: number }
/** The five stat cards over the loaded rows (prototype cStats). */
export function cStatItems(rows: readonly CustRow[], O: CustListState, opps: readonly Opportunity[]): CustStat[] {
  const n = rows.length, c = (f: (x: CustRow) => boolean) => rows.filter(f).length, ac = c((x) => x.status === 'active'), ia = c((x) => x.status === 'inactive'), pr = c((x) => x.seg === 'Priority'), wo = c((x) => cActive(x, opps).length > 0), on = (k: string) => cStatOn(O, k);
  return [
    { k: 'c:all', on: on('all'), icon: 'groups', intent: 'brand', n, labelKey: 'stat.total', pct: 100 },
    { k: 'c:active', on: on('active'), icon: 'check_circle_outline', intent: 'success', n: ac, labelKey: 'stat.active', pct: pctOf(ac, n) },
    { k: 'c:inactive', on: on('inactive'), icon: 'block', intent: 'neutral', n: ia, labelKey: 'stat.inactive', pct: pctOf(ia, n) },
    { k: 'c:priority', on: on('priority'), icon: 'workspace_premium', intent: 'info', n: pr, labelKey: 'stat.priority', pct: pctOf(pr, n) },
    { k: 'c:withopp', on: on('withopp'), icon: 'lightbulb', intent: 'warning', n: wo, labelKey: 'stat.withopp', pct: pctOf(wo, n) },
  ];
}

// Signal rules, list page model (prototype ui.sr, KT.sr, srNeedsMe, srSeedView, srListPage stats, srMonitor): what the library shows (the review queue is gone, rule RL-02),
// in which order, and the monitoring numbers. Presentational pieces (badges, markup) live in the view.
import type { Lang } from '../../i18n';
import type { RoleKey } from '../roles/roles.ts';
import { roleHas } from '../roles/access.ts';
import type { KitState } from '../marketing/workspace.ts';
import { SR_STS, srMig, type SrRule } from './model.ts';
import { srEval, SR_NOFX, type SrData, type SrFx } from './eval.ts';
import { srSeed } from './seed.ts';
import { srUidGet, srUidSet } from './model.ts';
import { srReady } from './validate.ts';
import { AREAS, areaName, inAreas } from '../areas/areas.ts';
import { srAreasOf, srCanDecide, srExec, srProposer, srVisible, srWork, type SrExec } from './workflow.ts';

export const SR_SI: Readonly<Record<string, string>> = { draft: 'neutral', proposed: 'info', approved: 'purple', rejected: 'danger', scheduled: 'purple', active: 'success', paused: 'warning', archived: 'neutral' };
export type SrKitPre = 'sr';
export const SR_TYPE_ORDER = ['investment', 'inactivity', 'maturity', 'retention', 'campaign'] as const;

/** ui.sr. */
export const srKitInit = (_pre: SrKitPre): KitState => ({ sf: '', q: '', field: 'name', f: { status: '', type: '', area: '' }, cols: { type: true, area: true, status: true, ver: true, ready: true, hit: true, upd: true }, sel: new Set(), page: 1, rpp: 10, order: ['name', 'asc'] });

export interface SrListCtx { rules: readonly SrRule[]; role: RoleKey; actor: string; fx: SrFx; d: SrData; lang: Lang }

/** The "store unavailable" scenario shows the built-in demo rules instead of the stored ones. */
let SEEDM: SrRule[] | null = null;
export const srSeedMemoReset = (): void => { SEEDM = null; };
export function srSeedView(rules: readonly SrRule[], fx: SrFx): readonly SrRule[] {
  if (!fx('srstore')) return rules;
  if (!SEEDM) { const u = srUidGet(); SEEDM = srSeed().map((r) => srMig(r)); srUidSet(u); }
  return SEEDM;
}
export const srVisibleList = (c: SrListCtx): SrRule[] => srSeedView(c.rules, c.fx).filter((r) => srVisible(r, c.role, c.actor));

/** srNeedsMe: waiting for this user's action: a proposal for a Branch Manager (not their own), an approved rule for an Administrator to publish, a draft or a rejected proposal for its owner (rules RL-02, RL-03). */
export function srNeedsMe(r: SrRule, role: RoleKey, actor: string): boolean {
  const w = srWork(r); if (!w) return false;
  return (roleHas(role, 'sig.approve') && !r.parent && w.status === 'proposed' && srProposer(w) !== actor) || (!!r.parent && roleHas(role, 'sig.publish') && w.status === 'proposed') || (roleHas(role, 'sig.publish') && w.status === 'approved') || (w.owner === actor && ['rejected', 'draft'].includes(w.status) && roleHas(role, 'sig.propose'));
}

/** Rule AC-01 (owner decision 2026-11-20): what a rule waits for from THIS person. `approve`: a proposal of someone else for a Branch Manager; `publish`: an approved rule for an Administrator; `revise`: a rejected proposal of its owner. A draft is the owner's own work and is not an action. */
export type SrAction = 'approve' | 'publish' | 'revise';
export function srAction(r: SrRule, role: RoleKey, actor: string): SrAction | null {
  const w = srWork(r); if (!w) return null;
  if (srCanDecide(r, role, actor)) return 'approve';
  if (roleHas(role, 'sig.publish') && w.status === 'approved') return 'publish';   // what the Administrator made needs no approval, so it is not an action for anyone else
  if (w.owner === actor && w.status === 'rejected' && roleHas(role, 'sig.propose')) return 'revise';
  return null;
}
/** The rules of the list (the person sees them) that wait for an action of this person. */
export const srActionRows = (c: SrListCtx): SrRule[] => srVisibleList(c).filter((r) => srAction(r, c.role, c.actor) !== null);
/** The number on the menu item Signal rules (rule AC-03): the rules waiting for the signed-in person, whatever the list shows. */
export const srActionCount = (rules: readonly SrRule[], role: RoleKey, actor: string): number => rules.filter((r) => srVisible(r, role, actor) && srAction(r, role, actor) !== null).length;

export interface SrKitCol { k: string; h: string; num?: boolean }
export interface SrKitSpec { first: { k: string; h: string }; cols: SrKitCol[]; fields: [string, string][]; filters: [string, string, [string, string][]][] }
/** Column / filter definitions (labels are translation keys; a field label "ID" is literal and marked with a leading '='). */
export function srKitSpec(_pre: SrKitPre, t: (k: string) => string): SrKitSpec {
  return { first: { k: 'name', h: 'sr.th.rule' }, cols: [{ k: 'type', h: 'rules.type' }, { k: 'area', h: 'sr.th.area' }, { k: 'status', h: 'tbl.status' }, { k: 'ver', h: 'sr.th.ver' }, { k: 'ready', h: 'sr.th.ready' }, { k: 'hit', h: 'sr.th.hit', num: true }, { k: 'upd', h: 'sr.th.upd' }],
    fields: [['name', t('sr.f.name')], ['id', 'ID'], ['owner', t('sr.owner')]],
    filters: [['status', 'tbl.status', SR_STS.map((s) => [s, t('sr.st.' + s)] as [string, string])], ['type', 'rules.type', SR_TYPE_ORDER.map((k) => [k, t('type.' + k)] as [string, string])], ['area', 'sr.th.area', [['all', t('sr.area.all')], ...AREAS.map((a) => [a.id, a.name] as [string, string])]]] };
}

/** KT.sr.list: filtered rows in stored order (the table library sorts and pages them). */
export function srKitList(_pre: SrKitPre, O: KitState, c: SrListCtx): SrRule[] {
  if (c.fx('srempty')) return [];
  const q = O.q.trim().toLowerCase(), F = O.f;
  return srVisibleList(c).filter((r) => {
    const fv = ({ name: r.name, id: r.id, owner: r.owner } as Record<string, string>)[O.field];
    if (q && !String(fv).toLowerCase().includes(q)) return false;
    const ar = srAreasOf(r);   // rule AR-06: a rule is in an area when it lists it or applies to every area
    return (!F.status || r.status === F.status) && (!F.type || r.type === F.type) && (!F.area || (F.area === 'all' ? ar.includes('all') : inAreas(ar, F.area)));
  });
}
/** The sort key of a column (data-order). */
export function srKitOrder(_pre: SrKitPre, k: string, r: SrRule, c: SrListCtx, t: (k: string) => string): string | number {
  switch (k) {
    case 'name': return r.name.toLowerCase();
    case 'type': return t('type.' + r.type);
    case 'area': return srAreasOf(r).includes('all') ? '' : srAreasOf(r).map(areaName).join(', ');
    case 'status': return r.status;
    case 'ver': return r.ver || 0;
    case 'ready': return srReady(r, c.d, c.fx, c.lang).st;
    case 'hit': return c.fx('srrun') ? -1 : srEval(r, c.d, {}, c.fx).matched;
    default: return r.updated;
  }
}

export interface SrStats { n: number; active: number; pending: number; rejected: number; paused: number }
export function srStats(c: SrListCtx): SrStats {
  const V = srVisibleList(c), n = (s: string) => V.filter((r) => r.status === s).length, w = (s: string) => V.filter((r) => { const x = srWork(r); return !!x && x.status === s; }).length;
  return { n: V.length, active: n('active'), pending: w('proposed'), rejected: w('rejected'), paused: n('paused') };
}

export interface SrMonRow { r: SrRule; x: SrExec }
export interface SrMonitor { rows: SrMonRow[]; active: number; total: number; tot: { ev: number; m: number; ne: number; er: number } }
export function srMonitorModel(c: SrListCtx): SrMonitor {
  const rules = srVisibleList(c).filter((r) => ['active', 'paused', 'scheduled'].includes(r.status)), rows = rules.map((r) => ({ r, x: srExec(r, c.d, c.fx ?? SR_NOFX) }));
  const tot = rows.reduce((a, { x }) => { a.ev += x.last.ev; a.m += x.last.m; a.ne += x.last.ne; a.er += x.last.err; return a; }, { ev: 0, m: 0, ne: 0, er: 0 });
  return { rows, active: rules.filter((r) => r.status === 'active').length, total: rules.length, tot };
}

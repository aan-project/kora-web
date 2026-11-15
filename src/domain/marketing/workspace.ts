// Marketing Workspace tables (prototype KT.sg / KT.br / KT.rq): table state, row filters, columns and the export view of each table. Pure: the language, shared records and marketing records are passed in.
import { translate, type Lang } from '../../i18n';
import { RANK } from '../data/derive.ts';
import type { SeedData } from '../data/types.ts';
import { audMatch, critSummary } from './audience.ts';
import { BSI } from '../badgeMaps';
import { canTrans } from './ops.ts';
import { segName, type Brief, type MktStore, type Request, type Segment } from './seed.ts';

export type KitPre = 'sg' | 'br' | 'rq';
export interface KitState { sf: string; q: string; field: string; f: Record<string, string>; cols: Record<string, boolean>; sel: ReadonlySet<string>; page: number; rpp: number; order: readonly [string, 'asc' | 'desc'] }
export const SG_COLS = ['crit', 'n', 'owner', 'upd', 'status'] as const;
export const BR_COLS = ['obj', 'seg', 'ch', 'period', 'status', 'req'] as const;
export const RQ_COLS = ['seg', 'otype', 'pri', 'due', 'status', 'rev'] as const;
const allOn = (ks: readonly string[]): Record<string, boolean> => Object.fromEntries(ks.map((k) => [k, true]));
export const initialKit = (pre: KitPre): KitState => pre === 'sg'
  ? { sf: '', q: '', field: 'name', f: { status: '' }, cols: allOn(SG_COLS), sel: new Set(), page: 1, rpp: 10, order: ['name', 'asc'] }
  : pre === 'br'
    ? { sf: '', q: '', field: 'name', f: { status: '', obj: '' }, cols: allOn(BR_COLS), sel: new Set(), page: 1, rpp: 10, order: ['name', 'asc'] }
    : { sf: '', q: '', field: 'id', f: { status: '', pri: '' }, cols: allOn(RQ_COLS), sel: new Set(), page: 1, rpp: 10, order: ['id', 'desc'] };
export const kitFc = (O: KitState): number => Object.values(O.f).filter(Boolean).length;

export interface KitCtx { lang: Lang; seed: SeedData; mkt: MktStore }
export interface KitCol<R> { k: string; h: string; num?: boolean; o: (r: R) => string | number }
export interface KitSpec<R> { pre: KitPre; id: (r: R) => string; first: { k: string; h: string; x?: (r: R) => string; o: (r: R) => string | number }; cols: KitCol<R>[]; fields: [string, string][]; filters: [string, string, [string, string][]][] }

const tr = (lang: Lang) => (k: string) => translate(lang, k);
export function sgSpec(c: KitCtx): KitSpec<Segment> {
  const t = tr(c.lang);
  return {
    pre: 'sg', id: (r) => r.id, first: { k: 'name', h: 'mw.seg', x: (r) => r.name, o: (r) => r.name.toLowerCase() },
    cols: [{ k: 'crit', h: 'mw.crit', o: (r) => critSummary(r.crit, r.inc, c.lang) }, { k: 'n', h: 'mw.cust', num: true, o: (r) => audMatch(r.crit, r.inc, c.seed, c.lang).length }, { k: 'owner', h: 'mw.owner', o: (r) => r.owner },
      { k: 'upd', h: 'mw.updated', o: (r) => r.updated }, { k: 'status', h: 'tbl.status', o: (r) => r.status }],
    fields: [['name', t('mw.f.name')], ['id', 'ID'], ['owner', t('mw.owner')]],
    filters: [['status', 'tbl.status', [['active', t('sgs.active')], ['archived', t('sgs.archived')]]]],
  };
}
const BOBJ_KEYS = ['awareness', 'reengage', 'maturity', 'retention', 'conversion'] as const;
export function brSpec(c: KitCtx): KitSpec<Brief> {
  const t = tr(c.lang);
  return {
    pre: 'br', id: (r) => r.id, first: { k: 'name', h: 'brf.name', x: (r) => r.name, o: (r) => r.name.toLowerCase() },
    cols: [{ k: 'obj', h: 'mw.th.obj', o: (r) => t('brf.obj.' + r.obj) }, { k: 'seg', h: 'mw.th.seg', o: (r) => segName(c.mkt.segs, r.seg) }, { k: 'ch', h: 'mw.th.ch', o: (r) => r.ch }, { k: 'period', h: 'mw.th.period', o: (r) => r.start || '' },
      { k: 'status', h: 'tbl.status', o: (r) => r.status }, { k: 'req', h: 'mw.th.req', o: (r) => r.reqId || '' }],
    fields: [['name', t('mw.f.name')], ['id', 'ID'], ['seg', t('mw.th.seg')]],
    filters: [['status', 'tbl.status', Object.keys(BSI).map((k) => [k, t('bs.' + k)] as [string, string])], ['obj', 'mw.th.obj', BOBJ_KEYS.map((k) => [k, t('brf.obj.' + k)] as [string, string])]],
  };
}
export function rqSpec(c: KitCtx): KitSpec<Request> {
  const t = tr(c.lang);
  return {
    pre: 'rq', id: (r) => r.id, first: { k: 'id', h: 'rq.id', x: (r) => r.id, o: (r) => r.id },
    cols: [{ k: 'seg', h: 'mw.th.seg', o: (r) => segName(c.mkt.segs, r.seg) }, { k: 'otype', h: 'mw.th.otype', o: (r) => (r.otype ? t('type.' + r.otype) : '') }, { k: 'pri', h: 'brf.pri', o: (r) => RANK[r.pri] || 0 },
      { k: 'due', h: 'mw.th.due', o: (r) => r.due }, { k: 'status', h: 'tbl.status', o: (r) => r.status }, { k: 'rev', h: 'rq.reviewer', o: (r) => r.reviewer || '' }],
    fields: [['id', t('rq.id')], ['brief', t('rq.brief')], ['seg', t('mw.th.seg')]],
    filters: [['status', 'tbl.status', ['submitted', 'accepted', 'rejected', 'completed'].map((k) => [k, t('bs.' + k)] as [string, string])], ['pri', 'brf.pri', ['high', 'medium', 'low'].map((k) => [k, t('pri.' + k)] as [string, string])]],
  };
}
export const kitSpec = (pre: KitPre, c: KitCtx): KitSpec<any> => (pre === 'sg' ? sgSpec(c) : pre === 'br' ? brSpec(c) : rqSpec(c));

/** Filtered rows (prototype KT.sg.list / KT.br.list / KT.rq.list). */
export function sgList(mk: MktStore, O: KitState): Segment[] {
  const q = O.q.trim().toLowerCase(), F = O.f;
  return mk.segs.filter((x) => { const fv = ({ name: x.name, id: x.id, owner: x.owner } as Record<string, string>)[O.field]; if (q && !String(fv).toLowerCase().includes(q)) return false; return !F.status || x.status === F.status; });
}
export function brList(mk: MktStore, O: KitState): Brief[] {
  const q = O.q.trim().toLowerCase(), F = O.f;
  return mk.briefs.filter((x) => { const fv = ({ name: x.name, id: x.id, seg: segName(mk.segs, x.seg) } as Record<string, string>)[O.field]; if (q && !String(fv).toLowerCase().includes(q)) return false; return (!F.status || x.status === F.status) && (!F.obj || x.obj === F.obj); });
}
export function rqList(mk: MktStore, O: KitState): Request[] {
  const q = O.q.trim().toLowerCase(), F = O.f;
  return mk.reqs.filter((x) => { const b = mk.briefs.find((z) => z.id === x.briefId), fv = ({ id: x.id, brief: b ? b.name : '', seg: segName(mk.segs, x.seg) } as Record<string, string>)[O.field]; if (q && !String(fv).toLowerCase().includes(q)) return false; return (!F.status || x.status === F.status) && (!F.pri || x.pri === F.pri); });
}
export function kitList(pre: KitPre, mk: MktStore, O: KitState): { id: string }[] { return pre === 'sg' ? sgList(mk, O) : pre === 'br' ? brList(mk, O) : rqList(mk, O); }

/** Items of the row menu of a Marketing Workspace row (prototype rowMenuItems for SEG / BRF / REQ): [action, icon]. */
export function mktMenuItems(mk: MktStore, id: string): (readonly [string, string])[] {
  const p = id.slice(0, 3);
  if (p === 'SEG') { const x = mk.segs.find((z) => z.id === id); return [['exportAud', 'file_download'], x && x.status === 'archived' ? ['restore', 'unarchive'] : ['archive', 'archive']]; }
  if (p === 'BRF') { const x = mk.briefs.find((z) => z.id === id); return [...(x && canTrans(x.status, 'cancelled') ? [['cancelBrief', 'block'] as const] : []), ['export', 'file_download'] as const]; }
  return [['export', 'file_download']];
}

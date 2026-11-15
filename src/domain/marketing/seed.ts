// Marketing workspace data (prototype section 8): saved audience segments, engagement briefs and engagement requests. Planning records only:
// nothing is sent to customers. The React app keeps them under `kora.react.*` (never the prototype's `kora.mkt`).
import { TEAM } from '../roles/roles';
import { dAdd, pad } from '../data/dates.ts';

export interface Crit { seg: string; product: string; otype: string; signal: string; eng: string; last: string; status: string; aumMin: string | number; aumMax: string | number }
export interface Segment { id: string; name: string; desc: string; crit: Crit; inc: string[]; owner: string; created: string; updated: string; status: string }
export interface Brief {
  id: string; name: string; obj: string; seg: string; otype: string; product: string; ch: string; msg: string; start: string; end: string; metric: string; notes: string; pri: string; due: string;
  rdesc: string; owner: string; created: string; updated: string; status: string; reqId: string;
}
export interface Request {
  id: string; briefId: string; seg: string; otype: string; team: string; role: string; date: string; due: string; pri: string; desc: string; status: string; reviewer: string; notes: string;
  reviewed: string; acts: string[]; by: string; completed?: string;
}
export interface MktStore { v: 1; acts: unknown[]; segs: Segment[]; briefs: Brief[]; reqs: Request[] }

export const mkCrit = (o?: Partial<Crit>): Crit => ({ seg: '', product: '', otype: '', signal: '', eng: '', last: '', status: '', aumMin: '', aumMax: '', ...(o || {}) });
export const nextId = (p: string, list: readonly { id: string }[]): string =>
  p + '-' + String(list.reduce((m, x) => Math.max(m, Number(String(x.id).split('-')[1]) || 0), 0) + 1).padStart(3, '0');
export const nextActId = (acts: readonly { id: string }[]): string => pad('ACT', acts.reduce((m, a) => Math.max(m, Number(a.id.slice(4)) || 0), 0) + 1);

export function seedMkt(): MktStore {
  const own = 'Ratih Anggraeni';
  return {
    v: 1, acts: [],
    segs: [
      { id: 'SEG-001', name: 'Priority idle cash', desc: 'Priority customers with an open investment opportunity.', crit: mkCrit({ seg: 'Priority', otype: 'investment' }), inc: [], owner: own, created: dAdd(-12), updated: dAdd(-12), status: 'active' },
      { id: 'SEG-002', name: 'Upcoming maturities', desc: 'Customers with a product approaching maturity.', crit: mkCrit({ otype: 'maturity' }), inc: [], owner: own, created: dAdd(-9), updated: dAdd(-4), status: 'active' },
      { id: 'SEG-003', name: 'Campaign-eligible customers', desc: 'Customers eligible for a current product campaign.', crit: mkCrit({ otype: 'campaign' }), inc: [], owner: own, created: dAdd(-20), updated: dAdd(-15), status: 'active' },
      { id: 'SEG-004', name: 'Dormant mass customers', desc: 'Inactive customers in the Mass segment.', crit: mkCrit({ seg: 'Mass', status: 'inactive' }), inc: [], owner: own, created: dAdd(-40), updated: dAdd(-30), status: 'archived' },
    ],
    briefs: [
      { id: 'BRF-001', name: 'Fixed income re-engagement', obj: 'conversion', seg: 'SEG-001', otype: 'investment', product: 'Fixed Income', ch: 'branch', msg: 'Invite Priority customers holding idle cash to review fixed income options with their RM.', start: dAdd(2), end: dAdd(30), metric: '20% of the audience books a portfolio review', notes: '', pri: 'high', due: dAdd(30), rdesc: 'Ask RMs to contact the Priority idle-cash audience within the campaign window.', owner: own, created: dAdd(-3), updated: dAdd(-2), status: 'submitted', reqId: 'REQ-001' },
      { id: 'BRF-002', name: 'Time deposit maturity follow-up', obj: 'maturity', seg: 'SEG-002', otype: 'maturity', product: 'Time Deposit', ch: 'callcenter', msg: 'Remind customers of the upcoming maturity and explain reinvestment options.', start: dAdd(5), end: dAdd(35), metric: 'Reinvestment rate above 60%', notes: 'Coordinate with the call center script.', pri: 'medium', due: dAdd(35), rdesc: '', owner: own, created: dAdd(-1), updated: dAdd(-1), status: 'draft', reqId: '' },
      { id: 'BRF-003', name: 'Insurance awareness', obj: 'awareness', seg: 'SEG-003', otype: 'campaign', product: 'Insurance', ch: 'email', msg: 'Introduce the protection plan to eligible customers.', start: dAdd(-5), end: dAdd(20), metric: 'Email open rate above 35%', notes: '', pri: 'low', due: dAdd(20), rdesc: 'Share the eligible list with RMs for awareness follow-up.', owner: own, created: dAdd(-10), updated: dAdd(-6), status: 'rejected', reqId: 'REQ-002' },
    ],
    reqs: [
      { id: 'REQ-001', briefId: 'BRF-001', seg: 'SEG-001', otype: 'investment', team: TEAM.id, role: 'sup', date: dAdd(-2), due: dAdd(30), pri: 'high', desc: 'Ask RMs to contact the Priority idle-cash audience within the campaign window.', status: 'submitted', reviewer: '', notes: '', reviewed: '', acts: [], by: own },
      { id: 'REQ-002', briefId: 'BRF-003', seg: 'SEG-003', otype: 'campaign', team: TEAM.id, role: 'sup', date: dAdd(-8), due: dAdd(20), pri: 'low', desc: 'Share the eligible list with RMs for awareness follow-up.', status: 'rejected', reviewer: 'Yohanes Setiawan', notes: 'Overlaps with the current insurance campaign. Resubmit after it ends.', reviewed: dAdd(-6), acts: [], by: own },
    ],
  };
}
export const validMk = (m: unknown): m is MktStore => {
  const x = m as Partial<MktStore> | null;
  return !!(x && x.v === 1 && (['segs', 'briefs', 'reqs', 'acts'] as const).every((k) => Array.isArray(x[k])));
};
/** Restores a stored (or fresh) store the way the prototype does at load: every segment gets a full criteria object and an `inc` list, every request an `acts` list. */
export function normalizeMk(m: MktStore): MktStore {
  m.segs.forEach((s) => { s.crit = mkCrit(s.crit); if (!Array.isArray(s.inc)) s.inc = []; });
  m.reqs.forEach((r) => { if (!Array.isArray(r.acts)) r.acts = []; });
  return m;
}
export const createMkt = (): MktStore => normalizeMk(seedMkt());

/** Brief statuses shown in the marketing pipeline, in display order. */
export const BRF_LIVE = ['draft', 'submitted', 'accepted', 'rejected'] as const;
/** Allowed brief status transitions (requests follow the brief through review). */
export const BT: Readonly<Record<string, readonly string[]>> = {
  draft: ['submitted', 'cancelled'], rejected: ['draft', 'submitted', 'cancelled'], submitted: ['accepted', 'rejected'], accepted: ['completed'], completed: [], cancelled: [],
};
/** Calendar dot for a day: a brief ends on it ('over'), starts on it ('open'), or nothing (prototype mktDot). */
export const mktDot = (briefs: readonly Brief[], iso: string): '' | 'over' | 'open' => {
  const L = briefs.filter((b) => b.status !== 'cancelled');
  return L.some((b) => b.end === iso) ? 'over' : L.some((b) => b.start === iso) ? 'open' : '';
};
export const segName = (segs: readonly { id: string; name: string }[], id: string): string => segs.find((z) => z.id === id)?.name ?? '—';
export const pctOf = (v: number, n: number): number => (n ? Math.round(v / n * 100) : 0);

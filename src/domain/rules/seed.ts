// Signal rules, built-in demo rules (prototype srSeed): ten rules in every workflow state, with history, events and one open revision.
import { dAdd } from '../data/dates.ts';
import { srClone, srContent, srDerive, srSig, srUid, srUidSet, type SrGroup, type SrLeaf, type SrRule } from './model.ts';

type Ex = Record<string, any>;
/** Builds the ten demo rules. The id counter restarts at 0 first, as at the prototype's first load, so condition ids are c1, c2, ... */
export function srSeed(): SrRule[] {
  srUidSet(0);
  const G = () => ({ cool: 30, stale: 2, cap: 10 }), A = 'Fikri Ramadhan', AP = 'Siti Nurhaliza';
  const C = (f: string, op: string, v: string | number, v2?: string | number): SrLeaf => ({ t: 'c', id: srUid('c'), f, op, v: String(v), v2: v2 == null ? '' : String(v2) });
  const Gp = (op: 'and' | 'or', ...kids: (SrLeaf | SrGroup)[]): SrGroup => ({ t: 'g', id: srUid('g'), op, kids });
  const E = (act: string, by: string, rl: string, d: number, v: number, note?: string, k?: string) => ({ at: dAdd(d), by, role: rl, act, v, note: note || '', k: k || 'audit' });
  const mk = (id: string, name: string, type: string, status: string, own: string, rl: string, tree: SrGroup, sev: string, why: string, ex?: Ex): SrRule => Object.assign({
    id, name, type, kind: 'signal', status, ver: 0, owner: own, ownerRole: rl, created: dAdd(-40), updated: dAdd(-7), tree, sev, why, from: '', to: '', g: G(), w: null, recs: null, miss: 'ne', obj: '', tags: [], review: '', note: '', rej: '', hist: [], ev: [], rev: null,
  }, ex || {}) as unknown as SrRule;
  const L: SrRule[] = [
    mk('SRL-001', 'Idle cash > 30 days', 'investment', 'active', A, 'adm', Gp('and', C('idle_days', 'gt', 30), C('last_cashin', 'gte', 1)), 'high', 'Cash inflow {last_cashin}, idle for {idle_days}; risk profile {risk}.', { obj: 'Reach customers whose large cash inflow is sitting idle before they move it elsewhere.', tags: ['cash', 'investment'] }),
    mk('SRL-002', 'No transaction for 30 days', 'inactivity', 'active', A, 'adm', Gp('and', C('days_since_txn', 'gte', 30)), 'medium', 'No transaction for {days_since_txn}; last contact {days_since_contact} ago.', { obj: 'Spot customers who have gone quiet.', tags: ['dormant'] }),
    mk('SRL-003', 'Product maturing within 30 days', 'maturity', 'active', A, 'adm', Gp('and', C('maturity_days', 'btw', 1, 30)), 'high', 'A product matures in {maturity_days}.', { obj: 'Give the RM time to discuss reinvestment before a product matures.', tags: ['maturity'] }),
    mk('SRL-004', 'AUM drop of 7% or more', 'retention', 'active', A, 'adm', Gp('and', C('aum_drop_pct', 'gte', 7)), 'high', 'AUM fell {aum_drop_pct}; current AUM {aum}.', { obj: 'Catch customers who are moving money out.', tags: ['retention'] }),
    mk('SRL-005', 'Priority customers, Q4 campaign', 'campaign', 'paused', A, 'adm', Gp('and', C('segment', 'is', 'Priority'), C('aum', 'gte', 5), C('days_since_contact', 'gte', 7)), 'medium', 'Priority customer, AUM {aum}, not contacted for {days_since_contact}.', { w: { needs: 35, signal: 20, outcome: 25, timing: 10, data: 10 }, to: dAdd(60), obj: 'Q4 campaign reach for Priority customers.', tags: ['campaign', 'q4'] }),
    mk('SRL-006', 'Large cash inflow, not conservative', 'investment', 'proposed', 'Yohanes Setiawan', 'sup', Gp('and', C('last_cashin', 'gte', 1.5), C('risk', 'isnot', 'Conservative')), 'high', 'Large cash inflow {last_cashin}; risk profile {risk}.', { note: 'Our RMs often learn about large inflows too late. This rule would flag them the day they arrive.', obj: 'Flag large inflows the day they arrive.', tags: ['cash'], submitted: { by: 'Yohanes Setiawan', at: dAdd(-3) } }),
    mk('SRL-007', 'Newer customers, no contact for 14 days', 'inactivity', 'draft', 'Andi Wijaya', 'rm', Gp('and', C('days_since_contact', 'gte', 14), C('tenure_years', 'lte', 3)), 'low', 'No contact for {days_since_contact}; customer for {tenure_years}.', { obj: '', tags: [] }),
    mk('SRL-008', 'Dormant high-value customers', 'inactivity', 'rejected', 'Ratih Anggraeni', 'mkt', Gp('and', C('days_since_txn', 'gte', 45), Gp('or', C('segment', 'is', 'Priority'), C('aum', 'gte', 5))), 'medium', 'No transaction for {days_since_txn}; AUM {aum}.', { note: 'Marketing wants a re-engagement list for dormant, high-value customers.', obj: 'Re-engage dormant customers who matter most.', tags: ['dormant', 'marketing'], rej: 'The AUM threshold is too low. Please raise it or add a segment condition, then resubmit.', submitted: { by: 'Ratih Anggraeni', at: dAdd(-6) }, dec: { kind: 'rejected', by: AP, at: dAdd(-4), reason: 'The AUM threshold is too low. Please raise it or add a segment condition, then resubmit.', sig: '' } }),
    mk('SRL-009', 'Maturity reminder, 14 days', 'maturity', 'proposed', 'Yohanes Setiawan', 'sup', Gp('and', C('maturity_days', 'btw', 1, 14)), 'high', 'A product matures in {maturity_days}.', { note: 'A shorter, more urgent reminder for RMs.', obj: 'Last reminder two weeks before maturity.', tags: ['maturity'], submitted: { by: 'Yohanes Setiawan', at: dAdd(-5) } }),
    mk('SRL-010', 'Idle cash > 90 days (retired)', 'investment', 'archived', A, 'adm', Gp('and', C('idle_days', 'gt', 90)), 'low', 'Idle for {idle_days}.', { ver: 1, obj: 'Replaced by SRL-001.', updated: dAdd(-20) }),
  ];
  const by = (id: string) => L.find((x) => x.id === id) as SrRule, snapOf = (r: SrRule) => srContent(r);
  /* published history */
  const v1 = by('SRL-001'), o1 = srClone(snapOf(v1)); o1.tree = Gp('and', C('idle_days', 'gt', 14), C('last_cashin', 'gte', 0.5));
  v1.ver = 2; v1.hist = [{ v: 1, date: dAdd(-40), by: A, au: A, act: 'publish', snap: o1 as any, ap: null }, { v: 2, date: dAdd(-12), by: A, au: A, act: 'publish', snap: snapOf(v1) as any, ap: null }];
  ['SRL-002', 'SRL-003', 'SRL-004', 'SRL-005', 'SRL-010'].forEach((id) => { const r = by(id); r.ver = 1; r.hist = [{ v: 1, date: dAdd(-30), by: A, au: A, act: 'publish', snap: snapOf(r) as any, ap: null }]; });
  /* events */
  by('SRL-001').ev = [E('created', A, 'adm', -45, 1, '', 'draft'), E('published', A, 'adm', -40, 1, ''), E('published', A, 'adm', -12, 2, '')];
  ['SRL-002', 'SRL-003', 'SRL-004', 'SRL-005'].forEach((id) => { by(id).ev = [E('created', A, 'adm', -35, 1, '', 'draft'), E('published', A, 'adm', -30, 1, '')]; });
  by('SRL-005').ev.push(E('paused', A, 'adm', -9, 1, ''));
  by('SRL-006').ev = [E('created', 'Yohanes Setiawan', 'sup', -5, 0, '', 'draft'), E('submitted', 'Yohanes Setiawan', 'sup', -3, 0, '')];
  by('SRL-007').ev = [E('created', 'Andi Wijaya', 'rm', -7, 0, '', 'draft')];
  by('SRL-008').ev = [E('created', 'Ratih Anggraeni', 'mkt', -8, 0, '', 'draft'), E('submitted', 'Ratih Anggraeni', 'mkt', -6, 0, ''), E('changes', AP, 'apr', -4, 0, 'The AUM threshold is too low. Please raise it or add a segment condition, then resubmit.')];
  by('SRL-009').ev = [E('created', 'Yohanes Setiawan', 'sup', -7, 0, '', 'draft'), E('submitted', 'Yohanes Setiawan', 'sup', -5, 0, ''), E('approved', AP, 'apr', -2, 0, 'Clear and low risk.')];
  by('SRL-010').ev = [E('published', A, 'adm', -30, 1, ''), E('archived', A, 'adm', -20, 1, '')];
  (by('SRL-008').dec as NonNullable<SrRule['dec']>).sig = srSig(by('SRL-008').tree);
  /* an open revision of a published rule */
  const r4 = by('SRL-004'), rc = snapOf(r4) as any; rc.tree = Gp('and', C('aum_drop_pct', 'gte', 5));
  r4.rev = Object.assign(rc, { n: 2, status: 'proposed', owner: 'Maya Putri', ownerRole: 'rm', created: dAdd(-4), updated: dAdd(-2), note: 'A 5% drop already signals a risk for my customers. Please test a lower threshold.', rej: '', submitted: { by: 'Maya Putri', at: dAdd(-2) }, ev: [] });
  r4.ev.push(E('rev_started', 'Maya Putri', 'rm', -4, 2, '', 'draft'), E('submitted', 'Maya Putri', 'rm', -2, 2, ''));
  L.forEach((r) => { srDerive(r); });
  return L;
}

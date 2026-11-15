// TEMPORARY read-only stand-in for the signal-rule store, limited to what the recommendation engine reads (prototype srRuleFor).
// The Rules milestone replaces SR_STUB with the real store. Values are the oracle's seeded rules (golden: rx-engine.json -> misc.sr).
import { TODAY } from '../time.ts';
import type { RxWeights } from './weights.ts';

export interface SrRuleLite { id: string; type: string; status: string; to: string; w: RxWeights | null; recs: string[] | null }
export const SR_STUB: readonly SrRuleLite[] = [
  { id: 'SRL-001', type: 'investment', status: 'active', to: '', w: null, recs: null },
  { id: 'SRL-002', type: 'inactivity', status: 'active', to: '', w: null, recs: null },
  { id: 'SRL-003', type: 'maturity', status: 'active', to: '', w: null, recs: null },
  { id: 'SRL-004', type: 'retention', status: 'active', to: '', w: null, recs: null },
  { id: 'SRL-005', type: 'campaign', status: 'paused', to: '2026-12-02', w: { needs: 35, signal: 20, outcome: 25, timing: 10, data: 10 }, recs: null },
  { id: 'SRL-006', type: 'investment', status: 'proposed', to: '', w: null, recs: null },
  { id: 'SRL-007', type: 'inactivity', status: 'draft', to: '', w: null, recs: null },
  { id: 'SRL-008', type: 'inactivity', status: 'rejected', to: '', w: null, recs: null },
  { id: 'SRL-009', type: 'maturity', status: 'proposed', to: '', w: null, recs: null },
  { id: 'SRL-010', type: 'investment', status: 'archived', to: '', w: null, recs: null },
];
/** The first (by id) active rule of the opportunity's type that has not expired. */
export const srRuleFor = (oppType: string, rules: readonly SrRuleLite[] = SR_STUB): SrRuleLite | null =>
  rules.filter((r) => r.status === 'active' && r.type === oppType && !(r.to && r.to < TODAY)).sort((a, b) => (a.id < b.id ? -1 : 1))[0] ?? null;

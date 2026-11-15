// Rule guards: the evaluation per entity (ids: docs/design-system/rules-register.md, section PE, P6c stage 2, owner decision 2026-10-29). Pure domain: a rule scoped to an entity, its relation blocks, the daily run.
// The expected results of the demo cases are written by hand from the data of the demo entities (docs/entities-goal-insurance.md, EN-07, EN-09, EN-10), not from the generator or from the features.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import { TODAY, dAdd } from '../../../src/domain/data/dates';
import { L, emptyEnt, makeEntityRepo, type EntData, type Goal, type HoldingX, type InsurancePolicy, type ServiceCase } from '../../../src/domain/entities';
import { ftData, ftRepo, type EntRepo } from '../../../src/domain/features';
import { intDefault, type IntState } from '../../../src/domain/integration/status';
import { RXW_DEF } from '../../../src/domain/rx/weights';
import {
  SR_PRESETS, SR_SCHEMA, runDaily, srApply, srContent, srContentDiff, srErr, srEval, srInit, srMig, srRestore, srSaveApply, srSeed, srWhy,
  type RunSignal, type SrData, type SrGroup, type SrLeaf, type SrRelBlock, type SrRule, type SrScope,
} from '../../../src/domain/rules';
import { intRows } from '../../../src/domain/integration/status';

let U = 0;
const lf = (f: string, op: string, v: string, v2 = ''): SrLeaf => ({ t: 'c', id: 'c' + ++U, f, op, v, v2 });
const gp = (op: 'and' | 'or', ...kids: (SrLeaf | SrGroup)[]): SrGroup => ({ t: 'g', id: 'g' + ++U, op, kids });
const sc = (kind: string, ...kids: (SrLeaf | SrGroup)[]): SrScope => ({ kind, tree: gp('and', ...kids) });
const blk = (rel: string, ...kids: (SrLeaf | SrGroup)[]): SrRelBlock => ({ id: 'b' + ++U, rel, tree: gp('and', ...kids) });
const G = { cool: 30, stale: 2, cap: 10 };
const S0 = createSeed(), C1 = S0.CUS[0]!.id, C2 = S0.CUS[1]!.id;
const off = (n: number): string => dAdd(n);
const DEMO = ftRepo(S0.CUS, S0.OPPS, undefined, TODAY);
const DD = (repo: EntRepo | null = DEMO, extra: Partial<SrData> = {}): SrData => ({ CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN, ...(repo ? { ENT: repo } : {}), ...extra });
/** the seed without its opportunities of the type of the test rules, so that the run is not held back by an active opportunity or a cooldown the seed has (PE-07 tests that on its own) */
const QUIET = S0.OPPS.filter((o) => o.type !== 'investment');
const DQ = (repo: EntRepo | null = DEMO): SrData => DD(repo, { OPPS: QUIET });
const craft = (data: Partial<EntData>, int?: IntState): EntRepo => makeEntityRepo({ on: true, cus: S0.CUS, opps: S0.OPPS, int, today: TODAY, src: { name: 'test', load: () => ({ ...emptyEnt(), ...data }) } });
const R = (scope: SrScope | undefined, blocks: SrRelBlock[] = [], over: Record<string, unknown> = {}) => ({ type: 'investment', miss: 'ne', g: { ...G }, tree: gp('and'), why: '', ...(scope ? { scope } : {}), ...(blocks.length ? { relationBlocks: blocks } : {}), ...over });
const ids = (ev: ReturnType<typeof srEval>, st: 'match' | 'nomatch' | 'ne'): string[] => ev.all.filter((x) => x.st === st).map((x) => x.ent?.id ?? x.c.id).sort();
const rule = (over: Record<string, unknown> = {}): SrRule => ({ ...srSeed()[0]!, id: 'SRL-P1', name: 'Scoped', status: 'active', ver: 1, w: null, recs: null, from: '', to: '', ...R(undefined), ...over, rc: undefined } as unknown as SrRule);
const goal = (o: Partial<Goal> = {}): Goal => ({ id: 'G1', cid: C1, name: 'x', kind: 'other', targetAmount: 1, targetDate: off(500), startDate: off(-500), status: 'active', fundedAmount: 0.5, ...o });
const hx = (o: Partial<HoldingX> = {}): HoldingX => ({ id: 'H1', cid: C1, productCode: 'TD', goalLink: L.id('G1'), maturityDate: off(10), maturityAmount: 0.4, instruction: 'none', assetClass: 'deposit', return30dPct: null, ...o });
const pl = (o: Partial<InsurancePolicy> = {}): InsurancePolicy => ({ id: 'P1', cid: C1, kind: 'life', type: 'life', status: 'active', startDate: off(-300), endDate: off(20), renewal: 'none', replacementPolicyId: null, caseSync: true, ...o });
const cs = (o: Partial<ServiceCase> = {}): ServiceCase => ({ id: 'K1', cid: C1, policyLink: L.id('P1'), type: 'complaint', channel: 'phone', category: 'billing', status: 'open', opened: off(-5), resolved: null, slaDays: 5, ...o });
const form = (scope: SrScope | undefined, blocks: SrRelBlock[] = [], tree: SrGroup = gp('and', lf('aum', 'gte', '0'))) => ({ name: 'x', type: 'investment', obj: 'o', tree, g: { ...G }, w: null, recs: null, ...(scope ? { scope } : {}), ...(blocks.length ? { relationBlocks: blocks } : {}) } as never);
const err = (scope: SrScope | undefined, blocks: SrRelBlock[] = [], tree?: SrGroup, full = true) => srErr(form(scope, blocks, tree), full, undefined, [], undefined, undefined);
beforeEach(() => { localStorage.clear(); });

describe('Scope and schema (PE-01)', () => {
  it('[PE-01] the stored schema is 6 (5 before RL-04, 4 before PE-14); a customer rule is migrated without a scope and has the result it had; a well formed scope is kept and a malformed one is dropped', () => {
    expect(SR_SCHEMA).toBe(6);   // on purpose, RL-04 (2026-10-30): 5 -> 6 (4 -> 5 in P6c stage 2b, PE-14)
    const raw = JSON.parse(JSON.stringify(srSeed())), before = raw.map((r: SrRule) => ({ ...srEval(r, DD(null)), ms: 0 }));
    const mig = raw.map((x: unknown) => srMig(JSON.parse(JSON.stringify(x))) as SrRule);
    expect(JSON.stringify(mig)).toBe(JSON.stringify(raw)); expect(JSON.stringify(mig).includes('"scope"') || JSON.stringify(mig).includes('"relationBlocks"')).toBe(false);
    expect(mig.map((r: SrRule) => ({ ...srEval(r, DD(null)), ms: 0 }))).toEqual(before);
    const s = sc('goals', lf('status', 'is', 'active')), b = [blk('holdings', lf('days_to_maturity', 'lte', '30'))];
    const m = srMig(JSON.parse(JSON.stringify({ ...rule({ scope: s, relationBlocks: b }), conds: undefined })));
    expect(m.scope!.kind).toBe('goals'); expect(m.relationBlocks![0]!.rel).toBe('holdings'); expect(m.relationBlocks![0]!.tree.kids.length).toBe(1);
    expect(srMig(JSON.parse(JSON.stringify({ ...rule(), scope: 'goals' }))).scope).toBeUndefined();   // not an object
    expect(srMig(JSON.parse(JSON.stringify({ ...rule(), scope: { kind: 'goals', tree: 5 } }))).scope).toBeUndefined();   // no tree
    expect(srMig(JSON.parse(JSON.stringify({ ...rule(), relationBlocks: [{ rel: 'x' }] }))).relationBlocks).toBeUndefined();   // no tree
    expect(srMig(JSON.parse(JSON.stringify({ ...rule(), relationBlocks: [] }))).relationBlocks).toBeUndefined();
    expect(srMig(JSON.parse(JSON.stringify(rule({ scope: sc('banana', lf('x', 'is', 'y')) })))).scope!.kind).toBe('banana');   // well formed but wrong in meaning: kept, so that the validation can refuse it (PE-05)
    localStorage.clear();
  });
});

describe('Evaluation of an instance (PE-02)', () => {
  // goals of the demo (EN-07, EN-10): days behind schedule 60 or more and the goal is active
  const EV = (op: string, miss = 'ne', preset?: 'live' | 'stale' | 'missing') => srEval(R(sc('goals', lf('days_behind_schedule', op, '60'), lf('status', 'is', 'active')), [], { miss }) as never, DD(), { preset });
  const MATCH = ['GL-0001', 'GL-0005', 'GL-0006', 'GL-0007', 'GL-0101', 'GL-0104', 'GL-0121', 'GL-0122', 'GL-0124', 'GL-0125', 'GL-0126', 'GL-0127', 'GL-0141', 'GL-0142', 'GL-0143', 'GL-0144', 'GL-0145', 'GL-0146', 'GL-0147', 'GL-0149'];
  it('[PE-02] one row per goal: the goals that match, the boundary (60 days matches with >=, not with >), the goal one day under, and the goal whose days cannot be computed', () => {
    const ev = EV('gte');
    expect(ids(ev, 'match')).toEqual(MATCH);
    expect(ids(ev, 'ne')).toEqual(['GL-0106']);   // the dates of GL-0106 make no schedule: cannot be evaluated, not 0 days
    expect(ev.all.length).toBe(DEMO.data().ok ? (DEMO.data() as { v: EntData }).v.goals.length : -1);
    expect(ev.matched).toBe(20); expect(ev.ne).toBe(1); expect(ev.nomatch).toBe(ev.all.length - 21); expect(ev.ent).toEqual({ kind: 'goals', evaluated: ev.all.length - 1, matched: 20, nomatch: ev.all.length - 21, ne: 1 });
    const g = (x: string) => ev.all.find((r) => r.ent?.id === x)!;
    expect(g('GL-0006').st).toBe('match'); expect(g('GL-0006').ent!.v['days_behind_schedule']).toBe(60);   // the boundary
    expect(g('GL-0105').st).toBe('nomatch'); expect(g('GL-0105').ent!.v['days_behind_schedule']).toBe(59);   // one under
    ['GL-0004', 'GL-0008', 'GL-0103'].forEach((id) => expect(g(id).st, id).toBe('nomatch'));   // late enough, but cancelled, paused, not active
    expect(g('GL-0106').why).toBe('invalid'); expect(g('GL-0106').ent!.na['days_behind_schedule']).toBe('invalid');
    expect(ids(EV('gt'), 'match')).toEqual(MATCH.filter((x) => !['GL-0006', 'GL-0104', 'GL-0141', 'GL-0142', 'GL-0143', 'GL-0144', 'GL-0145', 'GL-0146', 'GL-0147', 'GL-0149'].includes(x)));   // > 60: the ten goals of exactly 60 days drop out
  });
  it('[PE-02] "missing = no match" turns the missing value of an instance into no match, like for the other conditions; a failed part still decides before a part that cannot be evaluated', () => {
    const ev = EV('gte', 'nm'); expect(ids(ev, 'ne')).toEqual([]); expect(ev.all.find((r) => r.ent?.id === 'GL-0106')!.st).toBe('nomatch');
    const f = srEval(R(sc('goals', lf('days_behind_schedule', 'gte', '60'), lf('status', 'is', 'completed'))) as never, DD());   // GL-0106 is active: the status fails, the days cannot be computed: fail wins
    expect(f.all.find((r) => r.ent?.id === 'GL-0106')!.st).toBe('nomatch'); expect(f.matched).toBe(0);
  });
  it('[PE-02] the customer conditions and the conditions of the instance both have to hold: all pass, all fail, or cannot be evaluated', () => {
    const s = sc('goals', lf('days_behind_schedule', 'gte', '60'), lf('status', 'is', 'active'));
    const pass = srEval(R(s, [], { tree: gp('and', lf('aum', 'gte', '0')) }) as never, DD()), fail = srEval(R(s, [], { tree: gp('and', lf('aum', 'lt', '0')) }) as never, DD());
    expect(ids(pass, 'match')).toEqual(MATCH); expect(fail.matched).toBe(0); expect(fail.ne).toBe(0); expect(fail.nomatch).toBe(fail.all.length);   // the customer part fails: every instance is a no match, nothing is "cannot be evaluated"
    const miss = srEval(R(s, [], { tree: gp('and', lf('aum', 'gte', '0')) }) as never, DD(), { preset: 'missing' });   // the data preset takes the first customer condition away
    expect(miss.matched).toBe(0); expect(miss.ne).toBe(21); expect(miss.nomatch).toBe(miss.all.length - 21); expect(new Set(miss.all.filter((r) => r.st === 'ne').map((r) => r.why))).toEqual(new Set(['missing']));   // a part that fails still decides: only the 20 goals that would match, and GL-0106, are "cannot be evaluated"
    const one = srEval(R(sc('goals'), [], { tree: gp('and', lf('aum', 'gte', '0')) }) as never, DD()); expect(one.matched).toBe(one.all.length);   // no condition on the instance: the customer conditions decide for each instance
  });
  it('[PE-02] a rule with a scope, no customer condition and no condition at all cannot be evaluated: every instance is "cannot be evaluated"', () => {
    const ev = srEval(R(sc('goals')) as never, DD()); expect(ev.matched).toBe(0); expect(ev.nomatch).toBe(0); expect(ev.ne).toBe(ev.all.length); expect(ev.all.length).toBeGreaterThan(40);
  });
  it('[PE-02] instructions of the demo: a streak of 2 failures for insufficient funds on an active instruction; the ones with failures without a reason, or no history, cannot be evaluated', () => {
    const ev = srEval(R(sc('instructions', lf('consecutive_failed_insufficient_funds', 'gte', '2'), lf('instruction_status', 'is', 'active'))) as never, DD());
    expect(ids(ev, 'match')).toEqual(['RI-0101', 'RI-0105']);
    expect(ids(ev, 'ne')).toEqual(['RI-0001', 'RI-0002', 'RI-0003', 'RI-0004', 'RI-0006', 'RI-0107']);   // failures with no reason reported (0001 to 0004), no history (0006, 0107)
    ['RI-0102', 'RI-0103', 'RI-0106', 'RI-0007', 'RI-0111', 'RI-0112', 'RI-0113'].forEach((id) => expect(ev.all.find((r) => r.ent?.id === id)!.st, id).toBe('nomatch'));   // 1 failure, a technical reason, a success between; 0; 1
    expect(ev.all.find((r) => r.ent?.id === 'RI-0104')!.st).toBe('nomatch');   // 2 failures, but the instruction is not active
    expect(ev.all.find((r) => r.ent?.id === 'RI-0006')!.why).toBe('history'); expect(ev.neHist).toBe(2);
  });
  it('[PE-02] portfolios of the demo: the equity share moved 15 points and is above the limit; no history and no limit are "cannot be evaluated", never 0 or false', () => {
    const ev = srEval(R(sc('portfolios', lf('equity_pct_change_pts_90d', 'gte', '15'), lf('exceeds_policy_limit', 'is', 'true'))) as never, DD());
    expect(ids(ev, 'match')).toEqual(['PF-0001', 'PF-0102']);
    expect(ids(ev, 'ne')).toEqual(['PF-0111', 'PF-0112', 'PF-0113', 'PF-0114', 'PF-0115', 'PF-0116', 'PF-0117', 'PF-0121', 'PF-0122', 'PF-0123', 'PF-0124', 'PF-0125', 'PF-0126', 'PF-0127', 'PF-0128', 'PF-0129']);   // no 90-day snapshot and no limit
    ['PF-0006', 'PF-0105', 'PF-0106'].forEach((id) => expect(ev.all.find((r) => r.ent?.id === id)!.st, id).toBe('nomatch'));   // 15 points but no breach of the limit: the boundary of the change alone is not enough
    ['PF-0005', 'PF-0007', 'PF-0107'].forEach((id) => expect(ev.all.find((r) => r.ent?.id === id)!.st, id).toBe('nomatch'));   // no history but the limit is not exceeded: a part that failed decides
  });
});

describe('Relation blocks (PE-03)', () => {
  const go = (data: Partial<EntData>, s: SrScope, blocks: SrRelBlock[], extra: Record<string, unknown> = {}) => srEval(R(s, blocks, extra) as never, DD(craft(data)));
  const H1 = hx({ id: 'H1', maturityDate: off(10), maturityAmount: 0.8 }), H2 = hx({ id: 'H2', maturityDate: off(60), maturityAmount: 0.9 });
  it('[PE-03] ANY related record has to satisfy ALL the conditions of a block on the SAME record; two blocks may use two different records', () => {
    const data = { goals: [goal()], holdings: [H1, H2] };
    const one = go(data, sc('goals'), [blk('holdings', lf('days_to_maturity', 'lte', '30'), lf('maturity_amount', 'gte', '0.9'))]);   // H1 has the days but 0.8; H2 has the amount but 60 days
    expect(one.matched).toBe(0); expect(one.nomatch).toBe(1);
    const two = go(data, sc('goals'), [blk('holdings', lf('days_to_maturity', 'lte', '30')), blk('holdings', lf('maturity_amount', 'gte', '0.9'))]);
    expect(two.matched).toBe(1); const row = two.rows[0]!; expect(row.ent!.blocks.map((b) => b.rid)).toEqual(['H1', 'H2']); expect(row.ent!.blocks.map((b) => b.st)).toEqual(['pass', 'pass']);
    const same = go({ goals: [goal()], holdings: [H1, hx({ id: 'H3', maturityDate: off(5), maturityAmount: 0.95 })] }, sc('goals'), [blk('holdings', lf('days_to_maturity', 'lte', '30'), lf('maturity_amount', 'gte', '0.9'))]);
    expect(same.matched).toBe(1); expect(same.rows[0]!.ent!.blocks[0]!.rid).toBe('H3');   // one record has both
  });
  it('[PE-03] the three states of a relation: established (tested), none (the block fails), unavailable (the block cannot be evaluated)', () => {
    const b = [blk('goal', lf('status', 'is', 'active'))], s = sc('holdings');
    const est = go({ goals: [goal()], holdings: [hx({ id: 'H1' })] }, s, b); expect(est.matched).toBe(1);
    const none = go({ goals: [goal()], holdings: [hx({ id: 'H1', goalLink: L.none })] }, s, b); expect(none.nomatch).toBe(1); expect(none.rows.length).toBe(0); expect(none.all[0]!.ent!.blocks[0]).toMatchObject({ st: 'fail', why: 'none' });
    const un = go({ goals: [goal()], holdings: [hx({ id: 'H1', goalLink: L.na })] }, s, b); expect(un.ne).toBe(1); expect(un.all[0]!.why).toBe('link'); expect(un.all[0]!.ent!.blocks[0]).toMatchObject({ st: 'na', why: 'link' });
    const gone = go({ goals: [], holdings: [hx({ id: 'H1', goalLink: L.id('G9') })] }, s, b); expect(gone.ne).toBe(1);   // the link names a goal that is not there: unavailable, not none
    const pc = [blk('cases', lf('case_status', 'is', 'open'))];
    expect(go({ policies: [pl()], cases: [] }, sc('policies'), pc).nomatch).toBe(1);   // the cases are reported and none names the policy: none
    expect(go({ policies: [pl({ caseSync: false })], cases: [] }, sc('policies'), pc).ne).toBe(1);   // the cases of the policy are not reported: unavailable
    expect(go({ policies: [pl()], cases: [cs()] }, sc('policies'), pc).matched).toBe(1);
    expect(go({ policies: [pl()], cases: [cs({ policyLink: L.id('P1') }), cs({ id: 'K2', policyLink: L.id('P2') })] }, sc('policies'), [blk('cases', lf('case_status', 'is', 'resolved'))]).nomatch).toBe(1);   // only the case that names this policy counts
  });
  it('[PE-03] the other side of a link (a goal and the holdings that name it): a holding of the customer whose link is not available makes a block that found nothing "cannot be evaluated"', () => {
    const b = [blk('holdings', lf('days_to_maturity', 'lte', '30'))], g = [goal()];
    expect(go({ goals: g, holdings: [hx({ id: 'H1', maturityDate: off(60) })] }, sc('goals'), b).nomatch).toBe(1);
    const unk = go({ goals: g, holdings: [hx({ id: 'H1', maturityDate: off(60) }), hx({ id: 'H2', goalLink: L.na })] }, sc('goals'), b); expect(unk.ne).toBe(1); expect(unk.all[0]!.why).toBe('link');
    expect(go({ goals: g, holdings: [hx({ id: 'H1', maturityDate: off(5) }), hx({ id: 'H2', goalLink: L.na })] }, sc('goals'), b).matched).toBe(1);   // a record that does satisfy settles it
    expect(go({ goals: g, holdings: [] }, sc('goals'), b).nomatch).toBe(1);
  });
  it('[PE-03] the demo goals with a holding that matures within 30 days: the goal with its holding, the goals with none, and the goal whose holding link is not available', () => {
    const ev = srEval(R(sc('goals'), [blk('holdings', lf('days_to_maturity', 'lte', '30'))]) as never, DD());
    const at = (id: string) => ev.all.find((r) => r.ent?.id === id)!;
    expect(at('GL-0001').st).toBe('match'); expect(at('GL-0001').ent!.blocks[0]!.rid).toBe('HX-0001');   // 10 days
    expect(at('GL-0005').st).toBe('match'); expect(at('GL-0005').ent!.blocks[0]!.rid).toBe('HX-0006');   // 14 days
    expect(at('GL-0003').st).toBe('match'); expect(at('GL-0007').st).toBe('match');   // HX-0004 21 days, HX-0005 exactly 30
    ['GL-0004', 'GL-0006'].forEach((id) => { expect(at(id).st, id).toBe('nomatch'); expect(at(id).ent!.blocks[0]).toMatchObject({ st: 'fail', why: 'none' }); });   // no holding names them
    expect(at('GL-0008').st).toBe('ne'); expect(at('GL-0008').why).toBe('link');   // HX-0008 of the same customer names a goal that is not available
  });
});

describe('Fields of an entity (PE-04)', () => {
  it('[PE-04] the conditions of an entity use its attributes and features; a gap may be negative; a customer field or feature, a reference and a NOT are not conditions of an entity', () => {
    const neg = srEval(R(sc('goals', lf('progress_gap_pts', 'lte', '-15'))) as never, DD());
    expect(ids(neg, 'match')).toEqual(['GL-0001', 'GL-0004', 'GL-0005', 'GL-0007', 'GL-0008', 'GL-0121', 'GL-0122', 'GL-0124', 'GL-0125', 'GL-0126', 'GL-0127']);   // -15 and under, the boundary -15 included
    expect(err(sc('goals', lf('progress_gap_pts', 'lte', '-15'))).ent).toBeUndefined();
    const bad = (l: SrLeaf, k = 'goals') => Object.values(err(sc(k, l)).ent ?? {})[0];
    expect(bad(lf('aum', 'gte', '1'))).toBe('sr.v.sc.cust'); expect(bad(lf('txn_count_30d', 'gte', '1'))).toBe('sr.v.sc.cust');
    expect(bad({ ...lf('target_amount', 'gte', ''), ref: { f: 'funded_amount', k: '2' } })).toBe('sr.v.sc.ref');
    const n = sc('goals'); n.tree.kids.push({ ...gp('and', lf('status', 'is', 'active')), not: true }); expect(Object.values(err(n).ent ?? {})[0]).toBe('sr.v.sc.ref');
    expect(Object.values(err(undefined, [], gp('and', lf('days_behind_schedule', 'gte', '1'))).cond ?? {})[0]).toBe('sr.v.sc.entfld');   // and an entity field in the customer conditions
  });
});

describe('Validation (PE-05)', () => {
  it('[PE-05] a valid scoped rule has no error; a scoped rule needs at least one condition somewhere, a customer rule is as it was', () => {
    const ok = err(sc('goals', lf('status', 'is', 'active')), [blk('holdings', lf('days_to_maturity', 'lte', '30'))], gp('and')); expect(ok.scope).toBeUndefined(); expect(ok.ent).toBeUndefined(); expect(ok.rb).toBeUndefined(); expect(ok.conds).toBeUndefined(); expect(ok.grp).toBeUndefined();   // no customer condition: the empty root group is allowed for a scoped rule
    expect(Object.keys(err(undefined, [], gp('and')).grp ?? {}).length).toBe(1);   // and still refused for a customer rule
    expect(err(sc('goals'), [], gp('and')).conds).toBe('sr.v.noc'); expect(err(undefined, [], gp('and')).conds).toBe('sr.v.noc');
    expect(err(undefined, [], gp('and', lf('aum', 'gte', '1'))).scope).toBeUndefined();
  });
  it('[PE-05] refused: an unknown kind, an unknown attribute, a relation the kind does not have, an empty block, a customer field in a block, a wrong value', () => {
    expect(err(sc('banana', lf('status', 'is', 'active'))).scope).toBe('sr.v.sc.kind');
    expect(Object.values(err(sc('goals', lf('colour', 'is', 'red'))).ent!)[0]).toBe('sr.v.sc.fld'); expect(Object.values(err(sc('goals', lf('maturity_date', 'lt', '2027-01-01'))).ent!)[0]).toBe('sr.v.sc.fld');   // an attribute of another kind
    const rel = blk('holdings', lf('days_to_maturity', 'lte', '30')), bad = blk('nothing', lf('x', 'is', 'y'));
    expect(Object.values(err(sc('policies', lf('policy_status', 'is', 'active')), [rel]).rb!)[0]).toBe('sr.v.sc.rel'); expect(Object.values(err(sc('goals'), [bad]).rb!)[0]).toBe('sr.v.sc.rel');
    const empty = blk('holdings'); expect(err(sc('goals'), [empty]).rb![empty.id]).toBe('sr.v.sc.empty');
    const cu = blk('holdings', lf('aum', 'gte', '1')); expect(Object.values(err(sc('goals'), [cu]).ent!)[0]).toBe('sr.v.sc.cust');
    expect(Object.values(err(sc('goals', lf('status', 'is', 'sleeping'))).ent!)[0]).toBe('sr.v.cv'); expect(Object.values(err(sc('goals', lf('target_date', 'lt', 'soon'))).ent!)[0]).toBe('sr.v.dt');
    expect(Object.values(err(sc('goals', lf('target_amount', 'gte', ''))).ent!)[0]).toBe('sr.v.num'); expect(Object.values(err(sc('goals', lf('is_active', 'gt', '1'))).ent!)[0]).toBe('sr.v.cv');
    expect(err(undefined, [rel]).scope).toBe('sr.v.sc.kind');   // blocks with no scope
  });
  it('[PE-05] refused: a cycle, a block inside a block, more than 4 blocks, a tree that is too deep or too long', () => {
    const cyc = blk('holdings', lf('days_to_maturity', 'lte', '30')); cyc.blocks = [blk('goal', lf('status', 'is', 'active'))];   // goal -> holdings -> goal: back to where it started
    expect(err(sc('goals'), [cyc]).rb![cyc.id]).toBe('sr.v.sc.cycle');
    const deep = blk('holdings', lf('days_to_maturity', 'lte', '30')); deep.blocks = [blk('cases', lf('case_status', 'is', 'open'))]; expect(err(sc('goals'), [deep]).rb![deep.id]).toBe('sr.v.sc.depth');
    const five = Array.from({ length: 5 }, () => blk('holdings', lf('days_to_maturity', 'lte', '30'))); expect(err(sc('goals'), five).rb!['*']).toBe('sr.v.sc.maxb'); expect(err(sc('goals'), five.slice(0, 4)).rb).toBeUndefined();
    const d4 = gp('and', gp('and', gp('and', gp('and', lf('status', 'is', 'active'))))); expect(err({ kind: 'goals', tree: d4 }).scope).toBe('sr.v.sc.depth');
    const many = sc('goals', ...Array.from({ length: 13 }, (_, i) => lf('target_amount', 'gte', String(i)))); expect(err(many).scope).toBe('sr.v.maxc');
    const eg = sc('goals', lf('status', 'is', 'active')); eg.tree.kids.push(gp('and')); expect(Object.keys(err(eg).grp ?? {}).length).toBe(1);   // an empty group inside
    expect(err(sc('goals')).grp).toBeUndefined();   // the root of the scope may have no condition
  });
  it('[PE-05] a rule that fails the validation is "cannot be evaluated" for every customer; the evaluator does not guess', () => {
    const ev = srEval(R(sc('banana', lf('status', 'is', 'active'))) as never, DD()); expect(ev.matched + ev.nomatch).toBe(0); expect(ev.ne).toBe(S0.CUS.length); expect(new Set(ev.all.map((r) => r.why))).toEqual(new Set(['invalid']));
    const bl = srEval(R(sc('goals', lf('status', 'is', 'active')), [blk('banana', lf('x', 'is', 'y'))]) as never, DD()); expect(bl.ne).toBe(S0.CUS.length);
  });
});

describe('One signal per instance, one opportunity per customer (PE-06)', () => {
  const three = craft({ goals: [goal({ id: 'G3' }), goal({ id: 'G1' }), goal({ id: 'G2' }), goal({ id: 'G4', status: 'paused' })] });
  const live = (over: Record<string, unknown> = {}) => rule({ ...R(sc('goals', lf('status', 'is', 'active'))), ...over });
  it('[PE-06] a customer with three matching goals gets three signals and ONE opportunity that carries the three; a goal that does not match makes none', () => {
    const o = runDaily({ rules: [live()], d: DQ(three), date: TODAY, signals: [] });
    expect(o.signals.map((s) => s.ent)).toEqual(['G1', 'G2', 'G3']); expect(new Set(o.signals.map((s) => s.opp)).size).toBe(1); expect(o.opportunities.length).toBe(1);
    const op = o.opportunities[0]!; expect(op.cid).toBe(C1); expect(op.src!.signals.map((s) => s.ent!.id)).toEqual(['G1', 'G2', 'G3']); expect(new Set(op.src!.signals.map((s) => s.id)).size).toBe(3);
    expect(op.src!.signals.map((s) => s.id)).toEqual(['G1', 'G2', 'G3'].map((g) => 'SIG-' + TODAY + '-SRL-P1-' + C1 + '-' + g));
    expect(o.runSummary.rules[0]).toMatchObject({ evaluated: 4, hits: 3, created: 3 });
  });
  it('[PE-06] the cap of the RM counts a customer once, however many instances it has', () => {
    const rm = S0.CUS.filter((c) => c.rm === S0.CUS[0]!.rm).slice(0, 2); expect(rm.length).toBe(2);
    const d = craft({ goals: [goal({ id: 'A1', cid: rm[0]!.id }), goal({ id: 'A2', cid: rm[0]!.id }), goal({ id: 'A3', cid: rm[0]!.id }), goal({ id: 'B1', cid: rm[1]!.id })] });
    const o = runDaily({ rules: [live({ g: { cool: 30, stale: 2, cap: 2 } })], d: DQ(d), date: TODAY, signals: [], config: { cap: 2 } });
    expect(o.opportunities.length).toBe(2); expect(o.deferred).toEqual([]); expect(o.signals.length).toBe(4);   // three instances of one customer and one of another: two opportunities within a cap of 2
    const o1 = runDaily({ rules: [live({ g: { cool: 30, stale: 2, cap: 1 } })], d: DQ(d), date: TODAY, signals: [], config: { cap: 1 } });
    expect(o1.opportunities.length).toBe(1); expect(o1.deferred.length).toBe(1);
  });
  it('[PE-06] the dry run counts rows by instance and the new/cap marks of a customer with several instances hold for all of them', () => {
    const ev = srEval(live() as never, DQ(three)); expect(ev.matched).toBe(3); expect(ev.nNew).toBe(3); expect(ev.all.map((r) => r.ent!.id)).toEqual(['G1', 'G2', 'G3', 'G4']);
  });
});

describe('Dedupe and cooldown (PE-07)', () => {
  const live = (over: Record<string, unknown> = {}) => rule({ ...R(sc('goals', lf('status', 'is', 'active'))), ...over });
  const d0 = craft({ goals: [goal({ id: 'G1' }), goal({ id: 'G2' }), goal({ id: 'G3' })] }), d1 = craft({ goals: [goal({ id: 'G1' }), goal({ id: 'G2' }), goal({ id: 'G3' }), goal({ id: 'G4' })] });
  it('[PE-07] the next day the same instances are skipped by the cooldown (with their id); a new instance of the same customer is signalled; the day after the cooldown they are signalled again', () => {
    const day1 = runDaily({ rules: [live()], d: DQ(d0), date: TODAY, signals: [] }); expect(day1.signals.length).toBe(3);
    const day2 = runDaily({ rules: [live()], d: DQ(d0), date: off(1), signals: day1.signals });   // the opportunity of day 1 is not in the data of day 2, so the cooldown alone decides
    expect(day2.signals).toEqual([]); expect(day2.skippedCooldown.map((s) => s.ent)).toEqual(['G1', 'G2', 'G3']); expect(day2.runSummary.rules[0]!.skippedCooldown).toBe(3);
    const day2b = runDaily({ rules: [live()], d: DQ(d1), date: off(1), signals: day1.signals }); expect(day2b.signals.map((s) => s.ent)).toEqual(['G4']); expect(day2b.skippedCooldown.length).toBe(3);
    const later = runDaily({ rules: [live()], d: DQ(d0), date: off(30), signals: day1.signals }); expect(later.signals.length).toBe(3);   // 30 days after: no longer under the cooldown of 30
  });
  it('[PE-07] a cooldown of 14 days and one of 30 days are both kept per rule', () => {
    const old: RunSignal[] = ['G1', 'G2', 'G3'].map((g) => ({ id: 'x' + g, rule: 'SRL-P1', ver: 1, run: 'RUN-old', cid: C1, type: 'investment', sev: 'medium', date: off(-20), opp: 'OPP-9999', ent: g }));
    const short = runDaily({ rules: [live({ g: { cool: 14, stale: 2, cap: 10 } })], d: DQ(d0), date: TODAY, signals: old }), long = runDaily({ rules: [live({ g: { cool: 30, stale: 2, cap: 10 } })], d: DQ(d0), date: TODAY, signals: old });
    expect(short.signals.length).toBe(3); expect(long.signals.length).toBe(0); expect(long.skippedCooldown.length).toBe(3);
  });
  it('[PE-07] the key has three parts: a signal of the customer without an instance, or of another rule, or of another customer, does not hold back an instance', () => {
    const sig = (o: Partial<RunSignal>): RunSignal => ({ id: 'x', rule: 'SRL-P1', ver: 1, run: 'RUN-old', cid: C1, type: 'investment', sev: 'medium', date: off(-1), opp: 'OPP-9999', ...o });
    expect(runDaily({ rules: [live()], d: DQ(d0), date: TODAY, signals: [sig({})] }).signals.length).toBe(3);   // a customer-level signal (no instance)
    expect(runDaily({ rules: [live()], d: DQ(d0), date: TODAY, signals: [sig({ ent: 'G9' }), sig({ ent: 'G1', rule: 'SRL-OTHER' }), sig({ ent: 'G1', cid: C2 })] }).signals.length).toBe(3);
    expect(runDaily({ rules: [live()], d: DQ(d0), date: TODAY, signals: [sig({ ent: 'G1' })] }).signals.map((s) => s.ent)).toEqual(['G2', 'G3']);
  });
  it('[PE-07] an active opportunity of the customer and type skips all its instances; a customer rule keeps its key (rule, customer)', () => {
    const opps = [...S0.OPPS, { ...S0.OPPS[0]!, id: 'OPP-9000', cid: C1, type: 'investment', status: 'new' }] as typeof S0.OPPS;
    const o = runDaily({ rules: [live()], d: { ...DD(d0), OPPS: opps }, date: TODAY, signals: [] }); expect(o.signals.length).toBe(0); expect(o.skippedActive.map((s) => s.ent)).toEqual(['G1', 'G2', 'G3']);
    const cr = rule({ ...R(undefined), tree: gp('and', lf('aum', 'gte', '0')) }), cust = runDaily({ rules: [cr], d: { ...DQ(null), CUS: S0.CUS.slice(0, 19) }, date: TODAY, signals: [], confirm: ['SRL-P1'] });   // every customer matches: the flood hold is confirmed
    expect(cust.signals.every((s) => s.ent === undefined)).toBe(true); expect(cust.signals.length).toBeGreaterThan(0);
    const again = runDaily({ rules: [cr], d: { ...DQ(null), CUS: S0.CUS.slice(0, 19) }, date: off(1), signals: cust.signals, confirm: ['SRL-P1'] }); expect(again.signals.length).toBe(0);
  });
});

describe('Evidence per instance (PE-08)', () => {
  it('[PE-08] a row carries the kind and id of the instance, the values the rule read, the cause of each one without a value, and the record that satisfied each block', () => {
    const ev = srEval(R(sc('goals', lf('days_behind_schedule', 'gte', '60')), [blk('holdings', lf('days_to_maturity', 'lte', '30'))]) as never, DD());
    const r = ev.all.find((x) => x.ent?.id === 'GL-0001')!;
    expect(r.ent).toEqual({ kind: 'goals', id: 'GL-0001', v: { days_behind_schedule: 200 }, na: {}, blocks: [{ id: expect.any(String), rel: 'holdings', st: 'pass', to: 'holdings', rid: 'HX-0001', v: { days_to_maturity: 10 }, na: {} }] });
    const x = ev.all.find((y) => y.ent?.id === 'GL-0106')!; expect(x.ent!.v).toEqual({ days_behind_schedule: null }); expect(x.ent!.na).toEqual({ days_behind_schedule: 'invalid' });
  });
  it('[PE-08] the "Why?" text can use the fields of the instance and the fields of a block; a role without customer data sees them masked', () => {
    const why = 'Goal {days_behind_schedule} behind; the holding {holdings_maturity_amount} matures in {holdings_days_to_maturity}; the customer holds {aum}.';
    const ev = srEval(R(sc('goals', lf('days_behind_schedule', 'gte', '60')), [blk('holdings', lf('days_to_maturity', 'lte', '30'))], { why }) as never, DD());
    const r = ev.all.find((x) => x.ent?.id === 'GL-0001')!, txt = srWhy({ why }, r.F, false, 'en');
    expect(txt).toContain('Goal 200 days behind'); expect(txt).toContain('the holding Rp 800,000,000 matures in 10 days'); expect(txt).not.toContain('{');
    expect(srWhy({ why }, r.F, true, 'en')).toBe('Goal ••• behind; the holding ••• matures in •••; the customer holds •••.');
    expect(srWhy({ why: 'x {holdings_nothing} {goal_status}' }, r.F, false, 'en')).toBe('x {holdings_nothing} {goal_status}');   // not a field: left as it is
  });
  it('[PE-08] the signals of the run carry the evidence of their instance; the facts of the opportunity do not mix the instances', () => {
    const d = craft({ goals: [goal({ id: 'G1', targetAmount: 1 }), goal({ id: 'G2', targetAmount: 3 })], holdings: [hx({ id: 'H1', goalLink: L.id('G1'), maturityAmount: 0.8 }), hx({ id: 'H2', goalLink: L.id('G2'), maturityAmount: 0.9 })] });
    const why = 'Goal {target_amount}, holding {holdings_maturity_amount}';
    const o = runDaily({ rules: [rule({ ...R(sc('goals', lf('status', 'is', 'active')), [blk('holdings', lf('maturity_amount', 'gte', '0.8'))], { why }) })], d: DQ(d), date: TODAY, signals: [] });
    const refs = o.opportunities[0]!.src!.signals; expect(refs.length).toBe(2);
    expect(refs[0]!.ent).toMatchObject({ kind: 'goals', id: 'G1', v: { target_amount: 1 }, blocks: [{ rel: 'holdings', rid: 'H1', st: 'pass', v: { maturity_amount: 0.8 } }] });
    expect(refs[1]!.ent).toMatchObject({ id: 'G2', v: { target_amount: 3 }, blocks: [{ rid: 'H2', v: { maturity_amount: 0.9 } }] });
    const F = o.opportunities[0]!.src!.F; expect(Object.keys(F).some((k) => k === 'target_amount' || k.startsWith('holdings_'))).toBe(false);
    expect(JSON.parse(JSON.stringify(refs[0]!.ent))).toEqual(refs[0]!.ent);   // plain data, it can be stored
  });
});

describe('Run summary (PE-09)', () => {
  it('[PE-09] the summary of a scoped rule reports the instances evaluated, matched, not matched and not evaluable; a customer rule has none of it and its numbers are what they were', () => {
    const d0 = craft({ goals: [goal({ id: 'G1' }), goal({ id: 'G2', status: 'paused' }), goal({ id: 'G3', targetDate: off(-1000) })] });
    const o = runDaily({ rules: [rule({ ...R(sc('goals', lf('status', 'is', 'active'), lf('days_behind_schedule', 'gte', '0'))) })], d: DQ(d0), date: TODAY, signals: [] });
    expect(o.runSummary.rules[0]!.inst).toEqual({ kind: 'goals', evaluated: 2, matched: 1, nomatch: 1, ne: 1 }); expect(o.runSummary.rules[0]).toMatchObject({ evaluated: 2, hits: 1, created: 1, missing: 1 });
    expect(o.notEvaluable).toEqual([{ rule: 'SRL-P1', ver: 1, stale: 0, missing: 1 }]);
    const c = runDaily({ rules: [rule({ ...R(undefined), tree: gp('and', lf('aum', 'gte', '0')) })], d: DD(null), date: TODAY, signals: [] }); expect(c.runSummary.rules[0]!.inst).toBeUndefined(); expect('inst' in c.runSummary.rules[0]!).toBe(false);
  });
  it('[PE-09] a customer whose instances cannot be read counts once as not evaluable, with the cause', () => {
    const o = runDaily({ rules: [rule({ ...R(sc('goals', lf('status', 'is', 'active'))) })], d: DD(null), date: TODAY, signals: [] });
    expect(o.runSummary.rules[0]!.inst).toEqual({ kind: 'goals', evaluated: 0, matched: 0, nomatch: 0, ne: S0.CUS.length }); expect(o.signals).toEqual([]); expect(o.runSummary.rules[0]!.missing).toBe(S0.CUS.length);
  });
});

describe('Availability (PE-10)', () => {
  const s = sc('goals', lf('status', 'is', 'active'));
  const st = (name: string, p: object): IntState => { const i = intDefault(); i.src[name] = { ...(i.src[name] as object), ...p } as never; return i; };
  it('[PE-10] without the pack or without the repository every customer is "cannot be evaluated" with the cause `off`; nothing matches, nothing is 0 or false', () => {
    const none = srEval(R(s) as never, DD(null)); expect(none.matched + none.nomatch).toBe(0); expect(none.ne).toBe(S0.CUS.length); expect(new Set(none.all.map((r) => r.why))).toEqual(new Set(['off']));
    const offRepo = makeEntityRepo({ on: false, cus: S0.CUS, opps: S0.OPPS }), e = srEval(R(s) as never, DD(offRepo)); expect(e.ne).toBe(S0.CUS.length); expect(new Set(e.all.map((r) => r.why))).toEqual(new Set(['off']));
    expect(new Set(e.all.map((r) => r.ent))).toEqual(new Set([undefined]));
  });
  it('[PE-10] the source of the kind: missing makes every customer "cannot be evaluated" and names the source; too old makes them stale; the policy has no source', () => {
    const down = st('WMS', { conn: 'disconnected', last: null }), d = DD(ftRepo(S0.CUS, S0.OPPS, down, TODAY), { INT: down });
    const ev = srEval(R(s) as never, d); expect(ev.matched + ev.nomatch).toBe(0); expect(ev.ne).toBe(S0.CUS.length); expect(ev.srcs!.down).toEqual(['WMS']); expect(new Set(ev.all.map((r) => r.why))).toEqual(new Set(['missing']));
    const pol = srEval(R(sc('policies', lf('policy_status', 'is', 'active'))) as never, d); expect(pol.matched).toBeGreaterThan(0); expect(pol.srcs).toBeUndefined();   // WMS is down but a policy does not read it
    const crm = st('CRM', { conn: 'disconnected', last: null }), dc = DD(ftRepo(S0.CUS, S0.OPPS, crm, TODAY), { INT: crm });
    expect(srEval(R(sc('cases', lf('case_status', 'is', 'open'))) as never, dc).srcs!.down).toEqual(['CRM']);
    expect(srEval(R(sc('policies', lf('policy_status', 'is', 'active')), [blk('cases', lf('case_status', 'is', 'open'))]) as never, dc).srcs!.down).toEqual(['CRM']);   // the block reaches the cases
    const old = st('CRM', { conn: 'connected', last: off(-10) }), eo = srEval(R(sc('cases', lf('case_status', 'is', 'open'))) as never, DD(ftRepo(S0.CUS, S0.OPPS, old, TODAY), { INT: old }));
    expect(eo.matched + eo.nomatch).toBe(0); expect(eo.neStale).toBe(S0.CUS.length); expect(new Set(eo.all.map((r) => r.why))).toEqual(new Set(['stale']));
    expect(intRows(old, TODAY).find((r) => r.name === 'CRM')!.conn).toBe('connected');
  });
  it('[PE-10] the data of a relation that is not available makes the instance "cannot be evaluated"; a customer with no instance of the kind has no row', () => {
    const d = craft({ cases: [cs({ policyLink: L.na })], policies: [pl()] });
    const ev = srEval(R(sc('cases'), [blk('policy', lf('policy_status', 'is', 'active'))]) as never, DD(d)); expect(ev.ne).toBe(1); expect(ev.all[0]!.why).toBe('link');
    expect(ev.all.length).toBe(1);   // the 18 other customers have no case: no row
  });
});

describe('Versions (PE-11)', () => {
  const s = sc('goals', lf('status', 'is', 'active')), b = [blk('holdings', lf('days_to_maturity', 'lte', '30'))];
  it('[PE-11] the scope and the blocks are in the content that is saved, cloned, applied (and removed when the content has none) and compared with readable lines in both languages', () => {
    const r = rule({ ...R(s, b) }), c = srContent(r); expect(c.scope).toEqual(s); expect(c.relationBlocks).toEqual(b); expect(c.scope).not.toBe(s);   // a clone
    const t: Record<string, any> = {}; srApply(t, c); expect(t.scope).toEqual(s); srApply(t, srContent(rule())); expect(t.scope).toBeUndefined(); expect(t.relationBlocks).toBeUndefined();
    const plain = srContent(rule()); expect('scope' in plain).toBe(false); expect('relationBlocks' in plain).toBe(false);
    const dEn = srContentDiff(plain, c, 'en'), dId = srContentDiff(plain, c, 'id');
    expect(dEn.map((x) => x[0])).toEqual(['sr.f.scope', 'sr.f.relations']); expect(dEn[0]).toEqual(['sr.f.scope', '—', 'Goal: Goal status = active']); expect(dEn[1]).toEqual(['sr.f.relations', '—', 'Its product holdings: Days to maturity ≤ 30 days']);
    expect(dId[0]![2]).toBe('Goal: Status goal = aktif');   // on purpose, P6c stage 3 (UI-06): the value of an enumerated field is translated (was: active) expect(dId[1]![2]).toBe('Kepemilikan produk terkait: Hari menuju jatuh tempo ≤ 30 hari');
    expect(srContentDiff(c, c, 'en')).toEqual([]);
    const c2 = srContent(rule({ ...R(sc('goals', lf('status', 'is', 'paused')), b) })); expect(srContentDiff(c, c2, 'en').map((x) => x[0])).toEqual(['sr.f.scope']);
  });
  it('[PE-11] saving a scope into an active rule opens a working copy that keeps it and writes an event; publishing and restoring an older version bring the scope and the blocks, or remove them', () => {
    const rules = srSeed(), cx = { rules, role: 'adm', actor: 'Fikri Ramadhan', lang: 'en', d: DD(), fx: () => false } as never;
    const S: any = srInit('SRL-001', { rules, role: 'adm', actor: 'Fikri Ramadhan', weights: { ...RXW_DEF } }); S.scope = s; S.relationBlocks = b;
    const ap = srSaveApply('save', S, cx); expect(ap.out.ok).toBe(true);
    const r = rules.find((x) => x.id === 'SRL-001')!; expect(r.rev!.scope).toEqual(s); expect(r.rev!.relationBlocks).toEqual(b); expect(r.scope).toBeUndefined();   // the live version is untouched
    expect(r.ev.map((e) => e.act)).toContain('scopechanged'); expect(r.ev.map((e) => e.act)).toContain('rev_started');
    const S2: any = srInit('SRL-001', { rules, role: 'adm', actor: 'Fikri Ramadhan', weights: { ...RXW_DEF } }); expect(S2.scope).toEqual(s); expect(S2.relationBlocks).toEqual(b);   // the editor opens the working copy with them
    const again = srSaveApply('save', S2, cx); expect(again.out.ok).toBe(true); expect(r.ev.filter((e) => e.act === 'scopechanged').length).toBe(1);   // no change, no second event
    const dup = srInit('SRL-001', { rules, role: 'adm', actor: 'Fikri Ramadhan', weights: { ...RXW_DEF } }); dup.id = ''; (dup as any).dupOf = 'SRL-001'; dup.name = 'Copy of it'; expect(dup.scope).toEqual(s);   // a duplicate starts with them
  });
  it('[PE-11] restore brings back the scope of the old version and removes the one it does not have', () => {
    const base = srSeed(), r = base.find((x) => x.id === 'SRL-001')!;
    const v0 = r.ver, v1 = srContent(r); r.hist.push({ v: 90, date: TODAY, by: 'a', au: 'a', act: 'publish', snap: v1 as never, ap: null });   // (version numbers the seed history does not use)
    r.hist.push({ v: 91, date: TODAY, by: 'a', au: 'a', act: 'publish', snap: srContent({ ...r, scope: s, relationBlocks: b }) as never, ap: null }); Object.assign(r, { scope: s, relationBlocks: b });
    const cx = { rules: base, role: 'adm', actor: 'Fikri Ramadhan', lang: 'en', d: DD(), fx: () => false } as never;
    const out = srRestore('SRL-001', 90, cx); expect(out.ok).toBe(true); expect(r.scope).toBeUndefined(); expect(r.relationBlocks).toBeUndefined(); expect(r.ver).toBe(v0 + 1);
    expect(out.logs[0]!.d!.map((x) => x[0])).toEqual(['sr.f.scope', 'sr.f.relations']);   // the audit shows what was removed
    expect(srRestore('SRL-001', 91, cx).ok).toBe(true); expect(r.scope).toEqual(s); expect(r.relationBlocks).toEqual(b);
  });
});

describe('The initial state does not change (PE-12)', () => {
  const run = (withEnt: boolean): Record<string, unknown> => {
    const rules = srSeed(), out: Record<string, unknown> = {};
    for (const withInt of ['noint', 'int', 'intdown']) {
      const I = intDefault(); if (withInt === 'intdown') I.src['CRM'] = { ...(I.src['CRM'] as object), conn: 'disconnected', last: null } as never;
      const base = withInt === 'noint' ? { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN } : { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN, INT: I };
      const d: SrData = withEnt ? { ...base, FT: ftData(S0.CUS, TODAY), ENT: ftRepo(S0.CUS, S0.OPPS, withInt === 'noint' ? undefined : I, TODAY) } : base;
      for (const pre of SR_PRESETS) for (const r of rules) {
        const ev = srEval(r, d, { preset: pre });
        out[`${withInt}|${pre}|${r.id}`] = { m: ev.matched, n: ev.nomatch, ne: ev.ne, st: ev.neStale, mi: ev.neMiss, flood: ev.flood, srcs: ev.srcs ?? null, rows: ev.all.map((x) => [x.c.id, x.st, x.why, x.ex?.id ?? null, !!x.cool, !!x.def, x.age]) };
      }
      for (const pre of SR_PRESETS) {
        const live = rules.map((r) => ({ ...r, status: r.status === 'active' || r.id === 'SRL-009' ? 'active' : r.status }));
        const o = runDaily({ rules: live as never, d, date: '2026-10-03', signals: [], preset: pre }); out[`${withInt}|run|${pre}`] = JSON.parse(JSON.stringify({ ...o, runSummary: o.runSummary }));
      }
    }
    return out;
  };
  const before = JSON.parse(readFileSync('tests/fixtures/dq/seed-eval-before.json', 'utf8')) as Record<string, unknown>;
  it('[PE-12] srEval and the daily run of the 10 seed rules x 60 customers x 3 presets x 3 source states equal the recorded result (DQ-07), with the repository of the entities absent', () => {
    const out = run(false); expect(Object.keys(out).length).toBe(99); expect(JSON.parse(JSON.stringify(out))).toEqual(before);
  });
  it('[PE-12] and with the derived features and the repository of the entities given (the pack is on)', () => {
    const out = run(true); expect(Object.keys(out).length).toBe(99); expect(JSON.parse(JSON.stringify(out))).toEqual(before);
  });
});

describe('Pure and deterministic (PE-13)', () => {
  it('[PE-13] the same input gives the same result, the instances come in the order of their ids, and nothing the caller passed is changed', () => {
    const data = { goals: [goal({ id: 'G3' }), goal({ id: 'G1' }), goal({ id: 'G2' })], holdings: [hx({ id: 'H2', goalLink: L.id('G2') }), hx({ id: 'H1', goalLink: L.id('G1') })] };
    const rl = rule({ ...R(sc('goals', lf('status', 'is', 'active')), [blk('holdings', lf('days_to_maturity', 'lte', '30'))]) });
    const repo = craft(data), d = DD(repo), snap = JSON.stringify([rl, S0.CUS, S0.OPPS, data]);
    const a = srEval(rl, d), b = srEval(rl, d); expect({ ...a, ms: 0 }).toEqual({ ...b, ms: 0 }); expect(a.all.map((r) => r.ent!.id)).toEqual(['G1', 'G2', 'G3']); expect(a.all.map((r) => r.st)).toEqual(['match', 'match', 'nomatch']);
    const r1 = runDaily({ rules: [rl], d, date: TODAY, signals: [] }), r2 = runDaily({ rules: [rl], d: DD(craft(data)), date: TODAY, signals: [] }); expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
    expect(JSON.stringify([rl, S0.CUS, S0.OPPS, data])).toBe(snap);
  });
});

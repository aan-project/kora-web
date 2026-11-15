// Rule guards: the OR across the levels and the data of R11 (ids: docs/design-system/rules-register.md, section PE, PE-14 to PE-18, P6c stage 2b, owner decision 2026-10-29). Pure domain.
// The expected results of the cases are written by hand from the spec (docs/rules-scenarios-R01-R20.md) and from the data constants, not from the generator or the features.
import { beforeEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import type { Customer, Opportunity } from '../../../src/domain/data/types';
import { TODAY, dAdd } from '../../../src/domain/data/dates';
import { L, actDemo, emptyEnt, entDemo, makeEntityRepo, type EntData, type Goal, type HoldingX } from '../../../src/domain/entities';
import { ftRepo, ftSource, type EntRepo } from '../../../src/domain/features';
import { RXW_DEF } from '../../../src/domain/rx/weights';
import {
  SR_SCHEMA, runDaily, srApply, srContent, srContentDiff, srErr, srEval, srInit, srMig, srRestore, srSaveApply, srSeed, srWhy,
  type SrBranch, type SrData, type SrGroup, type SrLeaf, type SrRelBlock, type SrRule, type SrScope,
} from '../../../src/domain/rules';

let U = 0;
const lf = (f: string, op: string, v: string, v2 = '', ref?: { f: string; k: string }): SrLeaf => ({ t: 'c', id: 'c' + ++U, f, op, v, v2, ...(ref ? { ref } : {}) });
const gp = (op: 'and' | 'or', ...kids: (SrLeaf | SrGroup)[]): SrGroup => ({ t: 'g', id: 'g' + ++U, op, kids });
const sc = (kind: string, ...kids: (SrLeaf | SrGroup)[]): SrScope => ({ kind, tree: gp('and', ...kids) });
const blk = (rel: string, ...kids: (SrLeaf | SrGroup)[]): SrRelBlock => ({ id: 'b' + ++U, rel, tree: gp('and', ...kids) });
const br = (lv: string, rel: string | undefined, ...kids: (SrLeaf | SrGroup)[]): SrBranch => ({ id: 'a' + ++U, lv, ...(rel ? { rel } : {}), tree: gp('and', ...kids) });
const G = { cool: 30, stale: 2, cap: 10 };
const S0 = createSeed(), C1 = S0.CUS[0]!.id;
const off = (n: number): string => dAdd(n);
const craft = (data: Partial<EntData>): EntRepo => makeEntityRepo({ on: true, cus: S0.CUS, opps: S0.OPPS, today: TODAY, src: { name: 'test', load: () => ({ ...emptyEnt(), ...data }) } });
const QUIET = S0.OPPS.filter((o) => o.type !== 'investment');
const DD = (repo: EntRepo, extra: Partial<SrData> = {}): SrData => ({ CUS: S0.CUS, OPPS: QUIET, TXN: S0.TXN, ENT: repo, ...extra });
const R = (scope: SrScope | undefined, blocks: SrRelBlock[] = [], anyOf: SrBranch[] = [], over: Record<string, unknown> = {}) => ({ type: 'investment', miss: 'ne', g: { ...G }, tree: gp('and'), why: '', ...(scope ? { scope } : {}), ...(blocks.length ? { relationBlocks: blocks } : {}), ...(anyOf.length ? { anyOf } : {}), ...over });
const rule = (over: Record<string, unknown> = {}): SrRule => ({ ...srSeed()[0]!, id: 'SRL-P1', name: 'Scoped', status: 'active', ver: 1, w: null, recs: null, from: '', to: '', ...R(undefined), ...over, rc: undefined } as unknown as SrRule);
const goal = (o: Partial<Goal> = {}): Goal => ({ id: 'G1', cid: C1, name: 'x', kind: 'other', targetAmount: 1, targetDate: off(500), startDate: off(-500), status: 'active', fundedAmount: 0.5, ...o });
const hx = (o: Partial<HoldingX> = {}): HoldingX => ({ id: 'H1', cid: C1, productCode: 'TD', goalLink: L.id('G1'), maturityDate: off(10), maturityAmount: 0.4, instruction: 'none', assetClass: 'deposit', return30dPct: null, ...o });
const form = (scope: SrScope | undefined, anyOf: SrBranch[], blocks: SrRelBlock[] = [], tree: SrGroup = gp('and')) => ({ name: 'x', type: 'investment', obj: 'o', tree, g: { ...G }, w: null, recs: null, ...(scope ? { scope } : {}), ...(blocks.length ? { relationBlocks: blocks } : {}), ...(anyOf.length ? { anyOf } : {}) } as never);
const err = (scope: SrScope | undefined, anyOf: SrBranch[], blocks: SrRelBlock[] = [], tree?: SrGroup) => srErr(form(scope, anyOf, blocks, tree), true, undefined, [], undefined, undefined);
beforeEach(() => { localStorage.clear(); });

describe('The OR across the levels (PE-14)', () => {
  // a customer condition that passes, fails, or cannot be evaluated (a derived feature with no data behind it)
  const CUST: Record<string, SrLeaf[]> = { pass: [lf('aum', 'gte', '0')], fail: [lf('aum', 'lt', '0')], na: [lf('txn_count_30d', 'gte', '0')] };
  // the holdings of the goal, one goal per state of the block: a holding that passes (0.8 B), one that fails (0.1 B), one with no maturity amount
  const BLK: Record<string, Partial<EntData>> = {
    pass: { goals: [goal()], holdings: [hx({ maturityAmount: 0.8 })] }, fail: { goals: [goal()], holdings: [hx({ maturityAmount: 0.1 })] }, na: { goals: [goal()], holdings: [hx({ maturityDate: null, maturityAmount: null })] },
  };
  const kleene = (a: string, b: string): string => (a === 'pass' || b === 'pass' ? 'pass' : a === 'na' || b === 'na' ? 'na' : 'fail');
  it('[PE-14] the truth table of the three values: one branch that holds makes it hold, all failing makes it fail, otherwise it cannot be evaluated (customer branch x block branch, 9 combinations)', () => {
    for (const c of ['pass', 'fail', 'na']) for (const b of ['pass', 'fail', 'na']) {
      const ev = srEval(R(sc('goals', lf('status', 'is', 'active')), [], [br('customer', undefined, ...CUST[c]!), br('block', 'holdings', lf('maturity_amount', 'gte', '0.5'))]) as never, DD(craft(BLK[b]!)));
      expect(ev.all.length, `${c} ${b}`).toBe(1); const want = kleene(c, b), got = ev.all[0]!.st;
      expect(got, `${c} OR ${b}`).toBe(want === 'pass' ? 'match' : want === 'fail' ? 'nomatch' : 'ne');
      if (want === 'na') expect(ev.all[0]!.why, `${c} ${b}`).toBe(c === 'na' ? 'missing' : 'none');   // the cause of the branch that could not be evaluated
    }
  });
  it('[PE-14] customer + scope + block branches mix; the OR is ANDed with the rest: a failed condition of the scope still fails it, whatever the branches', () => {
    const anyOf = [br('customer', undefined, lf('aum', 'lt', '0')), br('scope', undefined, lf('target_amount', 'gte', '2')), br('block', 'holdings', lf('maturity_amount', 'gte', '0.5'))];
    const data = { goals: [goal({ id: 'G1', targetAmount: 2 }), goal({ id: 'G2', targetAmount: 1 }), goal({ id: 'G3', targetAmount: 1, status: 'paused' })], holdings: [hx({ id: 'H2', goalLink: L.id('G2'), maturityAmount: 0.8 })] };
    const ev = srEval(R(sc('goals', lf('status', 'is', 'active')), [], anyOf) as never, DD(craft(data)));
    const at = (id: string) => ev.all.find((r) => r.ent?.id === id)!;
    expect(at('G1').st).toBe('match'); expect(at('G1').ent!.any!.passed).toEqual([anyOf[1]!.id]);   // only the branch of the scope holds
    expect(at('G2').st).toBe('match'); expect(at('G2').ent!.any!.passed).toEqual([anyOf[2]!.id]);   // only the block holds
    expect(at('G3').st).toBe('nomatch'); expect(at('G3').ent!.any).toBeUndefined();   // the scope failed (paused): the OR is not even needed
    const none = srEval(R(sc('goals', lf('status', 'is', 'active')), [], anyOf) as never, DD(craft({ goals: [goal({ targetAmount: 1 })], holdings: [] })));
    expect(none.all[0]!.st).toBe('nomatch'); expect(none.all[0]!.ent!.any!.passed).toEqual([]);   // every branch fails
  });
  it('[PE-14] the OR is ANDed with the customer conditions and the blocks; it adds no depth and one signal per instance stays', () => {
    const data = { goals: [goal({ id: 'G1' }), goal({ id: 'G2' })], holdings: [hx({ id: 'H1', goalLink: L.id('G1'), maturityDate: off(10) }), hx({ id: 'H2', goalLink: L.id('G2'), maturityDate: off(60) })] };
    const anyOf = [br('customer', undefined, lf('aum', 'lt', '0')), br('scope', undefined, lf('target_amount', 'gte', '1'))];
    const r = R(sc('goals'), [blk('holdings', lf('days_to_maturity', 'lte', '30'))], anyOf, { tree: gp('and', lf('aum', 'gte', '0')) });
    const ev = srEval(r as never, DD(craft(data))); expect(ev.all.map((x) => [x.ent!.id, x.st])).toEqual([['G1', 'match'], ['G2', 'nomatch']]);
    const only = srEval(R(sc('goals'), [], [br('customer', undefined, lf('aum', 'gte', '0')), br('customer', undefined, lf('aum', 'lt', '0'))]) as never, DD(craft(data)));
    expect(only.matched).toBe(2);   // a customer-only OR holds for all the instances of the customer
    expect(err(sc('goals'), anyOf, [], gp('and', lf('aum', 'gte', '0'))).grp).toBeUndefined();   // no change of the depth limits: the same checks as for any tree
    const deep = br('scope', undefined, lf('status', 'is', 'active')); deep.tree = gp('and', gp('and', gp('and', gp('and', lf('status', 'is', 'active'))))); expect(err(sc('goals'), [anyOf[0]!, deep]).rb![deep.id]).toBe('sr.v.sc.depth');
  });
  it('[PE-14] "missing = no match" applies to the conditions of a branch like to the others; the run makes one signal per instance whose OR holds', () => {
    const data = { goals: [goal({ id: 'G1' }), goal({ id: 'G2', targetDate: off(-1000) })] };
    const anyOf = [br('scope', undefined, lf('days_behind_schedule', 'gte', '60')), br('customer', undefined, lf('aum', 'lt', '0'))];
    const ne = srEval(R(sc('goals'), [], anyOf) as never, DD(craft(data))); expect(ne.all.map((x) => x.st)).toEqual(['nomatch', 'ne']);
    const nm = srEval(R(sc('goals'), [], anyOf, { miss: 'nm' }) as never, DD(craft(data))); expect(nm.all.map((x) => x.st)).toEqual(['nomatch', 'nomatch']);
    const o = runDaily({ rules: [rule({ ...R(sc('goals'), [], [br('scope', undefined, lf('target_amount', 'gte', '1')), br('customer', undefined, lf('aum', 'lt', '0'))]) })], d: DD(craft({ goals: [goal({ id: 'G1' }), goal({ id: 'G2' })] })), date: TODAY, signals: [] });
    expect(o.signals.map((s) => s.ent)).toEqual(['G1', 'G2']); expect(o.opportunities.length).toBe(1);
  });
});

describe('Validation of the OR (PE-15)', () => {
  const ok = [br('customer', undefined, lf('aum', 'lt', '0')), br('scope', undefined, lf('target_amount', 'gte', '1'))];
  it('[PE-15] a valid OR has no error; fewer than 2, more than 4, or no scope are refused', () => {
    const e = err(sc('goals', lf('status', 'is', 'active')), ok); expect(e.any).toBeUndefined(); expect(e.cond).toBeUndefined(); expect(e.ent).toBeUndefined(); expect(e.rb).toBeUndefined(); expect(e.grp).toBeUndefined(); expect(e.conds).toBeUndefined();
    expect(err(sc('goals', lf('status', 'is', 'active')), [ok[0]!]).any!['*']).toBe('sr.v.any.count');
    const five = Array.from({ length: 5 }, () => br('customer', undefined, lf('aum', 'lt', '0'))); expect(err(sc('goals'), five).any!['*']).toBe('sr.v.any.count'); expect(err(sc('goals'), five.slice(0, 4)).any).toBeUndefined();
    expect(err(undefined, ok).any!['*']).toBe('sr.v.any.noscope');
  });
  it('[PE-15] refused: an unknown level, an empty branch, an unknown relation, a field of another level, a wrong value', () => {
    const bad = br('nowhere', undefined, lf('aum', 'lt', '0')); expect(err(sc('goals'), [ok[0]!, bad]).any![bad.id]).toBe('sr.v.any.lv');
    const empty = br('scope', undefined); expect(err(sc('goals'), [ok[0]!, empty]).any![empty.id]).toBe('sr.v.any.empty');
    const rel = br('block', 'nothing', lf('maturity_amount', 'gte', '1')); expect(err(sc('goals'), [ok[0]!, rel]).rb![rel.id]).toBe('sr.v.sc.rel');
    const norel = br('block', undefined, lf('maturity_amount', 'gte', '1')); expect(err(sc('goals'), [ok[0]!, norel]).rb![norel.id]).toBe('sr.v.sc.rel');
    const cyc = br('block', 'goal', lf('status', 'is', 'active')); expect(err(sc('holdings'), [ok[0]!, cyc]).any).toBeUndefined();   // holding -> goal is a real relation to another kind
    const custInScope = br('scope', undefined, lf('aum', 'gte', '1')); expect(Object.values(err(sc('goals'), [ok[0]!, custInScope]).ent!)[0]).toBe('sr.v.sc.cust');
    const entInCust = br('customer', undefined, lf('days_behind_schedule', 'gte', '1')); expect(Object.values(err(sc('goals'), [ok[0]!, entInCust]).cond!)[0]).toBe('sr.v.sc.entfld');
    const wrong = br('customer', undefined, lf('aum', 'gte', 'abc')); expect(Object.values(err(sc('goals'), [ok[0]!, wrong]).cond!)[0]).toBe('sr.v.num');
    const wrongEnt = br('scope', undefined, lf('status', 'is', 'sleeping')); expect(Object.values(err(sc('goals'), [ok[0]!, wrongEnt]).ent!)[0]).toBe('sr.v.cv');
    const eg = br('customer', undefined, lf('aum', 'gte', '1')); eg.tree.kids.push(gp('and')); expect(Object.keys(err(sc('goals'), [ok[0]!, eg]).grp ?? {}).length).toBe(1);
  });
  it('[PE-15] a rule that fails the validation is "cannot be evaluated": the evaluator does not guess', () => {
    const ev = srEval(R(sc('goals'), [], [ok[0]!]) as never, DD(craft({ goals: [goal()] }))); expect(ev.matched + ev.nomatch).toBe(0); expect(ev.ne).toBe(S0.CUS.length); expect(new Set(ev.all.map((r) => r.why))).toEqual(new Set(['invalid']));
  });
});

describe('Evidence of the branches (PE-16)', () => {
  it('[PE-16] a row lists every branch with its state, the record that satisfied a block branch with its values, and which branches held', () => {
    const data = { goals: [goal()], holdings: [hx({ id: 'H1', maturityAmount: 0.8 })] };
    const anyOf = [br('customer', undefined, lf('aum', 'lt', '0')), br('block', 'holdings', lf('maturity_amount', 'gte', '0.5')), br('scope', undefined, lf('target_amount', 'gte', '1'))];
    const r = srEval(R(sc('goals'), [], anyOf) as never, DD(craft(data))).all[0]!;
    expect(r.ent!.any!.passed).toEqual([anyOf[1]!.id, anyOf[2]!.id]);
    expect(r.ent!.any!.branches).toEqual([{ id: anyOf[0]!.id, lv: 'customer', st: 'fail' }, { id: anyOf[1]!.id, lv: 'block', rel: 'holdings', st: 'pass', to: 'holdings', rid: 'H1', v: { maturity_amount: 0.8 }, na: {} }, { id: anyOf[2]!.id, lv: 'scope', st: 'pass' }]);
    const x = srEval(R(sc('goals'), [], [br('customer', undefined, lf('txn_count_30d', 'gte', '0')), br('scope', undefined, lf('target_amount', 'gte', '9'))]) as never, DD(craft(data))).all[0]!;
    expect(x.ent!.any!.branches[0]).toEqual({ id: expect.any(String), lv: 'customer', st: 'na', why: 'missing' });
  });
  it('[PE-16] the "Why?" text can use the fields of a block branch that held; the signal of the run keeps the branches with the instance', () => {
    const data = { goals: [goal()], holdings: [hx({ id: 'H1', maturityAmount: 0.8 })] };
    const why = 'Holding {holdings_maturity_amount} for goal {target_amount}';
    const anyOf = [br('customer', undefined, lf('aum', 'lt', '0')), br('block', 'holdings', lf('maturity_amount', 'gte', '0.5'))];
    const ev = srEval(R(sc('goals'), [], anyOf, { why }) as never, DD(craft(data))), r = ev.all[0]!;
    expect(srWhy({ why }, r.F, false, 'en')).toBe('Holding Rp 800,000,000 for goal Rp 1,000,000,000'); expect(srWhy({ why }, r.F, true, 'en')).toBe('Holding ••• for goal •••');
    const o = runDaily({ rules: [rule({ ...R(sc('goals'), [], anyOf, { why }) })], d: DD(craft(data)), date: TODAY, signals: [] });
    const ref = o.opportunities[0]!.src!.signals[0]!; expect(ref.ent!.any!.passed).toEqual([anyOf[1]!.id]); expect(ref.ent!.any!.branches.map((b) => b.st)).toEqual(['fail', 'pass']); expect(ref.ent!.any!.branches[1]!.rid).toBe('H1');
    expect(JSON.parse(JSON.stringify(ref.ent))).toEqual(ref.ent);
  });
});

describe('Versions and the schema (PE-17)', () => {
  const s = sc('goals', lf('status', 'is', 'active')), anyOf = [br('customer', undefined, lf('aum', 'lt', '0')), br('scope', undefined, lf('target_amount', 'gte', '1'))];
  it('[PE-17] the stored schema is 6; a rule of an older shape is migrated with the result it had; a well formed OR is kept and a malformed one is dropped', () => {
    expect(SR_SCHEMA).toBe(6);   // on purpose, RL-04 (2026-10-30): 5 -> 6
    const raw = JSON.parse(JSON.stringify(srSeed())), mig = raw.map((x: unknown) => srMig(JSON.parse(JSON.stringify(x))));
    expect(JSON.stringify(mig)).toBe(JSON.stringify(raw)); expect(JSON.stringify(mig).includes('"anyOf"')).toBe(false);
    const m = srMig(JSON.parse(JSON.stringify(rule({ ...R(s, [], anyOf) })))); expect(m.anyOf!.length).toBe(2); expect(m.anyOf![1]!.lv).toBe('scope');
    expect(srMig(JSON.parse(JSON.stringify({ ...rule(), anyOf: 'x' }))).anyOf).toBeUndefined(); expect(srMig(JSON.parse(JSON.stringify({ ...rule(), anyOf: [] }))).anyOf).toBeUndefined();
    expect(srMig(JSON.parse(JSON.stringify({ ...rule(), anyOf: [{ lv: 'scope' }] }))).anyOf).toBeUndefined();   // no tree
    const noId = JSON.parse(JSON.stringify({ ...rule(), anyOf: [{ lv: 'customer', tree: { t: 'g', op: 'and', kids: [] } }] })); expect(typeof srMig(noId).anyOf![0]!.id).toBe('string');
  });
  it('[PE-17] the OR is in the content that is saved, cloned, applied (and removed when the content has none) and compared with a readable line in both languages', () => {
    const r = rule({ ...R(s, [], anyOf) }), c = srContent(r); expect(c.anyOf).toEqual(anyOf); expect(c.anyOf).not.toBe(anyOf);
    const t: Record<string, any> = {}; srApply(t, c); expect(t.anyOf).toEqual(anyOf); srApply(t, srContent(rule())); expect(t.anyOf).toBeUndefined();
    const plain = srContent(rule({ ...R(s) })), dEn = srContentDiff(plain, c, 'en'), dId = srContentDiff(plain, c, 'id');
    expect(dEn.map((x) => x[0])).toEqual(['sr.f.any']); expect(dEn[0]![1]).toBe('—'); expect(dEn[0]![2]).toMatch(/^Customer: .* < Rp 0 OR The instance: Target amount ≥ Rp 1,000,000,000$/);
    expect(dId[0]![2]).toContain('Customer: '); expect(dId[0]![2]).toContain('Instansnya: '); expect(srContentDiff(c, c, 'en')).toEqual([]);
  });
  it('[PE-17] saving an OR into an active rule opens a working copy that keeps it and writes the event; restore brings it back or removes it', () => {
    const rules = srSeed(), cx = { rules, role: 'adm', actor: 'Fikri Ramadhan', lang: 'en', d: DD(craft({})), fx: () => false } as never;
    const S: any = srInit('SRL-001', { rules, role: 'adm', actor: 'Fikri Ramadhan', weights: { ...RXW_DEF } }); S.scope = s; S.anyOf = anyOf;
    expect(srSaveApply('save', S, cx).out.ok).toBe(true);
    const r = rules.find((x) => x.id === 'SRL-001')!; expect(r.rev!.anyOf).toEqual(anyOf); expect(r.anyOf).toBeUndefined(); expect(r.ev.map((e) => e.act)).toContain('scopechanged');
    const S2: any = srInit('SRL-001', { rules, role: 'adm', actor: 'Fikri Ramadhan', weights: { ...RXW_DEF } }); expect(S2.anyOf).toEqual(anyOf);
    const before = r.ev.filter((e) => e.act === 'scopechanged').length; expect(srSaveApply('save', S2, cx).out.ok).toBe(true); expect(r.ev.filter((e) => e.act === 'scopechanged').length).toBe(before);
    const base = srSeed(), q = base.find((x) => x.id === 'SRL-001')!, v0 = q.ver;
    q.hist.push({ v: 90, date: TODAY, by: 'a', au: 'a', act: 'publish', snap: srContent(q) as never, ap: null }, { v: 91, date: TODAY, by: 'a', au: 'a', act: 'publish', snap: srContent({ ...q, scope: s, anyOf }) as never, ap: null }); Object.assign(q, { scope: s, anyOf });
    const cy = { rules: base, role: 'adm', actor: 'Fikri Ramadhan', lang: 'en', d: DD(craft({})), fx: () => false } as never;
    const out = srRestore('SRL-001', 90, cy); expect(out.ok).toBe(true); expect(q.anyOf).toBeUndefined(); expect(q.scope).toBeUndefined(); expect(q.ver).toBe(v0 + 1); expect(out.logs[0]!.d!.map((x) => x[0])).toEqual(['sr.f.scope', 'sr.f.any']);
    expect(srRestore('SRL-001', 91, cy).ok).toBe(true); expect(q.anyOf).toEqual(anyOf);
  });
  it('[PE-17] the sources of the branches count: a customer branch that reads CRM makes the rule depend on CRM', () => {
    const b = [br('customer', undefined, lf('complaints_30d', 'gte', '1')), br('scope', undefined, lf('target_amount', 'gte', '1'))];
    const ev = srEval(R(sc('goals'), [], b) as never, DD(craft({ goals: [goal()] }), { INT: (() => { const i = JSON.parse(JSON.stringify({ v: 1, src: Object.fromEntries(['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master'].map((n) => [n, { conn: n === 'CRM' ? 'disconnected' : 'connected', last: TODAY, thr: 2 }])) })); return i; })() }));
    expect(ev.srcs!.down).toEqual(['CRM']); expect(ev.ne).toBe(S0.CUS.length);
  });
});

describe('The data of R11 (PE-18)', () => {
  const ALL = Array.from({ length: 19 }, (_, i) => ({ id: 'CUS-' + String(i + 1).padStart(4, '0') })).concat(Array.from({ length: 100 }, (_, i) => ({ id: 'CUS-' + String(i + 101).padStart(4, '0') })));
  const cus = (id: string): Customer => ({ id, name: id, seg: 'Affluent', risk: 'Moderate', aum: 3, ten: 5, rm: 'RM A', last: dAdd(-10), st: 'new', age: 40, status: 'active', since: dAdd(-900) });
  const opp = (id: string, i: number): Opportunity => ({ id: 'OPP-S' + (100 + i), cid: id, type: 'campaign', pri: 'medium', score: 5, status: 'completed', created: dAdd(-200), expiry: dAdd(-170), due: dAdd(-190), product: 'Fixed Income', a: 0, b: 0, ch: 'phone', rm: 'RM A' });
  // the cases of the spec (R11): the anchors and what each must give; the spec says the cause in words
  const WANT: Record<string, [string, 'match' | 'nomatch' | 'ne']> = {
    'HX-0201': ['M: matures in 10 days, Rp300 jt, obligations +40%', 'match'], 'HX-0202': ['N1: matures in 30 days', 'nomatch'], 'HX-0203': ['N2: only Rp100 jt', 'nomatch'], 'HX-0204': ['N3: obligations only +10%', 'nomatch'],
    'HX-0205': ['B: exactly 14 days, Rp250 jt, +30%', 'match'], 'HX-0206': ['Bx: 15 days', 'nomatch'], 'HX-0207': ['Bx2: Rp249.999.999', 'nomatch'], 'HX-0208': ['Bx3: obligations +29.9%', 'nomatch'],
    'HX-0209': ['D: the obligations history is too short', 'ne'], 'HX-0210': ['M2: the customer with two holdings, this one matches', 'match'], 'HX-0211': ['N4: the other holding of that customer matures in 30 days', 'nomatch'],
  };
  const cust = ['CUS-0141', 'CUS-0142', 'CUS-0143', 'CUS-0144', 'CUS-0145', 'CUS-0146', 'CUS-0147', 'CUS-0148', 'CUS-0149', 'CUS-0150'];
  const ft = { act: actDemo(TODAY), ent: entDemo(ALL, TODAY), today: TODAY };
  const d = (): SrData => { const cs = cust.map(cus); return { CUS: cs, OPPS: cust.map(opp), TXN: [], FT: ft, ENT: makeEntityRepo({ on: true, cus: cs, opps: [], today: TODAY, src: ftSource }) }; };
  const r11 = R(sc('holdings', lf('days_to_maturity', 'lte', '14'), lf('maturity_amount', 'gte', '0.25')), [], [], { type: 'maturity', tree: gp('and', lf('obligations_change_pct_vs_3_period_avg', 'gte', '30')) });
  it('[PE-18] R11 as a scope on the holdings with the customer condition on the obligations: match for M, M2 and B; no match for N1 to N4 and Bx to Bx3, each for its own cause; "cannot be evaluated" for D', () => {
    expect(err(r11.scope, [], [], r11.tree).scope).toBeUndefined();
    const ev = srEval(r11 as never, d()), got = Object.fromEntries(ev.all.filter((x) => x.ent).map((x) => [x.ent!.id, x.st]));
    expect(got).toEqual(Object.fromEntries(Object.entries(WANT).map(([k, v]) => [k, v[1]])));
    const at = (id: string) => ev.all.find((x) => x.ent?.id === id)!;
    expect(at('HX-0202').ent!.v['days_to_maturity']).toBe(30); expect(at('HX-0203').ent!.v['maturity_amount']).toBe(0.1);   // N1 and N2 fail on the holding ...
    expect(at('HX-0204').res!.st).toBe('fail'); expect(at('HX-0204').ent!.v).toEqual({});   // ... N3 on the customer: the customer part decides, the holding is not even read
    expect(at('HX-0205').ent!.v).toEqual({ days_to_maturity: 14, maturity_amount: 0.25 });   // the boundary matches on both
    expect(at('HX-0209').why).toBe('history'); expect(at('HX-0209').res!.st).toBe('na');   // D: not 0 %, not "no change"
    expect(at('HX-0210').st).toBe('match'); expect(at('HX-0211').st).toBe('nomatch');   // two holdings of one customer: one signal, for the one that matches
    expect(ev.matched).toBe(3); expect(ev.ent).toEqual({ kind: 'holdings', evaluated: 10, matched: 3, nomatch: 7, ne: 1 });
  });
  it('[PE-18] the run makes ONE signal for the customer with two holdings and one opportunity; the other data is what it was', () => {
    const o = runDaily({ rules: [rule({ ...r11, type: 'maturity' })], d: { ...d(), OPPS: [] }, date: TODAY, signals: [], confirm: ['SRL-P1'] });
    expect(o.signals.filter((s) => s.cid === 'CUS-0150').map((s) => s.ent)).toEqual(['HX-0210']); expect(o.signals.length).toBe(3); expect(o.opportunities.length).toBe(3);
    const seed = ftRepo(S0.CUS, S0.OPPS, undefined, TODAY).data(); expect(seed.ok && seed.v.holdings.some((h) => Number(h.id.slice(3)) >= 200)).toBe(false);   // the 19 customers of the seed get none of the R11 holdings
    expect(ftSource.load(S0.CUS, TODAY)).toEqual(entDemo(S0.CUS, TODAY)); expect(ftSource.load(ALL, TODAY).holdings.length).toBe(entDemo(ALL, TODAY).holdings.length + 11);
    expect(ftSource.load([{ id: 'CUS-0141' }], TODAY).holdings.map((h) => h.id)).toEqual(['HX-0201']);
  });
});

// Rule guards: data that is not available is never zero / false / "did not happen", and an unknown operator is "cannot be evaluated" (ids: docs/design-system/rules-register.md, section DQ, P6a).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nk, noNum, oReason, oTitle, pp } from '../../../src/domain/data/format';
import { createSeed } from '../../../src/domain/data/seed';
import { fill } from '../../../src/i18n/fill';
import { translate } from '../../../src/i18n';
import { dAdd } from '../../../src/domain/data/dates';
import type { Customer, Opportunity, Transaction } from '../../../src/domain/data/types';
import { intDefault } from '../../../src/domain/integration/status';
import { SR_PRESETS, runDaily, srErr, srEval, srLeaf, srNode, srSeed, type SrGroup, type SrLeaf, type SrRule } from '../../../src/domain/rules';

let U = 0;
const lf = (f: string, op: string, v: string, v2 = ''): SrLeaf => ({ t: 'c', id: 'c' + ++U, f, op, v, v2 });
const gp = (op: 'and' | 'or', ...kids: (SrLeaf | SrGroup)[]): SrGroup => ({ t: 'g', id: 'g' + ++U, op, kids });
const G = { cool: 30, stale: 2, cap: 10 };
const cus = (i: number, rm = 'RM A'): Customer => ({ id: 'CUS-D' + (100 + i), name: 'D' + i, seg: 'Affluent', risk: 'Moderate', aum: 3, ten: 5, rm, last: dAdd(-10), st: 'new', age: 40, status: 'active', since: dAdd(-900) });
const opp = (i: number, type: string, b = 0): Opportunity => ({ id: 'OPP-D' + (100 + i), cid: 'CUS-D' + (100 + i), type: type as never, pri: 'medium', score: 5, status: 'completed', created: dAdd(-200), expiry: dAdd(-170), due: dAdd(-190), product: 'Fixed Income', a: 0, b, ch: 'phone', rm: 'RM A' });
const trx = (i: number, type: string, ago: number): Transaction => ({ id: 'TRX-D' + i + type + ago, cid: 'CUS-D' + (100 + i), type, product: 'Cash', amt: 0.2, date: dAdd(-ago), cur: 'IDR', cat: 'cat.cash', st: 'settled' });
const R = (tree: SrGroup, type = 'maturity', over: Record<string, unknown> = {}) => ({ type, miss: 'ne', g: { ...G }, tree, ...over });

describe('Rule data availability (P6a)', () => {
  it('[DQ-01] data that is not available is never zero, false or "did not happen": a state field with no value is "cannot be evaluated"; a real zero is a value', () => {
    expect(srLeaf(lf('aum', 'lte', '100'), { aum: null }, null)).toMatchObject({ st: 'na', why: 'missing' });   // not 0, which would pass "<= 100"
    expect(srLeaf(lf('aum', 'lte', '100'), { aum: 0 }, null).st).toBe('pass');   // a real zero is evaluated
    // history: no transaction at all is "cannot be evaluated"; a transaction today is 0 days and passes "<= 0"
    const d = (txn: Transaction[]) => ({ CUS: [cus(0)], OPPS: [opp(0, 'campaign')], TXN: txn }), tree = gp('and', lf('days_since_txn', 'lte', '0'));
    const none = srEval(R(tree, 'inactivity') as never, d([])), today = srEval(R(tree, 'inactivity') as never, d([trx(0, 'cash_in', 0)]));
    expect([none.ne, none.matched, none.all[0]!.why]).toEqual([1, 0, 'missing']);
    expect([today.ne, today.matched]).toEqual([0, 1]);
  });
  it('[DQ-01] a field blanked by the data preset and every field of a source that is down are "cannot be evaluated", also an event field', () => {
    const D = createSeed(), tree = gp('and', lf('maturity_days', 'btw', '0', '30')), d = { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN };
    const live = srEval(R(tree) as never, d), miss = srEval(R(tree) as never, d, { preset: 'missing' });
    expect(live.matched).toBeGreaterThan(0); expect(live.ne).toBe(0);
    expect([miss.matched, miss.ne]).toEqual([0, D.CUS.length]);   // the event field is blanked: not "no maturity", not evaluated
    const I = intDefault(); I.src['WMS'] = { ...(I.src['WMS'] as object), conn: 'disconnected', last: null } as never;
    const down = srEval(R(tree) as never, { ...d, INT: I });
    expect([down.matched, down.nomatch, down.ne, down.srcs?.down]).toEqual([0, 0, D.CUS.length, ['WMS']]);
  });
  it('[DQ-01] an event field of an available source with no event is still "did not happen" (the source is known)', () => {
    const d = { CUS: [cus(0)], OPPS: [opp(0, 'campaign')], TXN: [] }, ev = srEval(R(gp('and', lf('maturity_days', 'btw', '0', '30'))) as never, d);
    expect([ev.nomatch, ev.ne]).toEqual([1, 0]);
  });

  it('[DQ-02] AND / OR keep the three-valued logic; the option "missing = no match" keeps its meaning', () => {
    const F = { aum: 5, tenure_years: null }, P = lf('aum', 'gte', '1'), X = lf('aum', 'gte', '9'), N = lf('tenure_years', 'gte', '1');
    const st = (g: SrGroup, miss = 'ne') => srNode(g, F, miss, null).st;
    expect([st(gp('and', X, N)), st(gp('and', P, N)), st(gp('or', P, N)), st(gp('or', X, N)), st(gp('and', P, P)), st(gp('or', X, X))]).toEqual(['fail', 'na', 'pass', 'na', 'pass', 'fail']);
    expect([st(gp('and', P, N), 'nm'), st(gp('or', X, N), 'nm')]).toEqual(['fail', 'fail']);
    const d = { CUS: [cus(0)], OPPS: [opp(0, 'campaign')], TXN: [] };
    const r = (g: SrGroup) => srEval(R(g, 'inactivity') as never, d).all[0]!.st;
    expect([r(gp('and', lf('days_since_txn', 'gte', '1'), lf('aum', 'gt', '1'))), r(gp('and', lf('days_since_txn', 'gte', '1'), lf('aum', 'gt', '99'))), r(gp('or', lf('days_since_txn', 'gte', '1'), lf('aum', 'gt', '1')))]).toEqual(['ne', 'nomatch', 'match']);
  });

  it('[DQ-03] an operator the type does not have is "cannot be evaluated" with the cause `op`, never "=" or "is not", in every field type, also with the option "missing = no match"', () => {
    const F = { aum: 5, risk: 'Moderate', kyc_expired: false, kyc_valid_until: '2027-01-01' };
    const bad = (f: string, op: string, v: string) => srLeaf(lf(f, op, v), F, null);
    expect(bad('aum', 'not', '5')).toMatchObject({ st: 'na', why: 'op' });   // was "=": it passed
    expect(bad('aum', 'in', '5')).toMatchObject({ st: 'na', why: 'op' });
    expect(bad('risk', 'gt', 'Moderate')).toMatchObject({ st: 'na', why: 'op' });   // was "is not"
    expect(bad('kyc_expired', 'isnot', 'false')).toMatchObject({ st: 'na', why: 'op' });   // a bool ignored its operator
    expect(bad('kyc_valid_until', 'eq', '2027-01-01')).toMatchObject({ st: 'na', why: 'op' });   // a date fell through to "between"
    expect(srLeaf(lf('aum', 'zzz', '5'), { aum: null }, null)).toMatchObject({ st: 'na', why: 'op' });   // the operator is checked before the value
    expect(srNode(gp('and', lf('aum', 'zzz', '5')), F, 'nm', null).st).toBe('na');   // not turned into "no match" by the option for missing data
    // valid operators are untouched
    expect([bad('aum', 'eq', '5').st, bad('risk', 'isnot', 'Aggressive').st, bad('kyc_expired', 'is', 'false').st, bad('kyc_valid_until', 'gte', '2026-01-01').st]).toEqual(['pass', 'pass', 'pass', 'pass']);
  });
  it('[DQ-03] in the evaluator a customer that depends on the broken condition is not evaluated and counted apart; a failed condition or a passed OR branch still decides', () => {
    const d = { CUS: [cus(0), cus(1)], OPPS: [opp(0, 'campaign'), opp(1, 'campaign')], TXN: [] }, run = (g: SrGroup, miss = 'ne') => srEval(R(g, 'inactivity', { miss }) as never, d);
    const only = run(gp('and', lf('aum', 'zzz', '3')));
    expect([only.matched, only.nomatch, only.ne, only.neOp, only.neMiss, only.all[0]!.why]).toEqual([0, 0, 2, 2, 0, 'op']);
    expect(run(gp('and', lf('aum', 'zzz', '3')), 'nm').neOp).toBe(2);
    const failed = run(gp('and', lf('aum', 'zzz', '3'), lf('aum', 'gt', '99')));
    expect([failed.nomatch, failed.ne, failed.neOp]).toEqual([2, 0, undefined]);
    const passed = run(gp('or', lf('aum', 'zzz', '3'), lf('aum', 'gt', '1')));
    expect([passed.matched, passed.ne, passed.neOp]).toEqual([2, 0, undefined]);
    const both = run(gp('and', lf('aum', 'zzz', '3'), lf('days_since_txn', 'gte', '1')));
    expect([both.ne, both.neOp, both.neMiss]).toEqual([2, 2, 0]);   // the rule is broken whatever the data
  });
  it('[DQ-03] repeatable and without mutation of the input', () => {
    const D = createSeed(), d = { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }, before = JSON.stringify(d), tree = gp('and', lf('aum', 'zzz', '3'));
    const a = srEval(R(tree) as never, d), b = srEval(R(tree) as never, d);
    expect({ ...a, ms: 0 }).toEqual({ ...b, ms: 0 }); expect(JSON.stringify(d)).toBe(before);
  });

  const rule = (id: string, tree: SrGroup, type = 'maturity'): SrRule => ({ id, name: id, type, kind: 'signal', status: 'active', ver: 1, owner: 'x', ownerRole: 'adm', created: dAdd(-40), updated: dAdd(-7), tree, sev: 'high', why: '', from: '', to: '', g: { ...G }, w: null, recs: null, miss: 'ne', obj: 'o', tags: [], review: '', note: '', rej: '', hist: [], ev: [], rev: null, conds: [], mode: 'all' }) as unknown as SrRule;
  it('[DQ-04] the daily run records an unknown operator per rule, makes no signal for it, does not stop, and the other rules run as before; no `badOp` anywhere without one', () => {
    const D = createSeed(), d = { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }, good = rule('SRL-G', gp('and', lf('maturity_days', 'btw', '0', '30'))), broken = rule('SRL-B', gp('and', lf('aum', 'zzz', '3')), 'retention');
    const base = runDaily({ rules: [good], d, date: '2026-10-03', signals: [] }), both = runDaily({ rules: [good, broken], d, date: '2026-10-03', signals: [] });
    expect(base.signals.length).toBeGreaterThan(0); expect(JSON.stringify(base)).not.toContain('badOp');
    expect(both.signals.filter((s) => s.rule === 'SRL-G')).toEqual(base.signals); expect(both.signals.some((s) => s.rule === 'SRL-B')).toBe(false);
    expect(both.notEvaluable).toEqual([{ rule: 'SRL-B', ver: 1, stale: 0, missing: 0, badOp: D.CUS.length }]);
    expect(both.runSummary.rules.find((r) => r.rule === 'SRL-B')).toMatchObject({ evaluated: 0, hits: 0, created: 0, stale: 0, missing: 0, badOp: D.CUS.length });
    expect(both.runSummary.totals.notEvaluable).toBe(D.CUS.length);
    expect(runDaily({ rules: [good, broken], d, date: '2026-10-03', signals: [] })).toEqual(both);   // repeatable
  });

  it('[DQ-06] the editor validation still refuses an unknown operator in every field type', () => {
    const e = (f: string, op: string, v: string) => srErr({ name: 'x', type: 'investment', obj: 'o', tree: gp('and', lf(f, op, v)), g: { ...G }, w: null, recs: null } as never, true, undefined, [], undefined, undefined).cond;
    [['aum', 'zzz', '3'], ['risk', 'gt', 'Moderate'], ['kyc_expired', 'isnot', 'false'], ['kyc_valid_until', 'eq', '2027-01-01']].forEach(([f, op, v]) => expect(Object.values(e(f!, op!, v!) ?? {}), f).toEqual([f === 'kyc_valid_until' ? 'sr.v.cv' : 'sr.v.cv']));
  });

  it('[DQ-07] the initial state is identical to the recorded result of before P6a: 10 seed rules x 60 customers x 3 presets x 3 source states, and 9 daily runs', () => {
    const D = createSeed(), rules = srSeed(), out: Record<string, unknown> = {}, before = JSON.parse(readFileSync('tests/fixtures/dq/seed-eval-before.json', 'utf8')) as Record<string, unknown>;
    for (const withInt of ['noint', 'int', 'intdown']) {
      const I = intDefault(); if (withInt === 'intdown') I.src['CRM'] = { ...(I.src['CRM'] as object), conn: 'disconnected', last: null } as never;
      const d = withInt === 'noint' ? { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN } : { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN, INT: I };
      for (const pre of SR_PRESETS) for (const r of rules) {
        const ev = srEval(r, d, { preset: pre });
        out[`${withInt}|${pre}|${r.id}`] = { m: ev.matched, n: ev.nomatch, ne: ev.ne, st: ev.neStale, mi: ev.neMiss, flood: ev.flood, srcs: ev.srcs ?? null, rows: ev.all.map((x) => [x.c.id, x.st, x.why, x.ex?.id ?? null, !!x.cool, !!x.def, x.age]) };
      }
      for (const pre of SR_PRESETS) {
        const live = rules.map((r) => ({ ...r, status: r.status === 'active' || r.id === 'SRL-009' ? 'active' : r.status }));
        const o = runDaily({ rules: live as never, d, date: '2026-10-03', signals: [], preset: pre });
        out[`${withInt}|run|${pre}`] = JSON.parse(JSON.stringify({ ...o, runSummary: o.runSummary }));
      }
    }
    expect(Object.keys(out).length).toBe(99); expect(JSON.parse(JSON.stringify(out))).toEqual(before);
  });
});

describe('Rule data availability: the opportunity of a rule without its number (P6a, DQ-08)', () => {
  const rl = (id: string, tree: SrGroup, type: string): SrRule => ({ id, name: id, type, kind: 'signal', status: 'active', ver: 1, owner: 'x', ownerRole: 'adm', created: dAdd(-40), updated: dAdd(-7), tree, sev: 'high', why: '', from: '', to: '', g: { ...G }, w: null, recs: null, miss: 'ne', obj: 'o', tags: [], review: '', note: '', rej: '', hist: [], ev: [], rev: null, conds: [], mode: 'all' }) as unknown as SrRule;
  const BAD = /\b0 (days|hari)\b|\b0%/;
  const made = (tree: SrGroup, type: string, txn: Transaction[]) => runDaily({ rules: [rl('SRL-N', tree, type)], d: { CUS: [cus(0)], OPPS: [opp(0, 'campaign')], TXN: txn }, date: dAdd(0), signals: [] }).opportunities[0]!;
  it('[DQ-08] a rule opportunity whose customer has no number of its type is marked `nn` and reads neutral in EN and ID, never "0 days" / "0 hari"; `b` keeps its type and value 0', () => {
    const o = made(gp('and', lf('aum', 'gt', '1')), 'investment', []);   // the rule holds only `aum`; the customer has no cash-in, so no idle days
    expect([o.src?.nn, o.b, typeof o.b]).toEqual([true, 0, 'number']);
    (['en', 'id'] as const).forEach((lang) => {
      expect(oReason(o, lang)).toBe(fill(translate(lang, 'rsn.investment.nn'), pp(o, lang))); expect(oReason(o, lang)).not.toMatch(BAD);
      expect(nk(o, 'ev.investment.2')).toBe('ev.investment.2.nn'); expect(nk(o, 'rx.d.investment')).toBe('rx.d.investment.nn');
    });
    const m = made(gp('and', lf('aum', 'gt', '1')), 'maturity', []);   // the same for a type with another fact
    expect([m.src?.nn, nk(m, 'ttl.maturity'), oTitle(m, 'en')]).toEqual([true, 'ttl.maturity.nn', fill(translate('en', 'ttl.maturity.nn'), pp(m, 'en'))]); expect(oTitle(m, 'id')).not.toMatch(BAD);
  });
  it('[DQ-08] with the number it reads as before: a rule that holds the fact, and a rule that does not but whose customer has it; a type without a number is never marked', () => {
    const cin = [trx(0, 'cash_in', 40)];
    const holds = made(gp('and', lf('idle_days', 'gte', '30')), 'investment', cin), has = made(gp('and', lf('aum', 'gt', '1')), 'investment', cin);
    [holds, has].forEach((o) => { expect([o.src?.nn, o.b]).toEqual([undefined, 40]); expect(nk(o, 'rsn.investment')).toBe('rsn.investment'); expect(oReason(o, 'en')).toMatch(/40/); });
    expect('nn' in (holds.src as object)).toBe(false);
    const c = made(gp('and', lf('aum', 'gt', '1')), 'campaign', []);   // a campaign has no number
    expect([c.src?.nn, nk(c, 'rsn.campaign')]).toEqual([undefined, 'rsn.campaign']);
  });
  it('[DQ-08] the initial state is untouched: no seed opportunity and no opportunity of the seed rules over the demo data is marked, and the run output has no `nn`', () => {
    const D = createSeed(), seeded = srSeed(), live = seeded.map((r) => ({ ...r, status: r.status === 'active' || r.id === 'SRL-009' ? 'active' : r.status }));
    D.OPPS.forEach((o) => { expect(o.src).toBeUndefined(); expect(noNum(o)).toBe(false); });
    // no active opportunity (so every match makes one) and every held rule confirmed: the seed rules make opportunities, all of them with their numbers
    const open = D.OPPS.map((o) => ({ ...o, status: 'completed' as const })), out = runDaily({ rules: live as never, d: { CUS: D.CUS, OPPS: open, TXN: D.TXN }, date: '2026-10-03', signals: [], confirm: live.map((r) => r.id) });
    expect(out.opportunities.length).toBeGreaterThan(0); expect(JSON.stringify(out)).not.toContain('"nn"'); out.opportunities.forEach((o) => expect(noNum(o)).toBe(false));
  });
});

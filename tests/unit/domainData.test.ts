// M6 slice 6.1: the seed records and their helpers equal the frozen prototype (baseline/golden/domain-data.json, captured by tools/m6_capture_data.py).
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/domain-data.json';
import { TEAM } from '../../src/domain/roles/roles';
import { RANK, RMS, SORD, TODAY, aStatus, agoLabel, createSeed, dAdd, dfmt, diff, dueLabel, holdings, idr, isActive, isDueNow, oReason, oTitle, oWhat, pad, txOf } from '../../src/domain/data';

const g = golden.data;
const S = createSeed();

describe('seed records equal the oracle', () => {
  it('today, RMs and team', () => { expect(TODAY).toBe(g.today); expect([...RMS]).toEqual(g.rms); expect(TEAM).toEqual(g.team); });
  it.each([['CUS', 'cus'], ['OPPS', 'opps'], ['TXN', 'txn'], ['ENG', 'eng']] as const)('%s (value for value)', (k, gk) => {
    // OS-01 (2026-12-01): the opportunities the oracle has as Assigned are In Progress in the parity data (tests/unit/setup/oracleSeed.ts)
    expect(k === 'OPPS' ? S[k].map((o) => ({ ...o })) : S[k]).toEqual(k === 'OPPS' ? (g[gk] as { status: string }[]).map((o) => (o.status === 'assigned' ? { ...o, status: 'in_progress' } : o)) : g[gk]);
  });
  // The oracle's RX engine adds `recIds` / `exp` to two completed activities and their outcomes at load (slice 6.2 reproduces that);
  // the base records must equal the oracle without those two fields.
  const strip = (rows: readonly object[]) => rows.map((r) => { const { recIds: _r, exp: _e, ...rest } = r as Record<string, unknown>; return rest; });
  it('ACTS (value for value, without the RX fields)', () => { expect(S.ACTS).toEqual(strip(g.acts)); });
  it('OUTS (value for value, without the RX fields)', () => { expect(S.OUTS).toEqual(strip(g.outs)); });
  it('the golden carries the RX fields on exactly 2 activities and 2 outcomes (what slice 6.2 must reproduce)', () => {
    expect(g.acts.filter((a) => 'recIds' in a)).toHaveLength(2); expect(g.outs.filter((o) => 'recIds' in o)).toHaveLength(2);
  });
  it('counts', () => { expect([S.CUS.length, S.OPPS.length, S.ACTS.length, S.OUTS.length, S.TXN.length, S.ENG.length]).toEqual([90, 90, 11, 3, 382, 356]); });   // 90 customers since 2.27 (the 19 of the oracle first, then 71 more; 30 of them Andi Wijaya's, owner decision 2026-11-03)
  it('createSeed is repeatable and returns independent copies (the prototype mutates its arrays)', () => {
    const a = createSeed(), b = createSeed();
    expect(a).toEqual(b);
    a.OPPS[0].status = 'completed'; a.ACTS.pop();
    expect(b.OPPS[0].status).toBe('in_progress'); expect(b.ACTS).toHaveLength(11); expect(createSeed().OPPS[0].status).toBe('in_progress');
  });
});

describe('relations', () => {
  it('every opportunity belongs to the customer at the same index and inherits its RM', () => {
    S.OPPS.forEach((o, i) => { expect(o.cid).toBe(S.CUS[i].id); expect(o.rm).toBe(S.CUS[i].rm); });
  });
  it('every activity points to an opportunity and takes its RM; every outcome to an existing activity', () => {
    S.ACTS.forEach((a) => expect(a.rm).toBe(S.OPPS[a.oi].rm));
    S.OUTS.forEach((o) => expect(S.ACTS.some((a) => a.id === o.aid)).toBe(true));
  });
});

describe('helpers equal the oracle', () => {
  it('holdings and transaction order per customer', () => {
    S.CUS.forEach((c) => {
      expect(holdings(c, S.OPPS)).toEqual((g.holdings as Record<string, unknown>)[c.id]);
      expect(txOf(S.TXN, c.id).map((x) => x.id)).toEqual((g.txIds as Record<string, unknown>)[c.id]);
    });
  });
  it('holdings of every customer add up to its AUM (rounded to cents)', () => {
    S.CUS.forEach((c) => { const sum = holdings(c, S.OPPS).reduce((n, x) => n + x[1], 0); expect(Math.abs(sum - c.aum)).toBeLessThan(0.011); });
  });
  it('isActive / aStatus / isDueNow / RANK / SORD', () => {
    expect(S.OPPS.map(isActive)).toEqual(g.derived.isActive);
    expect(S.ACTS.map(aStatus)).toEqual(g.derived.aStatus);
    expect(S.ACTS.map(isDueNow)).toEqual(g.derived.isDueNow);
    expect(RANK).toEqual(g.derived.rank); expect(SORD).toEqual({ new: 1, in_progress: 2, completed: 3, dismissed: 4, expired: 5 });   // OS-01: the prototype's order without Assigned (it was New, Assigned, In Progress, ...)
  });
  it('date helpers', () => {
    g.dates.add.forEach(([n, s]) => expect(dAdd(n as number)).toBe(s));
    g.dates.diff.forEach(([s, n]) => expect(diff(s as string)).toBe(n));
    g.dates.pad.forEach(([p, n, s]) => expect(pad(p as string, n as number)).toBe(s));
  });
});

describe.each(['en', 'id'] as const)('labels in %s equal the oracle', (lang) => {
  const L = g.labels[lang];
  it('opportunity title, reason and next action (19)', () => {
    expect(S.OPPS.map((o) => ({ title: oTitle(o, lang), reason: oReason(o, lang), what: oWhat(o, lang) }))).toEqual(L.opps);
  });
  it('idr, dfmt, dueLabel, agoLabel', () => {
    L.idr.forEach(([v, s]) => expect(idr(v as number, lang)).toBe(s));
    L.dfmt.forEach(([n, s]) => expect(dfmt(dAdd(n as number), lang)).toBe(s));
    L.due.forEach(([n, s]) => expect(dueLabel(dAdd(n as number), lang)).toBe(s));
    L.ago.forEach(([n, s]) => expect(agoLabel(dAdd(-(n as number)), lang)).toBe(s));
  });
});

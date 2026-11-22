// Rule guards: AUM and revenue of an RM on the team table of Analytics (RV-01; owner decision 2026-11-19, definitions of 2026-11-20 wait for the owner). A failing test here means a rule is broken: do not weaken it.
import { describe, expect, it } from 'vitest';
import { BANK_FEE_PCT, feePct, initialAn, perApply, rmMoney, rmRows, initialRmTable, RM_COLS, RM_HEAD, type AnState } from '../../../src/domain/analytics/anState';
import { createHomeData } from '../../../src/domain/home/data';
import type { PerfEnv } from '../../../src/domain/analytics/perf';
import { translate } from '../../../src/i18n';

const HD = createHomeData(), D = HD.seed;
const env = (role: 'adm' | 'sup' | 'rm', name = 'Fikri Ramadhan'): PerfEnv => ({ lang: 'en', role, sessName: name, flags: {}, active: new Set(), seed: D, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv: { lang: 'en', flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, perf: {} as never }, now: new Date('2026-11-20') });
const all: AnState = perApply(initialAn(), 'all');
describe('AUM and revenue of an RM [RV-01]', () => {
  it('[RV-01] the AUM of an RM is the sum of the AUM of his customers; the fee is the settled subscriptions times the fee of the family in the catalogue; the bank figure is the settled volume times the rate of the bank; through Kora and without Kora add up to 100', () => {
    const rm = 'Andi Wijaya', m = rmMoney(env('adm'), all, rm), mine = new Set(D.CUS.filter((c) => c.rm === rm).map((c) => c.id));
    expect(m.aum).toBeCloseTo(D.CUS.filter((c) => c.rm === rm).reduce((s, c) => s + c.aum, 0), 6);
    const tx = D.TXN.filter((x) => mine.has(x.cid) && x.st === 'settled'); expect(m.bank).toBeCloseTo((tx.reduce((s, x) => s + x.amt, 0) * BANK_FEE_PCT) / 100, 9);
    expect(m.est).toBeCloseTo(tx.filter((x) => x.type === 'subscription').reduce((s, x) => s + (x.amt * feePct(x.product, HD.catalog)) / 100, 0), 9); expect(m.est).toBeGreaterThan(0);
    expect(m.kora + m.other).toBe(100);
    expect(feePct('Mutual Fund', HD.catalog)).toBeCloseTo(0.5, 6); expect(feePct('Equity Fund', HD.catalog)).toBe(1); expect(feePct('Time Deposit', HD.catalog)).toBe(0);
    const none = rmMoney(env('adm'), { ...all, f: { ...all.f, from: '2030-01-01', to: '2030-01-02' } }, rm); expect(none.est).toBe(0); expect(none.bank).toBe(0); expect(none.kora + none.other).toBe(0); expect(none.aum).toBe(m.aum);   // AUM is not a period figure
  });
  it('[RV-01] the team table has the five columns for the people the role sees: an RM only his own row, a Branch Manager the team, the Administrator all', () => {
    for (const k of ['aum', 'est', 'bank', 'kora', 'other'] as const) { expect(RM_COLS).toContain(k); expect(translate('en', RM_HEAD[k])).toBeTruthy(); expect(translate('id', RM_HEAD[k])).toBeTruthy(); expect(initialRmTable().cols[k]).toBe(true); }
    const rows = (role: 'adm' | 'sup' | 'rm', n: string) => rmRows(env(role, n), all, initialRmTable());
    expect(rows('rm', 'Andi Wijaya').map((r) => r.rm)).toEqual(['Andi Wijaya']); expect(rows('adm', 'Fikri Ramadhan').length).toBeGreaterThanOrEqual(4);
    expect(rows('adm', 'Fikri Ramadhan').every((r) => typeof r.aum === 'number' && typeof r.est === 'number' && r.kora + r.other >= 0)).toBe(true);
  });
});

// STRESS TEST, 15 scenarios: CHARACTERIZATION tests. They assert what the real evaluator does TODAY (including "cannot be represented", "not evaluated", "wrong for this case"), so `npm test` stays green
// and the result is living documentation (docs/signal-rules-stress-report.md). They are NOT register rules and they do not assert business correctness the engine cannot give.
// Tag: [STRESS-SRxx-yy]. The expected result of a case comes from the truth vectors in tests/fixtures/stress/scenarios.ts (fixed before running), never from the engine.
import { describe, expect, it } from 'vitest';
import { SCENARIOS, expected } from '../../../fixtures/stress/scenarios';
import { readFileSync, writeFileSync } from 'node:fs';
import { buildTree, renderCases, runCase, verdict } from './harness';

/** The recorded verdict of every case. A change here means the engine or the demo data changed: review it, do not just update it. */
const RECORDED: Record<string, string> = {
  'SR-01': 'C1=Lulus C2=Lulus C3=Gagal C4=Gagal C5=Lulus C6=Gagal',
  'SR-02': 'C1=Terblokir C2=Terblokir C3=Terblokir C4=Terblokir C5=Terblokir C6=Terblokir C7=Terblokir',
  'SR-03': 'C1=Terblokir C2=Terblokir C3=Terblokir C4=Terblokir C5=Terblokir C6=Terblokir',
  'SR-04': 'C1=Terblokir C2=Terblokir C3=Terblokir C4=Terblokir C5=Terblokir C6=Terblokir',
  'SR-05': 'C1=Lulus C2=Gagal C3=Gagal C4=Gagal C5=Lulus C6=Gagal C7=Lulus C8=Gagal',
  'SR-06': 'C1=Lulus C2=Lulus C3=Gagal C4=Gagal C5=Lulus C6=Gagal C7=Lulus',
  'SR-07': 'C1=Terblokir C2=Terblokir C3=Terblokir C4=Terblokir C5=Terblokir C6=Terblokir',
  'SR-08': 'C1=Lulus C2=Gagal C3=Gagal C4=Gagal C5=Lulus C6=Lulus',
  'SR-09': 'C1=Terblokir C2=Terblokir C3=Terblokir C4=Terblokir C5=Terblokir C6=Terblokir C7=Terblokir',
  'SR-10': 'C1=Terblokir C2=Terblokir C3=Terblokir C4=Terblokir C5=Terblokir C6=Terblokir',
  'SR-11': 'C1=Terblokir C2=Terblokir C3=Terblokir C4=Terblokir C5=Terblokir C6=Terblokir',
  'SR-12': 'C1=Lulus C2=Lulus C3=Gagal C4=Lulus C5=Lulus C6=Gagal C7=Lulus',
  'SR-13': 'C1=Terblokir C2=Terblokir C3=Terblokir C4=Terblokir C5=Terblokir C6=Terblokir',
  'SR-14': 'C1=Terblokir C2=Terblokir C3=Terblokir C4=Terblokir C5=Terblokir C6=Terblokir C7=Terblokir',
  'SR-15': 'C1=Lulus C2=Gagal C3=Gagal C4=Gagal C5=Gagal C6=Gagal C7=Lulus C8=Lulus',
};

describe('stress scenarios: fixture hygiene', () => {
  it('[STRESS-FX-01] 15 scenarios; each has a match, two no-match with different causes, a boundary case, and a truth value for every condition in every case', () => {
    expect(SCENARIOS.map((s) => s.id)).toEqual(Array.from({ length: 15 }, (_, i) => 'SR-' + String(i + 1).padStart(2, '0')));
    SCENARIOS.forEach((s) => {
      const ks = s.cases.map((c) => c.kind);
      expect(ks, s.id).toContain('match'); expect(ks, s.id).toContain('boundary'); expect(ks.filter((k) => k === 'nomatch').length, s.id).toBeGreaterThanOrEqual(2);
      s.cases.forEach((c) => s.conds.forEach((k) => expect(c.truth[k.id], `${s.id} ${c.id} ${k.id}`).not.toBeUndefined()));
      expect(new Set(s.cases.filter((c) => c.kind === 'nomatch').map((c) => JSON.stringify(c.truth))).size, s.id + ' no-match causes differ').toBeGreaterThanOrEqual(2);
    });
  });
  it('[STRESS-FX-02] the synthetic data feeds exactly the facts each case says it feeds (the fixture is honest about what the engine sees)', () => {
    SCENARIOS.forEach((s) => s.cases.forEach((c) => { const t = runCase(s, c); if (t.rule) expect(t.featOk, `${s.id} ${c.id} facts ${JSON.stringify(t.facts)}`).not.toBe(false); }));
  });
});

describe('stress scenarios: what the real evaluator does', () => {
  SCENARIOS.forEach((s) => {
    it(`[STRESS-${s.id}-00] ${s.id}: closest rule = ${buildTree(s) ? 'pre-filter of ' + s.conds.filter((c) => c.leaf).map((c) => c.id).join('+') : 'none (no condition can be represented)'}; verdict of every case`, () => {
      expect(s.cases.map((c) => c.id + '=' + verdict(runCase(s, c))).join(' ')).toBe(RECORDED[s.id]);
    });
    s.cases.forEach((c) => {
      it(`[STRESS-${s.id}-${c.id}] ${c.kind}: ${c.label}: expected ${expected(s, c)}`, () => {
        const t = runCase(s, c);
        expect(t.exp).toBe(expected(s, c));
        if (!t.rule) { expect(t.act).toBe('blocked'); expect(t.evalError).toBe(''); return; }
        expect(['signal', 'nosignal', 'ne']).toContain(t.act); expect(t.evalError).toBe('');
        // a case the engine gets wrong is explained by a documented limit, never by an evaluator fault: a deciding condition the schema could not hold, or a partial condition whose proxy disagrees with the truth
        const proxy = t.leaves.some((l) => (l.st === 'pass') !== (l.truth === true) || (l.st === 'fail') !== (l.truth === false));
        if (!t.ok) expect(t.ignored.length > 0 || proxy, `${s.id} ${c.id} wrong without a documented cause`).toBe(true);
      });
    });
  });
  it('[STRESS-SR-SUM] 6 of 15 scenarios can be partially represented (necessary-condition pre-filter), 0 in full, 9 not at all; SR-04, SR-05 and SR-13 are marked outside the product scope; no scenario passes every case', () => {
    expect(SCENARIOS.filter((s) => buildTree(s)).map((s) => s.id)).toEqual(['SR-01', 'SR-05', 'SR-06', 'SR-08', 'SR-12', 'SR-15']);
    expect(SCENARIOS.filter((s) => s.conds.every((c) => c.repr === 'full')).length).toBe(0);
    expect(SCENARIOS.filter((s) => !buildTree(s)).length).toBe(9);
    expect(SCENARIOS.filter((s) => s.oos).map((s) => s.id)).toEqual(['SR-04', 'SR-05', 'SR-13']);
    expect(SCENARIOS.filter((s) => s.cases.every((c) => verdict(runCase(s, c)) === 'Lulus')).length).toBe(0);
  });
});

describe('stress scenarios: the appendix of the report', () => {
  it('[STRESS-FX-03] docs/signal-rules-stress-cases.md equals what the harness renders (regenerate with STRESS_WRITE=1 npx vitest run tests/unit/rules/stress)', () => {
    const md = renderCases(SCENARIOS) + '\n';
    if (process.env.STRESS_WRITE === '1') writeFileSync('docs/signal-rules-stress-cases.md', md);
    expect(readFileSync('docs/signal-rules-stress-cases.md', 'utf8')).toBe(md);
  });
});

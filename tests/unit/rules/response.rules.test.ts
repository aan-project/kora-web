// Rule guards: the response of the customer (RS-01 to RS-05, owner approval 2026-11-19 of the design docs/superpowers/specs/2026-11-19-customer-response-design.md, stage 1).
// A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OUT_PICK, OUT_WHY, OUT_WHY_FOR, initOut, outEffect, outErr, outPick, whyApplies } from '../../../src/domain/activities';
import { createSeed } from '../../../src/domain/data/seed';

const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8')) as Record<string, string>;
const id = JSON.parse(readFileSync('src/i18n/id.json', 'utf8')) as Record<string, string>;
const open = () => { const D = createSeed(), A = D.ACTS.find((x) => x.state !== 'done')!, o = D.OPPS[A.oi]!; return { D, A, o }; };

describe('Response of the customer (RS)', () => {
  it('[RS-01] the reasons are a fixed list of seven, with no sensitive reason, and they apply to four outcomes only', () => {
    expect([...OUT_WHY]).toEqual(['busy', 'no_need', 'other_provider', 'risk_concern', 'low_return', 'need_info', 'other']);
    expect([...OUT_WHY_FOR].sort()).toEqual(['follow_up', 'need_info', 'no_response', 'not_interested']);
    for (const k of OUT_WHY_FOR) expect(OUT_PICK).toContain(k);
    expect(whyApplies('follow_up')).toBe(true); expect(whyApplies('interested')).toBe(false); expect(whyApplies('agreed')).toBe(false); expect(whyApplies('')).toBe(false);
    for (const k of OUT_WHY) { expect(en['out.why.' + k]).toBeTruthy(); expect(id['out.why.' + k]).toBeTruthy(); }
  });

  it('[RS-02] the reason is optional: no error without it, and it is saved only for an outcome it applies to', () => {
    const { A, o, D } = open();
    const base = { ...initOut(A.id), outcome: 'not_interested' };
    expect(outErr(base)).toEqual({});
    const ef = outEffect({ ...base, why: 'no_need' }, A, o, D.ACTS, D.OUTS); expect(ef.out.why).toBe('no_need');
    const none = outEffect(base, A, o, D.ACTS, D.OUTS); expect(none.out.why ?? '').toBe('');
    const wrong = outEffect({ ...initOut(A.id), outcome: 'interested', why: 'no_need' }, A, o, D.ACTS, D.OUTS); expect(wrong.out.why ?? '').toBe('');
    const unknown = outEffect({ ...base, why: 'a free text' }, A, o, D.ACTS, D.OUTS); expect(unknown.out.why ?? '').toBe('');
  });

  it('[RS-02] changing to an outcome the reason does not apply to clears it; changing between two that apply keeps it', () => {
    const { A } = open();
    const a = outPick({ ...initOut(A.id), outcome: 'not_interested', why: 'busy' }, 'interested', 'Fixed Income'); expect(a.why).toBe('');
    const b = outPick({ ...initOut(A.id), outcome: 'not_interested', why: 'busy' }, 'follow_up', 'Fixed Income'); expect(b.why).toBe('busy');
  });

  it('[RS-03] the follow-up uses the time the customer asked for; without one it stays 09:00', () => {
    const { A, o, D } = open();
    const fu = '2099-01-05';
    const a = outEffect({ ...initOut(A.id), outcome: 'follow_up', nextFu: fu, fuTime: '14:30' }, A, o, D.ACTS, D.OUTS);
    expect(a.followUp!.at).toBe('14:30'); expect(a.followUp!.due).toBe(fu); expect(a.out.fuAt).toBe('14:30');
    const b = outEffect({ ...initOut(A.id), outcome: 'follow_up', nextFu: fu }, A, o, D.ACTS, D.OUTS);
    expect(b.followUp!.at).toBe('09:00'); expect(b.out.fuAt ?? '').toBe('');
    const c = outEffect({ ...initOut(A.id), outcome: 'follow_up', nextFu: fu, fuTime: '25:99' }, A, o, D.ACTS, D.OUTS); expect(c.followUp!.at).toBe('09:00');
  });

  it('[RS-04] nothing that existed changes: the six outcomes, the status rules and an outcome without a reason are as before', () => {
    expect([...OUT_PICK]).toEqual(['interested', 'not_interested', 'need_info', 'no_response', 'agreed', 'follow_up']);
    const { A, o, D } = open();
    expect(outEffect({ ...initOut(A.id), outcome: 'not_interested' }, A, o, D.ACTS, D.OUTS).status).toBe('dismissed');
    expect(outEffect({ ...initOut(A.id), outcome: 'follow_up', nextFu: '2099-01-05' }, A, o, D.ACTS, D.OUTS).followUp).not.toBeNull();
    expect(outEffect({ ...initOut(A.id), outcome: 'interested' }, A, o, D.ACTS, D.OUTS).followUp).toBeNull();
    expect(D.OUTS.every((x) => x.why === undefined && x.fuAt === undefined)).toBe(true);
  });

  it('[RS-05] the text of the feature exists in English and Indonesian, with the same keys', () => {
    for (const k of ['out.why', 'out.fuTime', 'hint.why', 'hint.fuTime']) { expect(en[k], k).toBeTruthy(); expect(id[k], k).toBeTruthy(); }
  });
});

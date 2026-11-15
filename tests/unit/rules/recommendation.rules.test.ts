// Rule guards: the recommendation candidates of a Signal rule (RC-01 to RC-08; owner decision 2026-10-27, P3). Browser checks: tests/e2e/rules/recommendation.spec.ts. A failing test is a broken rule: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data';
import { takeFromSel, takeTalk } from '../../../src/domain/opportunities/take.ts';
import { rxSnap } from '../../../src/domain/rx/seed.ts';
import { translate } from '../../../src/i18n';
import type { Opportunity } from '../../../src/domain/data/types.ts';
import { createHomeData } from '../../../src/domain/home/data.ts';
import {
  RC_MAX, rcAmountWarn, clearRunState, emptyRunState, rcAmount, rcBases, rcBuild, rcClean, rcErrors, rcExamples, rcFindings, rcFromSource, rcLive, rcMerge, rcSummary, runDaily, runToday, srApply, srContent, srContentDiff, srErr, srForm,
  srMig, srSeed, type RcBlock, type RcItem, type SrRule,
} from '../../../src/domain/rules';
import { createCatalog } from '../../../src/domain/rx/catalog.ts';
import { rxCands, rxCtx, rxFor, type RxEnv } from '../../../src/domain/rx/engine.ts';
import { BASE_TODAY, setToday } from '../../../src/domain/time.ts';

afterEach(() => { setToday(BASE_TODAY); clearRunState(); });
const item = (over: Partial<RcItem> = {}): RcItem => ({ id: 'RC1', ref: { kind: 'product', code: 'TD-01M' }, ch: ['phone'], amt: { basis: 'idle', pct: 50 }, tp: '', ...over });
const block = (...items: RcItem[]): RcBlock => ({ items });
const D = createSeed(), hd = createHomeData();
const env = (flags: RxEnv['flags'] = {}, catalog = hd.catalog): RxEnv => ({ lang: 'en', flags, weights: hd.weights, rules: hd.rules, catalog, customers: D.CUS, opps: D.OPPS });
const org = (rule = 'SRL-001', sev: 'high' | 'medium' | 'low' = 'high') => ({ rule, ver: 1, name: rule, sev });
const x = (o: Opportunity) => rxCtx(o, env());
const inv = D.OPPS.find((o) => o.type === 'investment') as Opportunity;
/** a live rule of the investment type with the block, run on the demo data */
function runWith(rc: RcBlock | undefined, catalog = createCatalog()) {
  const rules = srSeed().map((r) => ({ ...r, status: 'active', from: '', to: '', ...(r.id === 'SRL-010' && rc ? { rc } : {}) })) as SrRule[];
  return { rules, out: runDaily({ rules, d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }, date: BASE_TODAY, signals: [], catalog, confirm: rules.map((r) => r.id) }) };
}

describe('recommendation candidates: the block and the amount presets', () => {
  it('[RC-01] a block has 1 to 5 ordered candidates; each has a product or a category, ordered channels from the allowed ones, an amount preset with min and max, and optional talking points', () => {
    expect(RC_MAX).toBe(5);
    expect(rcErrors(block(item()), createCatalog())).toEqual([]);
    expect(rcErrors(block(), createCatalog()).map((e) => e.code)).toEqual(['empty']);
    const six = block(...['TD-01M', 'TD-03M', 'RDPU-D01', 'RDPT-D02', 'RDC-D03', 'RDS-D04'].map((code, i) => item({ id: 'RC' + (i + 1), ref: { kind: 'product', code } })));
    expect(rcErrors(six, createCatalog()).map((e) => e.code)).toEqual(['max']);
    expect(rcErrors(block(item({ ref: { kind: 'cat', cat: 'mm' }, ch: ['email', 'phone', 'meeting', 'whatsapp'], tp: 'Why this?' })), createCatalog())).toEqual([]);
    expect(rcClean({ items: [{ ...item(), junk: 1 }] })).toEqual(block(item()));
  });
  it('[RC-01] every amount preset: percent of idle cash, of the last cash inflow, of the maturing amount, and a fixed amount, each clamped by min and max and floored to Rp0.1B', () => {
    const B = { idle: 10, inflow: 4, maturity: 6 };
    expect(rcAmount({ basis: 'idle', pct: 33 }, B, null)).toBe(3.3);
    expect(rcAmount({ basis: 'inflow', pct: 50 }, B, null)).toBe(2);
    expect(rcAmount({ basis: 'maturity', pct: 100 }, B, null)).toBe(6);
    expect(rcAmount({ basis: 'fixed', fixed: 1.25 }, B, null)).toBe(1.2);
    expect(rcAmount({ basis: 'idle', pct: 10, min: 2 }, B, null)).toBe(2);                 // below min: min
    expect(rcAmount({ basis: 'idle', pct: 90, max: 3 }, B, null)).toBe(3);                 // above max: max
    expect(rcAmount({ basis: 'maturity', pct: 50 }, { ...B, maturity: 0 }, null)).toBeNull();   // nothing to take a percent of
    const bond = createCatalog().find((p) => p.code === 'SBR-D25')!;
    expect(rcAmount({ basis: 'idle', pct: 100 }, { ...B, idle: 50 }, bond)).toBe(5);       // the product limit still applies
  });
  it('[RC-01] a product candidate takes the action of its category; an insurance or credit product has no amount; a category expands to its available products only', () => {
    const cat = createCatalog(), o = inv;
    const c = rcBuild([item({ ref: { kind: 'product', code: 'INS-D01' } }), item({ id: 'RC2', ref: { kind: 'product', code: 'SBR-D25' } }), item({ id: 'RC3', ref: { kind: 'cat', cat: 'dep' } })], org(), x(o), cat).cands;
    expect(c.map((z) => [z.key, z.p?.code, z.act])).toEqual([['RC1', 'INS-D01', 'offer0'], ['RC2', 'SBR-D25', 'buy'], ['RC3.TD-01M', 'TD-01M', 'offer'], ['RC3.TD-03M', 'TD-03M', 'offer']]);
    expect(c[0]!.amt).toBeNull();
    cat.find((p) => p.code === 'TD-03M')!.avail = false;
    expect(rcBuild([item({ ref: { kind: 'cat', cat: 'dep' } })], org(), x(o), cat).cands.map((z) => z.p?.code)).toEqual(['TD-01M']);
  });
});

describe('recommendation candidates: eligibility and the old behaviour', () => {
  it('[RC-02] eligibility is not bypassed: a candidate from a rule goes through rxEval and the failing ones are Excluded with their reasons', () => {
    const o = inv, R = rcExamples([item({ ref: { kind: 'product', code: 'RDS-D04' } }), item({ id: 'RC2', ref: { kind: 'product', code: 'TD-01M' } })], org(), o, env({ riskexp: true }));
    expect(R.top.length + R.excluded.length).toBe(2);
    const ex = R.excluded.find((r) => r.p?.code === 'RDS-D04');
    expect(ex).toBeDefined(); expect(ex!.chk.some((c) => c.st === 'fail')).toBe(true); expect(ex!.elig).toBe(false);
    expect(R.top.every((r) => r.elig)).toBe(true);
  });
  it('[RC-03] a rule without the block changes nothing: no seed rule has one and no seed opportunity gets rule candidates; the candidates are the built-in ones', () => {
    srSeed().forEach((r) => { expect('rc' in r).toBe(false); expect('rc' in srContent(r)).toBe(false); });
    for (const o of D.OPPS) {
      const R = rxFor(o, env()), base = rxCands(rxCtx(o, env()), env());
      expect(R.x.rcCands ?? null).toBeNull();
      expect(R.all.every((r) => !r.rc)).toBe(true);
      const keys = R.all.map((r) => r.key), allowed = R.x.srKeys ? base.filter((c) => (R.x.srKeys as string[]).includes(c.key)).map((c) => c.key) : base.map((c) => c.key);
      expect(keys).toEqual(allowed);
    }
  });
  it('[RC-03] a run opportunity of a rule without the block has no candidate snapshot and ranks exactly as before', () => {
    const { out } = runWith(undefined);
    expect(out.opportunities.length).toBeGreaterThan(0);
    out.opportunities.forEach((o) => { o.src!.signals.forEach((s) => expect('rc' in s).toBe(false)); expect(rcFromSource(x(o), createCatalog())).toBeNull(); });
    expect(out.rcSkipped).toEqual([]);
  });
});

describe('recommendation candidates: merge across rules', () => {
  it('[RC-04] union, one per product, the higher severity decides the amount, ties go to the lower rule id, and the origin rule is kept for the reason', () => {
    const cat = createCatalog(), o = inv;
    const a = rcBuild([item({ amt: { basis: 'idle', pct: 20 } }), item({ id: 'RC2', ref: { kind: 'product', code: 'RDPU-D01' }, amt: { basis: 'idle', pct: 10 } })], org('SRL-002', 'medium'), x(o), cat).cands;
    const b = rcBuild([item({ amt: { basis: 'idle', pct: 60 } })], org('SRL-001', 'high'), x(o), cat).cands;
    const m = rcMerge([a, b]);
    expect(m.map((z) => z.p?.code)).toEqual(['TD-01M', 'RDPU-D01']);                                     // union, deduped, first-seen order
    expect(m[0]!.rc!.rule).toBe('SRL-001'); expect(m[0]!.amt).toBe(rcAmount({ basis: 'idle', pct: 60 }, rcBases(x(o)), null));
    const c = rcBuild([item({ amt: { basis: 'idle', pct: 30 } })], org('SRL-009', 'high'), x(o), cat).cands, d = rcBuild([item({ amt: { basis: 'idle', pct: 40 } })], org('SRL-003', 'high'), x(o), cat).cands;
    expect(rcMerge([c, d])[0]!.rc!.rule).toBe('SRL-003');
    expect(rcMerge([a, b])[1]!.rc!.rule).toBe('SRL-002');
  });
  it('[RC-04] two signals of one run opportunity merge their snapshots', () => {
    const o: Opportunity = { ...inv, src: { run: 'RUN-x', date: BASE_TODAY, F: {}, signals: [
      { id: 'S1', rule: 'SRL-002', ver: 1, sev: 'medium', name: 'B', why: '', rc: [item({ amt: null })] }, { id: 'S2', rule: 'SRL-001', ver: 1, sev: 'high', name: 'A', why: '', rc: [item({ amt: null }), item({ id: 'RC2', ref: { kind: 'product', code: 'RDPU-D01' }, amt: null })] },
    ] } };
    const L = rcFromSource(x(o), createCatalog())!;
    expect(L.map((z) => [z.p?.code, z.rc!.rule])).toEqual([['TD-01M', 'SRL-001'], ['RDPU-D01', 'SRL-001']]);
    const R = rxFor(o, env()); expect(R.all.filter((r) => r.rc).length).toBe(2); expect(R.all.some((r) => !r.p)).toBe(true);   // the engagement candidate stays
  });
});

describe('recommendation candidates: validation', () => {
  const cat = () => createCatalog(), codes = (b: RcBlock, c = cat()) => rcErrors(b, c).map((e) => e.code);
  it('[RC-05] each error: product missing, product unavailable, channel missing/not allowed/duplicated, duplicate candidate, amount invalid, min above max, talking points too long, empty block', () => {
    expect(codes(block(item({ ref: { kind: 'product', code: 'NOPE' } })))).toEqual(['prodmissing']);
    const c = cat(); c.find((p) => p.code === 'TD-01M')!.avail = false;
    expect(codes(block(item()), c)).toEqual(['produnavail']);
    expect(codes(block(item({ ch: [] })))).toEqual(['chnone']);
    expect(codes(block(item({ ch: ['sms'] })))).toEqual(['chbad']);
    expect(codes(block(item({ ch: ['phone', 'phone'] })))).toEqual(['chdup']);
    expect(codes(block(item(), item({ id: 'RC2' })))).toEqual(['dup']);
    expect(codes(block(item({ amt: { basis: 'idle', pct: 0 } })))).toEqual(['amtpct']);
    expect(codes(block(item({ amt: { basis: 'idle', pct: 101 } })))).toEqual(['amtpct']);
    expect(codes(block(item({ amt: { basis: 'fixed', fixed: -1 } })))).toEqual(['amtfixed']);
    expect(codes(block(item({ amt: { basis: 'idle', pct: 10, min: 5, max: 2 } })))).toEqual(['amtrange']);
    expect(codes(block(item({ tp: 'x'.repeat(201) })))).toEqual(['tplong']);
    expect(codes(block())).toEqual(['empty']);
  });
  it('[RC-05] an error blocks submit and publish (rule errors with the block) but not a plain draft save; a rule without the block has no rc error', () => {
    const base = srForm({ ...(JSON.parse('{}') as object), id: '', status: 'draft', ver: 0, newRev: false, owner: '', ownerRole: '', ...(() => { const r = srSeed()[0] as SrRule; return { name: r.name, type: r.type, tree: r.tree, sev: r.sev, why: r.why, from: '', to: '', cool: '30', stale: '2', cap: '10', miss: 'ne', obj: '', tags: '', review: '', wOn: false, wv: {}, recAll: true, recSel: [], note: '', rej: '', hist: [] }; })() } as never);
    expect(srErr(base, true, undefined, [], undefined, createCatalog()).rc).toBeUndefined();
    const bad = { ...base, rc: block(item({ ref: { kind: 'product', code: 'NOPE' } })) };
    expect(srErr(bad, true, undefined, [], undefined, createCatalog()).rc).toEqual([{ item: 0, code: 'prodmissing', v: 'NOPE' }]);
    expect(srErr(bad, true, undefined, [], undefined, null).rc).toEqual([{ item: -1, code: 'nocat' }]);       // the catalogue cannot load: it blocks, it never passes unchecked
    expect(srErr({ ...base, rc: block(item()) }, true, undefined, [], (k) => k === 'rcnocat', createCatalog()).rc).toEqual([{ item: -1, code: 'nocat' }]);
  });
  it('[RC-06] a live rule whose product is gone is a finding on Monitoring; the run skips the candidate, does not fail, and with every candidate skipped falls back to the old behaviour', () => {
    const cat = createCatalog(); cat.find((p) => p.code === 'TD-01M')!.avail = false;
    const rule = { id: 'SRL-001', status: 'active', ver: 2, rc: block(item(), item({ id: 'RC2', ref: { kind: 'product', code: 'ZZZ' } }), item({ id: 'RC3', ref: { kind: 'product', code: 'RDPU-D01' } })) };
    expect(rcFindings([rule, { ...rule, id: 'SRL-002', status: 'paused' }], cat)).toEqual([{ rule: 'SRL-001', ver: 2, item: 'RC1', code: 'TD-01M', kind: 'unavail' }, { rule: 'SRL-001', ver: 2, item: 'RC2', code: 'ZZZ', kind: 'missing' }]);
    expect(rcLive(rule.rc.items, cat).keep.map((i) => i.id)).toEqual(['RC3']);
    const half = runWith(rule.rc, cat);
    expect(half.out.rcSkipped.map((s) => s.item).sort()).toEqual(['RC1', 'RC2']);
    const kept = half.out.opportunities.filter((o) => o.src!.signals.some((s) => s.rule === 'SRL-010'));
    expect(kept.length).toBeGreaterThan(0); kept.forEach((o) => expect(o.src!.signals.find((s) => s.rule === 'SRL-010')!.rc!.map((i) => i.id)).toEqual(['RC3']));
    const none = runWith(block(item()), cat);
    none.out.opportunities.forEach((o) => o.src!.signals.forEach((s) => expect('rc' in s).toBe(false)));
    expect(none.out.opportunities.length).toBe(runWith(undefined).out.opportunities.length);          // the run is not failed or thinned
  });
  it('[RC-06] the run is deterministic and does not change its input', () => {
    const b = block(item(), item({ id: 'RC2', ref: { kind: 'cat', cat: 'fif' } })), copy = JSON.stringify(b);
    const a1 = runWith(b).out, a2 = runWith(b).out;
    expect(JSON.stringify(a1.opportunities)).toBe(JSON.stringify(a2.opportunities)); expect(JSON.stringify(b)).toBe(copy);
    const s = runToday(emptyRunState(), { rules: runWith(b).rules, d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }, role: 'adm', actor: 'x', fx: () => false, catalog: createCatalog() });
    expect(s.ok).toBe(true);
  });
});

describe('recommendation candidates: part of the rule version', () => {
  const r0 = () => srSeed()[0] as SrRule;
  it('[RC-07] the block is in the content of a version: copied, cloned, diffed, applied and removed with it', () => {
    const a = srContent(r0()), withRc = srContent({ ...r0(), rc: block(item()) });
    expect(withRc.rc).toEqual(block(item())); expect(srContent({ ...r0(), rc: withRc.rc }).rc).not.toBe(withRc.rc);
    const D1 = srContentDiff(a, withRc, 'en'); expect(D1.map((z) => z[0])).toContain('sr.f.rc'); expect(D1.find((z) => z[0] === 'sr.f.rc')![1]).toBe('—');
    expect(srContentDiff(a, a, 'en').map((z) => z[0])).not.toContain('sr.f.rc');
    const tgt: Record<string, unknown> = { ...r0(), rc: block(item()) }; srApply(tgt, a); expect('rc' in tgt).toBe(false);
    srApply(tgt, withRc); expect(tgt.rc).toEqual(block(item()));
    expect(rcSummary(block(item({ ch: ['phone', 'email'], amt: { basis: 'idle', pct: 30, min: 1, max: 2 } })), (rf) => (rf.kind === 'product' ? rf.code : rf.cat))).toBe('TD-01M [phone>email; 30% idle min 1 max 2]');
  });
  it('[RC-07] stored rules migrate: an old rule stays valid without the block; a valid block is kept; an invalid block is dropped on load', () => {
    const old = JSON.parse(JSON.stringify(r0())) as Record<string, unknown>;
    expect('rc' in srMig(JSON.parse(JSON.stringify(old)))).toBe(false);
    expect(srMig({ ...JSON.parse(JSON.stringify(old)), rc: block(item()) }).rc).toEqual(block(item()));
    expect('rc' in srMig({ ...JSON.parse(JSON.stringify(old)), rc: { items: 'x' } })).toBe(false);
    expect('rc' in srMig({ ...JSON.parse(JSON.stringify(old)), rc: block(item({ ch: ['sms'] })) })).toBe(false);
    const hist = srMig({ ...JSON.parse(JSON.stringify(old)), hist: [{ v: 1, date: BASE_TODAY, by: 'x', au: 'x', act: 'publish', snap: { ...srContent(r0()), rc: { items: 1 } }, ap: null }] });
    expect('rc' in (hist.hist[0] as { snap: object }).snap).toBe(false);
  });
});

describe('recommendation candidates: examples for the result drawer', () => {
  it('[RC-08] examples come from the same function as the run: top 1 to 3 eligible, then Excluded with reasons; the example equals the run candidate for the same customer', () => {
    const b = block(item(), item({ id: 'RC2', ref: { kind: 'product', code: 'RDPT-D02' } }), item({ id: 'RC3', ref: { kind: 'product', code: 'SBR-D25' } }), item({ id: 'RC4', ref: { kind: 'product', code: 'RDS-D04' } }));
    const R = rcExamples(b.items, org(), inv, env());
    expect(R.top.length).toBeGreaterThanOrEqual(1); expect(R.top.length).toBeLessThanOrEqual(3);
    expect(R.top.length + R.excluded.length).toBe(4);
    const o: Opportunity = { ...inv, src: { run: 'RUN-x', date: BASE_TODAY, F: {}, signals: [{ id: 'S', rule: 'SRL-001', ver: 1, sev: 'high', name: 'SRL-001', why: '', rc: b.items }] } };
    const run = rxFor(o, env()), mine = run.all.filter((r) => r.rc);
    expect(mine.map((r) => [r.key, r.amt, r.elig, r.score])).toEqual(R.top.concat(R.excluded).sort((p, q) => mine.findIndex((m) => m.key === p.key) - mine.findIndex((m) => m.key === q.key)).map((r) => [r.key, r.amt, r.elig, r.score]));
    expect(JSON.stringify(rcExamples(b.items, org(), inv, env()))).toBe(JSON.stringify(R));                  // pure
  });
});

describe('recommendation candidates: talking points in Take Action', () => {
  const t = (k: string) => translate('en', k), cat = createCatalog();
  const opp = (tp: string): Opportunity => ({ ...inv, src: { run: 'RUN-x', date: BASE_TODAY, F: { idle_days: 45 }, signals: [{ id: 'S', rule: 'SRL-001', ver: 1, sev: 'high', name: 'A', why: '', rc: [item({ tp, amt: null })] }] } });
  const form = (o: Opportunity) => { const R = rxFor(o, env()), r = R.all.find((z) => z.rc)!; return takeFromSel(o, { recIds: [r.id], snap: [rxSnap(r)], status: 'pending', by: 'x', at: '', actId: '' }, R, D.OPPS, cat, 'en', t); };
  it('[RC-12] the talking points are added after the standard note, with the {field} variables filled from the facts, cut to 300 characters', () => {
    const base = form(opp('')).notes, f = form(opp('Idle for {idle_days}.'));
    expect(f.notes).toBe(base + ' Idle for 45 days.'); expect(f.notes.length).toBeLessThanOrEqual(300);
    expect(form(opp('x'.repeat(400))).notes).toHaveLength(300);
  });
  it('[RC-12] a rule candidate without talking points, and an old recommendation, leave the note exactly as it was', () => {
    const base = translate('en', 'rx.take.notes');
    expect(form(opp('')).notes).toBe(base.replace('{id}', 'RX-0001-RC1'));
    for (const o of D.OPPS.slice(0, 6)) { const R = rxFor(o, env()), r = R.ranked[0]; if (!r) continue; expect(takeFromSel(o, { recIds: [r.id], snap: [rxSnap(r)], status: 'pending', by: 'x', at: '', actId: '' }, R, D.OPPS, cat, 'en', t).notes).toBe(base.replace('{id}', r.id)); }
  });
  it('[RC-12] text the RM already typed is never overwritten; an empty note or the standard note is filled', () => {
    expect(takeTalk('Std', 'My own text', ['Say this.'])).toBe('My own text');
    expect(takeTalk('Std', '', ['Say this.'])).toBe('Std Say this.');
    expect(takeTalk('Std', 'Std', ['Say this.'])).toBe('Std Say this.');
    expect(takeTalk('Std', 'My own text', [])).toBe('My own text'); expect(takeTalk('Std', 'Std', [])).toBe('Std');
  });
});

describe('recommendation candidates: amount preset without a fund', () => {
  const B = (inflow: number) => ({ idle: 10, inflow, maturity: 0 });
  it('[RC-13] warns only for MORE than 50% without an amount; exactly 50% does not warn', () => {
    const it0 = item({ amt: { basis: 'inflow', pct: 50 } });
    expect(rcAmountWarn([it0], [B(0), B(0), B(4), B(4)], createCatalog())).toEqual([]);                           // 2 of 4 = 50%
    const w = rcAmountWarn([it0], [B(0), B(0), B(0), B(4)], createCatalog());                                      // 3 of 4 = 75%
    expect(w).toEqual([{ item: 'RC1', index: 0, code: 'TD-01M', n: 3, of: 4, pct: 75, basis: 'inflow', alt: 'idle' }]);
  });
  it('[RC-13] no matching customer, a fixed amount, no amount preset, or a minimum that always gives an amount: no warning; the other presets are suggested, else the fixed amount', () => {
    const it0 = item({ amt: { basis: 'inflow', pct: 50 } });
    expect(rcAmountWarn([it0], [], createCatalog())).toEqual([]);
    expect(rcAmountWarn([item({ amt: { basis: 'fixed', fixed: 1 } }), item({ id: 'RC2', ref: { kind: 'product', code: 'RDPU-D01' }, amt: null })], [B(0), B(0)], createCatalog())).toEqual([]);
    expect(rcAmountWarn([item({ amt: { basis: 'inflow', pct: 50, min: 1 } })], [B(0), B(0)], createCatalog())).toEqual([]);
    expect(rcAmountWarn([it0], [{ idle: 0, inflow: 0, maturity: 0 }, { idle: 0, inflow: 0, maturity: 0 }], createCatalog())[0]!.alt).toBe('fixed');
  });
});

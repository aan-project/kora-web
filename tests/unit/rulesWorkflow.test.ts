// M12 slice 12.2: Signal-rules validation, findings, readiness, permissions and every workflow command equal the prototype's
// (baseline/golden/rules-workflow.json, tools/m12_capture_workflow.py): resulting rules, toasts, activity-log entries, error keys, hand-over (navigation / confirm).
import { describe, expect, it } from 'vitest';
import { itOracle } from './helpers/rl02';
import golden from '../../baseline/golden/rules-workflow.json';
import { createSeed } from '../../src/domain/data/seed.ts';
import { translate } from '../../src/i18n';
import { fill } from '../../src/i18n/fill.ts';
import { RXW_DEF } from '../../src/domain/rx/weights.ts';
import type { SrData, SrFx } from '../../src/domain/rules/eval.ts';
import { srInit } from '../../src/domain/rules/form.ts';
import { srSeed } from '../../src/domain/rules/seed.ts';
import { srTreeFrom, srTreeOf, srUidGet, type SrRule } from '../../src/domain/rules/model.ts';
import { srContra, srErr, srFindings, srForm, srMapBad, srReady, srSimilar, srSrcBad } from '../../src/domain/rules/validate.ts';
import * as W from '../../src/domain/rules/workflow.ts';
import type { SrCtx, SrOut } from '../../src/domain/rules/workflow.ts';

const g = golden as any;
const S0 = createSeed(), D: SrData = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const FX: Record<string, string> = { 'sr-run': 'srrun', 'sr-src': 'srsrc', 'ed-stale': 'srstale', 'ed-miss': 'srmiss', 'ed-map': 'srmap', 'ed-flood': 'srflood', 'ed-none': 'srnores', 'ed-thr': 'srbadthr', 'ed-contra': 'srcontra', 'ed-empgrp': 'srempgrp', 'ed-ovl': 'srovl', 'ed-conflict': 'srconflict', 'ed-dup': 'srdup', 'ed-resub': 'srresub', 'ed-src': 'srsrc', 'rd-rb': 'srrbfail', 'rd-run': 'srrun' };
const fxOf = (ids: string[] = []): SrFx => { const s = new Set(ids.map((i) => { const f = FX[i]; if (!f) throw new Error('unmapped scenario ' + i); return f; })); return (k) => s.has(k); };
/** The oracle has no areas on a rule (rules AR-01 to AR-06, 2026-11-20): a rule saved by an RM, a Branch Manager or Marketing now carries its area, which is left out before the comparison. */
const noAreas = (_k: string, v: unknown): unknown => v;
const json = (x: unknown) => JSON.parse(JSON.stringify(x, function (this: Record<string, unknown>, k: string, v: unknown) { return k === 'areas' && Array.isArray(v) ? undefined : noAreas(k, v); }));
const text = (t: { key: string; vars?: Record<string, string | number>; danger?: boolean }) => fill(translate('en', t.key), t.vars as any);

const ctxOf = (s: any, rules: SrRule[]): SrCtx => ({ rules, role: s.role, actor: s.sess, lang: 'en', d: D, fx: fxOf(s.fx) });
const FORMS: Record<string, [string | null, Record<string, unknown>]> = {
  'new valid': [null, { name: 'Test rule', obj: 'Find idle customers' }], 'new empty name': [null, { name: '', obj: 'x' }], 'new no objective': [null, { name: 'Test rule 2', obj: '' }],
  'new dup name': [null, { name: 'idle cash > 30 days', obj: 'x' }], 'new bad guard': [null, { name: 'G', obj: 'x', cool: '-1', stale: '0', cap: '1000' }], 'new bad weights': [null, { name: 'W', obj: 'x', wOn: true }],
  'edit draft': ['SRL-007', { obj: 'A purpose' }], 'edit active revision': ['SRL-001', { obj: 'Changed purpose', why: 'Changed {idle_days}' }], 'edit unchanged resubmit': ['SRL-008', {}], 'edit others': ['SRL-007', { obj: 'A purpose' }],
};

describe('golden provenance', () => { it('oracle, no page errors, expected sizes', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cmd.length).toBe(288); expect(g.val.length).toBe(278); expect(g.vis.length).toBe(3); }); });   // 614 and 8 until 2026-10-30: the approver commands (decide, assign), publishing with approval required and the vis entries with approval required were removed with the maker-checker (RL-02), docs/removed-checks-2026-10-30.md

/** Runs the golden case's command and returns its outcome (the editor part is returned too). */
function runCase(c: any): { rules: SrRule[]; outs: SrOut[]; S?: any; chk?: any; ap?: any } {
  const s = c.s; srSeed(); const rules = srSeed();
  (s.pre || []).forEach((p: string[]) => { (rules.find((x) => x.id === p[0]) as any)[p[1]] = p[2]; });
  const cx = ctxOf(s, rules), outs: SrOut[] = [], id = s.id;
  const pc = (o: SrOut | null, apply: () => SrOut): void => { outs.push(o || apply()); };
  switch (c.kind) {
    case 'publish': pc(W.srPublishCheck(id, !!s.conf, cx), () => W.srPublishApply(id, cx)); break;
    case 'toggle': outs.push(W.srToggle(id, cx)); break;
    case 'activate': outs.push(W.srActivate(id, cx)); break;
    case 'archive': outs.push(W.srArchive(id, cx)); break;
    case 'discard': outs.push(W.srDiscard(id, cx)); break;
    case 'withdraw': outs.push(W.srWithdraw(id, cx)); break;
    case 'restore': outs.push(W.srRestore(id, Number(/,(\d+)\)/.exec(c.call)![1]), cx)); break;
    case 'dup': for (let i = 0; i < (c.call.indexOf('x3') >= 0 || c.call.split('srDup').length > 2 ? 3 : 1); i++) outs.push(W.srDup(id, cx)); break;
    case 'save': {
      const [rid, mod] = FORMS[s.nm] as [string | null, any], S: any = srInit(rid, { rules, role: s.role, actor: s.sess, weights: { ...RXW_DEF } }); Object.assign(S, mod);
      const chk = W.srSaveCheck(s.kindsave, S, !!s.conf, cx); let ap: any;
      S.touched = true; S.full = chk.full; S.flood = chk.flood; S.err = chk.err;
      if (chk.stop) { if (chk.out) outs.push(chk.out); }
      else if (cx.fx('srconflict')) S.err = 'conflict';
      else { ap = W.srSaveApply(s.kindsave, S, cx); outs.push(ap.out); S.id = ap.id; S.status = ap.status; S.ver = ap.ver; }
      return { rules, outs, S, chk, ap };
    }
    default: throw new Error('kind ' + c.kind);
  }
  return { rules, outs };
}

describe('workflow commands equal the oracle', () => {
  g.cmd.forEach((c: any, i: number) => itOracle('rulesWorkflow', `${i} ${c.kind} ${c.call} ${c.s.role} ${JSON.stringify(c.s.fx || [])}`, () => {
    const r = runCase(c), outs = r.outs;
    expect(json(r.rules)).toEqual(c.sr);
    expect(srUidGet()).toBe(c.uid);
    // toasts (the oracle harness may add a trailing role-detected toast on a successful switch, which is not a command toast)
    const want = outs.filter((o) => o.toast).map((o) => [text(o.toast!), o.toast!.danger ? 'danger' : 'success']);
    // OQ-M12-2: the prototype's editor Publish toast shows the literal placeholder "{n}" instead of the rule name; React fills it in.
    const gt = c.toast.map((t: string[]) => [c.kind === 'save' && c.s.kindsave === 'publish' && t[0].startsWith('"{n}"') && r.ap ? t[0].replace('{n}', r.rules.find((x) => x.id === r.ap.id)!.name) : t[0], t[1]]);
    expect(gt.slice(0, want.length)).toEqual(want);
    gt.slice(want.length).forEach((t: string[]) => expect(t[0].startsWith('Signed in')).toBe(true));
    // activity log
    const logs: any[] = outs.flatMap((o): any[] => (o.denied ? [{ cat: 'deny', a: 'denied', o: null, m: { p: o.denied }, d: null, ok: false, u: c.s.sess }] : o.logs.map((l) => ({ cat: l.cat, a: l.a, o: l.o, m: l.m, d: null, ok: l.ok, u: l.who }))));
    // `d` (the change list) is the prototype's shadowed word diff over rule objects, i.e. "[object Object]" garbage (OQ-M12-1); React records the intended field diff, covered by rulesDomain.
    expect(c.log.map((l: any) => ({ ...l, d: null, o: l.o && l.o.t ? l.o : null }))).toEqual((logs as any[]).map((l) => ({ ...l, d: null, o: l.o && l.o.t ? l.o : null })));
    const last = outs[outs.length - 1];
    if (c.kind !== 'save' && last) {
      expect(c.srv.err).toBe(last.err || '');
      expect(!!c.srv.touched).toBe(!!last.touched);
      expect(c.cf).toEqual(last.ask || null);
    }
    if (c.kind === 'save') {
      const S = r.S, G = c.S;
      expect(G.err).toBe(S.err); const early = !!(r.chk.out && (r.chk.out.denied || (r.chk.out.toast && r.chk.out.toast.key === 'perm.action'))); // refused before the form is checked: nothing is marked
      expect(G.touched).toBe(!early); expect(G.full).toBe(early ? false : S.full); expect(G.flood).toBe(S.flood);
      if (r.chk.jump != null) expect(G.step).toBe(r.chk.jump);
      if (r.ap) { expect(G.id).toBe(S.id); expect(G.status).toBe(S.status); expect(G.ver).toBe(S.ver); expect(G.histN).toBe(r.ap.hist.length); }
    }
    if (last && last.nav) expect(c.hash).toBe(last.nav);
  }));
});

describe('validation, findings and readiness equal the oracle', () => {
  g.val.forEach((v: any, i: number) => it(`${i} ${v.R ? v.R.name + ' ' + v.R.tree.kids.length : v.id} ${v.fx.join('+')} full=${v.full} ${v.lang}${v.ex ? ' ex=' + v.ex : ''}`, () => {
    srSeed();
    const rules = srSeed(), fx = fxOf(v.fx);
    const R: any = v.R ? { ...v.R } : srForm(srInit(v.id, { rules, role: 'adm', actor: 'Fikri Ramadhan', weights: { ...RXW_DEF } }));
    if (v.R) R.tree = R.tree || srTreeFrom(R.conds, R.mode);
    const ex = v.ex || undefined, E = srErr(R, v.full, ex, rules, fx), F = srFindings(R, ex, null, { rules, d: D, fx, lang: v.lang }), rd = srReady(R, D, fx, v.lang);
    expect(json(E)).toEqual(v.E);
    expect(json(F.items)).toEqual(v.F.items);
    expect([F.nErr, F.nWarn, F.nInfo]).toEqual([v.F.nErr, v.F.nWarn, v.F.nInfo]);
    expect(json(F.E)).toEqual(v.F.E);
    expect({ matched: F.ev.matched, evald: F.ev.evald, pct: F.ev.pct, flood: F.ev.flood, neStale: F.ev.neStale, neMiss: F.ev.neMiss }).toEqual(v.F.ev);
    expect(json(rd)).toEqual(v.rd);
    expect(json(srContra(srTreeOf(R)))).toEqual(v.contra);
    const sim = srSimilar(R, ex, rules, fx);
    expect({ dup: sim.dup.map((x) => x.id), ovl: sim.ovl.map((x) => x.id) }).toEqual(v.sim);
    expect(srSrcBad(R, fx)).toEqual(v.srcBad); expect(srMapBad(R, fx)).toEqual(v.mapBad);
  }));
});

describe('visibility, edit rights, row menu, primary action, queue', () => {
  g.vis.forEach((v: any) => itOracle('rulesWorkflow', `${v.role}`, () => {
    const rules = srSeed(), actor = v.sess;
    expect(actor).toBe(v.actor);
    expect(rules.map((r) => W.srVisible(r, v.role, actor))).toEqual(v.vis);
    expect(rules.map((r) => W.srCanEdit(r, v.role, actor))).toEqual(v.edit);
    expect(rules.map((r) => W.srMenuItems(r, v.role, actor))).toEqual(v.menu);
    expect(rules.map((r) => (W.srPrimary(r, v.role, actor) ? 1 : 0))).toEqual(v.prim);
    expect(rules.map((r) => W.srQLabel(r))).toEqual(v.ql);
    expect(W.srCanEdit(null, v.role, actor)).toBe(v.canNew);
  }));
});

describe('execution monitor', () => {
  (['ok', 'run'] as const).forEach((k) => it('seven-day history of every rule, ' + k, () => {
    const rules = srSeed();
    const got = rules.map((r) => { const x = W.srExec(r, D, fxOf(k === 'run' ? ['sr-run'] : [])); return { id: r.id, days: x.days, last: x.last, chg: x.chg ? x.chg.date : null, safe: x.safe, ver: x.ver, matched: x.ev.matched }; });
    expect(json(got)).toEqual(g.exec[k]);
  }));
  it('stable hash', () => { expect([W.srHash('SRL-001' + '2026-10-02'), W.srHash(''), W.srHash('abc')]).toEqual(g.hash); });
});

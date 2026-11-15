// Replays one golden case of baseline/golden/form-behaviour.json through the pure form logic and returns the same shape the oracle recorded.
// Shared by tests/unit/formBehaviour.test.ts (vitest) and tools/verify_m3_forms_node.mjs (node, sandbox-runnable).
import * as F from '../../../src/domain/forms/formatters.ts';
import { CTRY } from '../../../src/design-system/components/flags.ts';

export interface GoldenCase { id: string; op: string; args: any; result: unknown }
type Strings = Record<string, string>;

const fillStr = (s: string, o: Record<string, string | number | undefined>): string =>
  s.replace(/\{(\w+)\}/g, (_m, k: string) => (k in o ? String(o[k]) : '{' + k + '}'));
const dialOf = (cc: string): string => (CTRY.find((x) => x[0] === cc) ?? CTRY[0]!)[1];

/** The oracle leaves dataset.code undefined (-> null) until otpState() first runs; React has no such state, so null is read as ''. */
export const normGolden = (r: unknown): unknown => JSON.parse(JSON.stringify(r, (k, v) => (k === 'code' && v === null ? '' : v)));

function groupedSteps(steps: { val: string; caret: number | null; blur?: boolean }[], o: { max: number; kind?: string; dial?: string }, isGroup: boolean, t: (k: string, a?: Record<string, string | number | undefined>) => string) {
  let err: string | null = null, created = false;
  return steps.map((s) => {
    const r = F.formatGrouped(s.val, s.caret, o.dial === undefined ? { max: o.max } : { max: o.max, dial: o.dial });
    if (err && F.clearsGroupedError(r.digits, o.max)) err = null;
    if (s.blur) {
      const e = F.validateGrouped(r.value, o.kind === undefined ? { max: o.max } : { max: o.max, kind: o.kind });
      if (e) { created = true; err = e.key === 'ff.digErr' ? t('ff.digErr', { n: e.n }) : t('ff.cardErr'); } else err = null;
    }
    return { v: r.value, c: r.caret, help: isGroup ? t('ff.digits', { a: r.digits.length, n: o.max }) : null, err, inv: err ? 'true' : null, errCls: !!err, desc: created ? 'g-e' : isGroup ? 'g-d' : null };
  });
}

export function replay(c: GoldenCase, EN: Strings): unknown {
  const t = (k: string, a: Record<string, string | number | undefined> = {}): string => fillStr(EN[k] ?? k, a);
  const a = c.args;
  switch (c.op) {
    case 'fmtNum': return F.fmtNum(a.v);
    case 'ffDig': return F.ffDig(a.v);
    case 'pwScore': return F.pwScore(a.v);
    case 'grp': return groupedSteps(a.steps, { max: a.max, kind: a.kind }, true, t);
    case 'phone': return groupedSteps(a.steps, { max: 13, dial: dialOf(a.cc) }, false, t);
    case 'num': return a.steps.map((s: { val: string; caret: number | null }) => { const r = F.formatMoney(s.val, s.caret); return { v: r.value, c: r.caret, help: null, err: null, inv: null, errCls: false, desc: null }; });
    case 'stepper': {
      const out = [{ v: String(a.val), dd: a.val <= a.min, id: a.val >= a.max }];
      let v = String(a.val);
      for (const d of a.clicks as (1 | -1)[]) { const r = F.stepperStep({ value: v, min: a.min, max: a.max, step: a.step, dir: d }); v = String(r.value); out.push({ v, dd: r.decDisabled, id: r.incDisabled }); }
      return out;
    }
    case 'int': return F.intField(a.val);
    case 'pw': {
      const out = (a.steps as string[]).map((v) => { const s = F.pwScore(v); return { l: String(s), t: t('ff.pw' + s) }; });
      let show = false;
      const tg = [];
      for (let i = 0; i < a.toggle; i++) { show = !show; tg.push({ type: show ? 'text' : 'password', pressed: String(show), label: t(show ? 'ff.pwHide' : 'ff.pwShow'), icon: show ? 'visibility_off' : 'visibility' }); }
      return { out, tg };
    }
    case 'otp': {
      let vals: string[] = Array(a.len).fill('');
      const out = [];
      for (const [k, i, x] of a.actions as [string, number, string][]) {
        let prevented: boolean | null = null, act = i;
        if (k === 'type') { const r = F.otpInput(vals, i, x); vals = r.values; if (r.focus != null) act = r.focus; }
        else if (k === 'key') { const r = F.otpKey(vals, i, { key: x }); vals = r.values; prevented = r.prevented; if (r.focus != null) act = r.focus; }
        else { const r = F.otpPaste(vals, i, x); vals = r.values; prevented = true; if (r.focus != null) act = r.focus; }
        const s = F.otpState(vals);
        out.push({ v: vals, act, help: s.done ? t('ff.otpOk', { n: s.n }) : t('ff.otpH', { n: s.n }), done: s.done, code: s.code, prevented });
      }
      return out;
    }
    case 'tag': {
      let list: string[] = [...a.val], input = '';
      const out = [];
      for (const [k, x] of a.actions as [string, string][]) {
        let prevented: boolean | null = null;
        if (k === 'type') input = x;
        else if (k === 'key') {
          if (F.isTagCommitKey(x)) { prevented = true; const r = F.tagAdd(list, input); list = r.list; input = r.input; }
          else { prevented = false; if (x === 'Backspace' && !input && list.length) list = F.tagRemove(list, list[list.length - 1]!); }
        } else list = F.tagRemove(list, x);
        out.push({ chips: list, val: JSON.stringify(list), input, prevented, rmv: list });
      }
      return out;
    }
    case 'file': {
      const r = F.fileCheck((a.files as [string, number][]).map(([name, size]) => ({ name, size })), a.maxMb);
      let items = r.accepted.map((x) => [x.name, x.kb + ' KB', t('ff.rm', { x: x.name })]);
      const snap = () => ({ items: items.map((x) => [...x]), err: r.bad.length ? t('ff.fdBig', { f: r.bad.join(', '), n: a.maxMb }) : '', hidden: !r.bad.length });
      const out = [snap()];
      if (a.rm != null) { items = items.filter((_, i) => i !== a.rm); out.push(snap()); }
      return out;
    }
    default: throw new Error('unknown op ' + c.op);
  }
}

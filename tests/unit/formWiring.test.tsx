// The React form components, driven with DOM events in jsdom, must end in the same state the prototype reached for the same events
// (golden: baseline/golden/form-behaviour.json and form-sugg.json, captured from the frozen oracle).
import { cleanup, fireEvent, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/form-behaviour.json';
import suggGolden from '../../baseline/golden/form-sugg.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { FileUpload, OtpInput, PasswordInput, NumberInput, TagInput } from '../../src/design-system/components/Controls';
import { GroupedNumberInput, MoneyInput } from '../../src/design-system/components/Field';
import { PhoneInput } from '../../src/design-system/components/Phone';
import { normGolden, type GoldenCase } from './helpers/formReplay';
import { fill } from '../../src/i18n/fill';
import { translate } from '../../src/i18n';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const cases = golden.cases as unknown as GoldenCase[];
const mount = (ui: ReactElement) => render(<PrefsProvider>{ui}</PrefsProvider>).container;
const q = <T extends Element = HTMLElement>(r: ParentNode, sel: string) => r.querySelector(sel) as T;
const qa = (r: ParentNode, sel: string) => Array.from(r.querySelectorAll(sel)) as HTMLElement[];
const txt = (r: ParentNode, sel: string) => { const e = r.querySelector(sel); return e ? e.textContent : null; };

/** Set a value the way a user edit does (native setter, so React notices), put the caret, fire `input`. */
function typ(el: HTMLInputElement, v: string, caret: number | null = null) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  el.focus();
  set.call(el, v);
  const p = caret == null ? v.length : caret;
  el.setSelectionRange(p, p);
  fireEvent.input(el);
}

beforeEach(() => { localStorage.clear(); localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: 'en' })); });
afterEach(cleanup);

const DRIVE: Record<string, (a: Any) => unknown> = {
  grp: (a) => grouped(<GroupedNumberInput id="g" kind={a.kind} max={a.max} />, a.steps),
  phone: (a) => grouped(<PhoneInput id="g" cc={a.cc} />, a.steps),
  num: (a) => grouped(<MoneyInput id="g" />, a.steps),
  stepper: (a) => {
    const r = mount(<NumberInput id="g" min={a.min} max={a.max} step={a.step} val={a.val} />);
    const el = q<HTMLInputElement>(r, '#g'), [dec, inc] = qa(r, '.stp button') as HTMLButtonElement[];
    const snap = () => ({ v: el.value, dd: dec!.disabled, id: inc!.disabled });
    const out = [snap()];
    for (const d of a.clicks as number[]) { fireEvent.click(d === -1 ? dec! : inc!); out.push(snap()); }
    return out;
  },
  int: (a) => { const r = mount(<NumberInput id="g" />); const el = q<HTMLInputElement>(r, '#g'); typ(el, a.val); return el.value; },
  pw: (a) => {
    const r = mount(<PasswordInput id="g" />);
    const el = q<HTMLInputElement>(r, '#g');
    const out = (a.steps as string[]).map((v) => { typ(el, v); const m = q(r, '.pwm'); return { l: m.getAttribute('data-l'), t: txt(m, '.pwt') }; });
    const b = q(r, '.ib'), tg = [];
    for (let i = 0; i < a.toggle; i++) { fireEvent.click(b); tg.push({ type: el.type, pressed: b.getAttribute('aria-pressed'), label: b.getAttribute('aria-label'), icon: b.innerHTML.match(/>([a-z_]+)</)?.[1] ?? null }); }
    return { out, tg };
  },
  otp: (a) => {
    const r = mount(<OtpInput id="g" len={a.len} />);
    const ins = qa(r, '.otpd') as HTMLInputElement[], f = q(r, '.fotp');
    return (a.actions as [string, number, string][]).map(([k, i, x]) => {
      const el = ins[i]!;
      let prevented: boolean | null = null;
      el.focus();
      if (k === 'type') typ(el, x);
      else if (k === 'key') prevented = !fireEvent.keyDown(el, { key: x });
      else prevented = !fireEvent.paste(el, { clipboardData: { getData: () => x } });
      const done = f.classList.contains('done');
      return { v: ins.map((c) => c.value), act: ins.indexOf(document.activeElement as HTMLInputElement), help: txt(r, '.fhelp'), done, code: done ? ins.map((c) => c.value).join('') : '', prevented };
    });
  },
  tag: (a) => {
    const r = mount(<TagInput id="g" val={a.val} />);
    const inp = q<HTMLInputElement>(r, '#g'), f = q(r, '.ftag');
    return (a.actions as [string, string][]).map(([k, x]) => {
      let prevented: boolean | null = null;
      inp.focus();
      if (k === 'type') inp.value = x;
      else if (k === 'key') prevented = !fireEvent.keyDown(inp, { key: x });
      else fireEvent.click(q(qa(r, '.chp-r').find((c) => c.firstChild!.textContent === x)!, 'button'));
      return { chips: qa(r, '.chp-r').map((c) => c.firstChild!.textContent), val: f.getAttribute('data-val'), input: inp.value, prevented };
    });
  },
  file: (a) => {
    const r = mount(<FileUpload id="u" maxMb={a.maxMb} />);
    const input = q<HTMLInputElement>(r, '#u'), hlp = q(r, '.hlp');
    // 2.105/2.106 (UP-04, owner request 2026-11-15): a refused file is a red row (`li.err`) that says why, and nothing is repeated under the field. The oracle compares the rows that are not refused, and the size message of the prototype is rebuilt from the red rows that say "Larger than N MB", so the same information is still checked
    const big = () => qa(r, '.fdl li.err').filter((l) => q(l, 'small').textContent === fill(translate('en', 'ff.fdBigS'), { n: a.maxMb })).map((l) => l.querySelectorAll('span')[1]!.textContent);
    const snap = () => ({ items: qa(r, '.fdl li:not(.err)').map((l) => [l.querySelectorAll('span')[1]!.textContent, q(l, 'small').textContent, q(l, 'button').getAttribute('aria-label')]), err: big().length ? fill(translate('en', 'ff.fdBig'), { f: big().join(', '), n: a.maxMb }) : hlp.textContent, hidden: big().length ? false : hlp.hasAttribute('hidden') });
    const files = (a.files as [string, number][]).map(([n, s]) => new File([new Uint8Array(s)], n));
    fireEvent.change(input, { target: { files } });
    const out = [snap()];
    if (a.rm != null) { fireEvent.click(q(qa(r, '.fdl li')[a.rm]!, 'button')); out.push(snap()); }
    return out;
  },
};

function grouped(ui: ReactElement, steps: { val: string; caret: number | null; blur?: boolean }[]) {
  const r = mount(ui);
  const el = q<HTMLInputElement>(r, '#g');
  return steps.map((s) => {
    typ(el, s.val, s.caret);
    if (s.blur) fireEvent.blur(el);
    return { v: el.value, c: el.selectionStart, help: txt(r, '.fhelp'), err: txt(r, '.hlp.ffe'), inv: el.getAttribute('aria-invalid'), errCls: q(r, '.inp').classList.contains('err'), desc: el.getAttribute('aria-describedby') };
  });
}

describe('React form components behave like the prototype (golden event replay)', () => {
  it('covers every driven op', () => {
    const ops = new Set(cases.map((c) => c.op));
    expect([...ops].filter((o) => !(o in DRIVE) && !['fmtNum', 'ffDig', 'pwScore'].includes(o))).toEqual([]);
  });
  for (const c of cases.filter((x) => x.op in DRIVE)) {
    it(c.id, () => {
      const got = DRIVE[c.op]!(c.args);
      const want = normGolden(c.result);
      if (c.op === 'tag') (want as Any[]).forEach((w) => { delete w.rmv; });
      expect(got).toEqual(want);
    });
  }
});

describe('suggestion chips fill the field through the formatter (golden: form-sugg.json)', () => {
  for (const c of suggGolden.cases as unknown as { id: string; comp: string; args: Any; clicks: number[]; result: unknown }[]) {
    it(c.id, () => {
      const ui = c.comp === 'MoneyInput' ? <MoneyInput {...c.args} /> : <GroupedNumberInput {...c.args} />;
      const r = mount(ui);
      const el = q<HTMLInputElement>(r, '#g');
      const out = c.clicks.map((i) => {
        fireEvent.click(qa(r, '.chp')[i]!);
        return { v: el.value, pressed: qa(r, '.chp').map((b) => b.getAttribute('aria-pressed')), focus: document.activeElement === el, help: txt(r, '.fhelp') };
      });
      expect(out).toEqual(c.result);
    });
  }
});

// Country list, calendar and multi-select popovers: the React components, driven by the same DOM events as the frozen oracle,
// must show the same markup, values, focus and state after every step (golden: baseline/golden/form-popovers.json).
import { act, cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/form-popovers.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { DateField, MultiSelect } from '../../src/design-system/components/Pickers';
import { PhoneInput } from '../../src/design-system/components/Phone';
import { canon } from './helpers/canon';
import { focusNotCompared, replay, type Env, type Scenario } from './helpers/popoverReplay';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const COMP: Record<string, (p: Any) => ReactElement> = {
  PhoneInput: (p) => <PhoneInput {...p} />,
  DateField: (p) => <DateField {...p} />,
  MultiSelect: (p) => <MultiSelect {...p} />,
};
const scenarios = golden.cases as unknown as Scenario[];
beforeEach(() => { localStorage.clear(); });
afterEach(cleanup);

describe('popovers behave like the prototype (golden event replay)', () => {
  it('provenance and coverage', () => {
    expect(golden.meta.sha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(golden.meta.pageErrors).toEqual([]);
    expect(scenarios.length).toBe(38);
    expect([...new Set(scenarios.flatMap((s) => s.fields.map((f) => f.comp)))].filter((c) => !(c in COMP))).toEqual([]);
  });
  for (const s of scenarios) {
    it(s.id, async () => {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: s.lang }));
      const e: Env = {
        mount: (fields) => render(<PrefsProvider><div id="__t">{fields.map((f, i) => <FieldAt key={i} comp={f.comp} args={f.args} />)}</div></PrefsProvider>).container.querySelector('#__t') as HTMLElement,
        run: async (fn) => { act(fn); },
      };
      const got = await replay(s, e);
      expect(got.length).toBe(s.result.length);
      got.forEach((g, i) => {
        const want = s.result[i]!;
        const step = i === 0 ? 'initial' : JSON.stringify(s.actions[i - 1]);
        expect(g.html.map(canon), `html after ${step}`).toEqual(want.html.map(canon));
        expect(g.vals, `values after ${step}`).toEqual(want.vals);
        expect(g.ds, `field data after ${step}`).toEqual(want.ds);
        if (i === 0 || !focusNotCompared(s.actions[i - 1]!)) expect(g.act, `focus after ${step}`).toBe(want.act);
      });
    });
  }
});

function FieldAt({ comp, args }: { comp: string; args: Record<string, unknown> }) { return COMP[comp]!(args); }

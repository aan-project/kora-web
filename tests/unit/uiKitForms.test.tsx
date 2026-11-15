import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import golden from '../../baseline/golden/ui-kit.forms.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { Switch, RadioGroup, Select, SearchBar, NumberInput, OtpInput, PasswordInput, FileUpload, TagInput } from '../../src/design-system/components/Controls';
import { DashBox, GroupedNumberInput, Input, MoneyInput } from '../../src/design-system/components/Field';
import { DateField, MultiSelect } from '../../src/design-system/components/Pickers';
import { PhoneInput } from '../../src/design-system/components/Phone';
import { canon } from './helpers/canon';

const raw = (html: unknown) => (html === undefined || html === '' ? undefined : createElement('x-raw', { dangerouslySetInnerHTML: { __html: String(html) } }));
type P = Record<string, unknown>;
const withHtml = (p: P, keys: string[]): P => { const o: P = { ...p }; for (const k of keys) if (k in o) o[k] = raw(o[k]); return o; };
const noAct = (p: P): P => { const { act: _a, k: _k, ...rest } = p; return rest; };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const as = <T,>(p: unknown) => p as T;

const RENDER: Record<string, (a: unknown[]) => ReactElement> = {
  Input: ([p]) => <Input {...as<any>(withHtml(p as P, ['trail']))} />,
  MoneyInput: ([p]) => <MoneyInput {...as<any>(p)} />,
  GroupInput: ([p]) => <GroupedNumberInput {...as<any>(p)} />,
  PhoneInput: ([p]) => <PhoneInput {...as<any>(p)} />,
  DateField: ([p]) => <DateField {...as<any>(p)} />,
  MultiSelect: ([p]) => <MultiSelect {...as<any>(p)} />,
  OtpInput: ([p]) => <OtpInput {...as<any>(p)} />,
  PasswordInput: ([p]) => <PasswordInput {...as<any>(p)} />,
  Stepper: ([p]) => <NumberInput {...as<any>(p)} />,
  FileDrop: ([p]) => <FileUpload {...as<any>(p)} />,
  TagInput: ([p]) => <TagInput {...as<any>(p)} />,
  DashBox: () => <DashBox />,
  Switch: ([p]) => <Switch {...as<any>(p)} />,
  RadioGroup: ([p]) => <RadioGroup {...as<any>(p)} />,
  Select: ([p]) => <Select {...as<any>(noAct(p as P))} />,
  SearchCombo: ([p]) => <SearchBar {...as<any>(p)} />,
};

// The stateful form inputs restore the caret in a layout effect; React warns about that on every server render. This suite only uses
// renderToStaticMarkup for markup comparison (the app is client-rendered), so exactly that warning is filtered; everything else is passed through.
beforeAll(() => {
  const orig = console.error.bind(console);
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (String(a[0]).includes('useLayoutEffect does nothing on the server')) return; orig(...a); });
});
afterAll(() => { vi.restoreAllMocks(); });
beforeEach(() => { localStorage.clear(); });

describe('form controls equal the prototype helper output (golden)', () => {
  it('golden provenance and port coverage', () => {
    expect(golden.meta.sha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(golden.meta.pageErrors).toEqual([]);
    expect(golden.cases.length).toBe(93);
    expect([...new Set(golden.cases.map((c) => c.fn))].filter((f) => !(f in RENDER))).toEqual([]);
  });
  for (const c of golden.cases) {
    it(c.id, () => {
      const lang = (c as { lang?: string }).lang ?? 'en';
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
      const html = renderToStaticMarkup(<PrefsProvider>{RENDER[c.fn]!(c.args)}</PrefsProvider>);
      expect(canon(html)).toBe(canon(c.html));
    });
  }
});

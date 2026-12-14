// [CD-31] The description of a tab or of a section of a long page is an info Alert (the normal one), not helper text.
import { describe, expect, it } from 'vitest';
import golden from '../../../baseline/golden/analytics.json';
import { renderView, type AnCase } from '../helpers/anFixture';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { LogPolicyView } from '../../../src/features/admin/RulesCfgView';

describe('[CD-31] descriptions of tabs and sections are info Alerts', () => {
  it('the panel of an Analytics tab opens with an info Alert, not compact, and no p.mut description', () => {
    const c = (golden.cases as unknown as AnCase[]).find((x) => x.name === 'base' && x.role === 'sup' && x.lang === 'en' && x.per === 'last30')!;
    const d = new DOMParser().parseFromString(renderView(c), 'text/html'), p = d.querySelector('[role="tabpanel"]')!;
    const a = p.firstElementChild!;
    expect(a.classList.contains('al')).toBe(true); expect(a.classList.contains('i-info')).toBe(true); expect(a.classList.contains('al-sm')).toBe(false);
    expect(p.querySelector(':scope > p.mut')).toBeNull();
  });
  it('the note of the Activity log policy stands in the right column as helper text (exception, owner 2026-12-14)', () => {
    const d = new DOMParser().parseFromString(renderToStaticMarkup(<PrefsProvider><LogPolicyView /></PrefsProvider>), 'text/html');
    expect(d.querySelector('.al')).toBeNull(); expect(d.querySelector('.odside p .mut')).not.toBeNull();
  });
});

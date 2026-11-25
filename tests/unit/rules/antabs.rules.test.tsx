// [AN-01] The sections of Analytics are tabs, not a jump rail: one section at a time, the tab names it, the section keeps its one-line description.
import { describe, expect, it } from 'vitest';
import golden from '../../../baseline/golden/analytics.json';
import { renderView, type AnCase } from '../helpers/anFixture';

const base = (golden.cases as unknown as AnCase[]).find((c) => c.name === 'base' && c.role === 'sup' && c.lang === 'en' && c.per === 'last30')!;
describe('[AN-01] Analytics sections are tabs', () => {
  it('has six tabs, no jump rail, and only the first section is in the page', () => {
    const h = renderView(base), d = new DOMParser().parseFromString(h, 'text/html');
    expect(d.querySelectorAll('[data-testid="an-tabs"] [role="tab"]').length).toBe(6);
    expect(d.querySelector('.anv, .jl, [data-jump]')).toBeNull();
    expect(d.querySelectorAll('[role="tabpanel"]').length).toBe(1);
    expect(d.querySelector('[role="tab"][aria-selected="true"]')!.textContent).toBe('Performance summary');
  });
  it('the section has no heading of its own (the tab names it)', () => {
    const d = new DOMParser().parseFromString(renderView(base), 'text/html');
    expect(d.querySelector('[role="tabpanel"] .sech')).toBeNull();
  });
});

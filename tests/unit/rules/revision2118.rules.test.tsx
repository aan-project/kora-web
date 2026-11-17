// Owner revisions of 2026-11-17 (DS 2.118.0): FM-21 radio group as chips, FM-22 checkbox lists as switches, FM-23 segmented control only in a small space.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { RadioGroup } from '../../../src/design-system/components/Controls';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = d + '/' + f; return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []; });
const files = walk('src/features').filter((f) => !f.includes('/design/'));

describe('Revisions of 2026-11-17 (2.118.0)', () => {
  it('[FM-21] RadioGroup draws chips: the selected one is checked with a check icon, there is no round radio input', () => {
    const h = renderToStaticMarkup(<RadioGroup name="x" label="L" opts={[['a', 'A'], ['b', 'B']]} val="b" />);
    expect(h).toContain('role="radiogroup"'); expect(h).not.toContain('type="radio"');
    expect(h).toMatch(/class="chp on"[^>]*role="radio"[^>]*aria-checked="true"[^>]*><span[^>]*>check<\/span>B/);
    expect(h).toMatch(/role="radio"[^>]*aria-checked="false"[^>]*>A/);
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toContain('type="radio"');
  });
  it('[FM-22] no list of checkboxes in the app: a checkbox only stays on a table row, the select-all of a table and the Remember me of the sign-in', () => {
    for (const f of files) {
      const rest = readFileSync(f, 'utf8').split('\n').filter((l) => l.includes('type="checkbox"') && !/className="ck"|selall|id="rem"|role="switch"|rx\.cmp\.include/.test(l));
      expect(rest, f).toEqual([]);
    }
  });
  it('[FM-23] a form page does not hold a SegmentedControl as the control of a field (FormShell owns the layout toggle in the page head)', () => {
    for (const f of ['marketing/AudFormPage', 'marketing/BriefFormPage', 'integration/ExecRouting', 'integration/ExternalBody', 'integration/IntegrationPage', 'reports/RepDrawers'])
      expect(readFileSync(`src/features/${f}.tsx`, 'utf8'), f).not.toContain('<SegmentedControl');
  });
});

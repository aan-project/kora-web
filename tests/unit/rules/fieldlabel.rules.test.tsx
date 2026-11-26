// Rule guard FM-25 (owner decision 2026-11-26): a form field has the label of a `.fld` (a `<label>`, 4px above the control), never a home-made `.sec` block with a bold span.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Select } from '../../../src/design-system/components/Controls';
import { Fld } from '../../../src/features/shared/Fld';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []; });
const FILES = walk('src').filter((f) => !f.includes('src/design-system/'));
const FIELD = /(Select|RichSelect|MultiSelect|Input|Textarea|DateField|PhoneInput|LgSel)\b/;

describe('field labels are the .fld of the design system', () => {
  it('[FM-25] no `.sec` block puts a bold span label directly above a field component', () => {
    const bad: string[] = [];
    for (const f of FILES) readFileSync(f, 'utf8').split('\n').forEach((l, i) => { const m = l.match(/className="sec"[^>]*><span className="fw6">[^<]*<\/span><(\w+)/); if (m && FIELD.test(m[1]!)) bad.push(`${f}:${i + 1}`); });
    expect(bad).toEqual([]);
  });
  it('[FM-25] no screen defines a Fld of its own: the shared one is the .fld', () => {
    const own = FILES.filter((f) => !f.endsWith('shared/Fld.tsx') && /function Fld\(|const Fld\s*=/.test(readFileSync(f, 'utf8')));
    expect(own).toEqual([]);
    expect(readFileSync('src/features/shared/Fld.tsx', 'utf8')).toContain('className="fld"');
  });
  it('[FM-25] Fld renders a .fld with a <label> tied to the Select and the .hlp error', () => {
    const html = renderToStaticMarkup(<PrefsProvider><Fld label="Signal type" err="v.req"><Select opts={[['a', 'A']]} val="a" size="md" aria="Signal type" /></Fld></PrefsProvider>);
    expect(html).toMatch(/<div class="fld"><label for="([^"]+)">/);
    const id = html.match(/<label for="([^"]+)"/)![1]!;
    expect(html).toContain(`id="${id}"`);
    expect(html).toContain('class="hlp"');
    expect(html).not.toContain('class="sec"');
  });
});

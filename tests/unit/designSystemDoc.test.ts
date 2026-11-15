// docs/DESIGN_SYSTEM.md is generated from the code. This fails when a token, a component export, a style file or the DS version changed without `npm run docs:ds`.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain .mjs tool without types
import { build } from '../../tools/gen_ds_doc.mjs';

describe('design system document', () => {
  it('is up to date with the code (run npm run docs:ds)', () => {
    expect(readFileSync('docs/DESIGN_SYSTEM.md', 'utf8')).toBe(build());
  });
  it('lists every component file and the key rules', () => {
    const md = readFileSync('docs/DESIGN_SYSTEM.md', 'utf8');
    for (const c of ['Button', 'Badge', 'Drawer', 'Modal', 'Tabs', 'Wizard', 'Widgets']) expect(md).toContain('#### ' + c);
    expect(md).toContain('## 8. Not in the system yet');
    expect(md).toContain('--color-surface-brand-default');
  });
});

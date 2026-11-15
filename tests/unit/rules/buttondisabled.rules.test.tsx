// Rule guard BT-08 (owner request 2026-11-14, DS 2.93): every button type has a disabled look of its own and the hover does nothing on it.
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Button } from '../../../src/design-system/components/Button';

afterEach(() => { cleanup(); });
const css = readFileSync('src/design-system/styles/02-button.css', 'utf8');
const rule = (sel: string) => { const i = css.indexOf(sel + '{'); expect(i, sel).toBeGreaterThanOrEqual(0); return css.slice(i, css.indexOf('}', i)); };

describe('Disabled buttons (BT-08)', () => {
  it('[BT-08] fill, soft, outlined, transparent and link each have a disabled rule: grey block, lighter grey block, faint outline, text only', () => {
    expect(rule('.btn:disabled')).toMatch(/color:var\(--color-text-tertiary\)/); expect(rule('.btn:disabled')).toMatch(/cursor:not-allowed/);
    expect(rule('.b-fill:disabled')).toMatch(/background:var\(--color-surface-neutral-tertiary\)/); expect(rule('.b-soft:disabled')).toMatch(/background:var\(--color-surface-neutral-secondary\)/);
    expect(rule('.b-outlined:disabled')).toMatch(/border-color:var\(--color-border-neutral-subtle\)/);
    const t = rule('.b-transparent:disabled,.b-link:disabled,.i-neutral.b-link:disabled'); expect(t).toMatch(/background:none/); expect(t).toMatch(/border-color:transparent/);
    // the rules come after the hover rules of the same specificity, so the hover of a disabled button changes nothing
    for (const h of ['.b-fill:hover', '.b-soft:hover', '.b-outlined:hover', '.b-transparent:hover', '.b-link:hover']) expect(css.indexOf(h + '{'), h).toBeLessThan(css.indexOf('.btn:disabled{'));
  });
  it('[BT-08] a disabled Button of every type, with an icon and icon only, is a disabled button of that type', () => {
    const { container } = render(<PrefsProvider><>
      {(['fill', 'soft', 'outlined', 'transparent', 'link'] as const).map((ty) => <Button key={ty} label={ty} type={ty} disabled />)}
      {(['fill', 'soft', 'outlined', 'transparent'] as const).map((ty) => <Button key={'i' + ty} label={ty} icon="download" type={ty} disabled />)}
      {(['fill', 'soft', 'outlined', 'transparent'] as const).map((ty) => <Button key={'o' + ty} icon="more_vert" type={ty} aria={ty} disabled />)}
    </></PrefsProvider>);
    const b = [...container.querySelectorAll('button')]; expect(b.length).toBe(13); expect(b.every((x) => x.disabled)).toBe(true);
    expect(new Set(b.map((x) => [...x.classList].find((c) => /^b-/.test(c)))).size).toBe(5);
    expect(b.filter((x) => x.classList.contains('io')).length).toBe(4);
  });
  it('[BT-09] the exact disabled colours are the ones built (fill neutral-tertiary, soft neutral-secondary, outlined border-neutral-subtle, transparent and link no background) and the Select suffix has a divider and 8px of space like the text field (owner decision 2026-11-15)', () => {
    expect(rule('.b-fill:disabled')).toContain('background:var(--color-surface-neutral-tertiary)'); expect(rule('.b-soft:disabled')).toContain('background:var(--color-surface-neutral-secondary)');
    expect(rule('.b-outlined:disabled')).toContain('border-color:var(--color-border-neutral-subtle)');
    const form = readFileSync('src/design-system/styles/45-form-kit.css', 'utf8');
    expect(form).toContain('.sl-t .suf{padding-left:8px;margin-left:8px;border-left:1px solid var(--color-border-neutral-subtle)}');
  });
});

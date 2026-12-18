// Rule guard CL-05 (owner decision 2026-11-26, option A): the neutral borders of dark mode are softer. Light values and the intent borders are not part of it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';
import { BDEF } from '../../../src/design-system/tokens/palette';

const dark = (css: string) => { const i = css.indexOf('[data-theme="dark"]{'), d = css.slice(i + 20); return Object.fromEntries([...d.slice(0, d.indexOf('}')).matchAll(/--([a-z0-9-]+):([^;]+);/g)].map((m) => [m[1]!, m[2]!])); };

describe('dark neutral borders', () => {
  const D = dark(buildTokens(BDEF));
  it('[CL-05] default #1b2128, subtle #141920 and strong #353e49 (values per CL-07)', () => {
    expect(D['color-border-neutral-default']).toBe('#1b2128');
    expect(D['color-border-neutral-subtle']).toBe('#141920');
    expect(D['color-border-neutral-strong']).toBe('#353e49');
  });
  it('[CL-05] the grey surface token is DK.line by CL-01, so it follows the border default', () => {
    expect(D['color-surface-neutral-tertiary']).toBe('#1b2128');
  });
  it('[CL-06] the field fill is #0c1015 in dark and the white of the primary surface in light', () => {
    expect(D['color-surface-neutral-field']).toBe('#0c1015');
    const css = buildTokens(BDEF), light = css.slice(0, css.indexOf('[data-theme="dark"]{'));
    expect(light).toContain('--color-surface-neutral-field:#ffffff;');
  });
  it('[CL-06] .inp, .sel, .combo and .otpd paint the field fill; the list, popover and card keep the primary surface', () => {
    const css = (f: string) => readFileSync('src/design-system/styles/' + f, 'utf8');
    const fields = css('03-fields.css'), kit = css('45-form-kit.css');
    for (const sel of ['.inp{', '.sel{', '.combo{']) expect(fields.split('\n').find((l) => l.startsWith(sel)) ?? '', sel).toContain('background:var(--color-surface-neutral-field)');
    expect(kit.split('\n').find((l) => l.startsWith('.otpd{width:48px')) ?? '').toContain('background:var(--color-surface-neutral-field)');
    expect(kit).toContain('padding:28px 20px 24px;border-radius:var(--r-card);background:var(--color-surface-neutral-field)');
    expect(css('13-checkbox-soft-border.css')).toContain('border-radius:4px;background:var(--color-surface-neutral-field)');
    expect(fields.split('\n').find((l) => l.startsWith('.slp{')) ?? '').toContain('background:var(--color-surface-neutral-primary)');
  });
  it('[CL-07] dark card #0f1318, raised #161b22; page, text and secondary text are unchanged', () => {
    expect(D['color-background-neutral-default']).toBe('#0f1318');
    expect(D['color-surface-neutral-primary']).toBe('#0f1318');
    expect(D['color-surface-neutral-secondary']).toBe('#161b22');
    expect(D['color-background-neutral-page']).toBe('#0b0e13');
    expect(D['color-text-primary']).toBe('#e6e9ee');
  });
});

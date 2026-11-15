// Rule guards TS-01 (toast) and UP-01 (upload ring), owner choices 2026-11-15, DS 2.102. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = readFileSync('src/design-system/styles/08-drawer.css', 'utf8'), tv = readFileSync('src/design-system/styles/36-toast-variants.css', 'utf8'), form = readFileSync('src/design-system/styles/45-form-kit.css', 'utf8');
describe('Toast (TS-01)', () => {
  it('[TS-01] a dark pill (black surface, white text) with the radius of the Alert and a dot in the intent colour', () => {
    expect(dir).toMatch(/\.toast\{[^}]*border-radius:var\(--r-card\)[^}]*background:var\(--color-text-black\);border:0[^}]*color:var\(--color-text-white\)/);
    expect(dir).toMatch(/\.toast::before\{[^}]*width:8px;height:8px;border-radius:999px;background:var\(--color-surface-success-default\)\}/);
    for (const k of ['danger', 'warning', 'info']) expect(tv).toContain(`.toast.t-${k}::before{background:var(--color-surface-${k}-default)}`);
  });
  it('[TS-01] the toast is still fixed 24px from the bottom right (DK-19) and has no tinted surface left', () => {
    expect(dir).toMatch(/\.toast\{position:fixed;right:24px;bottom:24px;/); expect(tv).not.toMatch(/subtle-1/);
  });
});
describe('Upload row (UP-01, UP-02, UP-03)', () => {
  it('[UP-01] a file added to the upload gets a ring around its icon tile (--fdl-p): two backgrounds of the icon itself, the brand tint of the tile inside and a conic ring outside, never a mask, a radial gradient or a pseudo-element (the icon clips what is outside it); the drop box is unchanged', () => {
    expect(form).toMatch(/\.fdl li>\.ic\{grid-area:ic;box-sizing:content-box;font-size:20px;line-height:20px;padding:8px;border:3px solid transparent;border-radius:999px;color:var\(--fdl-fg,var\(--color-foreground-brand-default\)\);background:linear-gradient\(var\(--fdl-bg,var\(--color-surface-brand-subtle-1\)\),var\(--fdl-bg,var\(--color-surface-brand-subtle-1\)\)\) padding-box,conic-gradient\(var\(--fdl-c,var\(--color-surface-brand-default\)\) calc\(var\(--fdl-p,100\)\*1%\),var\(--color-surface-neutral-secondary\) 0\) border-box\}/);
    expect(form).not.toMatch(/\.fdl li>\.ic::(before|after)/); expect(form).not.toMatch(/mask:/);
    expect(form).toMatch(/\.fdz\{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:28px 20px 24px;/);
  });
  it('[UP-02] done is green, a warning amber and a failure red, on the ring; the text of a warning or a failure takes the same tone', () => {
    for (const [k, i, fg] of [['ok', 'success', 'success-default'], ['warn', 'warning', 'warning-strong'], ['err', 'danger', 'danger-default']] as const) expect(form).toContain(`.fdl li.${k}{--fdl-c:var(--color-surface-${i}-default);--fdl-bg:var(--color-surface-${i}-subtle-1);--fdl-fg:var(--color-foreground-${fg})}`);   // the ring, the tile and the icon follow the scenario (owner 2026-11-15)
    expect(form).toContain('.fdl li.warn small{color:var(--color-foreground-warning-strong)}.fdl li.err small{color:var(--color-foreground-danger-default)}');
  });
  it('[UP-03] a row is the tile with the icon of the file type on the left, the name above the size, and at the right the percentage while it uploads, then the status icon, then the remove button', () => {
    expect(form).toMatch(/\.fdl li\{display:grid;grid-template-columns:auto minmax\(0,1fr\) auto auto;grid-template-areas:"ic nm st x" "ic sz st x"/);
    const src = readFileSync('src/design-system/components/Controls.tsx', 'utf8');
    expect(src).toContain("'picture_as_pdf'"); expect(src).toContain("'table_chart'"); expect(src).toContain('className="fds"'); expect(src).toContain('className="fdp"');
  });
});
describe('Validation levels (SG-11)', () => {
  it('[SG-11] the Design page shows the validation levels with the compact Alert and no list of its own', () => {
    const src = readFileSync('src/features/design/ListSections.tsx', 'utf8');
    expect(src).toContain("' · Alert compact'");
    for (const k of ['danger', 'warning', 'info']) expect(src).toContain(`<Alert compact intent="${k}"`);
    expect(src).not.toMatch(/className="sbfind" style=/);
  });
});
describe('Findings panel (SG-12)', () => {
  it('[SG-12] each finding of the rule editor is a compact Alert with the status role and the go-to button as its action', () => {
    const src = readFileSync('src/features/rules/RulesLogic.tsx', 'utf8');
    expect(src).toMatch(/<Alert compact role="status" intent=\{al\[l\]\}/); expect(src).not.toMatch(/\bsbfi\b/);
    expect(readFileSync('src/design-system/components/Alert.tsx', 'utf8')).toContain("role = 'alert'");
  });
});

// Rule guards: the Chip, the compact non-status label in two modes (CH-01 to CH-05; owner decisions of 2026-10-26). Browser checks: tests/e2e/rules/chip.spec.ts.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Button } from '../../../src/design-system/components/Button';
import { Chip } from '../../../src/design-system/components/Chip';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';
import { allCss, src } from './helpers';

afterEach(cleanup);
const css = allCss();
const tk = buildTokens(), di = tk.indexOf('[data-theme="dark"]'), LIGHT = tk.slice(0, di), DARK = tk.slice(di);
const tok = (mode: 'light' | 'dark', k: string) => (new RegExp(`--${k}:(#[0-9a-fA-F]{6});`).exec(mode === 'dark' ? DARK : '') ?? new RegExp(`--${k}:(#[0-9a-fA-F]{6});`).exec(LIGHT))![1]!;
const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!; };
const ratio = (a: string, b: string) => { const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100; };

describe('the chip', () => {
  it('[CH-01] STATIC: no handler is a span, not a button, not focusable, no pointer, 20px, solid neutral, solid brand when selected; no intent and no status icon', () => {
    const { container } = render(<><Chip label="3" /><Chip label="Mutual Fund" /><Chip label="5" selected title="Active tab" /></>);
    const all = Array.from(container.children) as HTMLElement[]; expect(all.length).toBe(3);
    for (const c of all) { expect(c.tagName).toBe('SPAN'); expect(c.hasAttribute('tabindex')).toBe(false); expect(c.getAttribute('role')).toBeNull(); expect(c.hasAttribute('aria-pressed')).toBe(false); expect(c.className).toContain('chp-s'); expect(c.className).not.toMatch(/\bi-(success|warning|danger|info|brand|purple|cyan)\b/); expect(c.querySelector('button')).toBeNull(); }
    expect(all[2]!.className).toContain('on'); expect(all[2]!.getAttribute('title')).toBe('Active tab'); expect(screen.queryAllByRole('button').length).toBe(0);
    const rule = /\n\.chp\.chp-s\{[^}]*\}/.exec(src('src/design-system/styles/62-chip.css'))![0]; expect(rule).toContain('height:20px'); expect(rule).toContain('surface-neutral-tertiary'); expect(rule).toContain('text-secondary'); expect(rule).not.toMatch(/cursor|hover/);
    expect(css).toMatch(/\.chp\.chp-s\.on\{[^}]*surface-brand-default/); expect(css).not.toMatch(/\.chp\.chp-s:hover|\.chp-s:focus|\.chp-s\{[^}]*cursor/);
  });
  it('[CH-01] INTERACTIVE: a click chip is one button; a toggle has aria-pressed; selected, disabled and an icon work; 28px with a focus ring and a touch target of 40px or more on a phone', () => {
    const onClick = vi.fn(); render(<><Chip label="Plain" onClick={onClick} /><Chip label="On" selected icon="check" onClick={onClick} /><Chip label="Off" selected={false} onClick={onClick} /><Chip label="Dis" disabled onClick={onClick} /></>);
    const [plain, on, off, dis] = screen.getAllByRole('button') as HTMLButtonElement[];
    expect(plain!.tagName).toBe('BUTTON'); expect(plain!.hasAttribute('aria-pressed')).toBe(false); fireEvent.click(plain!); expect(onClick).toHaveBeenCalledTimes(1);
    expect(on!.getAttribute('aria-pressed')).toBe('true'); expect(on!.className).toContain('on'); expect(on!.querySelector('.ic')!.textContent).toBe('check'); expect(off!.getAttribute('aria-pressed')).toBe('false'); expect(off!.className).not.toContain(' on');
    expect(dis!.disabled).toBe(true);
    const base = /\.chp\{[^}]*\}/.exec(css)![0];
    expect(base).toContain('height:28px'); expect(base).toContain('border-radius:var(--r-pill)'); expect(base).toContain('border:1px solid var(--color-border-neutral-default)'); expect(base).not.toMatch(/#[0-9a-f]{3,6}|rgb/i);
    expect(css).toMatch(/\.chp\.on\{[^}]*surface-brand-subtle-1/); expect(css).toMatch(/\.chp:focus-visible/); expect(css).toMatch(/\.chp:disabled/); expect(css).toMatch(/button\.chp:hover/);
    expect(css).toMatch(/@media\(max-width:640px\)\{button\.chp::after\{[^}]*inset:-8px 0/);   // the hit area is the 26px padding box + 2 x 8px = 42px, on the 4px grid
  });
  it('[CH-02] a removable chip is a container with the label and ONE close button with an aria-label; no interactive element is nested in another; a chip is never a badge', () => {
    const onRemove = vi.fn(); const { container } = render(<Chip label="Priority" removeLabel="Remove Priority" onRemove={onRemove} data={{ k: 'p' }} removeData={{ v: 'p' }} />);
    const box = container.firstElementChild!; expect(box.tagName).toBe('SPAN'); expect(box.getAttribute('role')).toBeNull(); expect(box.querySelectorAll('button').length).toBe(1);
    const x = screen.getByRole('button', { name: 'Remove Priority' }); fireEvent.click(x); expect(onRemove).toHaveBeenCalledTimes(1); expect(x.getAttribute('data-v')).toBe('p'); expect(box.getAttribute('data-k')).toBe('p');
    expect(container.querySelectorAll('button button, a button, button a').length).toBe(0); expect(container.querySelector('.bdg')).toBeNull();
    const toggle = render(<Chip label="Stage" selected onClick={() => undefined} />).container; expect(toggle.querySelector('button *:is(button,a,input)')).toBeNull();
  });
  it('[CH-01] the old tag classes are gone: .chip, .fsg and .sbc are not in the CSS or the components', () => {
    expect(css).not.toMatch(/\.chip\b|\.fsg\b|\.sbc\b/);
    for (const f of ['Field', 'Pickers', 'Controls']) expect(src(`src/design-system/components/${f}.tsx`)).not.toMatch(/className="(chip|fsg)"/);
    expect(src('src/features/rules/RuleEditorView.tsx')).not.toMatch(/\bsbc\b/);
  });
  it('[CH-01] contrast of the static chip text: neutral subtle-4 on neutral secondary and brand strong on brand subtle-1, 4.5:1 or more in light and in dark', () => {
    for (const mode of ['light', 'dark'] as const) {
      expect(ratio(tok(mode, 'color-surface-neutral-secondary'), tok(mode, 'color-text-secondary')), `${mode} neutral`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(tok(mode, 'color-surface-brand-subtle-1'), tok(mode, 'color-foreground-brand-strong')), `${mode} brand`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('[CH-04] --r-pill is the one token of the full pill: the Chip uses it, no stylesheet writes a 999px radius for a chip or a count', () => {
    expect(css).toMatch(/--r-pill:999px/); const chip = src('src/design-system/styles/62-chip.css'); expect(chip).not.toMatch(/border-radius:999px/); expect((chip.match(/var\(--r-pill\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(css).not.toMatch(/\.(chip|cnt|jcnt|qa-n|c3sc)\b/);
  });
  it('[CH-05] every count is a static Chip: Count, .cnt, .jcnt, .qa-n and .c3sc do not exist in the components, the pages or the CSS', () => {
    for (const f of ['src/design-system/components/Badge.tsx', 'src/design-system/components/Tabs.tsx', 'src/design-system/components/Card.tsx', 'src/design-system/components/Button.tsx', 'src/app/shell/AppShell.tsx', 'src/scenarios/QaPanel.tsx', 'src/features/rules/RuleEditorView.tsx', 'src/features/customers/Cust360Parts.tsx'])
      expect(src(f), f).not.toMatch(/<Count\b|export function Count|className="(cnt|qa-n|jcnt|c3sc)|\bcnt hot\b/);
    render(<Chip label="12" selected hidden />); expect(document.querySelector('.chp-s')!.getAttribute('aria-hidden')).toBe('true');
  });
  it('[CH-06] the count of a tab is a static Chip in the default tone: a solid fill (neutral default, brand default when selected), not the soft look; 4.5:1 text except the known white-on-brand in light', () => {
    const { container } = render(<><Chip label="3" tone="default" /><Chip label="5" tone="default" selected /><Chip label="7" /></>);
    const [off, on, soft] = Array.from(container.children) as HTMLElement[];
    expect(off!.className).toContain('chp-d'); expect(on!.className).toContain('chp-d'); expect(on!.className).toContain('on'); expect(soft!.className).not.toContain('chp-d'); expect(soft!.className).not.toContain('chp-sf'); for (const c of [off!, on!]) { expect(c.tagName).toBe('SPAN'); expect(c.hasAttribute('tabindex')).toBe(false); }
    const chip = src('src/design-system/styles/62-chip.css');
    expect(chip).toContain('.chp.chp-s{') ; expect(chip).toMatch(/\.chp\.chp-s\{[^}]*surface-neutral-tertiary[^}]*text-secondary/); expect(chip).toContain('.chp.chp-s.on{background:var(--color-surface-brand-default);color:var(--color-text-white)}');   // since CH-08 the default look is the solid one
    for (const mode of ['light', 'dark'] as const) expect(ratio(tok(mode, 'color-surface-neutral-tertiary'), tok(mode, 'color-text-secondary')), `${mode} neutral fill`).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tok('dark', 'color-surface-brand-default'), tok('dark', 'color-text-white'))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tok('light', 'color-surface-brand-default'), tok('light', 'color-text-white')), 'LG-04c: the known white on brand-default').toBe(3.98);
    expect(src('src/design-system/components/Tabs.tsx')).toContain('tone="default"');
  });
  it('[CH-07] a button with a count shows it as a static Chip inside the button; the label has no "(n)" and the accessible name keeps it', async () => {
    const { Button } = await import('../../../src/design-system/components/Button');
    for (const type of ['fill', 'soft', 'outlined', 'transparent']) {
      const { container, unmount } = render(<Button label="View files" count={3} type={type} intent="neutral" />);
      const b = container.querySelector('button')!, c = b.querySelector('span.chp.chp-s');
      expect(c?.textContent, type).toBe('3'); expect(b.textContent).toBe('View files3'); expect(b.getAttribute('aria-label')).toBe('View files (3)'); expect(b.querySelector('button,a')).toBeNull();
      unmount();
    }
    const z = render(<Button label="Show" count={0} zero />); expect(z.container.querySelector('button')!.getAttribute('aria-label')).toBe('Show (0)'); z.unmount();
    const n = render(<Button label="Filter" count={0} />); expect(n.container.querySelector('.chp')).toBeNull(); n.unmount();
    const en = JSON.parse(require('node:fs').readFileSync('src/i18n/en.json', 'utf8')), id = JSON.parse(require('node:fs').readFileSync('src/i18n/id.json', 'utf8'));
    for (const k of ['rp.viewCfgsL', 'rp.viewRunsL', 'rx.hideXL', 'rx.showXL', 'rx.cmp.selPlanL']) { expect(en[k], k).toBeTruthy(); expect(id[k], k).toBeTruthy(); expect(en[k] + id[k]).not.toMatch(/\(|\{n\}/); }
    expect(src('src/features/reports/ReportsView.tsx') + src('src/features/rx/RxPanel.tsx')).not.toMatch(/fill\(t\('(rp\.view(Cfgs|Runs)|rx\.(hideX|showX|cmp\.selPlan))'\)/);
  });
});

describe('the chip is solid by default and has no shadow', () => {
  it('[CH-08] a static Chip is solid (neutral, brand when selected); the soft look is `tone="soft"` and a fill Button; the default tone is the same solid look', () => {
    const { container } = render(<><Chip label="1" /><Chip label="2" selected /><Chip label="3" tone="soft" /><Chip label="4" tone="soft" selected /><Chip label="5" tone="default" /></>);
    const [a, b, c, d, e] = Array.from(container.children) as HTMLElement[];
    for (const x of [a!, b!, e!]) expect(x.className).not.toContain('chp-sf'); expect(c!.className).toContain('chp-sf'); expect(d!.className).toContain('chp-sf'); expect(d!.className).toContain('on');
    const css = src('src/design-system/styles/62-chip.css');
    expect(css).toMatch(/\.chp\.chp-s\{[^}]*surface-neutral-tertiary/); expect(css).toMatch(/\.chp\.chp-s\.on\{[^}]*surface-brand-default/);
    expect(css).toMatch(/\.chp\.chp-s\.chp-sf\{[^}]*surface-neutral-secondary/); expect(css).toMatch(/\.chp\.chp-s\.chp-sf\.on\{[^}]*surface-brand-subtle-1/);
    expect(css).toMatch(/\.btn\.b-fill \.chp\.chp-s\{[^}]*surface-neutral-secondary/); expect(css).toMatch(/\.btn\.b-fill \.chp\.chp-s\.on\{[^}]*surface-brand-subtle-1/);
    const f = render(<Button label="Go" count={3} type="fill" />); expect(f.container.querySelector('.btn.b-fill .chp.chp-s')).not.toBeNull();
  });
  it('[CH-09] no stylesheet gives a Chip a box-shadow, and no chip rule of a count adds a ring', () => {
    for (const f of readdirSync('src/design-system/styles').filter((x) => x.endsWith('.css'))) for (const m of readFileSync('src/design-system/styles/' + f, 'utf8').matchAll(/([^{}]*\.(?:chp|nbell|qa)[^{}]*\.chp[^{}]*|[^{}]*\.chp[^{}]*)\{([^}]*)\}/g)) expect(m[2], f + ' ' + m[1]!.trim()).not.toMatch(/box-shadow/);
  });
});

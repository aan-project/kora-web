// Rule guards: the UI revision of 2026-10-29 (ids: docs/design-system/rules-register.md): the padding of the badge, the look of the SegmentedControl, the alignment of the lists of impact and findings, the radius of a block inside a card.
import { describe, expect, it } from 'vitest';
import { allCss, rules } from './helpers';

const css = allCss(), body = (sel: string) => rules(css, sel).join(';');
/** the value a property ends up with: the last declaration wins, like the cascade of one selector */
const decl = (b: string, p: string): string | null => { const m = [...b.matchAll(new RegExp('(?:^|;)' + p + ':([^;]*)', 'g'))]; return m.length ? (m[m.length - 1]![1] as string) : null; };

describe('UI revision 2026-10-29', () => {
  it('[BD-01] the badge has the padding 0 4px (it was 0 8px), still 20px high with an 8px rectangle and a 4px gap', () => {
    const b = body('.bdg.bdg-u'); expect(decl(b, 'padding')).toBe('0 4px'); expect(decl(b, 'height')).toBe('20px'); expect(decl(b, 'gap')).toBe('4px'); expect(decl(b, 'border-radius')).toBe('var(--r-badge)');
  });
  it('[BT-06] buttons keep the 8px control radius; the segmented toggle is a pill like the language toggle', () => {
    expect(body('.btn')).toMatch(/border-radius:8px/); expect(body('.sgc')).toMatch(/border-radius:999px/); expect(body('.lgt')).toMatch(/border-radius:999px/);
  });
  it('[TG-01] the SegmentedControl has the look of the language toggle: the track, the options, the selected thumb and the focus ring', () => {
    const track = body('.sgc'), lgt = rules(css, '.lgt')[0] as string, opt = body('.sgc-o'), lopt = rules(css, '.lgt button')[0] as string;   // the base rule of the language toggle (the phone narrows its min-width to 32px, not the look)
    ['padding', 'border-radius', 'background', 'border'].forEach((p) => expect(decl(track, p), 'track ' + p).toBe(decl(lgt, p)));   // 4px, 999px, the secondary surface, 1px subtle
    ['height', 'min-width', 'padding', 'font-size', 'font-weight', 'letter-spacing', 'border-radius'].forEach((p) => expect(decl(opt, p), 'option ' + p).toBe(decl(lopt, p)));
    expect(decl(opt, 'padding')).toBe('0 8px'); expect(decl(opt, 'height')).toBe('28px'); expect(decl(opt, 'min-width')).toBe('36px');
    expect(decl(body('.sgc-o.on'), 'color')).toBe('var(--color-foreground-brand-strong)'); expect(decl(body('.lgt button[aria-pressed=true]'), 'color')).toBe('var(--color-foreground-brand-strong)');
    const th = body('.sgc-th'); expect(th).toContain('background:var(--color-surface-neutral-primary)'); expect(th).toContain('border-color:var(--color-border-neutral-default)'); expect(th).toContain('border-radius:999px');   // the sliding thumb of the selected option (PR-02)
    expect(decl(body('.sgc-o:focus-visible'), 'outline')).toBe('2px solid var(--color-border-brand-strong)'); expect(decl(body('.sgc-o:focus-visible'), 'outline-offset')).toBe('1px'); expect(decl(body('.sgc-o:hover:not(.on)'), 'color')).toBe('var(--color-text-primary)');
    expect(decl(body('.sgc'), 'position')).toBe('relative'); expect(decl(body('.sgc'), 'display')).toBe('inline-grid');   // the base selector stays (PR-02)
  });
  it('[SG-09] the items of the lists of impact and findings are aligned to the centre', () => {
    expect(decl(body('.sbim li'), 'align-items')).toBe('center'); expect(decl(body('.sbfind li'), 'align-items')).toBe('center');
  });
  it('[CD-20] a block inside a card uses the card radius token', () => {
    for (const sel of ['.card .card', '.card .pv']) { expect(decl(body(sel).split(';').slice(0, 1).join(';') || body(sel), 'border-radius'), sel).toBe('var(--r-card)'); }
  });
});

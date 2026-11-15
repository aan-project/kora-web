// DS 1.64: every existing custom tooltip is the Tooltip component: TipIcon (field hints, card headers) and the jump-rail buttons. The old CSS-only tips (.hint, .anv-b::after) are gone.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { Input } from '../../src/design-system/components/Field';
import { InfoTooltip } from '../../src/design-system/components/Hints';
import { AnchorNav } from '../../src/design-system/components/AnchorNav';

afterEach(cleanup);
const wrap = (n: React.ReactNode) => render(<PrefsProvider>{n}</PrefsProvider>);

describe('TipIcon is a Tooltip', () => {
  it('a button trigger named "More information", described by a role=tooltip bubble that holds the text', () => {
    wrap(<InfoTooltip text="Why this matters" />);
    const b = screen.getByRole('button', { name: 'More information' }), tip = screen.getByRole('tooltip', { hidden: true });
    expect(b.className).toContain('tt-trigger'); expect(b.getAttribute('aria-describedby')).toBe(tip.id);
    expect(tip.textContent).toBe('Why this matters'); expect(b.querySelector('.ic')!.textContent).toBe('info');   // 'info_outline' is no ligature of the loaded icon font: it printed as 11 letters and made the trigger 144px wide (v1.65)
    expect(document.querySelector('.hint')).toBeNull();
  });
  it('the icon can be chosen (lightbulb in card headers)', () => {
    wrap(<InfoTooltip text="x" icon="lightbulb" />); expect(screen.getByRole('button').querySelector('.ic')!.textContent).toBe('lightbulb');
  });
  it('works without a provider (English name) and with Indonesian', () => {
    render(<InfoTooltip text="x" />); expect(screen.getByRole('button', { name: 'More information' })).toBeTruthy(); cleanup();
    localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: 'id' })); wrap(<InfoTooltip text="x" />);
    expect(screen.getByRole('button', { name: 'Informasi lebih lanjut' })).toBeTruthy(); localStorage.clear();
  });
  it('a field hint renders the same Tooltip next to the label', () => {
    wrap(<Input id="f1" label="Name" hint="Use the legal name" />);
    expect(screen.getByRole('tooltip', { hidden: true }).textContent).toBe('Use the legal name'); expect(document.querySelector('.hint')).toBeNull();
  });
});

describe('jump rail buttons carry a Tooltip', () => {
  it('each button keeps its aria-label and click, is inside a Tooltip wrapper described by the group name', () => {
    window.scrollTo = vi.fn() as never; Element.prototype.scrollTo = vi.fn() as never;
    wrap(<AnchorNav k="t" groups={[['First group', <p key="a">a</p>], ['Second group', <p key="b">b</p>]]} />);
    const btns = Array.from(document.querySelectorAll('.anv-b')) as HTMLElement[];
    expect(btns).toHaveLength(2); expect(btns[0]!.getAttribute('aria-label')).toBe('1. First group');
    for (const b of btns) { expect(b.parentElement!.className).toContain('tt-wrap'); expect(b.hasAttribute('data-tip')).toBe(false); }
    const tips = screen.getAllByRole('tooltip', { hidden: true }); expect(tips.map((t) => t.textContent)).toEqual(['First group', 'Second group']);
    expect(btns[1]!.getAttribute('aria-describedby')).toBe(tips[1]!.id); expect(tips[1]!.className).toContain('tt-right');
    fireEvent.click(btns[1]!); expect(btns[1]!.getAttribute('aria-current')).toBe('true');       // the click still works
  });
});

describe('no CSS-only tooltip is left', () => {
  const walk = (d: string, out: string[] = []): string[] => { for (const f of readdirSync(d)) { const p = join(d, f), s = statSync(p); if (s.isDirectory()) walk(p, out); else if (/\.(tsx?|css)$/.test(f)) out.push(p); } return out; };
  it('no `data-tip` attribute, `.hint` class or content:attr(data-tip) in src', () => {
    const hits = walk('src').flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l] as const)
      .filter(([f2, , l]) => !/^\s*(\/\/|\/\*|\*)/.test(l) && !f2.endsWith('dsMeta.ts') && (/data-tip=/.test(l) || /className=["'`]hint\b/.test(l) || /content:attr\(data-tip\)/.test(l) || /(^|[,{}\s])\.hint\b/.test(l)) )
      .map(([f2, n]) => `${f2}:${n}`));
    expect(hits).toEqual([]);
  });
});

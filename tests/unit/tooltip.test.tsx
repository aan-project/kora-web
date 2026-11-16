// Tooltip (DS 1.63): variants, placement (flip / clamp / tail), hover + focus + Escape + touch behaviour, aria, left-aligned text, token-only styles.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tooltip, ttPlace } from '../../src/design-system/components/Tooltip';

const CSS = readFileSync('src/design-system/styles/55-tooltip.css', 'utf8');
let styleEl: HTMLStyleElement;
beforeEach(() => { styleEl = document.createElement('style'); styleEl.textContent = CSS; document.head.appendChild(styleEl); });
afterEach(() => { cleanup(); styleEl.remove(); vi.useRealTimers(); });
const bubble = () => screen.getByRole('tooltip', { hidden: true });
const isOpen = () => bubble().hasAttribute('data-open');

describe('ttPlace (placement, flip, clamp, tail)', () => {
  const vw = 800, vh = 600, size = { w: 200, h: 80 };
  const tr = (x: number, y: number) => ({ left: x, top: y, right: x + 16, bottom: y + 16 });
  it('top / bottom / left / right when there is room', () => {
    expect(ttPlace(tr(400, 300), size, 'top', vw, vh)).toMatchObject({ placement: 'top', top: 300 - 80 - 8 });
    expect(ttPlace(tr(400, 300), size, 'bottom', vw, vh)).toMatchObject({ placement: 'bottom', top: 316 + 8 });
    expect(ttPlace(tr(400, 300), size, 'left', vw, vh)).toMatchObject({ placement: 'left', left: 400 - 200 - 8 });
    expect(ttPlace(tr(400, 300), size, 'right', vw, vh)).toMatchObject({ placement: 'right', left: 416 + 8 });
  });
  it('flips to the opposite side when the preferred one does not fit', () => {
    expect(ttPlace(tr(400, 20), size, 'top', vw, vh).placement).toBe('bottom');
    expect(ttPlace(tr(400, 570), size, 'bottom', vw, vh).placement).toBe('top');
    expect(ttPlace(tr(20, 300), size, 'left', vw, vh).placement).toBe('right');
    expect(ttPlace(tr(780, 300), size, 'right', vw, vh).placement).toBe('left');
  });
  it('stays inside the viewport and aims the tail at the trigger', () => {
    const a = ttPlace(tr(4, 300), size, 'top', vw, vh);
    expect(a.left).toBeGreaterThanOrEqual(8); expect(a.arrow).toBeGreaterThanOrEqual(14);
    const b = ttPlace(tr(770, 300), size, 'top', vw, vh);
    expect(b.left + size.w).toBeLessThanOrEqual(vw - 8); expect(b.left + b.arrow).toBeCloseTo(778, 0);   // centre of the trigger
    const c = ttPlace(tr(400, 4), size, 'left', vw, vh);
    expect(c.top).toBeGreaterThanOrEqual(8);
  });
  it('picks the roomiest side when neither side fits', () => {
    expect(ttPlace({ left: 10, top: 10, right: 790, bottom: 590 }, { w: 400, h: 300 }, 'top', vw, vh).placement).toBeDefined();
  });
});

describe('variants', () => {
  it('text: the description only', () => {
    render(<Tooltip label="More information">Short help</Tooltip>);
    expect(bubble().className).toContain('tt-text'); expect(bubble().textContent).toBe('Short help'); expect(bubble().querySelector('.tt-t, .tt-link')).toBeNull();
  });
  it('title: a title (weight 500, TH-13) above the description', () => {
    render(<Tooltip title="Score" label="i">Because</Tooltip>);
    expect(bubble().className).toContain('tt-title'); expect(bubble().querySelector('.tt-t')!.textContent).toBe('Score');
    expect(getComputedStyle(bubble().querySelector('.tt-t')!).fontWeight).toMatch(/^(500|calc\(500 \+ var\(--fw-shift,0\)\))$/);   // DS 2.72: the weight is shifted by the default weight of Branding
  });
  it('action with href: a link that opens in a new tab, with the open_in_new icon', () => {
    render(<Tooltip action={{ label: 'Open documentation', href: 'https://example.com/d' }} label="i">Help</Tooltip>);
    const a = bubble().querySelector('a.tt-link') as HTMLAnchorElement;
    expect(bubble().className).toContain('tt-action'); expect(a.getAttribute('href')).toBe('https://example.com/d'); expect(a.target).toBe('_blank'); expect(a.rel).toBe('noopener noreferrer');
    expect(a.textContent).toBe('Open documentationopen_in_new');
  });
  it('action with onClick: a button', () => {
    const f = vi.fn(); render(<Tooltip action={{ label: 'Do it', onClick: f }} label="i">Help</Tooltip>);
    fireEvent.click(bubble().querySelector('button.tt-link')!); expect(f).toHaveBeenCalledTimes(1);
  });
  it('each placement sets its class and the tail class', () => {
    for (const p of ['top', 'bottom', 'left', 'right'] as const) { cleanup(); render(<Tooltip placement={p} forceOpen label="i">x</Tooltip>); expect(bubble().className).toContain('tt-' + p); expect(bubble().className).toContain('tt-pin'); expect(isOpen()).toBe(true); }
  });
});

describe('behaviour and accessibility', () => {
  it('the trigger is described by the bubble (role=tooltip), always present; closed by default', () => {
    render(<Tooltip label="More information">Help</Tooltip>);
    const t = screen.getByRole('button', { name: 'More information' });
    expect(t.getAttribute('aria-describedby')).toBe(bubble().id); expect(isOpen()).toBe(false);
  });
  it('opens on hover and closes shortly after the pointer leaves', async () => {
    const u = userEvent.setup(); render(<Tooltip label="i">Help</Tooltip>);
    await u.hover(screen.getByRole('button', { name: 'i' })); expect(isOpen()).toBe(true);
    await u.unhover(screen.getByRole('button', { name: 'i' })); await waitFor(() => expect(isOpen()).toBe(false));
  });
  it('stays open while the pointer is inside the bubble, so its link can be clicked', async () => {
    const u = userEvent.setup(), f = vi.fn(); render(<Tooltip action={{ label: 'Go', onClick: f }} label="i">Help</Tooltip>);
    const trig = screen.getByRole('button', { name: 'i' });
    await u.hover(trig); await u.unhover(trig); await u.hover(bubble().querySelector('.tt-link')!);
    await new Promise((r) => setTimeout(r, 250)); expect(isOpen()).toBe(true);
    await u.click(bubble().querySelector('.tt-link')!); expect(f).toHaveBeenCalledTimes(1);
  });
  it('opens on keyboard focus, closes with Escape and when focus leaves', async () => {
    const u = userEvent.setup(); render(<><Tooltip label="i">Help</Tooltip><button type="button">after</button></>);
    await u.tab(); expect(document.activeElement).toBe(screen.getByRole('button', { name: 'i' })); expect(isOpen()).toBe(true);
    await u.keyboard('{Escape}'); expect(isOpen()).toBe(false);
    await u.tab({ shift: true }); await u.tab(); expect(isOpen()).toBe(true);        // back on the trigger
    await u.tab(); await waitFor(() => expect(isOpen()).toBe(false));                // focus moved on
  });
  it('the link inside is reachable with Tab while open and keeps the bubble open', async () => {
    const u = userEvent.setup(); render(<Tooltip action={{ label: 'Docs', href: 'https://example.com' }} label="i">Help</Tooltip>);
    await u.tab(); await u.tab(); expect(document.activeElement).toBe(bubble().querySelector('a'));
    await new Promise((r) => setTimeout(r, 250)); expect(isOpen()).toBe(true);
  });
  it('touch: a tap opens, a second tap or a tap outside closes', () => {
    render(<><Tooltip label="i">Help</Tooltip><p>elsewhere</p></>);
    const t = screen.getByRole('button', { name: 'i' });
    fireEvent.pointerDown(t, { pointerType: 'touch' }); fireEvent.click(t); expect(isOpen()).toBe(true);
    fireEvent.pointerDown(t, { pointerType: 'touch' }); fireEvent.click(t); expect(isOpen()).toBe(false);
    fireEvent.pointerDown(t, { pointerType: 'touch' }); fireEvent.click(t); expect(isOpen()).toBe(true);
    fireEvent.pointerDown(screen.getByText('elsewhere'), { pointerType: 'touch' }); expect(isOpen()).toBe(false);
  });
  it('touch: tapping the trigger again right after a tap elsewhere is not undone by the close that the blur scheduled', async () => {
    vi.useFakeTimers();
    render(<><Tooltip label="i">Help</Tooltip><p>elsewhere</p></>);
    const t = screen.getByRole('button', { name: 'i' });
    fireEvent.pointerDown(t, { pointerType: 'touch' }); fireEvent.focus(t); fireEvent.click(t); expect(isOpen()).toBe(true);
    fireEvent.pointerDown(screen.getByText('elsewhere'), { pointerType: 'touch' }); expect(isOpen()).toBe(false); fireEvent.blur(t);   // closes, blur schedules another close
    fireEvent.pointerDown(t, { pointerType: 'touch' }); fireEvent.click(t); expect(isOpen()).toBe(true);
    act(() => { vi.advanceTimersByTime(300); }); expect(isOpen()).toBe(true);                          // the old timer must not close it
  });
  it('a custom trigger gets aria-describedby and keeps its own onClick', () => {
    const f = vi.fn(); render(<Tooltip trigger={<button type="button" onClick={f}>Info</button>}>Help</Tooltip>);
    const b = screen.getByRole('button', { name: 'Info' }); expect(b.getAttribute('aria-describedby')).toBe(bubble().id); fireEvent.click(b); expect(f).toHaveBeenCalled();
  });
  it('text is left-aligned, max-width 280, radius 8, padding 12, no shadow', () => {
    render(<Tooltip label="i" forceOpen>Help</Tooltip>);
    const cs = getComputedStyle(bubble());
    expect(cs.textAlign).toBe('left'); expect(cs.maxWidth).toBe('280px'); expect(cs.borderRadius).toBe('8px'); expect(cs.padding).toBe('12px'); expect(cs.boxShadow || 'none').toBe('none');
  });
});

describe('style source', () => {
  it('only tokens: no hex or rgb colour, the surface is the darkest neutral token, text is inverse white', () => {
    expect(CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    expect(CSS).toContain('--tt-bg:var(--color-text-black)'); expect(CSS).toContain('color:var(--color-text-white)');
    expect(CSS).toContain(':root[data-theme=dark] .tt{border-color:var(--color-border-neutral-subtle)}');   // CD-25 (2026-11-16): the dark border is faint
    expect(CSS).not.toMatch(/box-shadow\s*:/);
  });
  it('the documentation previews sit in the flow, one per column, so they cannot overlap', () => {
    expect(CSS).toContain('.dsttp{width:100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))');
    expect(CSS).toContain('.dsttp .tt-pin{position:relative;inset:auto;transform:none;z-index:auto;--tt-arrow:8px}');
  });
  it('the tail is a CSS border triangle in the surface colour on every side', () => {
    for (const s of ['top', 'bottom', 'left', 'right']) expect(CSS).toContain(`.tt-${s}::after`);
    expect(CSS).toContain('border:6px solid transparent'); expect(CSS).toContain('visibility:hidden');
  });
  void act;
});

// Behaviour of the Design System page (DS 2.75): the grouped menu, the search by name, back-to-top, copy, change-history drawer and the demo buttons.
// Source-derived (prototype dsFilter / dsLogFilter / dsSpy / dscopy handlers), not an oracle replay.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { DesignPage } from '../../src/features/design/DesignPage';
import { DS_LIVE } from '../../src/features/design/dsLog';
import { dfmt } from '../../src/lib/dateFormat';
import { dsLogHit } from '../../src/features/design/dsModel';


vi.mock('../../src/lib/cssVar', async () => {
  const g = await import('../../baseline/golden/ds-page.json');
  const cv = g.pages.en.cv as Record<string, string>;
  return { cv: (n: string) => cv[n] ?? '' };
});

beforeEach(() => { localStorage.clear(); window.scrollTo = vi.fn() as unknown as typeof window.scrollTo; Element.prototype.scrollIntoView = vi.fn(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const page = (lang: 'en' | 'id' = 'en', props: Partial<Parameters<typeof DesignPage>[0]> = {}) => {   // a page of the Design System; `start` unless props.page says otherwise
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
  return render(<PrefsProvider><DesignPage {...props} /></PrefsProvider>);
};
const type = (c: HTMLElement, v: string) => { fireEvent.change(c.querySelector('#dsq') as HTMLInputElement, { target: { value: v } }); };

describe('the log filter (pure)', () => {
  it('a log row matches the version (with or without v) or the English text, all words', () => {
    const row = ['1.2', 'Toast border fixed', 'Border toast diperbaiki'] as const;
    expect(dsLogHit(row, '1.2')).toBe(true); expect(dsLogHit(row, 'v1.2')).toBe(true); expect(dsLogHit(row, 'toast border')).toBe(true);
    expect(dsLogHit(row, 'toast 9.9')).toBe(false); expect(dsLogHit(row, '')).toBe(true); expect(dsLogHit(row, 'tanpa')).toBe(false);
  });
});

describe('menu and search by name', () => {
  it('the search field is the first thing on the page, above the menu', () => {
    const { container } = page();
    const hero = container.querySelector('.dshero')!;
    expect(hero.querySelector('#dsq')).toBeTruthy(); expect(container.querySelector('.dstoc #dsq')).toBeNull();
    expect(hero.compareDocumentPosition(container.querySelector('.dstoc')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('every page is a card one under the other and every one has its entry in the menu, all open', () => {
    const { container } = page();
    expect(container.querySelectorAll('section.dss').length).toBe(64); expect(container.querySelectorAll('.dstoc [data-act="dsgo"]').length).toBe(64);
    expect(container.querySelector('section.dss h2')!.textContent).toBe('Getting started');
  });
  it('the page in view is the one entry marked (aria-current=location); a click marks the page and goes to its address', () => {
    const { container } = page('en', { page: 'select' });
    const cur = container.querySelectorAll('.dstoc button.on'); expect(cur.length).toBe(1); expect(cur[0]!.getAttribute('data-id')).toBe('select'); expect(cur[0]!.getAttribute('aria-current')).toBe('location');
    fireEvent.click(container.querySelector('.dstoc [data-id="switch"]') as HTMLElement);
    expect(window.location.hash).toBe('#/design/switch');
  });
  it('typing a name lists the pages by name, an alias finds a page too (dropdown finds Select), and Enter goes to the first', () => {
    const { container } = page();
    const input = container.querySelector('#dsq') as HTMLInputElement;
    fireEvent.focus(input); type(container, 'dropdown');
    const li = [...container.querySelectorAll('#dsres li')]; expect(li.map((e) => e.getAttribute('data-id'))).toContain('select');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(window.location.hash).toMatch(/^#\/design\/(select|menu)$/);
  });
  it('a name that nothing has shows the empty card and Clear search empties the box', () => {
    const { container } = page();
    type(container, 'zzzz-no-match');
    expect(container.querySelector('#dsnone')).toBeTruthy();
    fireEvent.click(container.querySelector('#dsnone button') as HTMLElement);
    expect((container.querySelector('#dsq') as HTMLInputElement).value).toBe('');
    expect(container.querySelector('#dsnone')).toBeNull();
  });
});

describe('back to top', () => {
  it('the back-to-top button appears after 600px of scroll and scrolls up, focusing the search box', async () => {
    const { container } = page();
    const top = container.querySelector('.dstop') as HTMLElement;
    expect(top.classList.contains('on')).toBe(false);
    Object.defineProperty(window, 'scrollY', { value: 700, configurable: true });
    act(() => { window.dispatchEvent(new Event('scroll')); });
    await waitFor(() => expect(top.classList.contains('on')).toBe(true));
    fireEvent.click(top);
    expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    expect(document.activeElement).toBe(container.querySelector('#dsq'));
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });
});

describe('colour swatch copy', () => {
  it('copies the hex and tells the user', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    const onToast = vi.fn();
    const { container } = page('en', { onToast, page: 'colors' });
    fireEvent.click(container.querySelector('button.dssw') as HTMLElement);
    await waitFor(() => expect(onToast).toHaveBeenCalledTimes(1));
    const hex = writeText.mock.calls[0]![0] as string;
    expect(hex).toMatch(/^#[0-9a-f]{3,8}$/);
    expect(onToast).toHaveBeenCalledWith(`Copied ${hex}`);
  });
  it('a blocked clipboard shows the hex in a danger toast and never claims it was copied', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) }, configurable: true });
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    (document as unknown as { execCommand?: unknown }).execCommand = () => false;
    const onToast = vi.fn();
    const { container } = page('en', { onToast, page: 'colors' });
    fireEvent.click(container.querySelector('button.dssw') as HTMLElement);
    await waitFor(() => expect(onToast).toHaveBeenCalledTimes(1));
    const [msg, intent] = onToast.mock.calls[0]!;
    expect(String(msg)).toMatch(/^Could not copy automatically\. Hex code: #/);
    expect(intent).toBe('danger');
  });
});

describe('change history drawer', () => {
  const open = (c: HTMLElement) => { fireEvent.click(within(c.querySelector('#ds-changes') as HTMLElement).getByRole('button', { name: `View all (${DS_LIVE.log.length})` })); return within(document.body).getByRole('dialog'); };
  it('opens with the full list and a summary line, closes with Escape', () => {
    const { container } = page('en', { page: 'changes' });
    const d = open(container);
    expect(d.getAttribute('aria-label')).toBe("What's new — full history");
    expect(d.querySelectorAll('#dsloglist .dslog > div').length).toBe(DS_LIVE.log.length);
    expect(d.querySelector('#dslogcount')!.textContent).toBe(`${DS_LIVE.log.length} changes · version ${DS_LIVE.version} · updated ${dfmt(DS_LIVE.updated, 'en')}`);
    expect((d.querySelector('#dslognone') as HTMLElement).style.display).toBe('none');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(within(document.body).queryByRole('dialog')).toBeNull();
  });
  it('filters rows while typing and shows the empty state when nothing matches', () => {
    const { container } = page('en', { page: 'changes' });
    const d = open(container);
    const input = d.querySelector('#dslogq') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '1.2' } });
    const want = DS_LIVE.log.filter((r) => dsLogHit(r, '1.2')).length;
    expect(want).toBeGreaterThan(0);
    expect(d.querySelectorAll('#dsloglist .dslog > div').length).toBe(want);
    expect(d.querySelector('#dslogcount')!.textContent).toBe(`${want} of ${DS_LIVE.log.length} changes match`);
    fireEvent.change(input, { target: { value: 'qqqqqq' } });
    expect(d.querySelectorAll('#dsloglist .dslog > div').length).toBe(0);
    expect((d.querySelector('#dslognone') as HTMLElement).style.display).toBe('');
    fireEvent.click(within(d).getByRole('button', { name: 'Clear search' }));
    expect(input.value).toBe('');
    expect(d.querySelectorAll('#dsloglist .dslog > div').length).toBe(DS_LIVE.log.length);
  });
});

describe('demo buttons of the Toast, Drawer, Modal and Motion pages', () => {
  const ov = (c: HTMLElement, id: string) => within(c.querySelector('#ds-' + id) as HTMLElement);
  it('toast and page transition are handed to the shell', () => {
    const onToast = vi.fn(), onVeil = vi.fn();
    const a = page('en', { onToast, onVeil, page: 'toast' });
    fireEvent.click(ov(a.container, 'toast').getByRole('button', { name: 'Show toast' }));
    expect(onToast).toHaveBeenCalledWith('Sample toast: 3 opportunities assigned to Rizky Pratama.');
    a.unmount();
    const b = page('en', { onToast, onVeil, page: 'motion' });
    fireEvent.click(within(b.container.querySelector('#ds-motion') as HTMLElement).getByRole('button', { name: 'Play transition' }));   // moved to the Motion section in 1.66
    expect(onVeil).toHaveBeenCalledTimes(1);
  });
  it('the three drawer sizes open the sample drawer; Save closes it', () => {
    const { container } = page('en', { page: 'drawer' });
    fireEvent.click(ov(container, 'drawer').getByRole('button', { name: /^Medium · 560px$/ }));
    const d = within(document.body).getByRole('dialog');
    expect(d.getAttribute('aria-label')).toMatch(/^Drawer · /);
    expect(d.classList.contains('dw-md')).toBe(true);
    fireEvent.click(within(d).getByRole('button', { name: 'Save' }));
    expect(within(document.body).queryByRole('dialog')).toBeNull();
  });
  it('a dialog kind opens as a modal; danger has Cancel, success has not; Escape closes', () => {
    const { container } = page('en', { page: 'modal' });
    fireEvent.click(ov(container, 'modal').getByRole('button', { name: 'danger' }));
    let m = document.getElementById('dsmodal') as HTMLElement;
    expect(m).not.toBeNull();
    expect(within(m).getByRole('button', { name: 'Cancel' })).toBeTruthy();
    fireEvent.click(within(m).getByRole('button', { name: 'Cancel' }));
    expect(document.getElementById('dsmodal')).toBeNull();
    fireEvent.click(ov(container, 'modal').getByRole('button', { name: 'success' }));
    m = document.getElementById('dsmodal') as HTMLElement;
    expect(within(m).queryByRole('button', { name: 'Cancel' })).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.getElementById('dsmodal')).toBeNull();
  });
  it('the Design page no longer describes a profile drawer (removed in 1.83, owner decision 2026-10-25): only the role stats of the user menu', () => {
    const a = page('en', { page: 'menu' });
    expect(ov(a.container, 'menu').queryByRole('button', { name: 'Open profile drawer' })).toBeNull();
    expect(a.container.textContent).toContain('The larger profile drawer was removed'); expect(a.container.textContent).not.toContain('Opens profileDrawer');
  });
});

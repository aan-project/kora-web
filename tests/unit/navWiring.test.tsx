// Navigation / overlay components driven with real DOM events in jsdom. Expected behaviour comes from reading the prototype source
// (actions tab, pg, cctog, dsstep, dssg, Escape handler order); it is not a golden replay of the oracle.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { Accordion } from '../../src/design-system/components/Accordion';
import { Drawer } from '../../src/design-system/components/Drawer';
import { Dialog, Modal } from '../../src/design-system/components/Modal';
import { Pagination } from '../../src/design-system/components/Pagination';
import { SegmentedControl } from '../../src/design-system/components/SegmentedControl';
import { Wizard } from '../../src/design-system/components/Wizard';
import { Tabs } from '../../src/design-system/components/Tabs';

const P = (ui: React.ReactElement) => render(<PrefsProvider>{ui}</PrefsProvider>);
beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); });

describe('Tabs', () => {
  it('click reports the tab value; selection is controlled', () => {
    const on = vi.fn();
    function H() { const [a, setA] = useState('all'); return <Tabs items={[['all', 'All'], ['mine', 'Mine', 3]]} active={a} onChange={(v) => { on(v); setA(v); }} />; }
    P(<H />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    fireEvent.click(tabs[1]!);
    expect(on).toHaveBeenCalledWith('mine');
    expect(screen.getAllByRole('tab').map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true']);
  });
});

describe('Pagination', () => {
  const base = { total: 120, start: 50, shown: 10, pages: 12, page: 6, rpp: 10, size: 'md' };
  it('buttons report their target; rows-per-page reports a number', () => {
    const onPage = vi.fn(), onRpp = vi.fn();
    const { container } = P(<Pagination {...base} onPage={onPage} onRpp={onRpp} />);
    for (const n of ['prev', 'next']) fireEvent.click(screen.getByLabelText(n));   // DS 2.92 (TB-27): only the two arrows; the first and the last page are numbers
    fireEvent.click(screen.getByText('1')); fireEvent.click(screen.getByText('7')); fireEvent.click(screen.getByText('12'));
    expect(onPage.mock.calls.map((c) => c[0])).toEqual(['prev', 'next', 1, 7, 12]);
    fireEvent.change(container.querySelector('select')!, { target: { value: '25' } });
    expect(onRpp).toHaveBeenCalledWith(25);
  });
  it('prev is disabled on page 1 and next on the last page; the current page is highlighted', () => {
    const { container, rerender } = P(<Pagination {...base} start={0} page={1} />);
    const dis = () => ['prev', 'next'].map((n) => (screen.getByLabelText(n) as HTMLButtonElement).disabled);
    expect(dis()).toEqual([true, false]);
    expect(container.querySelector('.b-soft')?.textContent).toBe('1');
    rerender(<PrefsProvider><Pagination {...base} start={110} page={12} /></PrefsProvider>);
    expect(dis()).toEqual([false, true]);
  });
  it('works without handlers and shows the empty text for no rows', () => {
    const { container } = P(<Pagination {...base} total={0} start={0} shown={0} pages={1} page={1} />);
    fireEvent.click(screen.getByText('1'));
    expect(container.querySelector('.ctr')?.textContent).toMatch(/\S/);
    expect(container.querySelector('.ctr')?.textContent).not.toMatch(/\d/);
  });
});

describe('Accordion', () => {
  it('toggles aria-expanded, hidden and the open class; focus stays on the toggle', () => {
    const on = vi.fn();
    const { container } = P(<Accordion id="c1" title="T" sum="S" onToggle={on}><p>B</p></Accordion>);
    const b = screen.getByRole('button');
    const body = container.querySelector('#c1-b') as HTMLElement;
    expect([b.getAttribute('aria-expanded'), body.hidden, container.querySelector('.acc')!.classList.contains('open')]).toEqual(['false', true, false]);
    b.focus(); fireEvent.click(b);
    expect([b.getAttribute('aria-expanded'), body.hidden, container.querySelector('.acc')!.classList.contains('open')]).toEqual(['true', false, true]);
    expect(document.activeElement).toBe(b);
    fireEvent.click(b);
    expect(on.mock.calls.map((c) => c[0])).toEqual([true, false]);
    expect(b.getAttribute('aria-expanded')).toBe('false');
  });
  it('starts open when asked; a forced card stays open, ignores clicks and has no chevron', () => {
    const on = vi.fn();
    const { container } = P(<><Accordion id="a" title="A" open><p>x</p></Accordion><Accordion id="f" title="F" force onToggle={on}><p>y</p></Accordion></>);
    expect((container.querySelector('#a-b') as HTMLElement).hidden).toBe(false);
    const fb = container.querySelector('#f .acc-b') as HTMLElement;
    fireEvent.click(fb);
    expect(on).not.toHaveBeenCalled();
    expect([fb.getAttribute('aria-expanded'), fb.getAttribute('aria-disabled'), (container.querySelector('#f-b') as HTMLElement).hidden, fb.querySelector('.ic')]).toEqual(['true', 'true', false, null]);
  });
});

describe('Wizard', () => {
  it('clicking a step reports its index; only the current step has aria-current', () => {
    const on = vi.fn();
    const steps = [{ label: 'A' }, { label: 'B' }, { label: 'C', err: true }];
    const { container } = P(<Wizard id="s" steps={steps} cur={1} onStep={on} />);
    const bs = Array.from(container.querySelectorAll('button'));
    expect(bs.map((b) => b.getAttribute('aria-current'))).toEqual([null, 'step', null]);
    expect(bs[2]!.getAttribute('aria-label')).toBe('C: Needs attention');
    fireEvent.click(bs[2]!); fireEvent.click(bs[0]!);
    expect(on.mock.calls.map((c) => c[0])).toEqual([2, 0]);
  });
});

describe('SegmentedControl', () => {
  const items = [['a', 'A'], ['b', 'B'], ['c', 'C']] as const;
  function H() { const [v, setV] = useState('a'); return <SegmentedControl id="g" items={items} val={v} aria="V" onChange={setV} />; }
  it('the thumb stays still on first render, then slides from the previous index after a change', () => {
    const { container } = P(<H />);
    const th = () => container.querySelector('.sgc-th') as HTMLElement;
    const g = () => container.querySelector('.sgc') as HTMLElement;
    expect([th().classList.contains('mv'), g().style.getPropertyValue('--seg-to')]).toEqual([false, '0']);
    fireEvent.click(screen.getAllByRole('radio')[2]!);
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'false', 'true']);
    expect([th().classList.contains('mv'), th().style.getPropertyValue('--seg-from'), g().style.getPropertyValue('--seg-to')]).toEqual([true, '0', '2']);
    fireEvent.click(screen.getAllByRole('radio')[2]!);
    expect(th().classList.contains('mv')).toBe(false);
  });
  it('is controlled: without a parent update the selection does not change', () => {
    const on = vi.fn();
    P(<SegmentedControl id="g" items={items} val="a" onChange={on} />);
    fireEvent.click(screen.getAllByRole('radio')[1]!);
    expect(on).toHaveBeenCalledWith('b');
    expect(screen.getAllByRole('radio')[0]!.getAttribute('aria-checked')).toBe('true');
  });
});

describe('Modal / Dialog', () => {
  it('Escape and scrim click close; no focus is taken (as in the prototype)', () => {
    const close = vi.fn();
    const before = document.activeElement;
    P(<Modal title="T" body="B" onClose={close} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByTestId('scrim'));
    expect(close).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(before);
  });
  it('Dialog buttons call their handlers; null hides a button', () => {
    const ok = vi.fn(), no = vi.fn();
    const { rerender } = P(<Dialog kind="danger" ok={{ onClick: ok }} cancel={{ label: 'Keep', onClick: no }} />);
    fireEvent.click(screen.getByText('Delete')); fireEvent.click(screen.getByText('Keep'));
    expect([ok.mock.calls.length, no.mock.calls.length]).toEqual([1, 1]);
    rerender(<PrefsProvider><Dialog kind="danger" cancel={null} /></PrefsProvider>);
    expect(screen.queryByText('Cancel')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button').className).toContain('full');
  });
});

describe('Drawer', () => {
  it('close, back and scrim call their handlers; focus enters the drawer and returns to the opener on close', () => {
    const close = vi.fn(), back = vi.fn();
    const opener = document.createElement('button'); document.body.appendChild(opener); opener.focus();
    const { unmount } = P(<Drawer title="D" back="Back" onClose={close} onBack={back}><p>x</p></Drawer>);
    expect(document.activeElement).toBe(screen.getByRole('dialog'));
    fireEvent.click(screen.getByTestId('dclose')); fireEvent.click(screen.getByTestId('dback')); fireEvent.click(screen.getByTestId('scrim'));
    expect([close.mock.calls.length, back.mock.calls.length]).toEqual([2, 1]);
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });
  it('Escape closes; after unmount Escape does nothing', () => {
    const close = vi.fn();
    const { unmount } = P(<Drawer title="D" onClose={close} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(1);
    unmount();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(1);
  });
  it('a modal above a drawer takes Escape first; then the drawer', () => {
    const dc = vi.fn(), mc = vi.fn();
    function H() { const [m, setM] = useState(true); return <><Drawer title="D" onClose={dc} />{m ? <Modal title="M" onClose={() => { mc(); setM(false); }} /> : null}</>; }
    P(<H />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect([mc.mock.calls.length, dc.mock.calls.length]).toEqual([1, 0]);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect([mc.mock.calls.length, dc.mock.calls.length]).toEqual([1, 1]);
  });
  it('close label stays "Close" and the markup keeps the dialog contract', () => {
    P(<Drawer title="T" size="lg" layer="prof" onClose={() => {}} />);
    const d = screen.getByRole('dialog');
    expect(d.className).toBe('drawer prof dw-lg');
    expect([d.getAttribute('aria-modal'), d.getAttribute('aria-label'), screen.getByTestId('dclose').getAttribute('aria-label')]).toEqual(['true', 'T', 'Close']);
  });
});

// Rule guards of DS 2.81 (owner report 2026-11-13): a table sorts by its headers wherever it is a list of records (TB-25), the popover of a field is not clipped (FP-01), no native date field (FP-02).
import { readdirSync, readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DateField } from '../../../src/design-system/components/Pickers';
import { ListTable } from '../../../src/features/shared/ListTable';
import { sortRows } from '../../../src/features/shared/tableSort';
import { joinDt, splitDt, TIME_OPTS } from '../../../src/features/shared/dateTime';

beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); document.getElementById('overlay')?.remove(); vi.restoreAllMocks(); });
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : /\.tsx?$/.test(e.name) ? [d + '/' + e.name] : []));

describe('a table sorts by its headers (TB-25)', () => {
  const rows = [{ id: 'r10', n: 'Eka', k: 30, d: '2026-03-01' }, { id: 'r2', n: 'Budi', k: 4, d: '2026-01-05' }, { id: 'r1', n: 'Dewi', k: 100, d: '2026-02-02' }, { id: 'r3', n: 'Ayu', k: 4, d: '2026-04-09' }];
  const mount = () => render(<PrefsProvider><ListTable id="t-sort" rows={rows} rowKey={(r) => r.id} first={{ k: 'id', h: 'ID', cell: (r) => r.id, text: (r) => r.id }}
    cols={[{ k: 'n', h: 'Name', cell: (r) => r.n, text: (r) => r.n }, { k: 'k', h: 'Count', num: true, cell: (r) => String(r.k), text: (r) => String(r.k), sort: (r) => r.k }, { k: 'd', h: 'Date', cell: (r) => r.d, text: (r) => r.d, sort: false }]} rpp={3} /></PrefsProvider>);
  const ids = (c: HTMLElement) => [...c.querySelectorAll('tbody tr td:first-child')].map((e) => e.textContent);
  const th = (c: HTMLElement, h: string) => [...c.querySelectorAll('th')].find((x) => x.textContent === h)!;
  it('[TB-25] a click sorts up, the second click down, the third puts the rows back; the header says aria-sort and shows the arrow; the page goes back to the first', () => {
    const { container } = mount(); expect(ids(container)).toEqual(['r10', 'r2', 'r1']);
    fireEvent.click(th(container, 'Name')); expect(ids(container)).toEqual(['r3', 'r2', 'r1']); expect(th(container, 'Name').getAttribute('aria-sort')).toBe('ascending'); expect(th(container, 'Name').classList.contains('dt-ordering-asc')).toBe(true);
    fireEvent.click(th(container, 'Name')); expect(ids(container)).toEqual(['r10', 'r1', 'r2']); expect(th(container, 'Name').getAttribute('aria-sort')).toBe('descending');
    fireEvent.click(th(container, 'Name')); expect(ids(container)).toEqual(['r10', 'r2', 'r1']); expect(th(container, 'Name').getAttribute('aria-sort')).toBe('none');
  });
  it('[TB-25] a number sorts as a number (2 before 10, 100 last), a tie keeps the order of the rows, the first column sorts the ids as numbers inside the text (r2 before r10), Enter and Space do what a click does', () => {
    const { container } = mount();
    fireEvent.click(th(container, 'Count')); expect(ids(container)).toEqual(['r2', 'r3', 'r10']);   // 4, 4 (r2 stays before r3: the order of the rows), 30
    fireEvent.click(th(container, 'ID')); expect(ids(container)).toEqual(['r1', 'r2', 'r3']);
    fireEvent.keyDown(th(container, 'ID'), { key: 'Enter' }); expect(ids(container)).toEqual(['r10', 'r3', 'r2']);
    fireEvent.keyDown(th(container, 'ID'), { key: ' ' }); expect(th(container, 'ID').getAttribute('aria-sort')).toBe('none');
  });
  it('[TB-25] a column given `sort: false` is not sortable (no aria-sort, no handler)', () => {
    const { container } = mount(); const d = th(container, 'Date'); expect(d.hasAttribute('aria-sort')).toBe(false); fireEvent.click(d); expect(ids(container)).toEqual(['r10', 'r2', 'r1']);
  });
  it('[TB-25] sortRows: stable, numeric inside text, numbers as numbers', () => {
    expect(sortRows(['R10', 'R2', 'r1'], (x) => x, 1, 'en')).toEqual(['r1', 'R2', 'R10']);
    expect(sortRows([{ a: 2, i: 1 }, { a: 1, i: 2 }, { a: 2, i: 3 }], (x) => x.a, -1, 'en').map((x) => x.i)).toEqual([1, 3, 2]);
  });
  it('[TB-25] every list of records is sortable: Problem reports, Users, Audit log, Data sources and the monitoring and detection tables use the sort of the table', () => {
    for (const f of ['src/features/shared/ListTable.tsx', 'src/features/admin/UsersView.tsx', 'src/features/log/LogViews.tsx', 'src/features/integration/IntegrationView.tsx']) expect(readFileSync(f, 'utf8'), f).toContain('useTableSort');
    expect(readFileSync('src/features/issues/IssuesPage.tsx', 'utf8')).toContain('<ListTable'); expect(readFileSync('src/features/issues/IssuesPage.tsx', 'utf8')).toMatch(/k: 'time'[^\n]*sort: \(r\) => r\.at/);
  });
});

describe('the popover of a field is not clipped (FP-01)', () => {
  const rectOf = (top: number) => vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) { const t = this.classList.contains('fdt') ? top : 0, w = this.classList.contains('fdt') ? 300 : 0; return { x: 50, y: t, left: 50, top: t, right: 50 + w, bottom: t + (w ? 80 : 0), width: w, height: w ? 80 : 0, toJSON: () => ({}) } as DOMRect; });
  it('[FP-01] with the overlay host the calendar is drawn in it (`.fpop-fix`, fixed under the field), not inside the field; a press inside it does not close it; Escape does', () => {
    const host = document.createElement('div'); host.id = 'overlay'; document.body.appendChild(host); rectOf(100);
    const r = render(<PrefsProvider><DateField id="d1" label="Day" /></PrefsProvider>);
    fireEvent.click(r.container.querySelector('button.ib')!);
    const fix = host.querySelector<HTMLElement>('.fpop-fix')!; expect(fix).toBeTruthy(); expect(r.container.querySelector('.fpop')).toBeNull(); expect(fix.querySelector('.fpop.dp')).toBeTruthy();
    expect(fix.style.top).toBe('188px'); expect(fix.style.left).toBe('50px');   // under the field: its bottom (180) and 8px
    fireEvent.mouseDown(fix.querySelector('.dpd')!); expect(host.querySelector('.fpop-fix')).toBeTruthy();
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }); expect(host.querySelector('.fpop-fix')).toBeNull();
  });
  it('[FP-01] the popover follows its field when the page scrolls and closes when the field leaves the screen', () => {
    const host = document.createElement('div'); host.id = 'overlay'; document.body.appendChild(host); const spy = rectOf(100);
    const r = render(<PrefsProvider><DateField id="d2" label="Day" /></PrefsProvider>); fireEvent.click(r.container.querySelector('button.ib')!);
    expect(host.querySelector<HTMLElement>('.fpop-fix')!.style.top).toBe('188px');
    spy.mockRestore(); rectOf(40); act(() => { window.dispatchEvent(new Event('scroll')); }); expect(host.querySelector<HTMLElement>('.fpop-fix')!.style.top).toBe('128px');
    spy.mockRestore(); rectOf(-900); act(() => { window.dispatchEvent(new Event('scroll')); }); expect(host.querySelector('.fpop-fix')).toBeNull();
  });
  it('[FP-01] every popover of a field (calendar, multi-select, rich select, country list) is placed by `float`', () => {
    for (const f of ['Pickers.tsx', 'Phone.tsx']) { const s = readFileSync('src/design-system/components/' + f, 'utf8'); expect(s, f).not.toMatch(/\{pop\.open \? <(CalendarPop|MsPop|CcPop)/); expect(s, f).toContain('pop.float('); }
  });
});

describe('no native date field (FP-02)', () => {
  it('[FP-02] no field of the product is an input of type date, datetime-local, time or month: a date is a DateField, a time is a Select', () => {
    const bad = walk('src').filter((f) => !f.endsWith('Field.tsx') && /type=("|')(date|datetime-local|time|month)\1|type=\{[^}]*'date'/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
  it('[FP-02] DateField: the days outside min and max are disabled, a value set from outside moves the field, the hidden ISO input commits', () => {
    const got: string[] = [], r = render(<PrefsProvider><DateField id="d3" label="Day" from="2026-11-13" min="2026-11-10" max="2026-11-20" onChange={(f) => got.push(f)} /></PrefsProvider>);
    fireEvent.click(r.container.querySelector('button.ib')!);
    const off = [...r.container.querySelectorAll<HTMLButtonElement>('.dpd')].filter((b) => b.disabled).map((b) => b.dataset.d!); expect(off).toContain('2026-11-09'); expect(off).toContain('2026-11-21'); expect(off).not.toContain('2026-11-15');
    fireEvent.change(r.container.querySelector('input.dt-n')!, { target: { value: '2026-11-18' } }); expect(got).toEqual(['2026-11-18']); expect((r.container.querySelector('#d3') as HTMLInputElement).value).toMatch(/18/);
    r.rerender(<PrefsProvider><DateField id="d3" label="Day" from="2026-11-12" onChange={(f) => got.push(f)} /></PrefsProvider>); expect((r.container.querySelector('input.dt-n') as HTMLInputElement).value).toBe('2026-11-12');
  });
  it('[FP-02] a date and a time in one string: 96 times in steps of 15 minutes, split and join', () => {
    expect(TIME_OPTS).toHaveLength(96); expect(TIME_OPTS[1]![0]).toBe('00:15'); expect(TIME_OPTS[95]![0]).toBe('23:45');
    expect(splitDt('2026-11-13T14:37')).toEqual({ d: '2026-11-13', tm: '14:30' }); expect(splitDt('')).toEqual({ d: '', tm: '09:00' }); expect(joinDt('2026-11-13', '10:15')).toBe('2026-11-13T10:15'); expect(joinDt('', '10:15')).toBe('');
  });
});

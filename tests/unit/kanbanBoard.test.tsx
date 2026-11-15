// KanbanBoard / KanbanCard (docs/design-system/kanban-spec.md section 3): generic, presentational, no drag and drop.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { KanbanBoard } from '../../src/design-system/components/KanbanBoard';
import { KanbanCard } from '../../src/design-system/components/KanbanCard';

afterEach(cleanup);
const cols = [{ key: 'a', label: 'Alpha', intent: 'info', icon: 'local_fire_department' }, { key: 'b', label: 'Beta', intent: 'success', icon: 'task_alt' }, { key: 'c', label: 'Gamma', intent: 'neutral', icon: 'block' }];
const items = [{ id: '1', col: 'b' }, { id: '2', col: 'a' }, { id: '3', col: 'a' }];
const board = () => render(<PrefsProvider><KanbanBoard columns={cols} items={items} columnOf={(x) => x.col} keyOf={(x) => x.id} emptyText="Nothing here" aria="Board"
  renderCard={(x) => <KanbanCard id={x.id} title={'T' + x.id} desc="d" priority={<b>P</b>} due="soon" owner="Owner" actions={<a href="#/x">View</a>} menu={<button type="button">More</button>} />} /></PrefsProvider>);

describe('KanbanBoard', () => {
  it('renders one labelled lane per column, in the given order, with counts', () => {
    const { container } = board();
    const lanes = Array.from(container.querySelectorAll('section.kbl'));
    expect(lanes.map((l) => l.getAttribute('aria-label'))).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(lanes.map((l) => l.querySelector('.kbn')!.textContent)).toEqual(['2', '1', '0']);
    expect(container.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe('Board');
  });
  it('calls renderCard once per item and puts each card in its column', () => {
    const { container } = board();
    expect(Array.from(container.querySelectorAll('section[data-col="a"] .kbk')).map((c) => c.getAttribute('data-id'))).toEqual(['2', '3']);
    expect(container.querySelectorAll('.kbk')).toHaveLength(3);
  });
  it('an empty column shows the empty text in a dashed box and no list', () => {
    const { container } = board();
    const gamma = container.querySelector('section[data-col="c"]')!;
    expect(gamma.querySelector('.kbe')!.textContent).toBe('Nothing here');
    expect(gamma.querySelector('ul')).toBeNull();
  });
  it('[BD-09] the lane header is the one badge with the status icon and no pulse (BD-01, owner decision 13 of 2026-10-26)', () => {
    const { container } = board();
    const a = container.querySelector('section[data-col="a"] header .bdg')!; expect(a.className).toContain('bdg-u'); expect(a.className).toContain('i-info'); expect(a.querySelector('.ic')!.getAttribute('data-ic')).toBe('local_fire_department');
    expect(container.querySelector('.dbg')).toBeNull(); expect(container.querySelector('.live')).toBeNull();
  });
  it('has no drag and drop: nothing is draggable and the card itself is not focusable', () => {
    const { container } = board();
    expect(container.querySelector('[draggable]')).toBeNull();
    container.querySelectorAll('.kbk').forEach((c) => { expect(c.hasAttribute('tabindex')).toBe(false); expect(c.getAttribute('role')).toBeNull(); });
  });
});

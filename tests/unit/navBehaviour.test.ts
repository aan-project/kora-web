// Pure logic of the navigation components. Expected values are derived by hand from the prototype source (Pagination(), the `pg` action, StepNav(),
// SegToggle(), Modal()); they are NOT golden event replays (those handlers are bound to the whole-app render).
import { describe, expect, it } from 'vitest';
import { MD_INT, modalKind, pgTarget, pgWindow, segIndex, stepBarWidth, stepPad, stepState } from '../../src/domain/nav';

describe('pagination window and targets', () => {
  it.each([[1, 3, [1, 2, 3]], [2, 3, [1, 2, 3]], [1, 12, [1, 2, 3, 4, 5]], [3, 12, [1, 2, 3, 4, 5]], [6, 12, [4, 5, 6, 7, 8]], [11, 12, [8, 9, 10, 11, 12]], [12, 12, [8, 9, 10, 11, 12]], [1, 1, [1]]])('window(page %i of %i)', (page, pages, w) => {
    expect(pgWindow(page, pages)).toEqual(w);
  });
  it('targets', () => {
    expect(pgTarget('first', 5, 9)).toBe(1);
    expect(pgTarget('last', 5, 9)).toBe(9);
    expect(pgTarget('prev', 5, 9)).toBe(4);
    expect(pgTarget('prev', 1, 9)).toBe(1);
    expect(pgTarget('next', 5, 9)).toBe(6);
    expect(pgTarget('next', 9, 9)).toBe(9);
    expect(pgTarget(7, 5, 9)).toBe(7);
  });
});

describe('step and segment helpers', () => {
  it('step state: error wins, then done / current / todo', () => {
    expect([0, 1, 2, 3].map((i) => stepState(i, 1, i === 3))).toEqual(['done', 'cur', 'todo', 'err']);
    expect(stepState(1, 1, true)).toBe('err');
  });
  it('bar width and padding', () => {
    expect([0, 1, 2].map((i) => stepBarWidth(i, 1))).toEqual([100, 50, 0]);
    expect([0, 8, 9].map(stepPad)).toEqual(['01', '09', '10']);
  });
  it('segment index: unknown value falls back to 0', () => {
    const items = [['a', 'A'], ['b', 'B']] as const;
    expect([segIndex(items, 'b'), segIndex(items, 'zz'), segIndex(items, undefined)]).toEqual([1, 0, 0]);
  });
  it('modal kind: tone brand → confirm, unknown → confirm', () => {
    expect([modalKind({}), modalKind({ tone: 'brand' }), modalKind({ tone: 'danger' }), modalKind({ kind: 'zz' }), modalKind({ kind: 'progress' })]).toEqual(['confirm', 'confirm', 'danger', 'confirm', 'progress']);
    expect(MD_INT.progress).toBe('info');
  });
});

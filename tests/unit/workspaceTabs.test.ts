// PT-02: the model of the workspace tabs (the pages a person keeps open).
import { describe, expect, it } from 'vitest';
import { closeAll, closeOthers, closeTab, MAX_TABS, openTab, type WsTab } from '../../src/domain/nav/workspaceTabs';

const tab = (key: string): WsTab => ({ key, href: '#/' + key, route: key, title: key });
const keys = (l: readonly WsTab[]) => l.map((t) => t.key);

describe('workspace tabs model (PT-02)', () => {
  it('always has Home first', () => { expect(keys(openTab([], tab('customers')))).toEqual(['home', 'customers']); });
  it('adds a page once and keeps its place when opened again, with the newest address', () => {
    let l = openTab(openTab([], tab('customers')), tab('reports'));
    l = openTab(l, { ...tab('customers'), href: '#/customers?x', title: 'C' });
    expect(keys(l)).toEqual(['home', 'customers', 'reports']); expect(l[1]!.href).toBe('#/customers?x'); expect(l[1]!.title).toBe('C');
  });
  it(`holds ${MAX_TABS} at most: the oldest closes first, Home never, the new one never`, () => {
    let l: WsTab[] = [];
    for (let i = 1; i <= MAX_TABS; i++) l = openTab(l, tab('p' + i));
    expect(l).toHaveLength(MAX_TABS); expect(keys(l)).toEqual(['home', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']);
  });
  it('closing gives the neighbour to go to: the next one, else the one before', () => {
    const l = ['a', 'b'].reduce<WsTab[]>((x, k) => openTab(x, tab(k)), []);
    expect(closeTab(l, 'a').next!.key).toBe('b'); expect(closeTab(l, 'b').next!.key).toBe('a');
    expect(keys(closeTab(l, 'a').list)).toEqual(['home', 'b']);
  });
  it('Home cannot be closed; close others and close all keep Home', () => {
    const l = ['a', 'b'].reduce<WsTab[]>((x, k) => openTab(x, tab(k)), []);
    expect(keys(closeTab(l, 'home').list)).toEqual(['home', 'a', 'b']);
    expect(keys(closeOthers(l, 'b'))).toEqual(['home', 'b']); expect(keys(closeAll(l))).toEqual(['home']);
  });
});

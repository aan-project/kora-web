// M7 slice 7.2b: the recommendation panel equals the prototype's rxListCard() / rxDetailDrawer() / rxCmpDrawer() / rxNoDrawer() for roles, opportunity types, languages, scenarios (rc-*),
// alerts, selection and decision states, drawer tabs and form states (baseline/golden/rx-panel.json, captured from the frozen oracle).
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/rx-panel.json';
import { canon } from './helpers/canon';
import { renderRxCase, type RxCase } from './helpers/rxPanelFixture';

beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.cases.length).toBe(252); }); });

describe('markup equals the prototype', () => {
  for (const c of golden.cases as unknown as RxCase[]) {
    it(`${c.kind} ${c.oid} [${c.role} ${c.lang} ${c.fx.join('+')}${c.showX ? ' showX' : ''}${c.rxErr ? ' err:' + c.rxErr : ''}${c.cap ? ' cap' : ''}${c.sel ? ' sel:' + c.sel.status : ''}${c.dec ? ' dec:' + c.dec.reason : ''}${c.kind === 'detail' ? ' ' + c.tab + '#' + c.rid : ''}${c.kind === 'no' ? ' ' + JSON.stringify(c.no) : ''}]`, () => {
      expect(canon(renderRxCase(c))).toBe(canon(c.html));
    });
  }
});

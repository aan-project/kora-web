// M7 slice 7.2c: the Take Action drawer equals the prototype's takeDrawer() for roles, opportunities, languages, form errors, the take-action scenarios, opportunities that cannot be acted on,
// recommendation-prefilled forms and the confirmation view (baseline/golden/take-action.json, captured from the frozen oracle).
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/take-action.json';
import { canon } from './helpers/canon';
import { renderTakeCase, type TakeCase } from './helpers/takeFixture';

beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.cases.length).toBe(109); }); });

describe('markup equals the prototype', () => {
  for (const c of golden.cases as unknown as TakeCase[]) {
    it(`${c.oid} [${c.role} ${c.lang} ${c.fx.join('+')}${c.sel ? ' rec:' + c.sel.idx.join(',') : ''}${c.done ? ' done' : ''} ${JSON.stringify(c.set)}]`.slice(0, 200), () => {
      expect(canon(renderTakeCase(c))).toBe(canon(c.html));
    });
  }
});

// M8 slice 8.1: the Customer list equals the prototype's custListView() for 61 role / language / search / filter / paging / selection / column / scenario cases
// (baseline/golden/cust-list.json, captured from the frozen oracle without the table library: the plain page slice), and the page head equals pageHead('customers').
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/cust-list.json';
import { canon } from './helpers/canon';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { CustListHead } from '../../src/features/customers/CustListRoute';
import type { RoleKey } from '../../src/domain/roles/roles';
import { renderCustCase, type CustCase } from './helpers/custFixture';

beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle, no page errors, plain table', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.meta.dt).toBe(false); expect(golden.cases).toHaveLength(29); }); });   // was 61 until 2026-10-30: the cases of the removed roles Approver and Auditor were deleted (RL-01, docs/removed-checks-2026-10-30.md)

describe('markup equals custListView()', () => {
  for (const c of golden.cases as unknown as (CustCase & { html: string })[]) {
    it(`${c.name} [${c.role} ${c.lang} ${c.fx.join('+')}]`, () => { expect(canon(renderCustCase(c))).toBe(canon(c.html)); });
  }
});

describe("page head equals pageHead('customers')", () => {
  for (const h of golden.heads) {
    it(`${h.role} ${h.lang}`, () => {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: h.lang }));
      expect(canon(renderToStaticMarkup(<PrefsProvider><CustListHead role={h.role as RoleKey} /></PrefsProvider>))).toBe(canon(h.html));
    });
  }
});

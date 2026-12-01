// M7 slice 7.1: the Opportunities list equals the prototype's listView() for 71 role / language / search / filter / paging / selection / column / scenario cases
// (baseline/golden/opp-list.json, captured from the frozen oracle without the table library: the plain page slice).
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/opp-list.json';
import { sameCanon } from './helpers/canon';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { OppListHead } from '../../src/features/opportunities/OppListRoute';
import { renderOppCase, type OppCase } from './helpers/oppFixture';

beforeEach(() => { localStorage.clear(); });
// The prototype's stat cards (.stats) were removed from this page (kanban-spec section 2): left out of the comparison.
const noStats = (html: string) => { const t = document.createElement('template'); t.innerHTML = html; t.content.querySelector('.stats')?.remove(); return t.innerHTML; };

describe('golden provenance', () => { it('oracle, no page errors, plain table', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.meta.dt).toBe(false); expect(golden.cases).toHaveLength(67); }); });   // was 71 until 2026-10-30: the cases of the removed roles Approver and Auditor were deleted (RL-01, docs/removed-checks-2026-10-30.md)

describe('markup equals listView()', () => {
  // OS-01 (2026-12-01): the cases that filter on the status Assigned have no counterpart: the status is gone
  for (const c of (golden.cases as unknown as (OppCase & { html: string })[]).filter((x) => (x as unknown as { o?: { f?: { status?: string } } }).o?.f?.status !== 'assigned')) {
    it(`${c.name} [${c.role} ${c.lang} ${c.fx.join('+')}]`, () => { sameCanon(renderOppCase(c), noStats(c.html)); });
  }
});

describe('page head and permission banner equal pageHead(\'opportunities\')', () => {
  for (const h of golden.heads) {
    it(`${h.role} ${h.lang} actdeny=${h.actdeny}`, () => {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: h.lang }));
      sameCanon(renderToStaticMarkup(<PrefsProvider><OppListHead role={h.role} actdeny={h.actdeny} /></PrefsProvider>), h.html);
    });
  }
});

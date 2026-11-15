// M10 slice 10.3: the read-only engagement brief keeps the facts of the prototype's briefDrawer() (baseline/golden/marketing-brief.json, tools/m10_capture_brief.py). Since DS 2.67 it is the page BriefDetailPage (two columns), so the facts are compared, not the markup. Since DS 2.64 (rule DK-01, owner decision 2026-11-11) the drawer is only the read-only view (and the unavailable state); creating and editing a brief is a form PAGE, so the cases of the oracle that show the form or the saved screen are not rendered here (the page is covered by tests/unit/marketingFormPages.test.tsx).
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/marketing-brief.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { createSeed } from '../../src/domain/data';
import { createMkt, type BriefForm } from '../../src/domain/marketing';
import { BriefDetailPage, briefEditable } from '../../src/features/marketing/BriefDetailPage';
import { SCEN } from '../../src/scenarios/registry';
import { factsOf, missing } from './helpers/pageParity';

const D = createSeed();
interface Case { role: string; lang: string; table: string; sc: string[]; id: string | null; res: { perm: Record<string, boolean>; B: BriefForm; bs: { status: string; reqId: string } | null; html: string } }
const allCases = golden.cases as unknown as Case[];
/** The cases the drawer still renders: the unavailable state and the read-only view; the form and the saved screen moved to the page. */
const drawerCase = (c: Case): boolean => {
  const p = c.res.perm, mk = createMkt();
  if (c.res.bs) { const b = mk.briefs.find((x) => x.id === c.id)!; b.status = c.res.bs.status; b.reqId = c.res.bs.reqId; }
  if (SCEN.some((s) => s[1] === 'engagement-brief' && s[2] === 'briefdown' && c.sc.includes(s[0]))) return true;
  return !c.res.B.done && !briefEditable(mk, c.id, { create: { has: !!p.cr }, update: { has: !!p.up } });
};
const cases = allCases.filter(drawerCase);
const noop = () => undefined;
// yield a macrotask between cases: a long run of synchronous tests would otherwise starve the worker's RPC ("Timeout calling onTaskUpdate")
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });
beforeEach(() => { localStorage.clear(); });

const X = { onRetry: noop, onOpenReq: noop, onClose: noop };
function render(c: Case): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table }));
  const p = c.res.perm, mk = createMkt();
  if (c.res.bs) { const b = mk.briefs.find((x) => x.id === c.id)!; b.status = c.res.bs.status; b.reqId = c.res.bs.reqId; }
  const on = (fx: string) => SCEN.some((s) => s[1] === 'engagement-brief' && s[2] === fx && c.sc.includes(s[0]));
  const m = (has: boolean, can: boolean) => ({ has, can });
  const perms = { view: !!p.view, create: m(!!p.cr, !!p.ccr), update: m(!!p.up, !!p.cup), submit: m(!!p.su, !!p.csu), segCreate: m(!!p.sg, !!p.csg) };
  return renderToStaticMarkup(<PrefsProvider><BriefDetailPage B={c.res.B} mk={mk} D={D} on={on} perms={perms} actions={X} /></PrefsProvider>);
}
describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(allCases.length).toBe(488); expect(cases.length).toBeGreaterThan(0); }); });
describe('the page keeps the facts of the drawer', () => {
  cases.forEach((c, i) => {
    it(`${i} ${c.role} ${c.lang} ${c.id ?? 'new'} ${c.res.bs?.status ?? ''} ${c.sc.join('+')}`, () => { const out = document.createElement('div'); out.innerHTML = render(c); expect(missing(factsOf(c.res.html), out.textContent ?? '')).toEqual([]); expect(out.querySelector('.drawer')).toBeNull(); });
  });
});

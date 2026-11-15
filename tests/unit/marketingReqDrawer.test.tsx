// M10 slice 10.4: the engagement request page keeps the facts of the prototype's reqDrawer() (baseline/golden/marketing-req.json, tools/m10_capture_req.py). Since DS 2.67 it is the page ReqPage (two columns), so the facts are compared, not the markup.
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/marketing-req.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { createSeed } from '../../src/domain/data';
import { createMkt, type Brief, type Request } from '../../src/domain/marketing';
import { ReqPage, type ReqForm } from '../../src/features/marketing/ReqPage';
import { SCEN } from '../../src/scenarios/registry';
import { factsOf, missing } from './helpers/pageParity';

const D = createSeed();
interface Case { role: string; lang: string; table: string; sc: string[]; id: string; res: { perm: Record<string, boolean>; Q: ReqForm; R: Request; Bp: Brief | null; html: string } }
const cases = golden.cases as unknown as Case[];
const noop = () => undefined;
// yield a macrotask between cases: a long run of synchronous tests would otherwise starve the worker's RPC ("Timeout calling onTaskUpdate")
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });
beforeEach(() => { localStorage.clear(); });

const X = { onReason: noop, onNotes: noop, onMode: noop, onReview: noop, onRetry: noop, onOpenBrief: noop, onClose: noop };
function render(c: Case): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table }));
  const p = c.res.perm, mk = createMkt();
  mk.reqs[mk.reqs.findIndex((x) => x.id === c.id)] = c.res.R;
  if (c.res.Bp) mk.briefs[mk.briefs.findIndex((x) => x.id === c.res.Bp!.id)] = c.res.Bp;
  const on = (fx: string) => SCEN.some((s) => s[1] === 'engagement-request' && s[2] === fx && c.sc.includes(s[0]));
  const perms = { review: { has: !!p.rv, can: !!p.crv }, briefView: !!p.bv, briefUpdate: { has: !!p.bu, can: !!p.cbu }, navOpps: !!p.no };
  return renderToStaticMarkup(<PrefsProvider><ReqPage Q={c.res.Q} mk={mk} D={D} on={on} perms={perms} actions={X} /></PrefsProvider>);
}
describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(cases.length).toBe(864); }); });
describe('the page keeps the facts of the drawer', () => {
  cases.forEach((c, i) => {
    it(`${i} ${c.role} ${c.lang} ${c.id} ${c.res.R.status} ${c.sc.join('+')}`, () => { const out = document.createElement('div'); out.innerHTML = render(c); expect(missing(factsOf(c.res.html), out.textContent ?? '')).toEqual([]); expect(out.querySelector('.drawer')).toBeNull(); });
  });
});

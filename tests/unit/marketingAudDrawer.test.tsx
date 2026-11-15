// M10 slice 10.2: the add-to-audience drawer equals the prototype's toaDrawer() (baseline/golden/marketing-aud.json, tools/m10_capture_aud.py). The audience builder (audDrawer) is a stepper form PAGE since DS 2.64 (rule DK-01, owner decision 2026-11-11): its 'aud' cases of the oracle are no longer rendered here (the page is covered by tests/unit/marketingFormPages.test.tsx).
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/marketing-aud.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { createSeed } from '../../src/domain/data';
import { createMkt, type AudForm } from '../../src/domain/marketing';
import { ToaDrawer } from '../../src/features/marketing/ToaDrawer';
import { canon } from './helpers/canon';

const D = createSeed(), mk = createMkt();
interface Case { kind: string; role: string; lang: string; table: string; sc: string[]; cids: string[]; tseg: string; terr: string; res: { perm: Record<string, boolean>; A?: AudForm; html?: string } }
const allCases = golden.cases as unknown as Case[];
const cases = allCases.filter((c) => c.kind === 'toa');
const noop = () => undefined;
// yield a macrotask between cases: a long run of synchronous tests would otherwise starve the worker's RPC ("Timeout calling onTaskUpdate")
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });
beforeEach(() => { localStorage.clear(); });

function render(c: Case): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table }));
  const p = c.res.perm;
  if (c.kind === 'toa') return renderToStaticMarkup(<PrefsProvider><ToaDrawer T={{ cids: c.cids, seg: c.tseg, err: c.terr }} mk={mk} customers={D.CUS} segCreate={!!p.sc} canUpdate={!!p.csu} onSeg={noop} onSave={noop} onClose={noop} /></PrefsProvider>);
  throw new Error('the audience builder is a page: ' + c.kind);
}
describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(allCases.length).toBe(968); }); });
describe('drawers equal the oracle', () => {
  cases.forEach((c, i) => {
    it(`${i} ${c.kind} ${c.role} ${c.lang} ${c.sc.join('+')}`, () => { expect(canon(render(c))).toBe(canon(c.res.html!)); });
  });
});

// M7 slice 7.2a: the opportunity detail equals the prototype's detailView() for roles, opportunity types, tabs, KYC tab, decision bar, languages and the detail scenarios
// (baseline/golden/opp-detail.json, captured from the frozen oracle; the recommendation tab body is 7.2b), and its page head / state branches.
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import golden from '../../baseline/golden/opp-detail.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { DetailBranch, OppDetailHead } from '../../src/features/opportunities/OppDetailPage';
import type { RoleKey } from '../../src/domain/roles/roles';
import { canon } from './helpers/canon';
import { inScope } from '../../src/domain/roles/access';
import { NAMES, renderDetailCase, type DetailCase } from './helpers/oppDetailFixture';

beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle, no page errors, nothing logged while capturing', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.cases.every((c: { alog: number }) => c.alog === 0)).toBe(true); }); });

describe('markup equals detailView()', () => {
  for (const c of golden.cases as unknown as (DetailCase & { html: string })[]) {
    it(`${c.name} ${c.oid} [${c.role} ${c.lang} ${c.tab}${c.lt === 'kyc' ? ' kyc' : ''}${c.bar ? ' bar' : ''} ${c.fx.join('+')}]`, () => { expect(canon(renderDetailCase(c))).toBe(canon(c.html)); });
  }
});

describe('state branches equal detailView()', () => {
  for (const s of golden.states as unknown as { kind: string; err: string | null; oid: string; lang: string; html: string }[]) {
    it(`${s.kind} ${s.err ?? ''} ${s.lang}`, () => {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: s.lang }));
      const el = <DetailBranch id={s.oid} role="rm" status={s.kind === 'loading' ? 'loading' : s.kind === 'error' ? 'error' : 'ok'} err={s.err ?? ''} found={false} shown={false} view={null} />;
      expect(canon(renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>))).toBe(canon(s.html));
    });
  }
});

describe('page head equals pageHead(\'opportunities/<id>\')', () => {
  for (const h of golden.heads as unknown as { role: string; lang: string; actdeny: boolean; html: string }[]) {
    it(`${h.role} ${h.lang} actdeny=${h.actdeny}`, () => {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: h.lang }));
      const html = renderToStaticMarkup(<PrefsProvider><OppDetailHead id="OPP-0001" shown={inScope(h.role as RoleKey, 'Andi Wijaya', NAMES[h.role]!)} role={h.role as RoleKey} actdeny={h.actdeny} onBack={() => undefined} /></PrefsProvider>);
      expect(canon(html)).toBe(canon(h.html));
    });
  }
});

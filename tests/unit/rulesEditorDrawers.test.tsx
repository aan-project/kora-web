// M12 slice 12.5c: the rule editor's drawers (data readiness, data sources, tips, recent activity) equal the prototype's (baseline/golden/rules-editor-drawers.json, tools/m12_capture_editor_drawers.py).
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/rules-editor-drawers.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { createSeed } from '../../src/domain/data/seed.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';
import { srFindings, srForm, srSeed, srSeedMemoReset } from '../../src/domain/rules';
import { SrActDrawer, SrDsDrawer, SrRdDrawer, SrTipDrawer } from '../../src/features/rules/RuleEditorDrawers';
import { canon } from './helpers/canon';

interface Case { role: RoleKey; lang: 'en' | 'id'; id: string; sc: string[]; mut: string[]; hide?: string[]; out: { state: any; rd: string; ds: string; tp: string; ac: string } }
const g = golden as unknown as { meta: { pageErrors: string[] }; cases: Case[] };
const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const FL: Record<string, string> = { 'ed-stale': 'srstale', 'ed-miss': 'srmiss', 'ed-map': 'srmap', 'ed-src': 'srsrc', 'ed-flood': 'srflood', 'ed-none': 'srnores', 'ed-thr': 'srbadthr', 'ed-contra': 'srcontra', 'ed-empgrp': 'srempgrp', 'ed-ovl': 'srovl', 'ed-resfail': 'srresfail', 'ed-dup': 'srdup' };
const noop = () => undefined;
beforeEach(() => { srSeedMemoReset(); });
const norm = (s: string) => s.replace(/\d+ ms/g, 'N ms');
const same = (a: string, b: string) => { const got = canon(norm(a)), want = canon(norm(b)); if (got !== want) { let k = 0; while (k < got.length && got[k] === want[k]) k++; throw new Error('differs at ' + k + '\n got: ' + got.slice(Math.max(0, k - 160), k + 240) + '\nwant: ' + want.slice(Math.max(0, k - 160), k + 240)); } };
const render = (c: Case, el: ReactElement) => { localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang })); return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>); };

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length).toBe(180); }); });
describe('editor drawers equal the oracle', () => {
  g.cases.forEach((c, i) => {
    const label = `${i} ${c.role} ${c.lang} ${c.id || 'new'} ${c.sc.join('+')} ${c.mut.join(' ; ').slice(0, 90)}`;
    it(label, () => {
      const rules = srSeed(), on = new Set(c.sc.map((x) => FL[x])), fx = (k: string) => on.has(k), S = JSON.parse(JSON.stringify(c.out.state)), ex = S.id ? rules.find((r) => r.id === S.id) ?? null : null;
      const F = srFindings(srForm(S), S.id, undefined, { rules, d: D, fx, lang: c.lang });
      same(render(c, <SrRdDrawer S={S} F={F} onOpenSources={noop} onClose={noop} />), c.out.rd);
      same(render(c, <SrDsDrawer S={S} F={F} onBack={noop} onClose={noop} />), c.out.ds);
      same(render(c, <SrTipDrawer S={S} F={F} hidden={new Set(c.hide || [])} onClose={noop} />), c.out.tp);
      same(render(c, <SrActDrawer ex={ex} onClose={noop} />), c.out.ac);
    });
  });
});

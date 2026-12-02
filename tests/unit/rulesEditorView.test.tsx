// M12 slice 12.5b: the Signal-rule editor page (header, stepper, basics / builder / message / scoring / guardrails, field panel, node menu, logic summary, findings, tools, bar, locked / gone / done states, scenarios)
// equals the prototype's (baseline/golden/rules-editor-view.json, tools/m12_capture_editor_view.py). The golden carries the editor state, so every case renders from the state the prototype had.
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/rules-editor-view.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { createSeed } from '../../src/domain/data/seed.ts';
import { RXW_DEF } from '../../src/domain/rx/weights.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';
import { srLoc, srSeed, srSeedMemoReset, type SrListCtx, type SrRule } from '../../src/domain/rules';
import { RuleEditorHead, RuleEditorView, SrNodePop, type RuleEditorActions } from '../../src/features/rules/RuleEditorView';
import { canon } from './helpers/canon';
import { itOracle } from './helpers/rl02';

interface Case { role: RoleKey; lang: 'en' | 'id'; id: string; sc: string[]; appr: boolean; mut: string[]; name: string; hide?: string[]; pop?: number[]; dir?: string; out: { state: any; head: string; html: string; pop: string; tips: string[] } }
const g = golden as unknown as { meta: { pageErrors: string[] }; cases: Case[] };
const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const FL: Record<string, string> = { 'ed-deny': 'actdeny', 'ed-stale': 'srstale', 'ed-miss': 'srmiss', 'ed-map': 'srmap', 'ed-flood': 'srflood', 'ed-none': 'srnores', 'ed-thr': 'srbadthr', 'ed-contra': 'srcontra', 'ed-empgrp': 'srempgrp', 'ed-ovl': 'srovl', 'ed-resfail': 'srresfail', 'ed-save': 'srsavefail', 'ed-conflict': 'srconflict', 'ed-dup': 'srdup', 'ed-resub': 'srresub', 'ed-src': 'srsrc', 'rd-gone': 'srgone', 'rd-run': 'srrun', };
const noop = () => undefined;
const A = new Proxy({}, { get: () => noop }) as unknown as RuleEditorActions;
beforeEach(() => { srSeedMemoReset(); });
// The prototype prints aria-expanded="null" on the field button while no field panel was ever opened (invalid ARIA, read as false); the React view prints false.
// The prototype's condition value inputs carry two aria-label attributes; the browser keeps the first, the auto-built " (days)" / " (Rp)" (OQ-M12-3). React prints the intended "Value" / "From" / "To", so that label is compared as empty.
const vl = (h: string) => h.replace(/(<input[^>]*?)aria-label="[^"]*"([^>]*? id="sbv-)/g, '$1aria-label=""$2');
/** FZ-03 (2026-12-02): the Guardrails step has the section Quiet period after an outcome, which the oracle does not have; it is cut out so that every other part is still compared. */
const noQp = (h: string): string => { const d = document.createElement('div'); d.innerHTML = h; d.querySelectorAll('.sec').forEach((x) => { if (x.querySelector('#srd-qpon')) x.remove(); }); return d.innerHTML; };
const same = (a: string, b: string) => {
  const got = canon(vl(canon(noQp(a)))), want = canon(vl(canon(b.replace(/aria-expanded="null"/g, 'aria-expanded="false"'))));
  if (got !== want) { let k = 0; while (k < got.length && got[k] === want[k]) k++; throw new Error('differs at ' + k + '\n got: ' + got.slice(Math.max(0, k - 160), k + 240) + '\nwant: ' + want.slice(Math.max(0, k - 160), k + 240)); }
};
const render = (c: Case, el: ReactElement) => { localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang })); return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>); };
function ctxOf(c: Case): SrListCtx {
  const rules: SrRule[] = srSeed(), on = new Set(c.sc.map((x) => FL[x]));
  return { rules, role: c.role, actor: c.name, fx: (k) => on.has(k), d: D, lang: c.lang };
}
const NAMES: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', apr: 'Siti Nurhaliza', aud: 'Bambang Hartono' };
g.cases.forEach((c) => { c.name = NAMES[c.role] as string; });
const nodeAt = (S: any, p: number[]): any => { let n = S.tree; for (const i of p) n = n.kids[i]; return n; };

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length).toBe(603); }); });
describe('rule editor equals the oracle', () => {
  g.cases.forEach((c, i) => {
    const label = `${i} ${c.role} ${c.lang} ${c.id || 'new'} ${c.sc.join('+')} ${c.appr ? '' : 'no-appr '}${c.mut.join(' ; ').slice(0, 110)}`;
    itOracle('rulesEditorView', label + ' head', () => { same(render(c, <RuleEditorHead role={c.role} id={c.id} onBack={noop} />), c.out.head); });
    itOracle('rulesEditorView', label, () => {
      const ctx = ctxOf(c), S = JSON.parse(JSON.stringify(c.out.state)), menuId = c.pop ? nodeAt(S, c.pop).id : '';
      same(render(c, <RuleEditorView ctx={ctx} S={S} weights={RXW_DEF} hidden={new Set(c.hide || [])} stDir={c.dir || null} deny={ctx.fx('actdeny')} menuId={menuId} A={A} />), c.out.html);
      if (c.pop) same(render(c, <SrNodePop S={S} m={{ id: menuId, top: 120, left: 340 }} A={{ onMenuAct: noop }} />), c.out.pop);
      expect(srLoc(S.tree, menuId || S.tree.id)).toBeTruthy();
    });
  });
});

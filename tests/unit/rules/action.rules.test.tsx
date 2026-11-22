// Rule guards: what waits for the person on the page Signal rules (AC-01, AC-02, AC-03; owner decision 2026-11-20): the tab Needs my action, the soft row with its line of text, the count on the menu.
// A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { createSeed } from '../../../src/domain/data/seed';
import { srAction, srActionCount, srActionRows, srSeed, type SrListCtx, type SrRule } from '../../../src/domain/rules';
import { navCount } from '../../../src/domain/roles/nav';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { srKitInit } from '../../../src/domain/rules/list';
import { RulesListView } from '../../../src/features/rules/RulesListView';
import { RulesKitTable, type RulesKitActions } from '../../../src/features/rules/RulesKitTable';
import { translate } from '../../../src/i18n';

const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const WHO: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan' };
const ctx = (rules: SrRule[], role: RoleKey, actor = WHO[role]!): SrListCtx => ({ rules, role, actor, fx: () => false, d: D, lang: 'en' });
const noop = () => undefined;
const find = (R: SrRule[], id: string) => R.find((r) => r.id === id) as SrRule;
const AC: RulesKitActions = { onField: noop, onQuery: noop, onClearQuery: noop, onFilters: noop, onCols: noop, onPage: noop, onRpp: noop, onOrder: noop, onClear: noop, onMenu: noop, onDtFail: noop, onResult: noop, onGo: noop };
const approved = (): SrRule[] => { const R = srSeed(); (R.find((r) => r.id === 'SRL-006') as { status: string }).status = 'approved'; return R; };
const dom = (html: string) => { const d = document.createElement('div'); d.innerHTML = html; return d; };
const list = (c: SrListCtx, tab: 'lib' | 'act' | 'mon' = 'lib') => dom(renderToStaticMarkup(<PrefsProvider><RulesListView ctx={c} tab={tab} kit={{ sr: srKitInit('sr') }} actions={{ sr: AC }} recovered={false} dtFail={false} rebuild={0} dtLib={null} onTab={noop} onRecOk={noop} onNew={noop} /></PrefsProvider>));

describe('what waits for the person [AC-01]', () => {
  it('[AC-01] a Branch Manager approves a proposal of others, an Administrator publishes an approved rule, an owner revises a rejected one; a draft and your own proposal are not actions', () => {
    const R = srSeed(), act = (id: string, role: RoleKey, actor?: string) => srAction(R.find((r) => r.id === id) as SrRule, role, actor ?? WHO[role]!);
    expect(act('SRL-004', 'sup')).toBe('approve');   // the revision of Maya Putri
    expect(act('SRL-006', 'sup')).toBeNull(); expect(act('SRL-009', 'sup')).toBeNull();   // their own proposals
    expect(act('SRL-006', 'sup', 'Another Branch Manager')).toBe('approve');
    expect(act('SRL-004', 'adm')).toBeNull(); expect(act('SRL-004', 'rm')).toBeNull();
    expect(act('SRL-008', 'adm')).toBeNull(); expect(act('SRL-008', 'rm')).toBeNull(); expect(act('SRL-008', 'sup')).toBeNull();   // rejected: only its owner, and its owner (Ratih Anggraeni, Marketing) is gone since 2026-11-20
    const own = srSeed(); Object.assign(find(own, 'SRL-008'), { owner: 'Andi Wijaya', ownerRole: 'rm' }); expect(srAction(find(own, 'SRL-008'), 'rm', 'Andi Wijaya')).toBe('revise');   // a rejected proposal of an RM waits for its owner
    expect(act('SRL-007', 'rm')).toBeNull();   // a draft of the owner
    const A = approved(), pub = (role: RoleKey) => srAction(A.find((r) => r.id === 'SRL-006') as SrRule, role, WHO[role]!);
    expect(pub('adm')).toBe('publish'); expect(pub('sup')).toBeNull(); expect(pub('rm')).toBeNull();
  });
  it('[AC-01] the tab Needs my action is there only while something waits, with its count; it lists the rules that wait and nothing else', () => {
    const tabs = (c: SrListCtx) => [...list(c).querySelectorAll('.srtabs [role="tab"]')].map((x) => (x.textContent ?? '').replace(/\s+/g, ' ').trim().replace(/(\D)(\d+)$/, '$1 $2'));
    expect(tabs(ctx(srSeed(), 'sup'))).toEqual(['Library 8', 'Needs my action 1', 'Monitoring']);
    expect(tabs(ctx(srSeed(), 'adm'))).toEqual(['Library 10', 'Monitoring']);   // nothing waits for the Administrator in the seed
    expect(tabs(ctx(approved(), 'adm'))).toEqual(['Library 10', 'Needs my action 1', 'Monitoring']);
    const mine = srSeed(); Object.assign(find(mine, 'SRL-008'), { owner: 'Andi Wijaya', ownerRole: 'rm' }); expect(tabs(ctx(mine, 'rm'))).toContain('Needs my action 1');   // a rejected proposal waits for its owner
    const ids = (c: SrListCtx, tab: 'lib' | 'act') => [...list(c, tab).querySelectorAll('tbody tr')].map((r) => (r.textContent ?? '').match(/SRL-\d{3}/)![0]);
    expect(ids(ctx(srSeed(), 'sup'), 'act')).toEqual(['SRL-004']); expect(ids(ctx(srSeed(), 'sup'), 'lib').length).toBe(8);
    expect(srActionRows(ctx(srSeed(), 'rm')).length).toBe(0); expect(tabs(ctx(srSeed(), 'rm'))).toEqual(['Library 6', 'Monitoring']);
    expect(ids(ctx(srSeed(), 'rm'), 'act' as never).length).toBe(6);   // a stored tab that is not there any more falls back to the Library
  });
});

describe('the soft row [AC-02]', () => {
  it('[AC-02] a row that waits has the class tr-act and one line of text with the action in the status cell; the other rows have neither', () => {
    const d = list(ctx(srSeed(), 'sup')), rows = [...d.querySelectorAll('tbody tr')];
    const mine = rows.filter((r) => r.classList.contains('tr-act')); expect(mine.length).toBe(1); expect(mine[0]!.textContent).toContain('SRL-004');
    expect(mine[0]!.querySelector('.srna')!.textContent).toBe(translate('en', 'sr.act.approve')); expect(rows.filter((r) => r.querySelector('.srna')).length).toBe(1);
    const adm = dom(renderToStaticMarkup(<PrefsProvider><RulesKitTable pre="sr" rows={approved()} state={srKitInit('sr')} ctx={ctx(approved(), 'adm')} dtFail={false} rebuild={0} dtLib={null} actions={AC} /></PrefsProvider>));
    expect(adm.querySelector('tr.tr-act .srna')!.textContent).toBe('Ready to publish');
    for (const k of ['sr.act.approve', 'sr.act.publish', 'sr.act.revise']) { expect(translate('en', k), k).toBeTruthy(); expect(translate('id', k), k).toBeTruthy(); }
  });
  it('[AC-02] the tint is made of a design-system token (no colour of its own), the row is not coloured alone, and the Design page shows it', () => {
    const css = readFileSync('src/design-system/styles/06-table-foundation.css', 'utf8'), rule = css.split('\n').find((l) => l.includes('tr.tr-act'))!;
    expect(rule).toContain('var(--color-surface-brand-subtle-1)'); expect(rule).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
    expect(readFileSync('src/features/design/ListSections.tsx', 'utf8')).toContain('tr-act');
  });
});

describe('the count on the menu [AC-02]', () => {
  it('[AC-02] the menu item Signal rules counts what waits for the person and shows nothing with none; the tip exists in English and Indonesian', () => {
    expect(navCount('rules', 'sup', WHO.sup!, S0.OPPS, S0.ACTS, srSeed())).toBe(1); expect(navCount('rules', 'adm', WHO.adm!, S0.OPPS, S0.ACTS, srSeed())).toBe(0);
    expect(navCount('rules', 'adm', WHO.adm!, S0.OPPS, S0.ACTS, approved())).toBe(1);
    expect(srActionCount(srSeed(), 'rm', WHO.rm!)).toBe(0); expect(navCount('opportunities', 'adm', WHO.adm!, S0.OPPS, S0.ACTS, srSeed())).toBe(0);   // the other items are as before
    for (const l of ['en', 'id'] as const) expect(translate(l, 'nav.cntRules')).toContain('{n}');
  });
});

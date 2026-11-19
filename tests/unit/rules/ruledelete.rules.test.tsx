// Rule guards: no template (RL-07), the maker deletes a draft / proposal / rejected rule (RL-08), the Back icon follows the history (BK-01), the action menus (MN-01, MN-02).
// Owner decisions of 2026-11-01. A failing test is a broken rule: do not weaken it.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { dictionaries } from '../../../src/i18n';
import { createSeed } from '../../../src/domain/data/seed';
import { supProposals } from '../../../src/domain/home/supHome';
import { SR_PERM } from '../../../src/domain/roles/roles';
import { RXW_DEF } from '../../../src/domain/rx/weights';
import { srCanDelete, srDelete, srDup, srInit, srMenuItems, srSeed, SR_DELETABLE, type SrCtx, type SrRule } from '../../../src/domain/rules';
import { srPackMake } from '../../../src/domain/rules/pack';
import { PACK_R } from '../../../src/domain/rules/pack/defs';

const src = (p: string) => readFileSync(p, 'utf8');
const S = createSeed();
const ctx = (rules: SrRule[], role: string, actor: string): SrCtx => ({ rules, role, actor, lang: 'en', d: { CUS: S.CUS, OPPS: S.OPPS, TXN: S.TXN }, fx: () => false } as unknown as SrCtx);
beforeEach(() => { localStorage.clear(); });

describe('no template [RL-07]', () => {
  it('[RL-07] the template code is gone: no SR_TPL, no srUseTemplate, no template state, no template confirmation', () => {
    const files = ['src/domain/rules/editor.ts', 'src/domain/rules/form.ts', 'src/features/rules/RuleEditorView.tsx', 'src/features/rules/RuleEditorPage.tsx', 'src/features/rules/RulesProvider.tsx', 'src/features/rules/RulesConfirm.tsx'];
    for (const f of files) expect(src(f), f).not.toMatch(/SR_TPL|srUseTemplate|tplFrom|tplOpen|onTpl|'tpl'|sr\.tpl\.|sr\.cf\.tpl/);
  });
  it('[RL-07] no dictionary key of the template feature is left, in English and Indonesian', () => {
    for (const lang of ['en', 'id'] as const) expect(Object.keys(dictionaries[lang]).filter((k) => /^sr\.(tpl|cf\.tpl)\./.test(k))).toEqual([]);
  });
  it('[RL-07] a new rule starts empty: no name, no objective, one empty condition, the default type and severity', () => {
    const r = srInit(null, { rules: srSeed(), role: 'rm', actor: 'Andi Wijaya', weights: { ...RXW_DEF } });
    expect([r.name, r.obj, r.note, r.tags]).toEqual(['', '', '', '']); expect(r.tree.kids.length).toBe(1); expect([r.type, r.sev]).toEqual(['investment', 'medium']);
    expect('tpl' in r || 'tplFrom' in r).toBe(false);
  });
});

describe('delete a rule [RL-08]', () => {
  const dupOf = (rules: SrRule[], role: string, actor: string): SrRule => { const out = srDup('SRL-001', ctx(rules, role, actor)); expect(out.ok).toBe(true); return rules[rules.length - 1] as SrRule; };
  it('[RL-08] only a draft, a proposal, an approved rule or a rejected rule can be deleted', () => {
    expect(SR_DELETABLE).toEqual(['draft', 'proposed', 'approved', 'rejected']);
    const rules = srSeed(), mine = dupOf(rules, 'rm', 'Andi Wijaya');
    for (const st of ['draft', 'proposed', 'approved', 'rejected']) { mine.status = st as SrRule['status']; expect(srCanDelete(mine, 'rm', 'Andi Wijaya'), st).toBe(true); }
    for (const st of ['active', 'paused', 'scheduled', 'archived']) { mine.status = st as SrRule['status']; expect(srCanDelete(mine, 'rm', 'Andi Wijaya'), st).toBe(false); expect(srCanDelete(mine, 'adm', 'Fikri Ramadhan'), st).toBe(false); }
  });
  it('[RL-08] only the maker or an Administrator; a Supervisor, a Marketing user or another RM who is not the maker cannot', () => {
    const rules = srSeed(), mine = dupOf(rules, 'rm', 'Andi Wijaya');
    expect(srCanDelete(mine, 'rm', 'Andi Wijaya')).toBe(true); expect(srCanDelete(mine, 'adm', 'Fikri Ramadhan')).toBe(true);
    expect(srCanDelete(mine, 'sup', 'Yohanes Setiawan')).toBe(false); expect(srCanDelete(mine, 'mkt', 'Ratih Anggraeni')).toBe(false); expect(srCanDelete(mine, 'rm', 'Rizky Pratama')).toBe(false);
    const out = srDelete(mine.id, ctx(rules, 'sup', 'Yohanes Setiawan')); expect(out.ok).toBe(false); expect(rules.includes(mine)).toBe(true);
  });
  it('[RL-08] the demo seed and the pack R01-R20 are never deleted by this command', () => {
    const rules = srSeed(); for (const r of rules) { expect(srCanDelete(r, 'adm', 'Fikri Ramadhan'), r.id).toBe(false); expect(srCanDelete(r, 'rm', r.owner), r.id).toBe(false); }
    const p = srPackMake(PACK_R[0]!, 'en', 'SRL-050', 'Fikri Ramadhan', 'adm'); expect(p.status).toBe('draft'); expect(srCanDelete(p, 'adm', 'Fikri Ramadhan')).toBe(false);
    expect(srDelete('SRL-007', ctx(rules, 'adm', 'Fikri Ramadhan')).ok).toBe(false); expect(rules.some((r) => r.id === 'SRL-007')).toBe(true);
  });
  it('[RL-08] the delete removes the rule, writes one entry (who, which rule, its status) and goes back to the Library; the rest is unchanged', () => {
    const rules = srSeed(), mine = dupOf(rules, 'rm', 'Andi Wijaya'), before = JSON.stringify(rules.filter((r) => r !== mine)), n = rules.length;
    const out = srDelete(mine.id, ctx(rules, 'rm', 'Andi Wijaya'));
    expect(out.ok).toBe(true); expect(rules.length).toBe(n - 1); expect(rules.find((r) => r.id === mine.id)).toBeUndefined(); expect(JSON.stringify(rules)).toBe(before);
    expect(out.logs).toEqual([{ cat: 'biz', a: 'srdelete', o: { t: 'sr', id: mine.id }, m: { name: mine.name, st: 'draft' }, d: null, ok: true, who: 'Andi Wijaya' }]);
    expect(out.nav).toBe('#/rules'); expect(out.toast?.key).toBe('sr.toast.delete'); expect(srDelete(mine.id, ctx(rules, 'rm', 'Andi Wijaya')).ok).toBe(false);   // a second delete finds nothing
  });
  it('[RL-08] a deleted proposal leaves the counts of the Supervisor Home', () => {
    const rules = srSeed(), mine = dupOf(rules, 'sup', 'Yohanes Setiawan'); mine.status = 'proposed';
    expect(supProposals(rules, 'Yohanes Setiawan').waiting).toBe(3); srDelete(mine.id, ctx(rules, 'sup', 'Yohanes Setiawan')); expect(supProposals(rules, 'Yohanes Setiawan').waiting).toBe(2);
  });
  it('[RL-08] the row menu offers Delete only when it can be done; the action has its permission in the matrix and its texts in both languages', () => {
    const rules = srSeed(), mine = dupOf(rules, 'rm', 'Andi Wijaya');
    expect(srMenuItems(mine, 'rm', 'Andi Wijaya').map((x) => x[0])).toContain('srDelete'); expect(srMenuItems(mine, 'sup', 'Yohanes Setiawan').map((x) => x[0])).not.toContain('srDelete');
    for (const r of rules.filter((x) => x !== mine)) expect(srMenuItems(r, 'adm', 'Fikri Ramadhan').map((x) => x[0]), r.id).not.toContain('srDelete');
    expect(SR_PERM.srDelete).toBe('sig.propose');
    for (const lang of ['en', 'id'] as const) for (const k of ['tbl.srDelete', 'sr.cf.delrule.t', 'sr.cf.delrule.d', 'sr.cf.delrule.b', 'sr.toast.delete', 'sr.e.nodelete', 'lg.a.srdelete']) expect(dictionaries[lang][k], lang + ' ' + k).toBeTruthy();
  });
});

describe('Back follows the history [BK-01]', () => {
  it('[BK-01] the four pages with a Back icon and the editor guard use the shared goBack; none writes its own history.back / fixed parent', () => {
    for (const f of ['src/features/customers/Cust360Page.tsx', 'src/features/opportunities/OppDetailPage.tsx', 'src/features/rules/RuleDetailPage.tsx', 'src/features/rules/RuleEditorPage.tsx', 'src/features/rules/RulesProvider.tsx']) {
      const s = src(f); expect(s, f).toMatch(/goBack\(/); expect(s, f).not.toMatch(/history\.state as \{ idx/);
    }
    expect(src('src/main.tsx')).toMatch(/startNavHistory\(\)/);
  });
  it('[BK-01] the first entry has depth 0, every new entry one more, a move back restores the depth; Back goes to the parent only with no earlier entry', async () => {
    const m = await import('../../../src/app/routing/navHistory');
    const tick = () => new Promise((r) => setTimeout(r, 30));
    window.location.hash = '#/start'; await tick();
    m.startNavHistory(); expect((window.history.state as { idx: number }).idx).toBeGreaterThanOrEqual(0); const base = (window.history.state as { idx: number }).idx;
    window.location.hash = '#/a'; await tick(); expect((window.history.state as { idx: number }).idx).toBe(base + 1); expect(m.lastDelta()).toBe(1);
    window.location.hash = '#/b'; await tick(); expect((window.history.state as { idx: number }).idx).toBe(base + 2); expect(m.canGoBack()).toBe(true);
    m.goBack('#/parent'); await tick(); await tick(); expect(window.location.hash).toBe('#/a'); expect((window.history.state as { idx: number }).idx).toBe(base + 1); expect(m.lastDelta()).toBe(-1);
    m.goBack('#/parent'); await tick(); await tick(); expect(window.location.hash).toBe('#/start');
    if (base === 0) { expect(m.canGoBack()).toBe(false); m.goBack('#/parent'); await tick(); expect(window.location.hash).toBe('#/parent'); expect((window.history.state as { idx: number }).idx).toBe(0); }   // the parent replaces the page: no loop back to it
  });
});

describe('action menus [MN-01] [MN-02]', () => {
  const css = src('src/design-system/styles/07-layout.css');
  it('[MN-01] an action menu is a column as wide as its widest item, between 176 and 320px, never wider than the viewport, scrolling inside, above the sticky bar and the bottom navigation', () => {
    expect(css).toMatch(/\.pop:not\(\.upop\)\{display:flex;flex-direction:column;width:max-content;overflow-x:hidden;z-index:80\}/);
    expect(css).toMatch(/\.pop:not\(\.upop\):not\(\.srpop\)\{min-width:176px;max-width:min\(320px,calc\(100vw - 16px\)\);max-height:calc\(100vh - 16px\);overflow-y:auto\}/);
  });
  it('[MN-01] the row menu of every table is the one shared ActionMenu (no table draws its own menu)', () => {
    for (const f of ['src/features/rules/RulesListPage.tsx', 'src/features/opportunities/OppListPage.tsx', 'src/features/customers/CustListPage.tsx', 'src/features/activities/ActListPage.tsx', 'src/features/marketing/MarketingPage.tsx', 'src/features/analytics/AnalyticsPage.tsx']) expect(src(f), f).toMatch(/ActionMenu/);
  });
  it('[MN-02] the ⋮ menu of the builder closes only through the shared menu behaviour (press outside, Escape, Tab) and not through a document click that also sees the opening click', () => {
    const page = src('src/features/rules/RuleEditorPage.tsx'), view = src('src/features/rules/RuleEditorView.tsx'), host = src('src/design-system/components/popoverHost.ts');
    expect(page).not.toMatch(/addEventListener\('click'/); expect(view).toMatch(/useActionMenu\(/); expect(host).toMatch(/addEventListener\('pointerdown'/);
  });
  it('[MN-02] the row menu has its text: Reject is in both languages (the item had no text since 2.09)', () => { expect(dictionaries.en['tbl.srReject']).toBe('Reject'); expect(dictionaries.id['tbl.srReject']).toBe('Tolak'); });
});

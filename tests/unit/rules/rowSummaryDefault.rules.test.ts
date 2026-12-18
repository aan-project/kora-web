// Rule guards RSM-08 and RSM-09 (owner decision 2026-12-17): the Row summary is a default of every project, and long data is split into named facts on the initiative of the agent.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []; });
const files = walk('src/features');
/** A file with a column Action that is NOT a list table of a page (a drawer, a detail page, a card of the Home, a sub-table, the Design page): the reason is the point of the list (RSM-08: "a reason in the new-components log"). */
const EXEMPT: Record<string, string> = {
  'src/features/customers/CustDrawers.tsx': 'drawer', 'src/features/opportunities/OppDrawers.tsx': 'drawer', 'src/features/activities/ActDrawers.tsx': 'drawer', 'src/features/rules/RulesDrawers.tsx': 'drawer',
  'src/features/home/HomeCards.tsx': 'card of the Home', 'src/features/design/ListSections.tsx': 'the Design page (examples)', 'src/features/products/ProductsPage.tsx': 'page: the view has it',
  'src/features/products/ProductDetailView.tsx': 'sub-table of a detail page', 'src/features/admin/UsersPage.tsx': 'page: the view has it', 'src/features/integration/ExecRouting.tsx': 'sub-tables of a configuration page',
  'src/features/rules/RcSection.tsx': 'sub-table of a rule detail', 'src/features/rules/RuleDetailView.tsx': 'sub-table of a detail page',
};

describe('Row summary is a default (RSM-08)', () => {
  it('[RSM-08] every list table with a column Action has the Row summary, or is a listed exception', () => {
    const lacking = files.filter((f) => /tbl\.action/.test(readFileSync(f, 'utf8')) && !/RowSummaryLayout/.test(readFileSync(f, 'utf8')) && !(f in EXEMPT));
    expect(lacking).toEqual([]);
    expect(Object.keys(EXEMPT).filter((f) => !existsSync(f))).toEqual([]);   // an exception that no longer exists is removed from the list
  });
  it('[RSM-08] the starters of the skill carry the Row summary (skipped where the skill source is absent)', () => {
    const S = 'tmp/skill-update/work/design-system';
    if (!existsSync(S)) return;
    for (const f of ['assets/starter-react/src/design-system/components/RowSummary.tsx', 'assets/starter-react/src/features/shared/useRowSummary.ts', 'assets/starter-react/src/design-system/styles/73-row-summary.css']) expect(existsSync(`${S}/${f}`), f).toBe(true);
    expect(readFileSync(`${S}/SKILL.md`, 'utf8')).toMatch(/Row summary/);
  });
});

describe('Long data is split into named facts (RSM-09)', () => {
  it('[RSM-09] the panel of an Opportunity splits the long values into named facts', () => {
    const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8')) as Record<string, string>, src = readFileSync('src/features/opportunities/OppListView.tsx', 'utf8');
    for (const k of ['rsm.rec', 'rsm.score', 'rsm.opts', 'rsm.amount', 'rsm.amountN', 'rsm.dueDate', 'rsm.left']) { expect(en[k], k).toBeTruthy(); expect(src, k).toContain(`'${k}'`); }
  });
  it('[RSM-09] the rule is in the register and in the skill (skipped where the skill source is absent)', () => {
    expect(readFileSync('docs/design-system/rules-register.md', 'utf8')).toMatch(/\| RSM-09 \|[^\n]*initiative to split/);
    const S = 'tmp/skill-update/work/design-system/references';
    if (existsSync(S)) expect(readdirSync(S).map((f) => readFileSync(`${S}/${f}`, 'utf8')).join('\n')).toMatch(/### RSM-09/);
  });
});

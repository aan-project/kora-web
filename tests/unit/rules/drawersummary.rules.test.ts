// Rule guards DR-14 and DR-15 (owner decisions 2026-11-26): the summary at the top of a drawer and the plan cards of Select a recommendation.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (f: string) => readFileSync(f, 'utf8');
describe('drawer summary and plan cards', () => {
  it('[DR-14] Activity Outcome, Reschedule, Dismiss, Take Action and the pick drawer use DrawerSummary instead of the plain box', () => {
    for (const f of ['src/features/activities/ActFlowDrawers.tsx', 'src/features/opportunities/BulkDrawers.tsx', 'src/features/opportunities/TakeDrawer.tsx', 'src/features/opportunities/useTakeFlow.tsx']) expect(src(f), f).toContain('<DrawerSummary');
    expect(src('src/features/activities/ActFlowDrawers.tsx')).toContain('title={<CustomerName name={customer.name} id={customer.id} />} sub={aTitle(A, lang)}');
  });
  it('[DR-14] the card has the tile, three lines that get softer (text primary, secondary, tertiary) and the code on its own line', () => {
    const css = src('src/design-system/styles/08-drawer.css');
    expect(css).toContain('.dsum .t{font-size:var(--fs-md);'); expect(css).toContain('color:var(--color-text-primary)}');
    expect(css).toContain('.dsum .s{font-size:var(--fs-sm);color:var(--color-text-secondary)}'); expect(css).toContain('.dsum .x{font-size:var(--fs-xs);color:var(--color-text-tertiary)}');
    const c = src('src/design-system/components/DrawerSummary.tsx');
    expect(c).toMatch(/className="t".*className="s".*className="x"/s);
    expect(src('src/features/opportunities/BulkDrawers.tsx')).toContain('meta={o.id}');   // the code of the opportunity is the third line, not next to the name
  });
  it('[DR-15] the pick drawer is a radiogroup of PlanCards: Best match first, Alternative n, the stars and the score meter; the card is role radio', () => {
    const d = src('src/design-system/components/RecommendationPickDrawer.tsx'), c = src('src/design-system/components/PlanCard.tsx');
    expect(d).toContain('role="radiogroup"'); expect(d).toContain('<PlanCard'); expect(d).toContain("t('rpk.best')"); expect(d).toContain("t('rpk.alt')");
    expect(c).toContain('role="radio"'); expect(c).toContain('aria-checked={selected}'); expect(c).toContain('role="meter"'); expect(c).toContain("i < n ? 'star' : 'star_border'");
    const css = src('src/design-system/styles/08-drawer.css'); expect(css).toContain('.plc.on{border:2px solid var(--color-border-brand-default)}');
  });
  it('[DR-15] the selected recommendation of Take Action is the read-only PlanCard', () => {
    const s = src('src/features/opportunities/TakeDrawer.tsx'); expect(s).toContain('<PlanCard key={i} fixed selected'); expect(s).not.toContain("<span className=\"fw6 mut\">{t('rx.take.box')}</span>");
    expect(src('src/design-system/components/PlanCard.tsx')).toContain('className="plc on fixed"');
  });
});

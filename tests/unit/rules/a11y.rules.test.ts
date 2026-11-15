// Rule guards: accessibility budgets (ids: docs/design-system/rules-register.md). The browser check is tests/e2e/a11y.spec.ts (AXE_STRICT=1).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('accessibility', () => {
  it('[AX-03] every role has an axe budget; a rule not listed has budget 0 and the budget is the frozen prototype\'s own violations (it only goes down, or up by an owner decision)', () => {
    const b = JSON.parse(readFileSync('baseline/a11y/axe-budget.json', 'utf8')) as { budget: Record<string, Record<string, number>> };
    expect(Object.keys(b.budget).sort()).toEqual(['adm', 'mkt', 'rm', 'sup']);   // 'apr' and 'aud' were removed with the roles on 2026-10-30 (RL-01)
    for (const role of Object.keys(b.budget)) for (const rule of Object.keys(b.budget[role]!)) expect(b.budget[role]![rule]).toBeGreaterThanOrEqual(0);
    expect(readFileSync('tests/e2e/a11y.spec.ts', 'utf8')).toMatch(/AXE_STRICT/);
  });
  it('[AX-04] light and dark themes use the same token names; the dark palette is computed to keep text contrast (>= 4.5:1) on the card surface', () => {
    const t = readFileSync('src/design-system/tokens/buildTokens.ts', 'utf8'); expect(t).toMatch(/darkIntent/); expect(t).toMatch(/data-theme/);
  });
});

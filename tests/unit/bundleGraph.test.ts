// M13.4 guard: modules reachable from src/main.tsx through static imports end up in the first download. The table library (jQuery + DataTables) and the page
// modules must stay behind dynamic imports; otherwise the login screen pays for them again (it did, through RulesProvider -> RulesListView -> RulesKitTable).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { describe, expect, it } from 'vitest';

const resolveImport = (from: string, spec: string): string | null => {
  if (!spec.startsWith('.')) return null;
  const b = normalize(join(dirname(from), spec));
  return [b, b + '.ts', b + '.tsx', join(b, 'index.ts'), join(b, 'index.tsx')].find((c) => /\.tsx?$/.test(c) && existsSync(c)) ?? null;
};
const RE = /^\s*(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]/gm;
function eager(entry: string): Set<string> {
  const seen = new Set([entry]), q = [entry];
  while (q.length) {
    const f = q.shift()!, s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(RE)) {
      if (/^\s*(import|export)\s+type\s/.test(m[0])) continue;
      const r = resolveImport(f, m[1] ?? m[2] ?? '');
      if (r && !seen.has(r)) { seen.add(r); q.push(r); }
    }
  }
  return seen;
}

describe('first-download graph (static imports from main.tsx)', () => {
  const E = eager('src/main.tsx');
  it('does not include the table library', () => {
    expect(E.has('src/design-system/adapters/dtLib.ts')).toBe(false); expect(E.has('src/design-system/adapters/useDataTable.ts')).toBe(false);
  });
  it('does not include any routed page body', () => {
    const pages = ['features/home/HomePage', 'features/opportunities/OppListRoute', 'features/customers/CustListRoute', 'features/analytics/AnalyticsPage', 'features/marketing/MarketingPage', 'features/rules/RuleEditorPage', 'features/rules/RuleDetailPage', 'features/rules/RulesListPage', 'features/reports/ReportsPage', 'features/design/DesignPage', 'features/admin/UsersPage'];
    expect(pages.filter((p) => E.has(`src/${p}.tsx`))).toEqual([]);
  });
  it('is not empty (the walk found the app)', () => { expect(E.size).toBeGreaterThan(80); expect(E.has('src/app/RoutedPage.tsx')).toBe(true); });
});

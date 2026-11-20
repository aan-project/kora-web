// M13.3 accessibility sweep: axe-core (WCAG 2.0 / 2.1 A and AA) on every route of the golden role matrix, for every role.
// Report mode (default): writes baseline/a11y/axe-report-<role>.json and prints a summary, never fails. Strict mode (AXE_STRICT=1): fails on any
// rule whose node count is above baseline/a11y/axe-budget.json (the prototype's own count: React may not be worse than the frozen prototype).
import { DS_PAGE_IDS } from '../../src/features/design/dsPages';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, unknown>>;
delete (gold as Record<string, unknown>).mkt; for (const rows of Object.values(gold)) for (const k of Object.keys(rows as Record<string, unknown>)) if (k.startsWith('marketing')) delete (rows as Record<string, unknown>)[k];   // Marketing was removed (2026-11-20)
const STRICT = process.env.AXE_STRICT === '1';
const budget = (JSON.parse(readFileSync('baseline/a11y/axe-budget.json', 'utf8')) as { budget: Record<string, Record<string, number>> }).budget;

interface Row { route: string; rule: string; impact: string; nodes: number; help: string; sample: string; all: string[] }

for (const role of Object.keys(gold)) {
  test(`axe: ${role}`, async ({ page }) => {
    test.setTimeout(600_000); // the Opportunities route is scanned in both views
    await page.addInitScript((r) => {
      if (!sessionStorage.getItem('kora.react.sess')) {
        sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'E2E User', role: 'x', email: 'e2e@kora-demo.id' }));
        sessionStorage.setItem('kora.react.role', JSON.stringify(r));
      }
    }, role);
    await page.goto('/#/home');
    await expect(page.getByTestId('route')).toBeVisible();
    const rows: Row[] = [];
    for (const key of Object.keys(gold[role]!).filter((k) => k !== 'login' && k !== 'no-such-route')) {
      await page.evaluate((h) => { location.hash = h; }, '#/' + key);
      await page.waitForTimeout(900);
      const base = () => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
      // Design is ~35,000 px tall and the frozen prototype's whole-page scan evaluates nothing there, so it is scanned per section (outside .ds, the contents list,
      // each #ds-<id>) and summed; tools/m13_axe_oracle.mjs does the same for the prototype, which is what the budget is built from.
      const scan = async () => {
        if (key !== 'design' || !(await page.locator('.ds .dss').count())) return base().analyze(); // other roles are redirected away from Design
        const parts = [await base().exclude(".ds").analyze(), await base().include(".dstoc").analyze(), await base().include(".dshero").analyze()];   // the search field moved from the contents list into the hero (DS 1.83)
        for (const id of DS_PAGE_IDS) parts.push(await base().include('#ds-' + id).analyze());   // DS 2.77: the pages are one under the other, each scanned on its own
        const m = new Map<string, (typeof parts)[number]['violations'][number]>();
        for (const p of parts) for (const v of p.violations) { const x = m.get(v.id); if (!x) m.set(v.id, { ...v, nodes: [...v.nodes] }); else x.nodes.push(...v.nodes); }
        return { violations: [...m.values()] } as (typeof parts)[number];
      };
      const res = await scan();
      if (key === 'opportunities' && (await page.locator('#oppview').count())) {
        // Kanban (default) was scanned above; scan the Table view too and keep, per rule, the worse of the two views (the budget is per route, not per view)
        await page.locator('#oppview').getByRole('radio', { name: /Table/ }).click(); await page.waitForTimeout(900);
        const tbl = await scan();
        for (const v of tbl.violations) { const i = res.violations.findIndex((x) => x.id === v.id); if (i < 0) res.violations.push(v); else if (v.nodes.length > res.violations[i]!.nodes.length) res.violations[i] = v; }
        await page.locator('#oppview').getByRole('radio', { name: /Kanban/ }).click();
      }
      for (const v of res.violations) rows.push({ route: key, rule: v.id, impact: String(v.impact), nodes: v.nodes.length, help: v.help, sample: v.nodes[0]?.target.join(' ') ?? '', all: v.nodes.map((n) => n.target.join(' ') + ' [' + (n.html ?? '').slice(0, 90) + ']') });
    }
    mkdirSync('baseline/a11y', { recursive: true });
    writeFileSync(`baseline/a11y/axe-report-${role}.json`, JSON.stringify({ role, total: rows.length, rows }, null, 1));
    const byRule: Record<string, { impact: string; routes: Set<string>; nodes: number }> = {};
    for (const r of rows) { const x = (byRule[r.rule] ??= { impact: r.impact, routes: new Set(), nodes: 0 }); x.routes.add(r.route); x.nodes += r.nodes; }
    console.log(`AXE ${role}: ${rows.length} violations\n` + Object.entries(byRule).map(([k, x]) => `  ${x.impact.padEnd(9)} ${k.padEnd(28)} ${String(x.nodes).padStart(4)} nodes on ${x.routes.size} routes`).join('\n'));
    if (STRICT) {
      const over = Object.entries(byRule).filter(([k, x]) => x.nodes > (budget[role]?.[k] ?? 0));
      expect(over.map(([k, x]) => `${k}: ${x.nodes} nodes > budget ${budget[role]?.[k] ?? 0}; e.g. ` + rows.filter((r) => r.rule === k).slice(0, 3).map((r) => `${r.route}: ${r.all.join(' ; ')}`).join(' | '))).toEqual([]);
    }
  });
}

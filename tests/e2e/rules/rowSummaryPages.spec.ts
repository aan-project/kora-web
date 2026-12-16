// Rule guard (browser) RSM-07 (owner decision 2026-12-16): the Row summary is on every list table that has an Action column, with the same behaviour as Opportunities (RSM-02, RSM-03):
// the column Action is gone, a click on a row opens the panel with the name as its header and every action stacked, the toolbar is the compact one-row form, Escape and Close close it.
import { expect, test, type Page } from '@playwright/test';

type Pg = { name: string; role: string; user: string; hash: string; table: string; tab?: string; first: string; action: RegExp; /** the toolbar has no More button (icon buttons only) */ noMore?: boolean };
const PAGES: Pg[] = [
  { name: 'Customers', role: 'rm', user: 'Andi Wijaya', hash: '#/customers', table: '#ktbl-c', first: 'td.fl', action: /Opportunities/ },
  { name: 'My Tasks', role: 'rm', user: 'Andi Wijaya', hash: '#/activities', table: '#atbl', first: 'td.fl', action: /Opportunity/ },
  { name: 'Signal rules', role: 'adm', user: 'Fikri Ramadhan', hash: '#/rules', table: '#ktbl-sr', first: 'td.fl', action: /View result/ },
  { name: 'Users', role: 'adm', user: 'Fikri Ramadhan', hash: '#/users', table: '#ktbl-users', first: 'td:nth-child(2)', action: /View/ },
  { name: 'Analytics team', role: 'sup', user: 'Yohanes Setiawan', hash: '#/analytics', table: '#ktbl-r', tab: 'RM performance', first: 'td:nth-child(3)', action: /Customers|Opportunities/ },
  { name: 'Products', role: 'adm', user: 'Fikri Ramadhan', hash: '#/catalog', table: '#ktbl-products', first: 'td:nth-child(4)', action: /View/, noMore: true },
  { name: 'Audit log', role: 'adm', user: 'Fikri Ramadhan', hash: '#/audit', table: '#ktbl-audit', first: 'td.fl', action: /View/ },
];

async function open(page: Page, g: Pg, panel: boolean, vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([u, r, on]) => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: u, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    if (on) localStorage.setItem('kora.react.prefs.u.e2e_kora_demo_id', JSON.stringify({ rowSummary: 'panel' }));
  }, [g.user, g.role, panel] as const);
  await page.goto('/' + g.hash); await expect(page.getByTestId('user')).toBeVisible({ timeout: 20000 });
  if (g.tab) await page.getByRole('tab', { name: g.tab }).click();
  await expect(page.locator(g.table)).toBeVisible({ timeout: 15000 }); await page.waitForTimeout(500);
}

for (const g of PAGES) {
  test(`[RSM-07] ${g.name}: Row summary off keeps the column Action; on, a click on a row opens the panel`, async ({ page }) => {
    await open(page, g, false);
    await expect(page.locator(g.table + ' thead th.fr:not(.fa)')).toHaveCount(1); await expect(page.getByTestId('row-summary')).toHaveCount(0);
    await page.close();
  });
  test(`[RSM-07] ${g.name}: on, the column Action is gone, the panel holds the actions, the toolbar is compact`, async ({ page }) => {
    await open(page, g, true);
    await expect(page.locator(g.table + ' thead th.fr:not(.fa)')).toHaveCount(0); await expect(page.locator(g.table + ' tbody .acts')).toHaveCount(0);
    await expect(page.locator('.tb[data-cmp]').first()).toBeVisible(); if (!g.noMore) await expect(page.locator('.tb[data-cmp]').first().getByTestId('tb-more')).toBeVisible();
    const row = page.locator(g.table + ' tbody tr').first(); await row.locator(g.first).click();
    const panel = page.getByTestId('row-summary'); await expect(panel).toBeVisible();
    await expect(page.locator(g.table + ' tbody tr.rs-on')).toHaveCount(1);
    await expect(panel.locator('.rsm-n')).not.toBeEmpty(); await expect(panel.getByRole('heading', { name: 'Overview' })).toHaveCount(0);
    await expect(panel.getByTestId('row-summary-actions').getByRole('button').or(panel.getByTestId('row-summary-actions').getByRole('link')).filter({ hasText: g.action }).first()).toBeVisible();
    const tb = await page.locator('.tb').first().boundingBox(); expect(tb!.height).toBeLessThan(80);   // one row
    await page.keyboard.press('Escape'); await expect(panel).toHaveCount(0);
    await row.locator(g.first).click(); await expect(panel).toBeVisible(); await page.getByTestId('row-summary-close').click(); await expect(panel).toHaveCount(0);
  });
}

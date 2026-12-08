// Rule guards (browser): Customer 360 Signals & Opportunities per role at 1440 and 390 (CD-16..CD-18; owner decision 2026-10-24). A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan' };
const TAKE: Record<string, boolean> = { rm: true, sup: false };   // RL-10 (owner 2026-12-08): the Branch Manager has no take permission
async function open(page: Page, role: string, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, [role, NAME[role]!]);
  await page.goto('/#/customers/CUS-0002'); await expect(page.locator('.c3tabs .tab').first()).toBeVisible({ timeout: 20000 });
  await page.locator('.c3tabs .tab', { hasText: /Signals/ }).first().click(); await expect(page.locator('.sgk')).toBeVisible({ timeout: 20000 });
}
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) for (const role of Object.keys(NAME)) {
  test(`[CD-17] ${role}: summary strip, rows in order, actions by right, one column on a phone, nothing clipped: ${vp.width}`, async ({ page }) => {
    await open(page, role, vp);
    await expect(page.locator('.sgk .kpi .l')).toHaveText(['Signals', 'Active opportunities', 'Need action']);
    const rows = page.locator('.li.sgr'); await expect(rows).toHaveCount(2); await expect(rows.first().locator('.t')).toHaveText('Idle cash > 30 days'); await expect(rows.nth(1)).toContainText('No opportunity generated');
    await expect(rows.first().locator('.x').getByRole('button', { name: 'Take Action' })).toHaveCount(TAKE[role] ? 1 : 0);
    await expect(rows.first().locator('.x').getByRole('link', { name: 'View' })).toHaveAttribute('href', /#\/opportunities\/OPP-/);
    await expect(page.locator('#sgflt')).toHaveCount(0);   // two rows: no filter
    const d = await page.evaluate(() => { const k = [...document.querySelectorAll('.sgk .kpi')].map((e) => Math.round(e.getBoundingClientRect().left)); return { sx: document.documentElement.scrollWidth <= document.documentElement.clientWidth, kpiCols: new Set(k).size, clipped: [...document.querySelectorAll('.li.sgr, .li.sgr .m')].some((e) => e.scrollWidth > e.clientWidth + 1) }; });
    expect(d.sx).toBe(true); expect(d.clipped).toBe(false); expect(d.kpiCols).toBe(vp.width < 640 ? 1 : 3);
  });
}
test('[CD-17] Take Action opens the Take Action flow for the opportunity of the row (rm)', async ({ page }) => {
  await open(page, 'rm', { width: 1440, height: 900 }); await page.locator('.li.sgr').first().getByRole('button', { name: 'Take Action' }).click();
  await expect(page.locator('aside.drawer')).toBeVisible({ timeout: 10000 });
});

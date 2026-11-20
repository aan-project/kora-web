// Rule guards (browser): the areas of a Signal rule (AR-02, AR-04, AR-05, AR-06; owner decision 2026-11-20). 1440 and 390. A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
type Vp = { width: number; height: number };
const D: Vp = { width: 1440, height: 900 }, M: Vp = { width: 390, height: 844 };
const errors = new WeakMap<Page, string[]>();
async function newPage(ctx: BrowserContext, role: string, vp: Vp): Promise<Page> {
  const page = await ctx.newPage(), errs: string[] = []; errors.set(page, errs);
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => {
    if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }
  }, [role, NAME[role]!] as const);
  return page;
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

for (const vp of [D, M]) {
  test(`[AR-02] [AR-05] [AR-06] ${vp.width}: the Administrator picks areas with the MultiSelect and publishes a rule of their own; the table shows two labels and "1 more"; an RM does not see it`, async ({ context }) => {
    const adm = await newPage(context, 'adm', vp); await adm.goto('/#/rules/new'); await expect(adm.locator('#srd-name')).toBeVisible({ timeout: 20000 });
    const area = adm.locator('#srd-area'); await expect(area).toHaveAttribute('role', 'combobox'); await expect(area).toContainText('All');
    for (const n of ['Depok', 'Bali', 'Bandung']) { await area.click(); await adm.getByRole('option', { name: n }).click(); await adm.keyboard.press('Escape'); }   // the first pick replaces All, so the list closes once
    await expect(area).toContainText('Depok'); await expect(area).not.toContainText('All');
    await adm.locator('#srd-name').fill('Depok pilot rule'); await adm.locator('#srd-obj').fill('Reach customers of the pilot areas.');
    await adm.locator('#srstp button').nth(1).click(); await adm.locator('input[id^="sbv-"]').first().fill('30'); await adm.locator('#srstp button').nth(4).click();
    await adm.getByRole('button', { name: /^Publish/ }).click(); const any = adm.getByRole('button', { name: 'Publish anyway' }); if (await any.isVisible().catch(() => false)) await any.click();
    await expect(adm.locator('.toast').filter({ hasText: /published/i }).first()).toBeVisible({ timeout: 15000 });
    await adm.goto('/#/rules'); await expect(adm.locator('#ktbl-sr')).toBeVisible({ timeout: 20000 }); await expect(adm.locator('#ktbl-sr thead')).toContainText('Area');
    const row = adm.locator('#ktbl-sr tbody tr', { hasText: 'Depok pilot rule' }); await expect(row).toHaveCount(1);
    const labels = row.getByTestId('sr-areas'); await expect(labels).toContainText('Depok'); await expect(labels).toContainText('Bali'); await expect(labels.getByTestId('sr-areas-more')).toHaveText('1 more');
    await labels.getByTestId('sr-areas-more').hover(); await expect(adm.locator('[role="tooltip"]').filter({ hasText: 'Bandung' }).first()).toBeVisible();
    await expect(adm.locator('#ktbl-sr tbody tr', { hasText: 'SRL-001' }).first()).toContainText('All');   // a rule of the seed is for every area
    await noOverflow(adm);
    const rm = await newPage(context, 'rm', vp); await rm.goto('/#/rules'); await expect(rm.locator('#ktbl-sr')).toBeVisible({ timeout: 20000 });
    await expect(rm.locator('#ktbl-sr tbody tr', { hasText: 'Depok pilot rule' })).toHaveCount(0);   // another area does not exist for the RM
    for (const p of [adm, rm]) expect(errors.get(p)).toEqual([]);
  });
  test(`[AR-02] ${vp.width}: an RM has the own area in the editor, shown and locked`, async ({ context }) => {
    const rm = await newPage(context, 'rm', vp); await rm.goto('/#/rules/new'); await expect(rm.locator('#srd-name')).toBeVisible({ timeout: 20000 });
    await expect(rm.locator('#srd-area')).toHaveValue('Jakarta'); await expect(rm.locator('#srd-area')).toHaveAttribute('readonly', '');
    await expect(rm.getByRole('button', { name: /^Publish/ })).toHaveCount(0); await noOverflow(rm); expect(errors.get(rm)).toEqual([]);
  });
}

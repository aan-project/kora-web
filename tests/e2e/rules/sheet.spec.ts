// Rule guards (browser): the customer summary sheet (SH-01; owner decision 2026-11-19). 1440 and 390. A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', mkt: 'Ratih Anggraeni' };
async function open(page: Page, role: string, vp: { width: number; height: number }, id: string) {
  const errs: string[] = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => { if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); } }, [role, NAME[role]!] as const);
  await page.goto('/#/customers/' + id); return errs;
}
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[SH-01] ${vp.width}: the RM makes the summary sheet, sees the PDF, downloads it and sends it (simulation); Marketing has no button`, async ({ page, context }) => {
    const errs = await open(page, 'rm', vp, 'CUS-0001'); const btn = page.getByRole('button', { name: 'Summary sheet' });
    await expect(btn).toBeVisible({ timeout: 20000 }); await btn.click();
    const dlg = page.locator('.drawer, [role="dialog"]').last(); await expect(page.getByText('Select at least one product')).toBeVisible();
    for (const n of ['Print', 'Send by email', 'Download PDF']) await expect(page.getByRole('button', { name: n })).toBeDisabled();
    await page.locator('#cs-prod').click(); await page.getByRole('option').first().click(); await page.keyboard.press('Escape');
    await expect(page.locator('iframe[title="Preview of the summary sheet"]')).toBeVisible({ timeout: 20000 });
    const dl = page.waitForEvent('download'); await page.getByRole('button', { name: 'Download PDF' }).click(); expect((await dl).suggestedFilename()).toBe('summary-CUS-0001.pdf');
    await page.getByRole('button', { name: 'Send by email' }).click(); await expect(page.locator('.toast').filter({ hasText: 'no email leaves this device' }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true); expect(errs).toEqual([]); void dlg; void context;
  });
  test(`[SH-01] ${vp.width}: Marketing has no summary sheet`, async ({ page }) => {
    await open(page, 'mkt', vp, 'CUS-0001'); await page.waitForTimeout(1500); await expect(page.getByRole('button', { name: 'Summary sheet' })).toHaveCount(0);
  });
}

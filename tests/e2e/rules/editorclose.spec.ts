// Rule guards (browser): the Signal rule editor (FP-01, CD-08; owner decision 2026-11-20). 1440 and 390. A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, vp: { width: number; height: number }, hash: string) {
  const errs: string[] = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.setViewportSize(vp);
  await page.addInitScript(() => { if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); } });
  await page.goto(hash); return errs;
}
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[CD-08] ${vp.width}: the note "you are editing a new draft version" is an info Alert`, async ({ page }) => {
    const errs = await open(page, vp, '/#/rules/SRL-001/edit'); const al = page.locator('.al.i-info', { hasText: 'You are editing a new draft version' });
    await expect(al).toBeVisible({ timeout: 20000 }); expect(errs).toEqual([]);
  });
  test(`[FP-01] ${vp.width}: the field list closes with a press outside, and opening another dropdown closes it`, async ({ page }) => {
    const errs = await open(page, vp, '/#/rules/SRL-001/edit'); const fp = page.locator('.sbfp'), btn = page.locator('.sbfb').first();
    await expect(page.locator('#srstp button').nth(1)).toBeVisible({ timeout: 20000 }); await page.locator('#srstp button').nth(1).click();
    await expect(btn).toBeVisible({ timeout: 20000 });
    await btn.click(); await expect(fp).toBeVisible();
    await page.locator('.sbo [role="combobox"], .sbo button').first().click(); await expect(fp).toHaveCount(0);   // the operator dropdown opens alone
    await page.keyboard.press('Escape'); await btn.click(); await expect(fp).toBeVisible();
    await page.locator('h1').first().click(); await expect(fp).toHaveCount(0);   // a press on another area closes it
    await btn.click(); await expect(fp).toBeVisible(); await btn.click(); await expect(fp).toHaveCount(0);   // the field button still toggles it
    expect(errs).toEqual([]);
  });
}

// Rule guard (browser): a scrolling tab strip never cuts the active first tab (NV-12; F3 of the baseline review, owner decision 2026-10-24).
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); });
  await page.goto('/#/customers/CUS-0001'); await expect(page.locator('.c3tabs .tab').first()).toBeVisible({ timeout: 20000 }); await page.waitForTimeout(600);
}
const inside = (page: Page, i: number) => page.evaluate((k) => { const b = document.querySelector('.c3tabs .tabs') as HTMLElement, t = b.querySelectorAll('.tab')[k === -1 ? b.querySelectorAll('.tab').length - 1 : k]!.getBoundingClientRect(), s = b.getBoundingClientRect(); return { l: Math.round(t.left - s.left), r: Math.round(s.right - t.right), sl: b.scrollLeft, overflow: b.scrollWidth > b.clientWidth }; }, i);
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[NV-12] Customer 360: the first tab is fully visible at the start, the last one after a click, the first one again after going back: ${vp.width}`, async ({ page }) => {
    await open(page, vp);
    const a = await inside(page, 0); expect(a.l, 'first tab, left gap').toBeGreaterThanOrEqual(0); expect(a.sl).toBe(0);
    await page.locator('.c3tabs .tab').last().click(); await page.waitForTimeout(300);
    const z = await inside(page, -1); expect(z.r, 'last tab, right gap').toBeGreaterThanOrEqual(0);
    await page.locator('.c3tabs .tab').first().click(); await page.waitForTimeout(300);
    const f = await inside(page, 0); expect(f.l, 'first tab again').toBeGreaterThanOrEqual(0);
  });
}

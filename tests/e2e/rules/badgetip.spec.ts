// Rule guards (browser): the tooltip of a badge (BD-13; owner decision 2026-10-30). Hover on 1440, tap on 390, light and dark. A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, route: string, role: string, name: string, mode: string, vp: { width: number; height: number }, touch = false) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, m]) => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    try { localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); } catch { /* ignore */ }
  }, [role, name, mode] as const);
  void touch; await page.goto(route);
}
for (const mode of ['light', 'dark']) {
  test(`[BD-13] hover on a badge of the Design page shows "Priority is High" in a dark bubble with a tail, and leaving closes it: ${mode} 1440`, async ({ page }) => {
    await open(page, '/#/design/all', 'adm', 'Fikri Ramadhan', mode, { width: 1440, height: 900 });
    await expect(page.locator('#ds-badges')).toBeAttached({ timeout: 20000 }); await page.locator('#ds-badges').scrollIntoViewIfNeeded(); await page.evaluate(() => document.fonts.ready);
    const b = page.locator('#ds-badges .bdg', { hasText: /^High$/ }).first(); await expect(page.locator('body > [role=tooltip]')).toHaveCount(0);
    const before = await b.evaluate((e) => e.parentElement!.textContent);
    await b.hover(); const tip = page.locator('body > [role=tooltip]'); await expect(tip).toBeVisible(); await expect(tip).toHaveText('Priority is High');
    const m = await tip.evaluate((e) => { const c = getComputedStyle(e); return { pe: c.pointerEvents, pos: c.position, bg: c.backgroundColor, w: e.getBoundingClientRect().width }; }); expect(m.pe).toBe('none'); expect(m.pos).toBe('fixed'); expect(m.bg).not.toBe('rgba(0, 0, 0, 0)'); expect(m.w).toBeLessThanOrEqual(280);
    expect(await b.evaluate((e) => e.parentElement!.textContent)).toBe(before);   // the bubble is not in the text of the page next to the badge
    expect(await b.evaluate((e) => ({ tab: e.hasAttribute('tabindex'), role: e.getAttribute('role') }))).toEqual({ tab: false, role: null });
    await page.mouse.move(5, 5); await expect(page.locator('body > [role=tooltip]')).toHaveCount(0);
    await b.hover(); await expect(page.locator('body > [role=tooltip]')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.locator('body > [role=tooltip]')).toHaveCount(0);
  });
}
test('[BD-13] the status badge in the customer list says "Status is Active" (a real page, 1440 light)', async ({ page }) => {
  await open(page, '/#/customers', 'rm', 'Andi Wijaya', 'light', { width: 1440, height: 900 });
  const b = page.locator('table .bdg', { hasText: /^Active$/ }).first(); await expect(b).toBeVisible({ timeout: 25000 });
  await b.hover(); await expect(page.locator('body > [role=tooltip]')).toHaveText('Status is Active');
});
test('[BD-13] tap on a badge opens the tooltip, a tap elsewhere closes it, no overflow: dark 390', async ({ browser }) => {
  const ctx = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }), page = await ctx.newPage();
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); try { localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: 'dark' })); } catch { /* ignore */ } });
  await page.goto('/#/design/all'); await expect(page.locator('#ds-badges')).toBeAttached({ timeout: 20000 }); await page.locator('#ds-badges').scrollIntoViewIfNeeded();
  const b = page.locator('#ds-badges .bdg', { hasText: /^High$/ }).first(); await b.tap(); await expect(page.locator('body > [role=tooltip]')).toHaveText('Priority is High');
  const r = await page.locator('body > [role=tooltip]').boundingBox(); expect(r!.x).toBeGreaterThanOrEqual(0); expect(r!.x + r!.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator('#ds-badges h2, #ds-badges .dshh').first().tap(); await expect(page.locator('body > [role=tooltip]')).toHaveCount(0);
  await ctx.close();
});

// Rule guard (browser): SB-33, owner decision 2026-10-25. Below 1100px a topbar shows the menu button, the page title and the avatar; at 1100px and wider there is none (SB-01).
// Cause of "it does not show": the topbar was removed in DS 1.58 at every size (it is not rendered, not hidden by CSS). A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, role: string, name: string, hash: string, mode: string, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, m]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); }, [role, name, mode]);
  await page.goto('/' + hash); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
}
const BELOW = [{ width: 1024, height: 800 }, { width: 820, height: 1000 }, { width: 768, height: 1000 }, { width: 390, height: 844 }];
for (const mode of ['light', 'dark']) for (const vp of BELOW) {
  test(`[SB-33] topbar at ${vp.width}: visible, 56px, sticky, title, no overflow, the user menu opens: ${mode}`, async ({ page }) => {
    await open(page, 'adm', 'Fikri Ramadhan', '#/rules', mode, vp);
    const bar = page.getByTestId('topbar'); await expect(bar).toBeVisible();
    const b = (await bar.boundingBox())!; expect(Math.round(b.height)).toBe(56); expect(Math.round(b.y)).toBe(0);
    await expect(page.getByTestId('topbar-title')).toHaveText('Rules'); await expect(page.getByTestId('topbar-menu')).toBeVisible(); await expect(page.getByTestId('topbar-user')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const cs = await bar.evaluate((e) => getComputedStyle(e).position); expect(cs).toBe('sticky');
    await page.evaluate(() => window.scrollTo(0, 600)); await page.waitForTimeout(200); expect(Math.round((await bar.boundingBox())!.y)).toBe(0);   // stays at the top while the page scrolls
    await page.getByTestId('topbar-user').click(); const menu = page.getByRole('menu', { name: 'User menu' }); await expect(menu).toBeVisible();
    const m = (await menu.boundingBox())!; expect(m.x).toBeGreaterThanOrEqual(0); expect(m.x + m.width).toBeLessThanOrEqual(vp.width); expect(m.y).toBeGreaterThanOrEqual(56 - 1);
    await page.keyboard.press('Escape'); await expect(menu).toBeHidden();
  });
}
test('[SB-33] the menu button: on a phone it opens the off-canvas menu, on a tablet it expands the rail; the Design page small hero sits under the topbar', async ({ page }) => {
  await open(page, 'adm', 'Fikri Ramadhan', '#/home', 'light', { width: 390, height: 844 });
  await page.getByTestId('topbar-menu').click(); await expect(page.locator('.shell.mnav')).toBeVisible(); await expect(page.locator('aside.sb')).toBeInViewport();
  const p2 = await page.context().newPage(); await p2.setViewportSize({ width: 820, height: 1000 });
  await p2.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e@x.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); });
  await p2.goto('/#/home'); await expect(p2.getByTestId('topbar')).toBeVisible({ timeout: 20000 });
  const w0 = Math.round((await p2.locator('aside.sb').boundingBox())!.width); await p2.getByTestId('topbar-menu').click(); await expect.poll(async () => Math.round((await p2.locator('aside.sb').boundingBox())!.width)).not.toBe(w0);
  await p2.goto('/#/design'); await expect(p2.locator('.dshero')).toBeVisible({ timeout: 20000 });
  await p2.mouse.move(400, 500); await p2.mouse.wheel(0, 1500); await p2.waitForTimeout(300); await p2.mouse.wheel(0, -200); await p2.waitForTimeout(500);
  await expect(p2.locator('.dshero.mini')).toBeVisible(); expect(Math.round((await p2.locator('.dshero.mini').boundingBox())!.y)).toBeGreaterThanOrEqual(55);
});
test('[SB-33] a desktop (1100px and wider) has no topbar (SB-01)', async ({ page }) => {
  for (const w of [1100, 1440]) { await open(page, 'adm', 'Fikri Ramadhan', '#/rules', 'light', { width: w, height: 900 }); await expect(page.getByTestId('topbar')).toHaveCount(0); }
});

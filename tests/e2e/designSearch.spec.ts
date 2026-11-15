// [DS-22] Design page search by name: the keyboard, the clear button, the position of the field. (Pages and aliases: designMenu.spec.ts.) 1440 and 390.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, theme = 'light') {
  await page.addInitScript((t) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'fikri.ramadhan@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    }
    try { localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: t })); } catch { /* ignore */ }
  }, theme);
  await page.goto('/#/design');
  await expect(page.locator('section.dss').first()).toBeAttached({ timeout: 15000 });
}
const box = (page: Page) => page.locator('#dsq');
const res = (page: Page) => page.locator('#dsres [role=option]');

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[DS-22] keyboard Up/Down/Enter/Esc and the clear button ${vp.width}`, async ({ page }) => {
    await page.setViewportSize(vp); await open(page);
    await box(page).fill('ta');
    await expect(box(page)).toHaveAttribute('role', 'combobox');
    await expect(res(page).first()).toHaveAttribute('aria-selected', 'true');
    await box(page).press('ArrowDown'); await expect(res(page).nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(box(page)).toHaveAttribute('aria-activedescendant', 'dsr-1');
    await box(page).press('ArrowUp'); await expect(res(page).first()).toHaveAttribute('aria-selected', 'true');
    await box(page).press('Escape'); await expect(page.locator('#dsres')).toHaveCount(0); await expect(box(page)).toHaveValue('ta');
    await box(page).press('Escape'); await expect(box(page)).toHaveValue('');
    await box(page).fill('tab'); await expect(res(page).first().locator('.nm')).toBeVisible(); await page.locator('[data-testid=dsclear]').click(); await expect(box(page)).toHaveValue('');
    await box(page).fill('tombol'); await box(page).press('Enter'); await expect(page).toHaveURL(/#\/design\/button$/);
  });
}

// [DS-22] the field sits at the top of the page, centred over both columns (like a help-centre search), and there is no result-count line.
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[DS-22] the search field is at the top and centred, above the contents list ${vp.width}`, async ({ page }) => {
    await page.setViewportSize(vp); await open(page);
    const f = (await page.locator('.dshero .dsq').boundingBox())!, ds = (await page.locator('.ds').boundingBox())!, toc = (await page.locator('.dstoc').boundingBox())!;
    expect(Math.abs(f.x + f.width / 2 - (ds.x + ds.width / 2))).toBeLessThanOrEqual(4);
    expect(f.y + f.height).toBeLessThanOrEqual(toc.y + 1);
    expect(f.width).toBeLessThanOrEqual(640 + 1);
    await expect(page.locator('#dscount')).toHaveCount(0);
    await page.locator('#dsq').fill('bu'); await expect(page.locator('#dsres')).toBeVisible();
    const r = (await page.locator('#dsres').boundingBox())!; expect(Math.abs(r.x - f.x)).toBeLessThanOrEqual(1); expect(Math.abs(r.width - f.width)).toBeLessThanOrEqual(1);
  });
}

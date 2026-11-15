// v1.65: the phone field and the Tooltip trigger keep a sane size on the Design page (forms section), light and dark, desktop and phone.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript(([th]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'fikri.ramadhan@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    }
    try { document.documentElement.setAttribute('data-theme', th!); } catch { /* ignore */ }
  }, [theme]);
  await page.goto('/#/design/all');
  await expect(page.locator('#ds-forms')).toBeAttached({ timeout: 15000 });
  await page.evaluate((th) => document.documentElement.setAttribute('data-theme', th), theme);
}

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`phone field: country button is content-sized, the number input fills the row and can be typed in: ${vp.width} ${theme}`, async ({ page }) => {
      await page.setViewportSize(vp); await open(page, theme);
      const box = page.locator('#ds-ph').locator('xpath=ancestor::*[contains(@class,"inp")][1]');
      await box.scrollIntoViewIfNeeded();
      const input = page.locator('#ds-ph'), btn = box.locator('button.ccb');
      const bb = (await box.boundingBox())!, ib = (await input.boundingBox())!, cb = (await btn.boundingBox())!;
      expect(ib.width).toBeGreaterThan(80); expect(ib.width).toBeGreaterThan(bb.width * 0.4);   // the input is not squeezed to a few pixels
      expect(cb.width).toBeLessThan(bb.width * 0.5); expect(cb.width).toBeLessThan(140);        // the selector is only as wide as flag + code + chevron
      expect(ib.height).toBeGreaterThan(20); expect(Math.abs(bb.height - (await page.locator('#ds-forms .inp:not(.tel)').first().evaluate((e) => e.getBoundingClientRect().height)))).toBeLessThan(1);   // same height as the other inputs
      await input.click(); await input.pressSequentially('81234567'); expect((await input.inputValue()).replace(/\D/g, '')).toBe('81234567');
      await btn.click();
      await page.locator('.fpop button, .fpop [role="option"]').filter({ hasText: '+60' }).first().click();
      await expect(btn.locator('.ccn')).toHaveText('+60');
      const ib2 = (await input.boundingBox())!; expect(ib2.width).toBeGreaterThan(80);
    });
    test(`tooltip trigger: 16px icon, inline next to its label, vertically centred: ${vp.width} ${theme}`, async ({ page }) => {
      await page.setViewportSize(vp); await open(page, theme);
      const triggers = page.locator('#ds-forms label .tt-trigger');
      expect(await triggers.count()).toBeGreaterThan(0);
      for (const t of await triggers.all()) {
        await t.scrollIntoViewIfNeeded();
        const b = (await t.boundingBox())!;
        expect(b.width).toBeLessThanOrEqual(24); expect(b.height).toBeLessThanOrEqual(24); expect(b.width).toBeGreaterThanOrEqual(14);
        const lab = (await t.locator('xpath=ancestor::label[1]').boundingBox())!;
        expect(Math.abs((b.y + b.height / 2) - (lab.y + lab.height / 2))).toBeLessThanOrEqual(3);   // centred on the label row
      }
    });
  }
}

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`Tenor and amount shortcut chips fill the field: ${vp.width}`, async ({ page }) => {
    await page.setViewportSize(vp); await open(page);
    const ten = page.locator('#ds-ten'); await ten.scrollIntoViewIfNeeded();
    const chips = ten.locator('xpath=ancestor::*[contains(@class,"fld")][1]').locator('.chp');
    for (const v of ['30', '90', '180', '365']) {
      await chips.filter({ hasText: new RegExp('^' + v + '$') }).click();
      await expect(ten).toHaveValue(v); await expect(ten).not.toHaveAttribute('aria-invalid', 'true');
    }
    await ten.pressSequentially('7'); await expect(ten).toHaveValue('3657');
    const amt = page.locator('#ds-amt'); await amt.scrollIntoViewIfNeeded();
    const first = amt.locator('xpath=ancestor::*[contains(@class,"fld")][1]').locator('.chp').first();
    await first.click(); expect((await amt.inputValue()).length).toBeGreaterThan(0); expect(await amt.inputValue()).toMatch(/^[\d,]+$/);
  });
}

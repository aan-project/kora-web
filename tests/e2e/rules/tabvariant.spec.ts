// Rule guard TB-29 (owner decision 2026-11-15, DS 2.110.0), in the browser: tabs outside a card are underline, tabs inside a card are segmented, a drawer counts as a card.
import { expect, test, type Page } from '@playwright/test';

const open = async (page: Page, hash: string, role = 'adm', who = 'Fikri Ramadhan') => {
  await page.addInitScript(([w, r]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: w, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, [who, role]);
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/' + hash);
};
const look = (page: Page, sel: string) => page.locator(sel).first().evaluate((e) => { const c = getComputedStyle(e); return { bg: c.backgroundColor, radius: c.borderTopLeftRadius, line: c.borderBottomWidth }; });
const underline = { bg: 'rgba(0, 0, 0, 0)', line: '1px' };

test('[TB-29] the tab bar of a detail page (outside a card) is segmented (owner decision 2026-11-17)', async ({ page }) => {
  await open(page, '#/customers/CUS-0001', 'rm', 'Andi Wijaya'); await expect(page.locator('.c3tabs .tab').first()).toBeVisible({ timeout: 20000 });
  const l = await look(page, '.c3tabs .tabs'); expect(l.bg).not.toBe(underline.bg); expect(l.line).toBe('0px');
});
test('[TB-29] the tabs of a list page (a bare card: no border, no surface) are underline', async ({ page }) => {
  await open(page, '#/users'); await expect(page.locator('.srtabs .tab').first()).toBeVisible({ timeout: 20000 });
  const l = await look(page, '.srtabs .tabs'); expect(l.bg).toBe(underline.bg); expect(l.line).toBe(underline.line);
});
test('[TB-29] the tabs of the entity panel, which is a card, are segmented', async ({ page }) => {
  await open(page, '#/customers/CUS-0001', 'rm', 'Andi Wijaya'); await expect(page.locator('.c3lt .tab').first()).toBeVisible({ timeout: 20000 });
  const l = await look(page, '.c3lt .tabs'); expect(l.bg).not.toBe(underline.bg); expect(l.line).toBe('0px');
});

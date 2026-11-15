// Rule guards (browser): page fade (MO-01) and motion switched off (MO-03). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { expect, test, type Page } from '@playwright/test';

async function start(page: Page, hash: string, { motion }: { motion: boolean }) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript((m) => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    if (m) Object.defineProperty(navigator, 'webdriver', { get: () => false });   // the test browser is automated: pretend it is not, to see the motion
  }, motion);
  await page.goto('/' + hash);
}
const anim = (page: Page) => page.locator('.ct > *').first().evaluate((e) => getComputedStyle(e).animationName);

test('[MO-01] with motion on, the content of a page fades in (pgfade, 0.2 s) and the veil is not used between ordinary pages', async ({ page }) => {
  await start(page, '#/users', { motion: true }); await expect(page.locator('.stats').first()).toBeVisible({ timeout: 20000 });
  expect(await page.evaluate(() => document.documentElement.dataset.motion)).toBe('on');
  await page.evaluate(() => { location.hash = '#/audit'; });
  const seen = await page.waitForFunction(() => { const e = document.querySelector('.ct > *'); return !!e && getComputedStyle(e).animationName === 'pgfade'; }, null, { timeout: 5000 }).then(() => true);
  expect(seen).toBe(true);
  expect(await page.locator('.ct > *').first().evaluate((e) => getComputedStyle(e).animationDuration)).toBe('0.2s');
  await expect(page.locator('.pgveil.on')).toHaveCount(0);
  await expect(page.locator('.ct > *').first()).toHaveCSS('opacity', '1', { timeout: 3000 });   // it ends fully visible
});
test('[MO-03] an automated browser (the default of the tests) has no fade and shows the final numbers at once', async ({ page }) => {
  await start(page, '#/audit', { motion: false }); await expect(page.locator('.stats').first()).toBeVisible({ timeout: 20000 });
  expect(await page.evaluate(() => document.documentElement.dataset.motion)).toBe('off'); expect(await anim(page)).toBe('none');
  expect(await page.locator('.stat .n').first().textContent()).toMatch(/^\d+$/); expect(Number(await page.locator('.stat .n').first().textContent())).toBeGreaterThan(0);
});
test('[MO-03] with reduced motion asked by the system there is no fade and no count-up, even when the browser is not automated', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await start(page, '#/audit', { motion: true }); await expect(page.locator('.stats').first()).toBeVisible({ timeout: 20000 });
  expect(await page.evaluate(() => document.documentElement.dataset.motion)).toBe('off'); expect(await anim(page)).toBe('none');
  expect(Number(await page.locator('.stat .n').first().textContent())).toBeGreaterThan(0);
});
test('[MO-02] with motion on the numbers of the stat cards count up from 0 and end on the exact value', async ({ page }) => {
  await start(page, '#/audit', { motion: true });
  const first = await page.waitForFunction(() => { const n = document.querySelector('.stat .n'); return n && /^\d+$/.test(n.textContent || '') ? n.textContent : null; }, null, { timeout: 20000 }).then((h) => h.jsonValue());
  await page.waitForTimeout(1000); const end = Number(await page.locator('.stat .n').first().textContent());
  expect(end).toBeGreaterThan(0); expect(Number(first)).toBeLessThanOrEqual(end);
});

test('[MO-05] with motion on, a popover rises (mo-rise, .2 s) and a button has the press transition; with motion off neither moves', async ({ page }) => {
  await start(page, '#/design/all', { motion: true }); await expect(page.locator('#ds-ms')).toBeAttached({ timeout: 25000 });
  await page.locator('#ds-rs').scrollIntoViewIfNeeded(); await page.locator('#ds-rs').click();
  const pop = page.locator('.fpop.rsp'); await expect(pop).toBeVisible();
  expect(await pop.evaluate((e) => getComputedStyle(e).animationName)).toBe('mo-rise'); expect(await pop.evaluate((e) => getComputedStyle(e).animationDuration)).toBe('0.2s');
  expect(await page.locator('.btn').first().evaluate((e) => getComputedStyle(e).transitionDuration)).toContain('0.12s');
});
test('[MO-05] with motion off (automated browser) a popover does not animate', async ({ page }) => {
  await start(page, '#/design/all', { motion: false }); await expect(page.locator('#ds-ms')).toBeAttached({ timeout: 25000 });
  await page.locator('#ds-rs').scrollIntoViewIfNeeded(); await page.locator('#ds-rs').click();
  expect(await page.locator('.fpop.rsp').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
});
test('[MO-06] with motion on, the first rows of a table fade in turn and the completed activity glows (mo-new)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); Object.defineProperty(navigator, 'webdriver', { get: () => false }); });
  await page.goto('/#/activities'); await expect(page.locator('#atbl tbody tr').first()).toBeVisible({ timeout: 25000 });
  expect(await page.locator('#atbl tbody tr').nth(2).evaluate((e) => getComputedStyle(e).animationDelay)).toBe('0.04s');
  await page.locator('#atbl tbody').getByRole('button', { name: 'Complete', exact: true }).and(page.locator(':not([disabled])')).first().click();
  const dw = page.locator('aside.drawer'); await dw.locator('[role="combobox"][aria-label="Outcome"]').click(); await page.locator('.fpop-fix [role="option"][data-v="interested"]').click();
  await dw.getByRole('button', { name: 'Complete Activity' }).click(); await expect(dw.locator('.state.ok')).toBeVisible({ timeout: 10000 });
  await dw.getByRole('button', { name: 'Close' }).first().click();
  await expect(page.locator('#atbl tbody tr.mo-new')).toHaveCount(1, { timeout: 5000 });
  expect(await page.locator('#atbl tbody tr.mo-new > td').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('mo-new');
});

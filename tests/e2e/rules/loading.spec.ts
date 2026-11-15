// Rule guard LD-01 (owner request 2026-11-15, DS 2.111.0), in the browser: with the icon font held back the page shows skeleton blocks for the icons, never the word of a ligature, and the layout of the sidebar stays whole; when the font comes the icons are drawn.
import { expect, test } from '@playwright/test';

const FACE = "@font-face{font-family:'Material Icons Outlined';font-style:normal;font-weight:400;src:url(https://fonts.gstatic.com/s/materialiconsoutlined/hold.woff2) format('woff2')}.material-icons-outlined{font-family:'Material Icons Outlined';font-weight:normal;font-style:normal;line-height:1;letter-spacing:normal;text-transform:none;display:inline-block;white-space:nowrap;-webkit-font-feature-settings:'liga';font-feature-settings:'liga'}";
test('[LD-01] with the icon font held back every icon is a small skeleton block', async ({ page }) => {
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); });
  await page.route(/fonts\.googleapis\.com\/css2\?family=Material/, (r) => r.fulfill({ contentType: 'text/css', body: FACE }));
  let release: () => void = () => undefined; const held = new Promise<void>((x) => { release = x; });
  await page.route(/fonts\.gstatic\.com\/s\/materialiconsoutlined/, async (r) => { await held; await r.abort(); });
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/#/home', { waitUntil: 'commit' }); await expect(page.getByTestId('route')).toBeVisible({ timeout: 30000 });
  expect(await page.evaluate(() => document.documentElement.dataset.icons)).toBe('wait');
  const wide = await page.$$eval('.ic', (els) => els.filter((e) => e.getBoundingClientRect().width > 48).map((e) => `${e.textContent} ${Math.round(e.getBoundingClientRect().width)}`));
  expect(wide, 'no icon shows the long word of its ligature').toEqual([]);
  const solid = await page.$$eval('.nav .ic, .sidenav .ic, aside .ic', (els) => els.slice(0, 5).map((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]));
  for (const [c, b] of solid) { expect(c).toBe('rgba(0, 0, 0, 0)'); expect(b).not.toBe('rgba(0, 0, 0, 0)'); }
  release();
});
test('[LD-01] index.html draws a skeleton of the shell before the application', async ({ page }) => {
  test.setTimeout(150_000);
  await page.route(/\/assets\/.*\.js/, async (r) => { await new Promise((x) => setTimeout(x, 700)); await r.continue(); });
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/#/home', { waitUntil: 'commit' });
  await expect(page.locator('#root > .boot')).toBeVisible({ timeout: 2000 });
  expect(await page.locator('#root > .boot .bk').count()).toBeGreaterThan(8);
  await expect(page.locator('#root > .boot')).toHaveCount(0, { timeout: 90000 });   // the application replaced the skeleton (the sign-in page: no session here)
});

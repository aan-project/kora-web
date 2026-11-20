// Rule guard PP-09 (browser, owner 2026-11-18): with items in the toolbar, a scroll down takes the toolbar away and a small scroll up brings it back.
import { expect, test } from '@playwright/test';

test('[PP-09] the toolbar goes away on a scroll down and comes back on a small scroll up', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    localStorage.setItem('kora.react.prefs.u.e2e_kora_demo_id', JSON.stringify({ items: { theme: 'toolbar', lang: 'toolbar' } }));
  });
  await page.goto('/#/design/all');
  const tb = page.getByTestId('toolbar'); await expect(tb).toBeVisible({ timeout: 30000 });
  const edge = await page.getByRole('button', { name: 'Toggle sidebar' }).first().boundingBox();
  expect(await page.evaluate(([x, y]) => (document.elementFromPoint(x, y) as HTMLElement | null)?.closest('button')?.getAttribute('aria-label'), [edge!.x + edge!.width / 2, edge!.y + edge!.height / 2])).toBe('Toggle sidebar');
  await page.evaluate(() => { const d = document.createElement('div'); d.style.height = '4000px'; document.querySelector('main.ct')!.appendChild(d); });
  await page.evaluate(() => window.scrollTo(0, 1500)); await page.mouse.wheel(0, 60);
  await expect(tb).toHaveAttribute('data-pin', 'hide', { timeout: 10000 }); await expect.poll(async () => (await tb.boundingBox())!.y + (await tb.boundingBox())!.height, { timeout: 5000 }).toBeLessThanOrEqual(1);
  await page.mouse.wheel(0, -60);
  await expect(tb).toHaveAttribute('data-pin', 'show', { timeout: 10000 }); await expect.poll(async () => (await tb.boundingBox())!.y, { timeout: 5000 }).toBeGreaterThanOrEqual(-1);
  expect((await tb.boundingBox())!.y).toBeLessThanOrEqual(1);
  await page.evaluate(() => window.scrollTo(0, 0)); await expect(tb).not.toHaveAttribute('data-pin', /./, { timeout: 5000 });
});

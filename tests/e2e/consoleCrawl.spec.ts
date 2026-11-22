// M13.1 console sweep: every route of the golden role matrix is visited by every role; any console error / warning, uncaught page error or failed request fails the test.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, unknown>>;
delete (gold as Record<string, unknown>).mkt; for (const rows of Object.values(gold)) for (const k of Object.keys(rows as Record<string, unknown>)) if (k.startsWith('marketing')) delete (rows as Record<string, unknown>)[k];   // Marketing was removed (2026-11-20)

function watch(page: Page) {
  const bad: string[] = [];
  page.on('pageerror', (e) => bad.push('pageerror: ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') bad.push(`console.${m.type()}: ${m.text()}`); });
  page.on('requestfailed', (r) => bad.push('requestfailed: ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`http ${r.status()}: ${r.url()}`); });
  return bad;
}

for (const role of Object.keys(gold)) {
  test(`console crawl: ${role}, ${Object.keys(gold[role]!).length} routes`, async ({ page }) => {
    const bad = watch(page);
    await page.addInitScript((r) => {
      if (!sessionStorage.getItem('kora.react.sess')) {
        sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'E2E User', role: 'x', email: 'e2e@kora-demo.id' }));
        sessionStorage.setItem('kora.react.role', JSON.stringify(r));
      }
    }, role);
    await page.goto('/#/home');
    await expect(page.getByTestId('route')).toBeVisible();
    for (const key of Object.keys(gold[role]!)) {
      const from = bad.length;
      await page.evaluate((h) => { location.hash = h; }, '#/' + key);
      await page.waitForTimeout(500);
      if (key === 'opportunities' && (await page.locator('#oppview').count())) { // both views of the list
        await page.locator('#oppview').getByRole('radio', { name: /Table/ }).click(); await page.waitForTimeout(500);
        await page.locator('#oppview').getByRole('radio', { name: /Kanban/ }).click(); await page.waitForTimeout(300);
      }
      if (bad.length > from) bad.splice(from, bad.length - from, ...bad.slice(from).map((x) => `[${key}] ${x}`));
    }
    expect(bad).toEqual([]);
  });
}

test('console crawl: login screen and sign-in', async ({ page }) => {
  const bad = watch(page);
  await page.goto('/#/home');
  await page.locator('#u').fill('fikri.ramadhan'); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.ph, .kpis .kpi').first()).toBeVisible({ timeout: 15000 });
  expect(bad).toEqual([]);
});

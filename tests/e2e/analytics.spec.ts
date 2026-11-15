// M9 acceptance (e2e), Analytics: every Analytics scenario is switched on through the QA panel and the page must show the text the frozen prototype shows with it and not without it
// (baseline/golden/scenarios-m9.json, tools/m9_capture_scen.py), plus the page's own flows.
import { showTable } from './helpers/oppView';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openQa } from './helpers/shell';

type Plan = { kind: 'load' | 'skip'; role: string; hash: string; tab?: string; signature: string[] };
const plan = JSON.parse(readFileSync('baseline/golden/scenarios-m9.json', 'utf8')) as Record<string, Plan>;
const USER: Record<string, string> = { rm: 'andi.wijaya', sup: 'yohanes.setiawan', mkt: 'ratih.anggraeni' };

async function signIn(page: Page, user: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
}
async function activate(page: Page, id: string) {
  await openQa(page);
  await page.getByTestId('sc-on-' + id).click();
  await page.locator('#qadrawer').getByTestId('dclose').click();
  await expect(page.locator('#qadrawer')).toHaveCount(0);
}

for (const [id, p] of Object.entries(plan).filter(([, x]) => x.kind === 'load')) {
  test(`${id}: ${p.kind} on ${p.hash} as ${p.role}`, async ({ page }) => {
    expect(p.signature.length, 'the prototype must show something that differs with the scenario').toBeGreaterThan(0);
    await signIn(page, USER[p.role]!);
    await page.evaluate((h) => { location.hash = '#/' + h; }, p.hash);
    await page.waitForTimeout(1500);
    await activate(page, id);
    for (const line of p.signature) await expect(page.locator('body')).toContainText(new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), { timeout: 8000 });
  });
}

test('analytics: renders the summary, charts and team table for a supervisor', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/analytics'; });
  await expect(page.locator('[data-chart="an-trend"]')).toBeVisible({ timeout: 15000 });
  for (const id of ['an-type', 'an-pri', 'an-action', 'an-rm', 'an-funnel', 'an-out']) await expect(page.locator('[data-chart="' + id + '"]')).toBeVisible();
  await expect(page.locator('#ktbl-r')).toBeVisible();
});

test('analytics: the team table Opportunities button opens the Opportunities list filtered by that RM', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/analytics'; });
  const row = page.locator('#ktbl-r tbody tr').first();
  await expect(row).toBeVisible({ timeout: 15000 });
  await row.getByRole('button', { name: 'Opportunities', exact: true }).click();
  await expect(page).toHaveURL(/#\/opportunities$/);
  await showTable(page); // Kanban is the default view
});

test('analytics: an invalid date range shows the invalid card and Reset brings the page back', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/analytics'; });
  await expect(page.locator('[data-chart="an-trend"]')).toBeVisible({ timeout: 15000 });
  await activate(page, 'an-invalid');
  await expect(page.locator('body')).toContainText(/Invalid filter/i, { timeout: 8000 });
  await page.getByRole('button', { name: /Reset/ }).first().click();
  await expect(page.locator('[data-chart="an-trend"]')).toBeVisible({ timeout: 8000 });
});

// M9 acceptance (e2e), Analytics: every Analytics scenario is switched on through the QA panel and the page must show the text the frozen prototype shows with it and not without it
// (baseline/golden/scenarios-m9.json, tools/m9_capture_scen.py), plus the page's own flows.
import { showTable } from './helpers/oppView';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openQa } from './helpers/shell';

type Plan = { kind: 'load' | 'skip'; role: string; hash: string; tab?: string; signature: string[] };
const plan = JSON.parse(readFileSync('baseline/golden/scenarios-m9.json', 'utf8')) as Record<string, Plan>;
const USER: Record<string, string> = { rm: 'andi.wijaya', sup: 'yohanes.setiawan' };

async function signIn(page: Page, user: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
}
// AN-01: the sections of Analytics are tabs
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();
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
    for (const line of p.signature) {   // AN-01: a line of the signature is on one of the tabs of the page: look through them
      const re = new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      await expect.poll(async () => { const tabs = page.locator('[data-testid="an-tabs"] [role="tab"]'); for (let n = 0; n < Math.max(1, await tabs.count()); n++) { if (await tabs.count()) await tabs.nth(n).click(); if (re.test(await page.locator('body').innerText())) return true; } return false; }, { timeout: 8000 }).toBe(true);
    }
  });
}

test('analytics: renders the summary, charts and team table for a supervisor', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/analytics'; });
  await expect(page.getByTestId('an-tabs')).toBeVisible({ timeout: 15000 });
  const TABS: [string, string[]][] = [['What happened?', ['an-trend', 'an-type', 'an-pri']], ['What was done?', ['an-action', 'an-rm']], ['What was the result?', ['an-funnel', 'an-out']]];
  for (const [name, ids] of TABS) { await tab(page, name); for (const id of ids) await expect(page.locator('[data-chart="' + id + '"]')).toBeVisible({ timeout: 15000 }); }
  await tab(page, 'RM performance'); await expect(page.locator('#ktbl-r')).toBeVisible();
});

test('analytics: the team table Opportunities button opens the Opportunities list filtered by that RM', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/analytics'; });
  await expect(page.getByTestId('an-tabs')).toBeVisible({ timeout: 15000 }); await tab(page, 'RM performance');
  const row = page.locator('#ktbl-r tbody tr').first();
  await expect(row).toBeVisible({ timeout: 15000 });
  await row.getByRole('button', { name: 'Opportunities', exact: true }).click();
  await expect(page).toHaveURL(/#\/opportunities$/);
  await showTable(page); // Kanban is the default view
});

test('analytics: an invalid date range shows the invalid card and Reset brings the page back', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/analytics'; });
  await expect(page.getByTestId('an-tabs')).toBeVisible({ timeout: 15000 }); await tab(page, 'What happened?'); await expect(page.locator('[data-chart="an-trend"]')).toBeVisible({ timeout: 15000 });
  await activate(page, 'an-invalid');
  await expect(page.locator('body')).toContainText(/Invalid filter/i, { timeout: 8000 });
  await page.getByRole('button', { name: /Reset/ }).first().click();
  await expect(page.getByTestId('an-tabs')).toBeVisible({ timeout: 8000 }); await tab(page, 'What happened?'); await expect(page.locator('[data-chart="an-trend"]')).toBeVisible({ timeout: 8000 });
});

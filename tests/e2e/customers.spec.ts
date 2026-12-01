// M8 acceptance (e2e): every Customers scenario (customer-list, customer-360, customer-transactions) is switched on through the QA panel after the steps its screen needs, and the page
// must show the text the frozen prototype shows with that scenario and not without it (baseline/golden/scenarios-m8.json, tools/m8_capture_scen.py), plus the list's own flows.
import { task } from './helpers/taskWords';
import { expect, test, type Page } from '@playwright/test';
import { pickIfAsked } from './helpers/take';
import { readFileSync } from 'node:fs';
import { openQa } from './helpers/shell';

type Plan = { kind: 'load' | 'skip'; role: string; hash: string; tab?: string; signature: string[] };
const plan = JSON.parse(readFileSync('baseline/golden/scenarios-m8.json', 'utf8')) as Record<string, Plan>;
const USER: Record<string, string> = { rm: 'andi.wijaya', sup: 'yohanes.setiawan' };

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

for (const [id, p] of Object.entries(plan).filter(([, x]) => x.kind !== 'skip')) {
  test(`${id}: ${p.kind} on ${p.hash} as ${p.role}`, async ({ page }) => {
    expect(p.signature.length, 'the prototype must show something that differs with the scenario').toBeGreaterThan(0);
    await signIn(page, USER[p.role]!);
    await page.evaluate((h) => { location.hash = '#/' + h; }, p.hash);
    await page.waitForTimeout(1500);
    if (p.tab) await page.getByRole('tab', { name: new RegExp(p.tab) }).click();
    await activate(page, id);
    for (const line of p.signature.map(task)) await expect(page.locator('body')).toContainText(new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), { timeout: 8000 });
  });
}

test('customer list: the Opportunities row button opens the Opportunities list searched for that customer', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/customers'; });
  await expect(page.locator('#ktbl-c')).toBeVisible({ timeout: 15000 });
  const row = page.locator('#ktbl-c tbody tr').first();
  const name = (await row.locator('td.f2 div').first().innerText()).trim();
  await row.getByRole('button', { name: 'Opportunities', exact: true }).click();
  await expect(page).toHaveURL(/#\/opportunities$/);
  await expect(page.locator('#oq')).toHaveValue(name);
});

test('customer list: a stat card filters, the filter drawer narrows, the View link opens the Customer 360 route', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/customers'; });
  await expect(page.locator('#ktbl-c')).toBeVisible({ timeout: 15000 });
  await page.locator('.stats .stat', { hasText: 'Inactive' }).click();
  await expect(page.locator('.stats .stat[aria-pressed="true"]')).toContainText('Inactive');
  await page.getByRole('button', { name: /^Advanced filter/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Apply' }).click();
  await page.locator('#ktbl-c tbody tr').first().getByRole('link', { name: 'View' }).click();
  await expect(page).toHaveURL(/#\/customers\/CUS-\d+$/);
  await expect(page.locator('h1')).toHaveText('Customer 360', { timeout: 15000 });
  await expect(page.locator('.c3l')).toBeVisible();
});

test('customer 360: tabs switch, the panel tab switches, a quick action opens Take Action', async ({ page }) => {
  await signIn(page, 'andi.wijaya');
  await page.evaluate(() => { location.hash = '#/customers/CUS-0001'; });
  await expect(page.locator('.c3l')).toBeVisible({ timeout: 15000 });
  await page.getByRole('tab', { name: /^Transactions/ }).click();
  await expect(page.getByRole('tab', { name: /^Transactions/ })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: /^History/ }).click();
  await expect(page.locator('.c3m').getByRole('heading', { name: 'History' })).toBeVisible();
  await page.locator('.c3lt').getByRole('tab').nth(1).click();
  await expect(page.locator('.dl-grid')).toContainText('Risk score');
  await page.locator('.c3qa button').first().click(); await pickIfAsked(page);   // OP-03: the pick drawer comes first (opening step only)
  await expect(page.locator('aside.drawer')).toBeVisible();
  await expect(page.locator('aside.drawer')).toContainText('Take Action');
});

test('customer 360: the trend chart is drawn, Portfolio draws both charts and the holdings, Products and Risk list their rows', async ({ page }) => {
  await signIn(page, 'andi.wijaya');
  await page.evaluate(() => { location.hash = '#/customers/CUS-0001'; });
  await expect(page.locator('.c3l')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('[data-chart="ctrend"] .apexcharts-canvas')).toBeVisible({ timeout: 15000 });
  await page.getByRole('tab', { name: /^Portfolio/ }).click();
  await expect(page.locator('[data-chart="calloc"] .apexcharts-canvas')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('[data-chart="ctrend"] .apexcharts-canvas')).toBeVisible();
  await expect(page.locator('.c3m table tbody tr').first()).toBeVisible();
  await page.getByRole('tab', { name: /^Products/ }).click();
  await expect(page.locator('.c3m table thead').first()).toContainText('Risk', { timeout: 8000 });   // DA-03: one table for each category
  await page.getByRole('tab', { name: /^Risk/ }).click();
  await expect(page.locator('.c3m [data-elig="yes"] .bdg').first()).toBeVisible();
});

test('customer 360: the Transactions table searches, filters with a stat card and keeps its rows after a search is cleared', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/customers/CUS-0001'; });
  await expect(page.locator('.c3l')).toBeVisible({ timeout: 15000 });
  await page.getByRole('tab', { name: /^Transactions/ }).click();
  await expect(page.locator('#ktbl-x')).toBeVisible({ timeout: 15000 });
  const rows = page.locator('#ktbl-x tbody tr'), n = await rows.count();
  expect(n).toBeGreaterThan(0);
  await page.locator('#kq-x').fill('zzzz');
  await expect(page.locator('#ktbl-x')).toHaveCount(0);
  await page.locator('.c3m').getByRole('button', { name: 'Clear filters' }).click();
  await expect(rows).toHaveCount(n);
  await page.locator('.c3m .stats .stat', { hasText: 'Subscription' }).click();
  await expect(page.locator('.c3m .stats .stat[aria-pressed="true"]')).toContainText('Subscription');
  await page.locator('#kselall-x').check();
  await expect(page.locator('.c3m .bulk')).toBeVisible();
});

test('customer 360: the Signals tab lists the signal with its opportunity and next step (1.80 rows) and Take opens Take Action', async ({ page }) => {
  await signIn(page, 'andi.wijaya');
  await page.evaluate(() => { location.hash = '#/customers/CUS-0001'; });
  await expect(page.locator('.c3l')).toBeVisible({ timeout: 15000 });
  await page.getByRole('tab', { name: /^Signals/ }).click();
  await expect(page.locator('.c3m .li.sgr').first()).toBeVisible({ timeout: 8000 });   // rows replace the three-column flow (rules CD-16..CD-18)
  await page.locator('.c3m .li.sgr .x').getByRole('button', { name: 'Take Action' }).first().click(); await pickIfAsked(page);   // OP-03
  await expect(page.locator('aside.drawer')).toContainText('Take Action');
});

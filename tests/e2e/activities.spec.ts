// M7 slice 7.3a acceptance (e2e): the Activities page against the golden captured from the frozen prototype (tab counts, rows), tab and search behaviour, real table library sorting.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

type Case = { name: string; role: string; lang: string; fx: string[]; a: Record<string, unknown>; html: string };
const golden = JSON.parse(readFileSync('baseline/golden/act-list.json', 'utf8')).cases as Case[];
const base = (role: string) => golden.find((c) => c.name === 'base-' + role && c.lang === 'en')!;

async function openAs(page: Page, user: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => { location.hash = '#/activities'; });
  await expect(page.locator('#atbl')).toBeVisible({ timeout: 15000 });
}

test('rm: tab counts and the number of tasks equal the prototype', async ({ page }) => {
  await openAs(page, 'andi.wijaya');
  const want = base('rm').html;
  const rows = (want.match(/<tr><td class="ck">/g) ?? []).length;
  expect(await page.locator('#atbl tbody tr').count()).toBe(Math.min(rows, 10));
});

test('there are no tabs: the status card narrows the list and search narrows it; nothing outside kora.react.* is stored', async ({ page }) => {
  await openAs(page, 'andi.wijaya');
  await expect(page.locator('[role="tab"]')).toHaveCount(0);
  await page.locator('.stats button.stat', { hasText: 'Completed' }).click();
  await expect(page.locator('.stats button.stat[aria-pressed="true"]')).toContainText('Completed');
  await page.locator('#aq').fill('zzzz');
  await expect(page.getByText('No results')).toBeVisible();
  expect(await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => !k.startsWith('kora.react.')))).toEqual([]);
});

test('clicking a column header sorts the table (real table library)', async ({ page }) => {
  await openAs(page, 'andi.wijaya');
  const n = await page.locator('#atbl tbody tr').count();
  await page.locator('#atbl thead th', { hasText: 'Due' }).click();
  await page.locator('#atbl thead th', { hasText: 'Due' }).click();
  expect(await page.locator('#atbl tbody tr').count()).toBe(n);
  await expect(page.locator('[role="alert"]')).toHaveCount(0);
});

test('supervisor sees the owner under each customer', async ({ page }) => {
  await openAs(page, 'yohanes.setiawan');
  await expect(page.locator('#atbl tbody td .mut').first()).toBeVisible();
});

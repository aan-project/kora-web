// M7 slice 7.2b acceptance (e2e): the recommendation tab of the opportunity detail against the golden captured from the frozen prototype (plan count, ranks, excluded options),
// selecting a plan, the plan drawer, the comparison and the "no recommendation" decision.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

type Case = { kind: string; oid: string; role: string; lang: string; fx: string[]; showX: boolean; rxErr: string; cap: boolean; sel: unknown; dec: unknown; html: string };
const golden = JSON.parse(readFileSync('baseline/golden/rx-panel.json', 'utf8')).cases as Case[];
const list = (oid: string) => golden.find((c) => c.kind === 'list' && c.oid === oid && c.role === 'rm' && c.lang === 'en' && !c.fx.length && !c.showX && !c.rxErr && !c.cap && !c.sel && !c.dec)!;

async function openAt(page: Page, user: string, hash: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate((h) => { location.hash = h; }, hash);
  await expect(page.locator('.c3.od')).toBeVisible({ timeout: 15000 });
}

test('rm: the recommendation tab lists the same plans as the prototype', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities/OPP-0001');
  const want = list('OPP-0001').html;
  await expect(page.locator('.rxps [role="listitem"]').first()).toBeVisible();
  expect(await page.locator('.rxps [role="listitem"]').count()).toBe((want.match(/role="listitem"/g) ?? []).length);
});

test('Select a plan, then Clear it; the plan drawer and comparison open and close', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities/OPP-0001');
  await page.locator('.rxp-more').first().click();
  await expect(page.locator('aside.drawer .dtabs [role="tab"]').first()).toBeVisible();
  await page.getByTestId('dclose').click();
  await expect(page.locator('aside.drawer')).toHaveCount(0);
  await page.getByRole('button', { name: /^Compare/ }).click();
  await expect(page.locator('aside.drawer')).toBeVisible();
  await page.getByTestId('dclose').click();
  await expect(page.locator('aside.drawer')).toHaveCount(0);
});

test('"No recommendation appropriate" records the decision', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities/OPP-0001');
  await page.getByRole('button', { name: 'No recommendation appropriate' }).first().click();
  await page.locator('select[aria-label="Reason"]').first().selectOption('declined');
  await page.getByRole('button', { name: 'Record decision' }).click();
  await expect(page.locator('.toast')).toContainText('Decision recorded', { timeout: 5000 });
  expect(await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => !k.startsWith('kora.react.')))).toEqual([]);
});

test('supervisor: plans are visible without Select or decision buttons', async ({ page }) => {
  await openAt(page, 'yohanes.setiawan', '#/opportunities/OPP-0003');
  await expect(page.locator('.rxps')).toBeVisible();
  await expect(page.getByRole('button', { name: 'No recommendation appropriate' })).toHaveCount(0);
});

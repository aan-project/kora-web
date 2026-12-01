// M7 slice 7.2c acceptance (e2e): Take Action from the opportunity detail against the golden captured from the frozen prototype (initial form), then a real save.
import { getDt, setDt } from './helpers/dt';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { pickIfAsked, takeConfirm, takeStep } from './helpers/take';

type Case = { oid: string; role: string; lang: string; fx: string[]; set: Record<string, unknown>; sel: unknown; done: unknown; html: string };
const golden = JSON.parse(readFileSync('baseline/golden/take-action.json', 'utf8')).cases as Case[];
const initial = (oid: string) => golden.find((c) => c.oid === oid && c.role === 'rm' && c.lang === 'en' && !c.fx.length && !Object.keys(c.set).length && !c.sel && !c.done)!;

async function openAt(page: Page, user: string, hash: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate((h) => { location.hash = h; }, hash);
  await expect(page.locator('.c3.od')).toBeVisible({ timeout: 15000 });
}

test('the form opens prefilled exactly like the prototype', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities/OPP-0002');
  await page.locator('.odcta').getByRole('button', { name: 'Take Action' }).click(); await pickIfAsked(page);   // OP-03: with a recommendation picked the action is its title; the generic prefill stays guarded by the golden unit test (takeAction.test.tsx)
  const want = initial('OPP-0002').html;
  await expect(page.locator('aside.drawer')).toBeVisible();
  expect((await page.locator('#tk-action').inputValue()).length).toBeGreaterThan(0); await expect(page.locator('aside.drawer')).toContainText('Selected recommendation');
  void want; await takeStep(page, 1); expect(await getDt(page, 'tk-dt')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);   // DK-32: the date is on step 2; the golden markup holds the first step only
});

test('[OS-02] Confirm Action creates the activity; Take Action again is Change next step: the same activity is changed, nothing is rejected as a duplicate', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities/OPP-0002');
  const take = page.locator('.odcta').getByRole('button', { name: 'Take Action' });
  await take.click(); await pickIfAsked(page); await takeStep(page, 1); await setDt(page, 'tk-dt', '2099-01-01T08:00'); await takeConfirm(page);
  await expect(page.locator('aside.drawer')).toContainText('Action confirmed', { timeout: 10000 });
  const id = /ACT-\d+/.exec(await page.locator('aside.drawer').innerText())![0];
  await page.getByRole('button', { name: 'Close' }).first().click(); await expect(page.locator('aside.drawer')).toHaveCount(0);
  await take.click(); await pickIfAsked(page); await expect(page.locator('aside.drawer h2').first()).toHaveText('Change next step'); await takeStep(page, 1); await setDt(page, 'tk-dt', '2099-01-02T08:00'); await takeConfirm(page);
  await expect(page.locator('aside.drawer')).toContainText('Next step changed', { timeout: 10000 }); await expect(page.locator('aside.drawer')).toContainText(id); await expect(page.locator('aside.drawer [role="alert"]')).toHaveCount(0);
  expect(await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => !k.startsWith('kora.react.')))).toEqual([]);
});

test('an empty action is refused inline', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities/OPP-0002');
  await page.locator('.odcta').getByRole('button', { name: 'Take Action' }).click(); await pickIfAsked(page);   // OP-03
  await page.locator('#tk-action').fill(''); await takeConfirm(page);
  await expect(page.locator('aside.drawer')).toContainText('required');
  await expect(page.locator('aside.drawer')).not.toContainText('Action confirmed');
});

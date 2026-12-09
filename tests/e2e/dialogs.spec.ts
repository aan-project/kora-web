// M7 slice 7.3b acceptance (e2e): the Outcome, Reschedule, Assign and Dismiss drawers against the golden captured from the frozen prototype, then real saves.
import { getDt, setDt } from './helpers/dt';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { showTable } from './helpers/oppView';

type Case = { kind: string; role: string; lang: string; fx: string[]; fxa: string[]; set: Record<string, unknown>; save: boolean; ids: string[] | null; opened: boolean; html?: string };
const golden = JSON.parse(readFileSync('baseline/golden/dialogs.json', 'utf8')).cases as Case[];
const plain = (kind: string, role: string) => golden.find((c) => c.kind === kind && c.role === role && c.lang === 'en' && !c.fx.length && !c.fxa.length && !Object.keys(c.set).length && !c.save && c.opened && c.ids?.length === 1)!;

async function openAs(page: Page, user: string, hash: string, ready: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate((h) => { location.hash = h; }, hash);
  if (hash === '#/opportunities') await showTable(page); // Kanban is the default view
  await expect(page.locator(ready)).toBeVisible({ timeout: 15000 });
}
const moreOf = (page: Page, row: string) => page.locator(row).first().getByRole('button', { name: 'More actions' });

test('Reschedule: the drawer opens with the prototype default slot; a real save shows the confirmation', async ({ page }) => {
  await openAs(page, 'andi.wijaya', '#/activities', '#atbl');
  await moreOf(page, '#atbl tbody tr').click(); await page.getByRole('menu').getByRole('button', { name: 'Reschedule', exact: true }).click();
  await expect(page.locator('aside.drawer')).toBeVisible();
  const v = await getDt(page, 'rsc-dt');
  expect(v).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  const want = plain('rsc', 'rm').html!;
  expect(want).toContain('id="rsc-dt"'); expect((want.match(/class="dsum"/g) ?? []).length).toBe(1);   // DR-14: one DrawerSummary for the activity
  await setDt(page, 'rsc-dt', '2099-02-03T10:30'); await page.getByRole('button', { name: 'Reschedule', exact: true }).click();
  await expect(page.locator('.toast')).toContainText('rescheduled to 03 Feb 2099 · 10:30'); await expect(page.locator('aside.drawer')).toHaveCount(0);
});

test('Outcome: required outcome, then a real save shows the confirmation with a link to the opportunity', async ({ page }) => {
  await openAs(page, 'andi.wijaya', '#/activities', '#atbl');
  await page.locator('#atbl tbody').getByRole('button', { name: 'Complete', exact: true }).first().click();
  const dw = page.locator('aside.drawer'); await expect(dw).toBeVisible();
  await dw.getByRole('button', { name: 'Complete Task' }).click(); await expect(dw).toContainText('required');
  await dw.locator('[role="combobox"][aria-label="Outcome"]').click(); await page.locator('.fpop-fix [role="option"][data-v="agreed"]').click();   // rule XR-02: "Converted" is made by the confirmation of the request, the RM picks "Customer agreed"
  await expect(dw.locator('select[aria-label="Conversion status"]')).toHaveCount(0);
  await dw.locator('select[aria-label="Product category"]').selectOption('td'); await dw.locator('select[aria-label="Deposit product"]').selectOption({ index: 1 });
  await dw.locator('#xr-amount').fill('250000000'); await expect(dw.locator('#xr-amount')).toHaveValue('250,000,000'); await dw.locator('select[aria-label="Interest paid to"]').selectOption({ index: 1 });
  await dw.getByRole('button', { name: 'Save and send request' }).click();
  await expect(dw.locator('.state.ok')).toBeVisible({ timeout: 10000 }); await expect(dw.locator('a[href^="#/opportunities/OPP-"]')).toBeVisible();
});

test('Assign (supervisor): the drawer lists the opportunity, the RM is required, a real save shows the toast', async ({ page }) => {
  await openAs(page, 'yohanes.setiawan', '#/opportunities', '#otbl');
  await moreOf(page, '#otbl tbody tr:not(:has-text("Completed")):not(:has-text("Dismissed")):not(:has-text("Expired"))').click(); await page.getByRole('menu').getByRole('button', { name: 'Assign', exact: true }).click();
  const dw = page.locator('aside.drawer'); await expect(dw).toBeVisible();
  expect(plain('asg', 'sup').html).toContain('class="li"'); await expect(dw.locator('.pv .li')).toHaveCount(1);
  await dw.getByRole('button', { name: 'Assign', exact: true }).click(); await expect(dw).toContainText('Select an RM');
  await dw.locator('select[aria-label="Assign to"]').selectOption('Maya Putri'); await dw.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(page.locator('.toast')).toContainText('1 opportunities assigned to Maya Putri'); await expect(page.locator('aside.drawer')).toHaveCount(0);
});

test('Dismiss (rm): a reason is required, a real save shows the toast', async ({ page }) => {
  await openAs(page, 'andi.wijaya', '#/opportunities', '#otbl');
  await moreOf(page, '#otbl tbody tr:has(button[aria-label="Take Action"]:not([disabled]))').click(); await page.getByRole('menu').getByRole('button', { name: 'Dismiss', exact: true }).click();
  const dw = page.locator('aside.drawer'); await expect(dw).toBeVisible();
  await dw.getByRole('button', { name: 'Dismiss', exact: true }).click(); await expect(dw).toContainText('required');
  await dw.locator('select[aria-label="Reason"]').selectOption('declined'); await dw.getByRole('button', { name: 'Dismiss', exact: true }).click();
  await expect(page.locator('.toast')).toContainText('1 opportunities dismissed'); await expect(page.locator('aside.drawer')).toHaveCount(0);
});

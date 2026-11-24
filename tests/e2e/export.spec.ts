// M9 acceptance (e2e), Export: the six Export scenarios are switched on through the QA panel while the drawer is open and must show the text the frozen prototype shows
// (baseline/golden/scenarios-m9.json, tools/m9_capture_scen.py), plus the download flows for a list, a detail page and Analytics.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openQa } from './helpers/shell';

type Plan = { kind: string; role: string; hash: string; signature: string[] };
const plan = JSON.parse(readFileSync('baseline/golden/scenarios-m9.json', 'utf8')) as Record<string, Plan>;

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
// the drawer is one screen since 2.37 (rules EX-01, EX-05): the file name is a field after File type and the footer has the one Download button
const GO = (page: Page) => page.locator('aside.drawer .df').getByRole('button', { name: 'Download', exact: true });
// rule EX-07: no file type is chosen when the drawer opens, so a test picks one first
const PICK = async (page: Page, name: RegExp) => { await page.locator('aside.drawer [aria-labelledby="ex-fmt-l"]').getByRole('button', { name }).click(); };
const openCustExport = async (page: Page) => {
  await page.evaluate(() => { location.hash = '#/customers'; });
  await expect(page.locator('#ktbl-c')).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Export', exact: true }).first().click();
  await expect(page.locator('aside.drawer')).toBeVisible(); await expect(page.locator('#ex-file')).toBeAttached();
};

for (const [id, p] of Object.entries(plan).filter(([, x]) => x.kind === 'exp')) {
  test(`${id}: export drawer on ${p.hash} as ${p.role}`, async ({ page }) => {
    expect(p.signature.length, 'the prototype must show something that differs with the scenario').toBeGreaterThan(0);
    await signIn(page, 'yohanes.setiawan');
    await openCustExport(page);
    await PICK(page, /CSV/); await activate(page, id);
    if (id === 'ex-fail') await GO(page).click();
    const sig = id === 'ex-format' ? [] : p.signature;   // the unavailable format is a disabled chip since 2.37
    if (id === 'ex-format') await expect(page.locator('aside.drawer [aria-labelledby="ex-fmt-l"]').getByRole('button', { name: /PDF/ })).toBeDisabled();
    for (const line of sig) await expect(page.locator('body')).toContainText(new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), { timeout: 8000 });
  });
}

test('customer list: Export downloads a CSV named after the default file name and shows the done state', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await openCustExport(page);
  await expect(page.locator('#ex-file')).toHaveValue('kora-customers-20261003'); await PICK(page, /CSV/);
  const dl = page.waitForEvent('download');
  await GO(page).click();
  expect((await dl).suggestedFilename()).toBe('kora-customers-20261003.csv');
  await expect(page.locator('aside.drawer')).toContainText(/File generated/i);
});

test('opportunity detail: Export offers xlsx, json and pdf and downloads the chosen file', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/opportunities/OPP-0002'; });
  await page.getByRole('button', { name: 'Export', exact: true }).first().click();
  const fmt = page.locator('aside.drawer [aria-labelledby="ex-fmt-l"]');
  await expect(fmt.locator('.chp').first()).toBeVisible({ timeout: 15000 });
  await expect(fmt.locator('.chp')).toHaveCount(3);   // the formats are chips (a detail has xlsx, json, pdf)
  await expect(fmt.locator('.chp.on')).toHaveCount(0); await fmt.getByRole('button', { name: /JSON/ }).click();
  const dl = page.waitForEvent('download');
  await GO(page).click();
  expect((await dl).suggestedFilename()).toMatch(/^kora-opportunity-OPP-0002-20261003\.json$/);
});

test('analytics: Export downloads a PDF for the chosen period', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await page.evaluate(() => { location.hash = '#/analytics'; });
  await expect(page.getByTestId('an-tabs')).toBeVisible({ timeout: 15000 });   // AN-01: the sections are tabs; the Export button is in the page head
  await page.getByRole('button', { name: 'Export', exact: true }).first().click();
  await expect(page.locator('#ex-file')).toHaveValue(/^kora-analytics-\d{8}-\d{8}-20261003$/); await PICK(page, /PDF/);
  const dl = page.waitForEvent('download');
  await GO(page).click();
  expect((await dl).suggestedFilename()).toMatch(/^kora-analytics-\d{8}-\d{8}-20261003\.pdf$/);
});

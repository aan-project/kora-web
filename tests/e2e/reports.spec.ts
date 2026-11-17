// M9 acceptance (e2e), Reports: the seven Reports scenarios are switched on through the QA panel and must show the text the frozen prototype shows
// (baseline/golden/scenarios-m9.json, tools/m9_capture_scen.py), plus configure → preview → export → history.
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
const drawer = (page: Page) => page.locator('aside.drawer');
// Rule DK-01: Configure a report is a form PAGE (#/reports/configure), not a drawer; the saved configurations and the history stay drawers (DK-10).
const cfgp = (page: Page) => page.locator('.ct');
const openReports = async (page: Page) => {
  await page.evaluate(() => { location.hash = '#/reports'; });
  await expect(page.getByRole('button', { name: 'Configure report' }).first()).toBeVisible({ timeout: 15000 });
};
const openCfg = async (page: Page) => { await page.getByRole('button', { name: 'Configure report' }).first().click(); await expect(page.locator('#rp-file')).toBeVisible(); };
const generate = (page: Page) => cfgp(page).getByRole('button', { name: 'Generate preview' }).click();
const esc = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ \\\((\d+)\\\)$/, '\\s*\\(?$1\\)?'), 'i'); // DS 1.94 (CH-07): a count in a button is a Chip, the text is "label" + "n"; a signature "label (n)" matches both forms


for (const [id, p] of Object.entries(plan).filter(([, x]) => x.kind === 'rep')) {
  test(`${id}: Reports as ${p.role}`, async ({ page }) => {
    expect(p.signature.length, 'the prototype must show something that differs with the scenario').toBeGreaterThan(0);
    await signIn(page, 'yohanes.setiawan');
    await openReports(page); await openCfg(page);
    await activate(page, id);
    if (id === 'rp-saved') { await cfgp(page).getByRole('button', { name: 'Cancel' }).click(); await page.getByRole('button', { name: /View configurations \(1\)/ }).click(); }
    else { await generate(page); await page.waitForTimeout(1500); }
    for (const line of p.signature) await expect(page.locator('body')).toContainText(esc(line), { timeout: 8000 });
  });
}

test('reports: configure, generate the preview and export it as a PDF; the file shows in the history', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await openReports(page);
  await expect(page.locator('body')).toContainText(/No report preview yet/i);
  await openCfg(page); await generate(page);
  await expect(page.locator('section.rps').first()).toBeVisible({ timeout: 8000 });
  expect(await page.locator('section.rps').count()).toBe(11);
  await page.getByRole('button', { name: 'Export report' }).click();
  await expect(page.locator('#ex-file')).toHaveValue(/^kora-performance-report-\d{8}-\d{8}-20261003$/);
  await drawer(page).locator('[aria-labelledby="ex-fmt-l"]').getByRole('button', { name: /PDF/ }).click();   // EX-07: no file type is chosen at the start
  const dl = page.waitForEvent('download');
  await drawer(page).locator('.df').getByRole('button', { name: 'Download', exact: true }).click();
  expect((await dl).suggestedFilename()).toMatch(/^kora-performance-report-\d{8}-\d{8}-20261003\.pdf$/);
  await drawer(page).getByRole('button', { name: 'Close' }).first().click();
  await page.getByRole('button', { name: /View files \(1\)/ }).click();
  await expect(drawer(page)).toContainText(/RPT-001/);
});

test('reports: a saved configuration is listed, reused and deleted', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await openReports(page); await openCfg(page);
  await cfgp(page).locator('label.swi', { hasText: 'Save this configuration for reuse' }).click();   // FM-22: a Switch, its input is hidden, the label is pressed
  await cfgp(page).locator('#rp-name').fill('Weekly team');
  await generate(page);
  await expect(page.locator('section.rps').first()).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: /View configurations \(1\)/ }).click();
  await expect(drawer(page)).toContainText(/Weekly team/);
  await drawer(page).getByRole('button', { name: 'Use', exact: true }).click();
  await expect(page).toHaveURL(/#\/reports\/configure$/); await expect(cfgp(page).locator('#rp-name')).toHaveValue('Weekly team');
  await cfgp(page).getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: /View configurations \(1\)/ }).click();
  await drawer(page).getByRole('button', { name: 'Delete' }).click();
  await expect(drawer(page)).toContainText(/No saved configurations/i);
});

test('reports: Close on the preview-less page, Edit configuration reopens the page with the same settings', async ({ page }) => {
  await signIn(page, 'yohanes.setiawan');
  await openReports(page); await openCfg(page);
  await cfgp(page).locator('#rp-file').fill('my-report'); await generate(page);
  await expect(page.locator('section.rps').first()).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: 'Edit configuration' }).click();
  await expect(cfgp(page).locator('#rp-file')).toHaveValue('my-report');
});

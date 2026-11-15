// M10 acceptance (e2e), Marketing Workspace: the three marketing scenarios are switched on through the QA panel and the page must show the text the frozen prototype shows with them and not without them
// (baseline/golden/scenarios-m10.json, tools/m10_capture_scen.py), plus the workspace's own flows (tabs, row menu, audience export, the builder and the brief form).
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openQa } from './helpers/shell';

type Plan = { kind: 'load' | 'skip'; role: string; hash: string; tab?: string; signature: string[] };
const plan = JSON.parse(readFileSync('baseline/golden/scenarios-m10.json', 'utf8')) as Record<string, Plan>;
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
const openMarketing = async (page: Page) => { await signIn(page, 'ratih.anggraeni'); await page.evaluate(() => { location.hash = '#/marketing'; }); await expect(page.locator('#ktbl-sg')).toBeVisible({ timeout: 15000 }); };

for (const [id, p] of Object.entries(plan).filter(([, x]) => x.kind === 'load')) {
  test(`${id}: ${p.kind} on ${p.hash} as ${p.role}`, async ({ page }) => {
    expect(p.signature.length, 'the prototype must show something that differs with the scenario').toBeGreaterThan(0);
    await signIn(page, USER[p.role]!);
    await page.evaluate((h) => { location.hash = '#/' + h; }, p.hash);
    await page.waitForTimeout(1500);
    if (p.tab) await page.getByRole('tab', { name: new RegExp(p.tab, 'i') }).click();
    await activate(page, id);
    for (const line of p.signature) await expect(page.locator('body')).toContainText(new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), { timeout: 8000 });
  });
}

test('marketing: the three tabs show their tables and counts', async ({ page }) => {
  await openMarketing(page);
  await expect(page.locator('.stats .stat')).toHaveCount(5);
  await page.getByRole('tab', { name: /Engagement briefs/ }).click();
  await expect(page.locator('#ktbl-br')).toBeVisible();
  await page.getByRole('tab', { name: /Engagement requests/ }).click();
  await expect(page.locator('#ktbl-rq')).toBeVisible();
});

test('marketing: a segment is archived and restored from the row menu', async ({ page }) => {
  await openMarketing(page);
  const row = page.locator('#ktbl-sg tbody tr').first();
  await row.getByRole('button', { name: 'More actions' }).click();
  await page.locator('.pop button', { hasText: 'Archive' }).click();
  await expect(page.locator('.toast')).toContainText('archived');
  await row.getByRole('button', { name: 'More actions' }).click();
  await page.locator('.pop button', { hasText: 'Restore' }).click();
  await expect(page.locator('.toast')).toContainText('restored');
});

test('marketing: "Export audience" downloads the segment audience as CSV', async ({ page }) => {
  await openMarketing(page);
  await page.locator('#ktbl-sg tbody tr').first().getByRole('button', { name: 'More actions' }).click();
  const dl = page.waitForEvent('download');
  await page.locator('.pop button', { hasText: 'Export audience' }).click();
  expect((await dl).suggestedFilename()).toMatch(/^kora-audience-SEG-\d{3}-\d{4}-\d{2}-\d{2}\.csv$/);
});

// Rule DK-01 (owner decision 2026-11-11): the audience builder and the engagement brief are form PAGES, not drawers; Cancel with no change goes back to the workspace.
test('marketing: Build audience and "Create engagement brief" open form pages (a stepper page and a form page), and Cancel returns to the workspace', async ({ page }) => {
  await openMarketing(page);
  await page.getByRole('button', { name: 'Build audience' }).click();
  await expect(page).toHaveURL(/#\/marketing\/segment\/new$/); await expect(page.locator('aside.drawer')).toHaveCount(0);
  await expect(page.locator('#mf-steps')).toBeVisible(); await expect(page.locator('.ph .crumb, .ph nav').first()).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).first().click();
  await expect(page).toHaveURL(/#\/marketing$/); await expect(page.locator('#ktbl-sg')).toBeVisible();
  await page.getByRole('button', { name: 'Create engagement brief' }).click();
  await expect(page).toHaveURL(/#\/marketing\/brief\/new$/); await expect(page.locator('aside.drawer')).toHaveCount(0);
  await expect(page.locator('#brf-name')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).first().click();
  await expect(page).toHaveURL(/#\/marketing$/);
});
test('marketing: a form page asks before it is left with unsaved changes, and a refresh keeps the form', async ({ page }) => {
  await openMarketing(page);
  await page.getByRole('button', { name: 'Create engagement brief' }).click();
  await page.locator('#brf-name').fill('A changed name');
  await page.getByRole('button', { name: 'Cancel' }).first().click();
  await expect(page.getByText('Leave without saving?')).toBeVisible();
  await page.getByRole('button', { name: 'Stay' }).click(); await expect(page.locator('#brf-name')).toHaveValue('A changed name');
  await page.reload(); await expect(page.locator('#brf-name')).toBeVisible();
});

test('marketing: a request row opens the request page (two columns), and Back returns to the Requests tab (DK-18)', async ({ page }) => {
  await openMarketing(page);
  await page.getByRole('tab', { name: /Engagement requests/ }).click();
  await page.locator('#ktbl-rq tbody tr').first().getByRole('button', { name: 'View', exact: true }).click();
  await expect(page).toHaveURL(/#\/marketing\/request\/REQ-/); await expect(page.locator('main.ct')).toContainText('Engagement request'); await expect(page.locator('aside.drawer')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back' }).first().click(); await expect(page).toHaveURL(/#\/marketing$/);
});

test('marketing: the table export opens the Export drawer for the segments table', async ({ page }) => {
  await openMarketing(page);
  await page.locator('.tb').getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.locator('aside.drawer')).toBeVisible();
});

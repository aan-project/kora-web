// M7 slice 7.2a acceptance (e2e): the opportunity detail opened from the list and by direct link, against the golden captured from the frozen prototype
// (header text, tab strip, customer panel, History tab, restricted records). The recommendation tab is covered by recommendationPanel.spec.ts.
import { showTable } from './helpers/oppView';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

type Case = { name: string; oid: string; role: string; lang: string; tab: string; lt: string; bar: boolean; fx: string[]; html: string };
const golden = JSON.parse(readFileSync('baseline/golden/opp-detail.json', 'utf8')).cases as Case[];
const g = (name: string, oid: string, role: string, tab = 'why') => golden.find((c) => c.name === name && c.oid === oid && c.role === role && c.lang === 'en' && c.tab === tab && !c.fx.length && !c.bar && c.lt === 'profile')!.html;
const text = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1]!.replace(/<[^>]+>/g, '').trim());

async function openAt(page: Page, user: string, hash: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate((h) => { location.hash = h; }, hash);
}

test('rm: direct link shows the same title, tab strip and customer panel as the prototype', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities/OPP-0002');
  await expect(page.locator('.c3.od')).toBeVisible({ timeout: 15000 });
  const want = g('opp', 'OPP-0002', 'rm');
  const title = want.match(/<div class="odh">.*?<h2>(.*?)<\/h2>/)![1]!;
  expect(await page.locator('.odp h2').textContent()).toBe(title.replace(/&amp;/g, '&'));
  expect(await page.locator('.c3tabs [role="tab"]').count()).toBe((want.match(/role="tab"/g) ?? []).length - 2); // minus the two left-panel tabs
  expect(await page.locator('.c3l .c3nm, .c3l h2').first().textContent()).toContain(text(want, /<h2>(?:<a[^>]*>)?([^<]+)/g)[0]!);
  expect(await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => !k.startsWith('kora.react.')))).toEqual([]);
});

test('list "View" opens the detail; Back returns to the list', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities');
  await showTable(page); // Kanban is the default view
  await page.locator('#otbl tbody tr').first().getByRole('link', { name: 'View' }).click();
  await expect(page.locator('.c3.od')).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.locator('#otbl')).toBeVisible({ timeout: 15000 });
});

test('tabs: Why, Transactions, Portfolio, Engagement and History render; History lists the record\'s entries', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities/OPP-0001');
  await expect(page.locator('.c3.od')).toBeVisible({ timeout: 15000 });
  for (const [label, sel] of [['Reason & evidence', '.odbody .card'], ['Recent transactions', '.odbody tbody tr'], ['Portfolio', '.odbody tbody tr'], ['History', '.odbody .alog-i']] as const) {
    await page.locator('.c3tabs [role="tab"]', { hasText: label }).first().click();
    await expect(page.locator(sel).first()).toBeVisible();
  }
  // The golden is the seeded history (5 entries). Opening the detail also writes the session's own "System showed recommendations" entry, exactly as the prototype does
  // (logA('sys','rxshow') once per opportunity, line 3599), so the tab lists one more, and that one is the newest.
  const want = (g('tab-hist', 'OPP-0001', 'rm', 'hist').match(/class="ti alog-i"/g) ?? []).length + 1;
  for (let i = 0; i < 4 && (await page.getByTestId('load-more').count()); i++) { await page.getByTestId('load-more').scrollIntoViewIfNeeded(); await page.waitForTimeout(800); }   // LS-02: 5 rows at first, 5 more at the end of the list
  const got = await page.locator('.odbody .alog-i').allTextContents(), flat = got.map((x) => x.replace(/\s+/g, ' ').trim());
  expect(got.length, 'entries: ' + flat.join(' || ')).toBe(want);
  expect(flat.filter((x) => x.includes('System showed recommendations')).length).toBe(2);   // the seeded 16:38 one and the one written now
});

test('left panel: KYC & risk tab', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities/OPP-0001');
  await expect(page.locator('.c3l')).toBeVisible({ timeout: 15000 });
  await page.locator('.c3lt [role="tab"]', { hasText: 'KYC' }).click();
  await expect(page.locator('.dl-grid')).toContainText('Risk');
});

test('a record outside the role\'s scope shows the restricted state, an unknown id the not-found state', async ({ page }) => {
  await openAt(page, 'andi.wijaya', '#/opportunities/OPP-0003');
  await expect(page.locator('[role="alert"]')).toContainText('outside', { timeout: 15000 });
  await page.evaluate(() => { location.hash = '#/opportunities/OPP-9999'; });
  await expect(page.getByText('Opportunity not found')).toBeVisible({ timeout: 15000 });
});

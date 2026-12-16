// Rule guards (browser) RSM-01 to RSM-04 (owner decision 2026-12-16): the Row summary of the Opportunities table, its preference, the compact toolbar and the one-row toolbar.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, vp = { width: 1440, height: 900 }, panel = false) {
  await page.setViewportSize(vp);
  await page.addInitScript((on) => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm'));
    if (on) localStorage.setItem('kora.react.prefs.u.e2e_kora_demo_id', JSON.stringify({ rowSummary: 'panel' }));
  }, panel);
  await page.goto('/#/opportunities'); await expect(page.getByTestId('user')).toBeVisible({ timeout: 20000 });
  await page.locator('#oppview').getByRole('radio', { name: /Table/ }).click(); await expect(page.locator('#otbl')).toBeVisible({ timeout: 15000 }); await page.waitForTimeout(600);
}
const firstRows = (page: Page) => page.locator('#otbl tbody tr');

test('[RSM-01] My preferences has the link Row summary: a drawer with one Select, Off by default', async ({ page }) => {
  await open(page);
  await expect(page.locator('#otbl thead th.fr')).toHaveCount(1);   // off: the column Action is there
  await page.getByTestId('user').click(); await page.getByRole('menuitem', { name: 'My preferences' }).click();
  await page.getByTestId('prefs-rows-open').click();
  const d = page.locator('aside.drawer'); await expect(d.getByRole('heading', { name: 'Row summary' })).toBeVisible();
  await expect(d.locator('#pf-rs')).toBeVisible(); await expect(d.getByText('Off', { exact: true }).first()).toBeVisible();
  await d.locator('#pf-rs').click(); await page.getByRole('option', { name: 'Side panel' }).click();
  await expect(page.getByTestId('prefs-rows-done')).toHaveCount(0);   // no Apply button: the choice is kept at once
  await page.getByTestId('dback').last().click(); await page.getByTestId('prefs-done').click();
  await expect(page.locator('#otbl thead th.fr')).toHaveCount(0);   // on: the column Action is gone
  expect(await page.evaluate(() => localStorage.getItem('kora.react.prefs.u.e2e_kora_demo_id'))).toContain('"rowSummary":"panel"');
});

test('[RSM-02] a click on a row opens the panel with every action; the column Action is gone; Close and Escape close it', async ({ page }) => {
  await open(page, undefined, true);
  await expect(page.getByTestId('row-summary')).toHaveCount(0);
  await expect(page.locator('#otbl thead th.fr')).toHaveCount(0); await expect(page.locator('#otbl tbody .acts')).toHaveCount(0);
  const rows = firstRows(page), second = rows.nth(1);
  await second.locator('td').nth(2).click();
  const panel = page.getByTestId('row-summary'); await expect(panel).toBeVisible();
  await expect(page.locator('#otbl tbody tr.rs-on')).toHaveCount(1);
  const acts = panel.getByTestId('row-summary-actions'); await expect(acts.getByRole('link', { name: 'View' })).toBeVisible();
  expect(await acts.locator('.btn.full, a.btn.full').count()).toBeGreaterThanOrEqual(3);   // the actions are stacked at full width
  const box = await panel.boundingBox(), main = await page.locator('.rsm-main').boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(main!.x + main!.width - 1);   // beside the table, not over it
  const name1 = await panel.locator('.rsm-n').innerText(); await rows.nth(2).locator('td').nth(2).click();
  expect(await panel.locator('.rsm-n').innerText()).not.toBe(name1);
  await page.getByTestId('row-summary-close').click(); await expect(panel).toHaveCount(0); await expect(page.locator('#otbl tbody tr.rs-on')).toHaveCount(0);
  await rows.nth(1).locator('td').nth(2).click(); await expect(panel).toBeVisible(); await page.keyboard.press('Escape'); await expect(panel).toHaveCount(0);
  await rows.nth(1).locator('td').nth(0).locator('input').click(); await expect(panel).toHaveCount(0);   // a checkbox in the row is a control, not a click on the row
});

test('[RSM-03] with the Row summary on the toolbar is the compact form at any width', async ({ page }) => {
  await open(page, { width: 1920, height: 1000 }, true);
  const tb = page.locator('.tb[data-cmp]'); await expect(tb).toHaveCount(1);
  await expect(tb.getByRole('button', { name: 'Advanced filter' })).toBeVisible(); await expect(tb.getByRole('button', { name: 'Advanced filter' })).not.toContainText('Advanced');   // icon only
  await expect(tb.getByRole('button', { name: 'Export' })).toHaveCount(0);
  await tb.getByTestId('tb-more').click();
  const menu = page.getByRole('menu'); await expect(menu.getByRole('button', { name: 'Export' })).toBeVisible(); await expect(menu.getByRole('button', { name: 'Show / hide columns' })).toBeVisible();
  const cr = await tb.locator('.combo').boundingBox(), t = await tb.boundingBox();
  expect(cr!.width).toBeGreaterThan(t!.width * 0.6);   // the search fills the row
});

for (const w of [1440, 1100, 900, 800, 700]) {
  test(`[RSM-04] the toolbar of the Opportunities table is one row at ${w}px (Row summary off)`, async ({ page }) => {
    await open(page, { width: w, height: 900 });
    const mids = await page.locator('.tb > :not(.bulk):not(.sp)').evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.top + r.height / 2); }));
    expect(Math.max(...mids) - Math.min(...mids), `centres ${mids}`).toBeLessThanOrEqual(2);   // every item is on the same line
    const cb = await page.locator('.tb .combo').boundingBox(); expect(cb!.width).toBeGreaterThanOrEqual(190);
  });
}

test('[RSM-05] the card of the Row summary fits the window: the name is the header, the actions scroll with the facts', async ({ page }) => {
  await open(page, { width: 1440, height: 600 }, true);
  await firstRows(page).nth(1).locator('td').nth(2).click();
  const card = page.getByTestId('row-summary'); await expect(card).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Overview' })).toHaveCount(0);   // no title bar
  await expect(card.locator('.ch .rsm-n')).toBeVisible(); await expect(card.getByTestId('row-summary-close')).toBeVisible();
  const b = (await card.boundingBox())!; expect(b.y + b.height).toBeLessThanOrEqual(600);
  await expect(card.locator('.cb').getByTestId('row-summary-actions')).toHaveCount(1);   // the actions are inside the scrolling body, no footer
  for (const l of ['Recommendation', 'Score', 'Options', 'Estimated amount', 'Due date', 'Time left']) await expect(card.getByText(l, { exact: true })).toBeVisible();   // long values are split and named
});

test('[RSM-06] the sub-views of My preferences have no Apply button', async ({ page }) => {
  await open(page);
  await page.getByTestId('user').click(); await page.getByRole('menuitem', { name: 'My preferences' }).click();
  for (const open of ['prefs-panel-open', 'prefs-stat-open', 'prefs-kpi-open', 'prefs-rows-open']) {
    await page.getByTestId(open).click();
    await expect(page.locator('aside.drawer.l2')).toBeVisible(); await expect(page.locator('aside.drawer.l2 .df')).toHaveCount(0);
    await page.getByTestId('dback').last().click(); await expect(page.locator('aside.drawer.l2')).toHaveCount(0);
  }
});

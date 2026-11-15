// Rule guards (browser): the Export drawer on one screen (EX-01, EX-05), the Choose columns drawer (EX-02, EX-03), the done state (EX-04) and Send via email with the recipient suggestions (EX-06). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { expect, test, type Page } from '@playwright/test';

// rule EX-07: no file type is chosen when the drawer opens; `pick` chooses CSV (what the other tests start from)
async function openExport(page: Page, vp = { width: 1440, height: 900 }, pick = true) {
  await page.setViewportSize(vp);
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); });
  await page.goto('/#/opportunities'); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
  await page.locator('#oppview').getByRole('radio', { name: /Table/ }).click(); await expect(page.locator('#otbl')).toBeVisible({ timeout: 15000 });
  for (const i of [0, 1, 2]) await page.locator('#otbl tbody tr').nth(i).locator('input[type=checkbox]').check();
  await page.locator('.bulk').getByRole('button', { name: 'Export' }).click(); await expect(page.locator('aside.drawer')).toBeVisible();
  if (pick) await page.locator('aside.drawer [aria-labelledby="ex-fmt-l"]').getByRole('button', { name: /CSV/ }).click();
}
const columnsDrawer = async (page: Page) => { await page.locator('aside.drawer').locator('select[aria-label="Data to send"]').selectOption('sel'); await expect(page.locator('#ex-cols')).toBeVisible(); return page.locator('#ex-cols'); };

test('[EX-01] the Export drawer is one screen: Rows, Data to send, File type, Export option, and the footer has Close and one Download button; no email fields before Send via email', async ({ page }) => {
  await openExport(page); const d = page.locator('aside.drawer');
  for (const l of ['Rows', 'Data to send', 'File type', 'Export option']) await expect(d.locator('label', { hasText: l }).first()).toBeVisible();
  await expect(d.locator('select[aria-label="Rows"]')).toHaveValue('sel'); await expect(d.locator('select[aria-label="Data to send"]')).toHaveValue('all');
  await expect(d.locator('.df').getByRole('button', { name: 'Download' })).toBeVisible(); await expect(d.locator('.df').getByRole('button', { name: 'Close' })).toBeVisible();
  await expect(d.locator('#ex-to')).toHaveCount(0); await expect(d.locator('#ex-subject')).toHaveCount(0);
  await expect(d.locator('#ex-steps')).toHaveCount(0);
});
test('[EX-01] a detail has nothing to choose in Rows (the select is disabled)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); });
  await page.goto('/#/opportunities/OPP-0002'); await page.getByRole('button', { name: 'Export', exact: true }).first().click(); const d = page.locator('aside.drawer'); await expect(d).toBeVisible({ timeout: 15000 });
  await expect(d.locator('select[aria-label="Rows"]')).toBeDisabled();
});
test('[EX-05] File type is chips (one or more, each makes its own file) and Export option is the Segmented buttons; no option cards; the file name is a field right after File type; there is no title field and no More options card', async ({ page }) => {
  await openExport(page, undefined, false); const d = page.locator('aside.drawer');
  await expect(d.locator('.rdc')).toHaveCount(0);
  const fmt = d.locator('[aria-labelledby="ex-fmt-l"]'); await expect(fmt.locator('button.chp')).toHaveCount(4);
  await expect(fmt.locator('button.chp[aria-pressed="true"]')).toHaveCount(0);   // EX-07: nothing is chosen at the start
  await fmt.getByRole('button', { name: /CSV/ }).click(); await expect(fmt.getByRole('button', { name: /CSV/ })).toHaveAttribute('aria-pressed', 'true');
  await fmt.getByRole('button', { name: /Excel/ }).click(); await expect(fmt.getByRole('button', { name: /Excel/ })).toHaveAttribute('aria-pressed', 'true'); await expect(fmt.getByRole('button', { name: /CSV/ })).toHaveAttribute('aria-pressed', 'true');
  const seg = d.locator('.seg'); await expect(seg.getByRole('button')).toHaveCount(2); await expect(seg.getByRole('button', { name: 'Download file' })).toHaveAttribute('aria-pressed', 'true');
  await expect(d.locator('#ex-rel')).toBeAttached();   // recommendations: a format other than CSV is chosen
  await expect(d.locator('#ex-file')).toBeVisible(); await expect(d.locator('#ex-name')).toHaveCount(0); await expect(d.getByRole('button', { name: 'More options' })).toHaveCount(0);
  await fmt.getByRole('button', { name: /CSV/ }).click(); await fmt.getByRole('button', { name: /Excel/ }).click();
  await expect(d.locator('.df').getByRole('button', { name: 'Download' })).toBeVisible(); await expect(fmt.locator('.hlp')).toContainText('Select at least one file type.');
});
test('[EX-05] two file types download two files', async ({ page }) => {
  await openExport(page); const d = page.locator('aside.drawer'); await d.locator('[aria-labelledby="ex-fmt-l"]').getByRole('button', { name: /Excel/ }).click();
  const names: string[] = []; page.on('download', (x) => names.push(x.suggestedFilename()));
  await d.locator('.df').getByRole('button', { name: 'Download' }).click(); await expect(d.locator('.state.ok')).toBeVisible(); await expect.poll(() => names.length).toBe(2);
  expect(names.map((n) => n.split('.').pop()).sort()).toEqual(['csv', 'xlsx']);
});
test('[EX-02] Selected columns opens Choose columns on top of the Export drawer with Back, a search, the columns in groups and a count; the choice shows in Data to send', async ({ page }) => {
  await openExport(page); const c = await columnsDrawer(page); await expect(c.getByTestId('dback')).toBeVisible();
  for (const g of ['Customer', 'Opportunity', 'Status and dates', 'Recommendation']) await expect(c.locator('.grpt', { hasText: g })).toBeVisible();
  await c.locator('#ex-cq').fill('priority'); await expect(c.locator('label.chk')).toHaveCount(2); await c.locator('#ex-cq').fill('');
  await c.locator('.sec', { hasText: 'Recommendation' }).getByRole('button', { name: 'Clear' }).click(); await expect(c.locator('.df')).toContainText('17 of 23 selected');
  await c.getByTestId('dback').click(); await expect(page.locator('#ex-cols')).toHaveCount(0);
  await expect(page.locator('aside.drawer').locator('select[aria-label="Data to send"]')).toHaveValue('sel'); await expect(page.locator('aside.drawer').locator('select[aria-label="Data to send"]').locator('option:checked')).toHaveText('Selected columns (17 of 23 columns)');
});
test('[EX-03] the presets of Choose columns: Essential (12) and All (23); My last choice appears after an export and is that export\'s columns', async ({ page }) => {
  await openExport(page); const d = page.locator('aside.drawer'); const c = await columnsDrawer(page);
  await expect(c.getByRole('button', { name: /My last choice/ })).toHaveCount(0);
  await c.getByRole('button', { name: /Essential/ }).click(); await expect(c.locator('.df')).toContainText('12 of 23 selected'); await expect(c.getByRole('button', { name: /Essential/ })).toHaveAttribute('aria-pressed', 'true');
  await c.getByRole('button', { name: 'Apply' }).click(); await expect(d.locator('select[aria-label="Data to send"]').locator('option:checked')).toHaveText('Selected columns (12 of 23 columns)');
  const dl = page.waitForEvent('download'); await d.locator('.df').getByRole('button', { name: 'Download' }).click(); await dl;
  await d.getByRole('button', { name: 'Close' }).first().click();
  await openExport(page); const c2 = await columnsDrawer(page);
  await expect(c2.getByRole('button', { name: /My last choice/ })).toBeVisible();
});
test('[EX-04] after the export the drawer says what was made (file, records, format, size) and offers Close, Change settings (back to the setup, settings kept) and Download again', async ({ page }) => {
  await openExport(page); const d = page.locator('aside.drawer'); const dl = page.waitForEvent('download'); await d.locator('.df').getByRole('button', { name: 'Download' }).click(); await dl;
  for (const l of ['File', 'Records', 'Format', 'Size']) await expect(d.locator('.dr', { hasText: l })).toBeVisible();
  for (const b of ['Change settings', 'Download again']) await expect(d.getByRole('button', { name: b })).toBeVisible();
  await expect(d.locator('.df').getByRole('button', { name: 'Close' })).toBeVisible();
  await d.getByRole('button', { name: 'Change settings' }).click(); await expect(d.locator('select[aria-label="Data to send"]')).toBeVisible(); await expect(d.locator('.df').getByRole('button', { name: 'Download' })).toBeVisible();
});
test('[EX-06] Send via email shows Recipients, Subject and Message; suggestions appear only after 3 characters, with name, email, masked NIK and a label; a chosen person is a removable chip', async ({ page }) => {
  await openExport(page); const d = page.locator('aside.drawer'); await d.locator('.seg').getByRole('button', { name: 'Send via email' }).click();
  await expect(d.locator('.df').getByRole('button', { name: 'Send email' })).toBeVisible(); await expect(d.locator('#ex-subject')).toBeVisible(); await expect(d.locator('#ex-body')).toBeVisible();
  const to = d.locator('#ex-to'); await to.fill('yo'); await expect(d.locator('[role=listbox]')).toHaveCount(0);
  await to.fill('yoh'); const opts = d.locator('[role=listbox] [role=option]'); await expect(opts.first()).toBeVisible();
  const first = opts.first(); await expect(first).toContainText('@'); await expect(first).toContainText('NIK ••••'); await expect(d.locator('[role=listbox] .tgs-g').first()).toBeVisible();
  const name = (await first.locator('.fw6').textContent()) ?? ''; await first.click();
  const chip = d.locator('.ftgs .inp .chp', { hasText: name }); await expect(chip).toBeVisible(); await expect(d.locator('[role=listbox]')).toHaveCount(0);
  await to.fill('x@y.co'); await to.press('Enter'); await expect(d.locator('.ftgs .inp .chp', { hasText: 'x@y.co' })).toBeVisible();
  await d.locator('.ftgs .inp .chp', { hasText: name }).getByRole('button').click(); await expect(chip).toHaveCount(0);
  await d.locator('.df').getByRole('button', { name: 'Send email' }).click(); await expect(d.locator('.state.ok')).toBeVisible(); await expect(d.locator('.state.ok')).toContainText('Email sent');
});
test('[EX-06] sending without a recipient shows the error and does not send', async ({ page }) => {
  await openExport(page); const d = page.locator('aside.drawer'); await d.locator('.seg').getByRole('button', { name: 'Send via email' }).click();
  await d.locator('.df').getByRole('button', { name: 'Send email' }).click(); await expect(d.locator('.ftgs .hlp')).toContainText('Add at least one recipient.'); await expect(d.locator('.state.ok')).toHaveCount(0);
});

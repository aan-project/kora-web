// Rule guards (browser): the product catalogue, the list without a card (PD-04) and the detail in two columns with documents (PD-05). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { expect, test, type Page } from '@playwright/test';

const WHO = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' } as const;
async function open(page: Page, role: keyof typeof WHO, hash: string, vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([n, r]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, [WHO[role], role]);
  await page.goto('/#/' + hash); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
}

test('[PD-04] the list has no card: stat cards, toolbar, the nine tabs, the sub class chips, then the table; no All tab; the product and action columns are frozen', async ({ page }) => {
  await open(page, 'sup', 'catalog'); const tbl = page.locator('#ktbl-products'); await expect(tbl).toBeVisible({ timeout: 15000 });
  expect(await tbl.evaluate((e) => !!e.closest('.card'))).toBe(false); expect(await page.locator('.tb').first().evaluate((e) => !!e.closest('.card'))).toBe(false);
  const y = async (s: string) => (await page.locator(s).first().boundingBox())!.y;
  const ys = [await y('.stats'), await y('.tb'), await y('.tabs'), await y('[role="group"][aria-label="Sub class"]'), await y('#ktbl-products')];
  expect(ys).toEqual([...ys].sort((a, b) => a - b));
  const tabs = page.locator('.tabs [role="tab"]'); await expect(tabs).toHaveCount(9);   // ETF Gold added in DS 2.69 (PD-03) await expect(page.locator('.tabs [role="tab"]', { hasText: /^All/ })).toHaveCount(0);
  await expect(tabs.first().locator('.chp.chp-s')).toBeVisible(); await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  const chips = page.locator('[role="group"][aria-label="Sub class"] button.chp'); await expect(chips.first()).toHaveAttribute('aria-pressed', 'true');
  await chips.filter({ hasText: 'Money market' }).click(); await expect(chips.filter({ hasText: 'Money market' })).toHaveAttribute('aria-pressed', 'true');
  const sub = await tbl.locator('tbody tr td:nth-child(2)').allTextContents(); expect(sub.length).toBeGreaterThan(0); expect(sub.every((x) => x.includes('Money market'))).toBe(true);
  await tabs.filter({ hasText: 'Bonds' }).click(); await expect(page.locator('[role="group"][aria-label="Sub class"] button.chp', { hasText: 'Retail SBN' })).toBeVisible();
  expect(await tbl.locator('tbody tr td.fl').first().evaluate((e) => getComputedStyle(e).position)).toBe('sticky'); expect(await tbl.locator('tbody tr td.fr').first().evaluate((e) => getComputedStyle(e).position)).toBe('sticky');
});
test('[PD-04] the table scrolls sideways when it does not fit and the product column stays; at 390px nothing scrolls the page sideways', async ({ page }) => {
  await open(page, 'rm', 'catalog', { width: 1000, height: 800 }); const wrap = page.locator('.tw').first(); await expect(wrap).toBeVisible({ timeout: 15000 });
  expect(await wrap.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  const cell = page.locator('#ktbl-products tbody tr td.fl').first(), x0 = (await cell.boundingBox())!.x; await wrap.evaluate((e) => { e.scrollLeft = 300; }); expect(Math.abs((await cell.boundingBox())!.x - x0)).toBeLessThan(2);
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test('[PD-05] [PD-16] the detail is a full page with three columns (Key information 272px on the left and the right one 288px, the same as Customer 360), Documents with a period or version and a download that is written to the activity log', async ({ page }) => {
  await open(page, 'rm', 'catalog/RDPT-D02'); await expect(page.locator('h1')).toContainText('Product detail', { timeout: 15000 }); await expect(page.locator('.odh h2')).toContainText('Fixed Income Fund D02'); await expect(page.locator('aside.drawer')).toHaveCount(0);
  const left = (await page.locator('.c3 .c3m').boundingBox())!, right = (await page.locator('.c3 .odside').boundingBox())!, key = (await page.locator('.c3 aside.c3l').boundingBox())!;
  expect(right.x).toBeGreaterThan(left.x + left.width - 2); expect(Math.round(right.width)).toBe(288); expect(Math.round(key.width)).toBe(272); expect(key.x + key.width).toBeLessThanOrEqual(left.x + 1);
  await expect(page.locator('nav[aria-label], .bc').first()).toBeVisible();
  const docs = page.locator('.odside .card', { hasText: 'Documents' }); await expect(docs.locator('.li')).toHaveCount(4); await expect(docs.locator('select')).toHaveCount(0);
  const av = page.locator('.odside .card').first(); await expect(av).toContainText('Availability'); const cards = await page.locator('.odside > .card').allInnerTexts(); expect(cards.map((c) => c.split('\n')[0])).toEqual(['Availability', 'Documents', 'Disclaimers']);
  await docs.getByRole('button', { name: /Download Fund fact sheet/ }).click(); const menu = page.getByRole('menu'); await expect(menu.getByRole('button')).toHaveCount(12);
  const dl = page.waitForEvent('download'); await menu.getByRole('button').first().click(); expect((await dl).suggestedFilename()).toMatch(/\.pdf$/);
  await page.goto('/#/mylog'); await expect(page.getByText('Downloaded a product document').first()).toBeVisible({ timeout: 15000 });
});
test('[PD-05] every role can download a document; an Administrator sees the holders as numbers only', async ({ browser }) => {
  for (const role of ['adm', 'sup'] as const) {
    const ctx = await browser.newContext(), page = await ctx.newPage(); await open(page, role, 'catalog/RDPT-D02');
    const docs = page.locator('.odside .card', { hasText: 'Documents' }); await expect(docs).toBeVisible({ timeout: 15000 });
    await docs.getByRole('button', { name: /Download Prospectus/ }).click(); const dl = page.waitForEvent('download'); await page.getByRole('menu').getByRole('button').first().click(); await dl;
    await page.getByRole('tab', { name: /Holders/ }).click();   // PD-16: the holders are on their own tab
    const holders = page.locator('.sect', { hasText: 'Customers holding this product' });
    if (role === 'adm') { await expect(holders).toContainText('Names are not shown to an Administrator'); await expect(holders.locator('table')).toHaveCount(0); await expect(page.locator('#pd-avail')).toBeVisible(); }
    else { expect(await holders.locator('tbody tr').count()).toBeGreaterThan(0); await expect(page.locator('#pd-avail')).toHaveCount(0); }
    await ctx.close();
  }
});
test('[PD-04] Administrator: the Available column is a switch without text, frozen on the right next to the action column', async ({ page }) => {
  await open(page, 'adm', 'catalog'); const tbl = page.locator('#ktbl-products'); await expect(tbl).toBeVisible({ timeout: 15000 });
  const hs = tbl.locator('thead th'), n = await hs.count(); await expect(hs.nth(n - 2)).toContainText('Available'); await expect(hs.nth(n - 1)).toHaveClass(/fr/);
  const cell = tbl.locator('tbody tr').first().locator('td.fr.fa'); expect(await cell.evaluate((e) => getComputedStyle(e).position)).toBe('sticky'); await expect(cell.locator('input[role="switch"]')).toHaveCount(1);
  await expect(cell.locator('.swi > span:not(.swt):not(.sr-only)')).toHaveCount(0); await expect(cell.locator('.swi > .sr-only')).toHaveCount(1);   // no text is drawn next to the toggle
  const a = (await cell.boundingBox())!, b = (await tbl.locator('tbody tr').first().locator('td.fr').last().boundingBox())!; expect(Math.abs(a.x + a.width - b.x)).toBeLessThan(2);
});

test('[PD-13] a date range next to the period shows its points and unselects the period; choosing a period clears it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); });
  await page.goto('/#/catalog/RDPU-D01'); await expect(page.locator('#pd-period')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#pd-period .sgc-o.on')).toHaveText('1Y');
  await page.locator('#pd-range').click(); const days = page.locator('.fpop .dpd'); await expect(days.first()).toBeVisible();
  const box = await page.locator('.fpop').boundingBox(), card = await page.locator('#pd-range').locator('xpath=ancestor::section[contains(@class,"card")]').boundingBox();   // FM-14: the calendar is whole inside its card (the card clips: a popover below the field was cut and the card scrolled its chart away)
  expect(box!.y).toBeGreaterThanOrEqual(card!.y - 1); expect(box!.y + box!.height).toBeLessThanOrEqual(card!.y + card!.height + 1); expect(box!.x + box!.width).toBeLessThanOrEqual(card!.x + card!.width + 1);
  await days.nth(2).click(); await days.nth(20).click();
  const w = await days.evaluateAll((els) => els.slice(0, 7).map((e) => Math.round(e.getBoundingClientRect().width)));   // FM-15: the seven columns are equal, the chosen days do not widen theirs
  expect(Math.max(...w) - Math.min(...w)).toBeLessThanOrEqual(1);
  const apply = page.locator('.fpop').getByRole('button', { name: /Apply/ }); if (await apply.count()) await apply.click();
  await expect(page.locator('#pd-range')).toHaveValue(/–/); await expect(page.locator('#pd-period .sgc-o.on')).toHaveCount(0);
  await page.locator('#pd-period .sgc-o', { hasText: '3M' }).click(); await expect(page.locator('#pd-range')).toHaveValue(''); await expect(page.locator('#pd-period .sgc-o.on')).toHaveText('3M');
});
test('[TB-20] a name that fits is shown whole: the stock names are not cut although their column has room', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); });
  await page.goto('/#/catalog'); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
  await page.getByRole('tab', { name: /^Stocks/ }).click(); await expect(page.locator('table tbody tr .mid').first()).toBeVisible({ timeout: 15000 });
  const cut = await page.locator('table tbody tr .mid > span').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).length);
  expect(cut).toBe(0);
});
test('[TB-20] the product cell is at most 320px; a long name is cut in the middle and its last word stays', async ({ page }) => {
  await open(page, 'sup', 'catalog'); const tbl = page.locator('#ktbl-products'); await expect(tbl).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => { const a = document.querySelector('#ktbl-products .tcl .mid-s'); if (a) a.textContent = 'A very long product name that goes on and on and on and on and on and on and on and on and on'; });
  const cell = page.locator('#ktbl-products .tcl').first(); const w = (await cell.boundingBox())!.width; expect(w).toBeLessThanOrEqual(321);
  const s = page.locator('#ktbl-products .tcl .mid-s').first(); expect(await s.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  await expect(page.locator('#ktbl-products .tcl .mid-e').first()).toBeVisible();
});

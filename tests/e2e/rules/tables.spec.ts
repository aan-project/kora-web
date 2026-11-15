// Rule guards (browser): a table's columns match its data and the table library never shows a dialog (TB-14; owner decision 2026-10-24).
// Cause of the 1.7x alert "DataTables warning: table id=ktbl-x - Requested unknown parameter '8'": Customer 360 Transactions has 8 columns and no action column but
// useDataTable assumed one (hasA default true), so it made column 8 unsortable. A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
const CUSTOMER_ROLES = ['rm', 'sup', 'mkt'];   // the roles that may open Customer 360 (the others are sent away)
async function open(page: Page, role: string, hash: string, vp: { width: number; height: number }) {
  const bad: string[] = [];
  page.on('dialog', async (d) => { bad.push('dialog: ' + d.message()); await d.dismiss(); });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && /datatables/i.test(m.text())) bad.push('console: ' + m.text()); });
  page.on('pageerror', (e) => { if (/datatables/i.test(String(e))) bad.push('pageerror: ' + e); });
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, [role, NAME[role]!]);
  await page.goto('/' + hash); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
  return bad;
}
/** For every ktbl-* table: header cells = cells of each body row, and the library has the same number of columns. */
const columns = (page: Page) => page.evaluate(() => Array.from(document.querySelectorAll('table[id^="ktbl-"]')).map((t) => {
  const th = t.querySelectorAll('thead th').length, rows = Array.from(t.querySelectorAll('tbody tr')).filter((r) => r.querySelector('td'));
  return { id: t.id, th, bad: rows.filter((r) => r.children.length !== th).length, rows: rows.length };
}));

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) for (const role of CUSTOMER_ROLES) {
  test(`[TB-14] ${role}: the Customer 360 Transactions tab opens without a dialog or a DataTables console message, columns match the data: ${vp.width}`, async ({ page }) => {
    const bad = await open(page, role, '#/customers/CUS-0001', vp);
    await expect(page.locator('.c3tabs .tab').first()).toBeVisible({ timeout: 20000 });
    const tab = page.locator('.c3tabs .tab', { hasText: /Transactions/ }); expect(await tab.count(), `${role} sees the Transactions tab`).toBeGreaterThan(0); await tab.first().click(); await expect(page.locator('#ktbl-x')).toBeVisible({ timeout: 20000 }); await page.waitForTimeout(1200);
    const cols = await columns(page); expect(cols.length).toBeGreaterThan(0); for (const c of cols) { expect(c.bad, `${c.id}: ${c.bad} of ${c.rows} rows differ from ${c.th} header cells`).toBe(0); expect(c.th).toBe(8); }
    expect(await page.locator('#ktbl-x_wrapper, #ktbl-x.dataTable, .dt-container').count(), 'the library built the table').toBeGreaterThan(0);
    expect(bad).toEqual([]);
  });
}
for (const [role, hash] of [['rm', '#/customers'], ['sup', '#/analytics'], ['mkt', '#/marketing'], ['adm', '#/rules'], ['rm', '#/opportunities'], ['rm', '#/activities']] as const) {
  test(`[TB-14] ${role} ${hash}: every list table matches its data and shows no dialog (1440)`, async ({ page }) => {
    const bad = await open(page, role, hash, { width: 1440, height: 900 }); await page.waitForTimeout(1800);
    for (const c of await columns(page)) expect(c.bad, `${c.id}: ${c.bad} of ${c.rows} rows differ from ${c.th} header cells`).toBe(0);
    expect(bad).toEqual([]);
  });
}

// [TB-15] header cells of a kit table are aligned (owner decision 2026-10-25). Cause of the bug: #ktbl-sr lets its header wrap and the 20px sort icon wrapped below the title in a narrow column.
const headers = (page: Page, sel: string) => page.evaluate((q) => Array.from(document.querySelectorAll(q + ' thead th')).filter((th) => !th.classList.contains('ck') && !th.classList.contains('fr') && (th.textContent ?? '').trim() !== '').map((th) => {
  const t = th.querySelector('.dt-column-title')!.getBoundingClientRect(), o = th.querySelector('.dt-column-order')!.getBoundingClientRect(), h = th.getBoundingClientRect(), cs = getComputedStyle(th);
  return { name: (th.textContent ?? '').trim(), lines: Math.round(t.height / 20), mid: t.top + t.height / 2 - h.top - h.height / 2, orderInTitle: o.top >= t.top - 1 && o.bottom <= t.bottom + 1, va: cs.verticalAlign };
}), sel);
for (const mode of ['light', 'dark']) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[TB-15] Signal rules table header: titles centred in the row, the sort icon on the row of its title (the title of "Version" is not lifted): ${vp.width} ${mode}`, async ({ page }) => {
    await page.addInitScript((m) => { try { localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); } catch { /* ignore */ } }, mode);
    const bad = await open(page, 'adm', '#/rules', vp); await expect(page.locator('#ktbl-sr thead th').first()).toBeVisible();
    const hs = await headers(page, '#ktbl-sr'); expect(hs.length).toBeGreaterThanOrEqual(6);
    for (const h of hs) { expect(h.va, h.name).toBe('middle'); expect(Math.abs(h.mid), h.name + ' centred in its cell').toBeLessThanOrEqual(1.5); expect(h.orderInTitle, h.name + ' icon on the title row').toBe(true); }
    const one = hs.filter((h) => h.lines === 1); expect(one.length).toBeGreaterThanOrEqual(3);
    const tops = await page.evaluate(() => Array.from(document.querySelectorAll('#ktbl-sr thead th .dt-column-title')).map((e) => e.getBoundingClientRect()).filter((r) => r.height <= 21).map((r) => Math.round(r.top + r.height / 2)));
    expect(Math.max(...tops) - Math.min(...tops), 'all one-line titles share one centre').toBeLessThanOrEqual(1);
    expect(bad).toEqual([]);
  });
}
test('[TB-15] the same on another kit table (Customers list) and on every kit table of the Marketing screens', async ({ page }) => {
  const bad = await open(page, 'rm', '#/customers', { width: 1440, height: 900 }); await expect(page.locator('#ktbl-c thead th').first()).toBeVisible();
  for (const h of await headers(page, '#ktbl-c')) { expect(Math.abs(h.mid), h.name).toBeLessThanOrEqual(1.5); expect(h.orderInTitle, h.name).toBe(true); }
  const p2 = await page.context().newPage(); await p2.setViewportSize({ width: 1440, height: 900 });
  await p2.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Ratih Anggraeni', role: 'x', email: 'e@x.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('mkt')); });
  await p2.goto('/#/marketing'); await expect(p2.locator('table[id^="ktbl-"] thead th').first()).toBeVisible({ timeout: 20000 });
  for (const h of await headers(p2, 'table[id^="ktbl-"]')) { expect(Math.abs(h.mid), h.name).toBeLessThanOrEqual(1.5); expect(h.orderInTitle, h.name).toBe(true); }
  expect(bad).toEqual([]);
});

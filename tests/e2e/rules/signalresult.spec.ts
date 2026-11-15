// Rule guard (browser): the result of a signal rule per role at 1440 and 390 (SG-08; owner decision 2026-10-26), its table and drawers (DT-12 to DT-14). A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { adm: 'Fikri Ramadhan', mkt: 'Ratih Anggraeni' };
async function open(page: Page, role: string, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, [role, NAME[role]!]);
  await page.goto('/#/rules/SRL-001'); await expect(page.locator('.ph').first()).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#srresinline')).toBeVisible({ timeout: 15000 });   // DT-10: the result is the Overview tab, not a drawer
  await expect(page.locator('#srresinline .kpis.k5 .kpi')).toHaveCount(5);
}
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) for (const role of Object.keys(NAME)) {
  test(`[SG-08] ${role}: the numbers come first, the KPI grid fits the width, nothing clipped: ${vp.width}`, async ({ page }) => {
    await open(page, role, vp);
    const d = await page.evaluate(() => {
      const db = document.querySelector('#srresinline')!, fil = db.querySelectorAll(':scope>.sbrt')[1], top = (s: string) => { const e = db.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top) : null; };
      const k = [...db.querySelectorAll('.kpis.k5 .kpi')].map((e) => e.getBoundingClientRect()), lefts = [...new Set(k.map((r) => Math.round(r.left)))];
      const dr = db.getBoundingClientRect();
      return { tool: top(':scope>.sbrt'), kpi: top(':scope>.kpis'), filt: fil ? Math.round(fil.getBoundingClientRect().top) : null, notes: top(':scope>.rsn'), tabs: top(':scope>[role=tablist], :scope>.dtabs, :scope>.tabs'),
        cols: lefts.length, lastW: Math.round(k[4]!.width), rowW: Math.round(k[4]!.right - k[0]!.left), inside: k.every((r) => r.left >= dr.left - 1 && r.right <= dr.right + 1), sx: document.documentElement.scrollWidth <= window.innerWidth,
        dom: [...db.children].slice(0, 4).map((e) => e.className.split(' ')[0]) };
    });
    expect(d.tool!).toBeLessThan(d.kpi!);
    if (d.notes !== null) expect(d.kpi!).toBeLessThan(d.notes);
    if (d.tabs !== null) expect(d.kpi!).toBeLessThan(d.tabs);
    if (d.tabs !== null && d.filt !== null) expect(d.tabs).toBeLessThan(d.filt);   // the search and filter row stays under the tabs
    expect(d.cols).toBe(vp.width >= 1440 ? 5 : 2); expect(d.inside).toBe(true); expect(d.sx).toBe(true);
    if (vp.width < 700) expect(d.lastW).toBeGreaterThan(d.rowW * 0.9);   // the fifth card spans the row
    expect(d.dom[0]).toBe('rw');   // the toolbar comes first in the DOM (the source line is gone, SG-08)
  });
}


// DT-12 / DT-13: the customers of the result on the Overview tab are a table with a button More information that opens a drawer; the data is transparent.
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[DT-12] the result on the Overview tab is a table; More information opens a drawer with why, the best recommendation and the rules met; nothing sideways: ${vp.width}`, async ({ page }) => {
    await open(page, 'adm', vp);
    const t = page.locator('#srresinline table'); await expect(t).toBeVisible(); await expect(page.locator('#srresinline .srres')).toHaveCount(0); await expect(page.locator('#srresinline .rsc')).toHaveCount(0);
    await expect(t.locator('button[aria-expanded]')).toHaveCount(0); await expect(t.locator('tr.srx-d')).toHaveCount(0);   // no rows that open
    const first = t.locator('tbody tr[data-srx]').first(); await first.getByRole('button', { name: 'More information' }).click();
    const dr = page.locator('#srresinfo'); await expect(dr).toBeVisible(); await expect(dr.locator('.srin > .card h2')).toHaveText(['Why', 'Best recommendation']);
    await page.waitForTimeout(700);   // the drawer slides in: measure when it has stopped
    const a = await dr.locator('.srin > .card').nth(0).boundingBox(), b = await dr.locator('.srin > .card').nth(1).boundingBox();
    expect(b!.y).toBeGreaterThan(a!.y + a!.height - 1); expect(Math.abs(a!.x - b!.x)).toBeLessThan(2);   // two separate cards, one under the other, at every width (2.25)
    expect((await t.locator('thead th').allTextContents()).map((x) => x.trim())).not.toContain('Values the rule read');
    const rm = dr.locator('.card').filter({ hasText: 'Rules met' }).locator('table'); await expect(rm).toBeVisible(); await expect(rm.locator('tbody .bdg').first()).toBeVisible();
    await page.waitForTimeout(700);   // the drawer slides in
    const sc = await dr.locator('.db').evaluate((e) => ({ over: e.scrollHeight > e.clientHeight, cards: [...e.children].filter((c) => c.classList.contains('card') || c.classList.contains('srin')).every((c) => c.scrollHeight <= c.clientHeight + 1) })); expect(sc.cards, 'no card is squeezed').toBe(true);
    await dr.locator('.db').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await expect(rm.locator('tbody tr').last()).toBeInViewport();   // the drawer scrolls: the last condition of the rules met can be reached
    const box = await dr.locator('.db').boundingBox(); expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 1);
    await dr.getByRole('button', { name: 'Close' }).last().click(); await expect(dr).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
test('[DT-13] the data is transparent: the Administrator sees the real names and the RM; Users & Roles has no anonymisation setting and an old stored setting is ignored (removed 2.29)', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('kora.react.anondata', 'true'); });   // the key of the removed setting
  await open(page, 'adm', { width: 1440, height: 900 });
  const names = await page.locator('#srresinline tr[data-srx] td:first-child .fw6').allTextContents();
  expect(names).toEqual(['Budi Santoso', 'Agus Hartono', 'Andika Wibowo', 'Eka Maharani', 'Citra Wibowo']);   // the matches of SRL-001 in the seed
  await expect(page.locator('#srresinline tr[data-srx] td:first-child .mut').first()).toContainText('CUS-0001'); await expect(page.locator('#srresinline')).not.toContainText(/anonymised/i);
  await page.goto('/#/users'); await expect(page.getByRole('tab').first()).toBeVisible({ timeout: 20000 });   // 2.32 (TB-17): the page has tabs, not jump groups; the assertions below are unchanged
  await expect(page.locator('.anv-g h2', { hasText: 'Data privacy' })).toHaveCount(0); await expect(page.locator('#anon-sw')).toHaveCount(0); await expect(page.getByText(/Anonymise customer data/)).toHaveCount(0);
});

// DT-14: the View result drawer has the content of the Overview tab; More information opens the drawer of the customer in its place, with a Back button before its title.
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[DT-14] View result from the Library: the table of the Overview tab; More information replaces the drawer, Back returns to the result as it was, Close closes everything: ${vp.width}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); });
    await page.goto('/#/rules'); const row = page.locator('tr', { hasText: 'SRL-001' }).first(); await expect(row).toBeVisible({ timeout: 20000 });
    await row.scrollIntoViewIfNeeded(); await row.getByRole('button', { name: 'View result' }).click();
    const res = page.locator('#srresdrawer'); await expect(res).toBeVisible();
    await expect(res.locator('.kpis.k5 .kpi')).toHaveCount(5); await expect(res.locator('.srres, .srr, .sbrs')).toHaveCount(0);   // no result cards any more
    const t = res.locator('table').filter({ has: page.locator('tr[data-srx]') }); await expect(t.locator('tbody tr[data-srx]')).toHaveCount(5);
    expect((await t.locator('thead th').allTextContents()).map((x) => x.trim()).slice(0, 4)).toEqual(['Customer', 'Segment', 'Risk profile', 'Status']);   // the same columns as the Overview tab
    await res.getByRole('tab', { name: /^Not matched/ }).click(); await expect(res.getByRole('tab', { name: /^Not matched/ })).toHaveAttribute('aria-selected', 'true');
    await expect(res.locator('tbody tr[data-srx]')).toHaveCount(10); expect((await res.locator('.db table').first().boundingBox())!.height, 'the table keeps its height: the drawer scrolls, the table is not squeezed').toBeGreaterThan(500);
    await res.locator('tbody tr[data-srx]').first().getByRole('button', { name: 'More information' }).click();
    const info = page.locator('#srresinfo'); await expect(info).toBeVisible(); await expect(res).toHaveCount(0);   // in place of the result drawer
    const back = info.getByTestId('dback'); await expect(back).toBeVisible(); await expect(back).toHaveAttribute('aria-label', 'Back to the result');
    const bb = await back.boundingBox(), hb = await info.locator('h2').first().boundingBox(); expect(bb!.x).toBeLessThan(hb!.x); expect(Math.abs((bb!.y + bb!.height / 2) - (hb!.y + hb!.height / 2))).toBeLessThan(8);   // before the title, on its line
    await back.click(); await expect(info).toHaveCount(0); await expect(res).toBeVisible();
    await expect(res.getByRole('tab', { name: /^Not matched/ })).toHaveAttribute('aria-selected', 'true');   // the result as it was
    await res.locator('tbody tr[data-srx]').first().getByRole('button', { name: 'More information' }).click(); await expect(info).toBeVisible();
    await info.getByRole('button', { name: 'Close' }).last().click(); await expect(info).toHaveCount(0); await expect(res).toHaveCount(0);   // Close closes both
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}


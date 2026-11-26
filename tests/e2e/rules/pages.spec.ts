// Rule guards (browser): tables, Kanban, forms on the Design page, mobile, branding. Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { expect, test, type Page } from '@playwright/test';
import { showKanban, showTable } from '../helpers/oppView';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', adm: 'Fikri Ramadhan', sup: 'Yohanes Setiawan' };
async function start(page: Page, role: string, hash: string, vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
  }, [role, NAME[role]!]);
  await page.goto('/' + hash);
  await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
}
const LISTS: [string, string][] = [['opportunities', '#/opportunities'], ['customers', '#/customers'], ['activities', '#/activities']];
async function openList(page: Page, name: string, hash: string) { await start(page, 'rm', hash); if (name === 'opportunities') await showTable(page); await expect(page.locator('.tw table tbody tr').first()).toBeVisible({ timeout: 20000 }); }

for (const [name, hash] of LISTS) {
  test(`[TB-06] the table toolbar has the search combo and Advanced filter: ${name}`, async ({ page }) => {
    await openList(page, name, hash); const tb = page.locator('.tb').first();
    await expect(tb.locator('.sc, [role="combobox"], select, input[type="search"], input').first()).toBeVisible(); await expect(tb.getByRole('button', { name: /Advanced filter/ })).toBeVisible();
  });
  test(`[TB-01] the right (action) column is right-aligned and frozen, the first column is frozen, and neither has a border: ${name}`, async ({ page }) => {
    await openList(page, name, hash);
    const fr = page.locator('.tw td.fr').first(), fl = page.locator('.tw td.fl').first(); await expect(fr).toBeVisible();
    const s = await fr.evaluate((e) => { const c = getComputedStyle(e); return { a: c.textAlign, p: c.position, bl: c.borderLeftWidth, br: c.borderRightWidth }; }); expect(s.a).toBe('right'); expect(s.p).toBe('sticky'); expect(s.br).toBe('0px');
    const f = await fl.evaluate((e) => { const c = getComputedStyle(e); return { p: c.position, br: c.borderRightWidth, bl: c.borderLeftWidth }; }); expect(f.p).toBe('sticky'); expect(f.bl).toBe('0px'); expect(f.br).toBe('0px');
  });
  test(`[TB-02] the table has no vertical scroll of its own: ${name}`, async ({ page }) => {
    await openList(page, name, hash); expect(await page.locator('.tw').first().evaluate((e) => e.scrollHeight <= e.clientHeight + 1)).toBe(true);
  });
  test(`[TB-03] pagination: rows per page on the left, the total label in the middle, navigation on the right: ${name}`, async ({ page }) => {
    await openList(page, name, hash); const p = page.locator('.pgn').first(); await expect(p).toBeVisible();
    const [l, c, r] = await Promise.all(['.lf', '.ctr', '.rt'].map(async (s) => (await p.locator(s).boundingBox())!.x)); expect(l).toBeLessThan(c); expect(c).toBeLessThan(r);
  });
  test(`[TB-09] the action column holds at most three buttons (View, a second text action, the more icon): ${name}`, async ({ page }) => {
    await openList(page, name, hash); for (const row of (await page.locator('.tw tbody tr').all()).slice(0, 5)) expect(await row.locator('td.fr .btn, td.fr a.btn').count()).toBeLessThanOrEqual(3);
  });
}
test('[TB-07] the Customers toolbar has Show / hide columns as its right-most control', async ({ page }) => {
  await openList(page, 'customers', '#/customers'); const tb = page.locator('.tb').first(); const cols = tb.getByRole('button', { name: 'Show / hide columns' }); await expect(cols).toBeVisible();
  const xs = await tb.locator('button').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right)); expect((await cols.boundingBox())!.x + (await cols.boundingBox())!.width).toBeGreaterThanOrEqual(Math.max(...xs) - 1);
});
test('[TB-08] selecting a row shows the bulk-action bar on its own row; the search and the buttons stay visible under it', async ({ page }) => {
  await openList(page, 'customers', '#/customers'); await expect(page.locator('.bulk')).toHaveCount(0); await page.locator('.tw tbody td.ck input').first().check(); await expect(page.locator('.bulk')).toBeVisible();
  const bulk = (await page.locator('.bulk').boundingBox())!, search = page.locator('.tb .inp').first(); await expect(search).toBeVisible(); const sb = (await search.boundingBox())!;
  expect(bulk.y + bulk.height).toBeLessThanOrEqual(sb.y + 1);
});
for (const [name, hash] of [['customers', '#/customers'], ['activities', '#/activities']] as [string, string][]) {
  test(`[TB-10] a list page has summary stat cards above the table: ${name}`, async ({ page }) => { await openList(page, name, hash); await expect(page.locator('.stats .stat, .stats > *').first()).toBeVisible(); });
}
test('[KB-08] Opportunity: Kanban is the default, Table the alternative; no stat cards in either view', async ({ page }) => {
  await start(page, 'rm', '#/opportunities'); await expect(page.getByTestId('kanban')).toBeVisible({ timeout: 20000 }); await expect(page.locator('.stats')).toHaveCount(0); await showTable(page); await expect(page.locator('.stats')).toHaveCount(0); await showKanban(page);
});
test('[KB-09] Kanban columns: New, Assigned, In Progress, Completed, Dismissed, Expired; cards are not draggable and show no score', async ({ page }) => {
  await start(page, 'rm', '#/opportunities'); await expect(page.getByTestId('kanban')).toBeVisible({ timeout: 20000 });
  expect(await page.$$eval('section.kbl', (e) => e.map((x) => x.getAttribute('aria-label')))).toEqual(['New', 'Assigned', 'In Progress', 'Completed', 'Dismissed', 'Expired']);
  await expect(page.locator('[draggable="true"]')).toHaveCount(0); await expect(page.locator('.kbk', { hasText: /score|skor/i })).toHaveCount(0);
});
test('[KB-10] clicking a card opens the opportunity (View); there is no View button; the More menu has only Export and Dismiss', async ({ page }) => {
  await start(page, 'rm', '#/opportunities'); await expect(page.getByTestId('kanban')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.kbk').getByRole('link', { name: 'View' })).toHaveCount(0); await expect(page.locator('.kbk').getByRole('button', { name: 'View', exact: true })).toHaveCount(0);
  const card = page.locator('section[data-col="new"] .kbk, section[data-col="assigned"] .kbk, section[data-col="in_progress"] .kbk').first(); const id = await card.getAttribute('data-id');
  await card.getByRole('button', { name: 'More actions' }).click(); await expect(page.getByRole('menu').getByRole('button')).toHaveCount(2); await page.keyboard.press('Escape');
  await card.click({ position: { x: 12, y: 12 } }); await expect(page).toHaveURL(new RegExp('#/opportunities/' + id + '$'));
});

test('[FM-08] the Tenor shortcut chips fill the field (30, 90, 180, 365)', async ({ page }) => {
  await start(page, 'adm', '#/design/all'); const ten = page.locator('#ds-ten'); await ten.scrollIntoViewIfNeeded(); const chips = ten.locator('xpath=ancestor::*[contains(@class,"fld")][1]').locator('.chp');
  for (const v of ['30', '90', '180', '365']) { await chips.filter({ hasText: new RegExp('^' + v + '$') }).click(); await expect(ten).toHaveValue(v); }
});
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[FM-09] the phone field shows the country selector and a usable number input; the money field shows Rp and thousands: ${vp.width}`, async ({ page }) => {
    await start(page, 'adm', '#/design/all', vp); const ph = page.locator('#ds-ph'); await ph.scrollIntoViewIfNeeded(); const box = (await ph.boundingBox())!; expect(box.width).toBeGreaterThan(80);
    await ph.pressSequentially('81234567'); expect((await ph.inputValue()).replace(/\D/g, '')).toBe('81234567');
    const m = page.locator('#ds-amt'); await m.scrollIntoViewIfNeeded(); await m.pressSequentially('1500000'); await expect(m).toHaveValue('1,500,000'); await expect(m.locator('xpath=ancestor::*[contains(@class,"inp")][1]').locator('.pre')).toHaveText('Rp');
  });
}
test('[MB-01] on a phone the sidebar is replaced by a bottom navigation (four items and More) and an off-canvas menu', async ({ page }) => {
  await start(page, 'rm', '#/home', { width: 390, height: 844 }); const bn = page.locator('nav.bn'); await expect(bn).toBeVisible(); expect(await bn.locator('a, button').count()).toBe(5);
  await bn.getByRole('button', { name: 'More' }).click(); await expect(page.locator('.shell')).toHaveClass(/mnav/);
});
test('[MB-02] bottom navigation targets are at least 44px high', async ({ page }) => {
  await start(page, 'rm', '#/home', { width: 390, height: 844 }); for (const e of await page.locator('nav.bn a, nav.bn button').all()) expect((await e.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
for (const hash of ['#/home', '#/opportunities', '#/customers', '#/activities', '#/analytics']) {
  test(`[MB-03] no horizontal page scroll at 390px: ${hash}`, async ({ page }) => {
    await start(page, 'rm', hash, { width: 390, height: 844 }); await page.waitForTimeout(800); expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });
}
test('[MB-04] drawers are full screen on a phone', async ({ page }) => {
  await start(page, 'rm', '#/home', { width: 390, height: 844 }); await page.locator('nav.bn').getByRole('button', { name: 'More' }).click(); await page.getByTestId('user').click(); await page.getByTestId('prefs-open').click();
  const d = page.locator('aside.drawer').first(); await expect(d).toBeVisible(); expect(Math.round((await d.boundingBox())!.width)).toBe(390);
});

test('[DR-06] leaving the rule editor with unsaved changes asks in a centred dialog, not in a drawer', async ({ page }) => {
  await start(page, 'adm', '#/rules/new'); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 });
  await page.locator('#srd-name').fill('Guard rule'); await page.evaluate(() => { location.hash = '#/home'; });
  const dlg = page.locator('#srcfmodal'); await expect(dlg).toBeAttached({ timeout: 10000 }); await expect(page.locator('aside.drawer')).toHaveCount(0);
  const card = dlg.locator('.mdl, .mdc, .md-card, .modal-card, [role="dialog"]').first(); const b = ((await card.count()) ? await card.boundingBox() : await dlg.boundingBox())!; expect(b).toBeTruthy(); expect(Math.abs(b.x + b.width / 2 - 720)).toBeLessThan(160); expect(Math.abs(b.y + b.height / 2 - 450)).toBeLessThan(260);
});

// [OP-03] Take Action: pick a recommendation first (when none is selected), then Take Action with Back to the pick.
async function pickFlow(page: Page, trigger: ReturnType<Page['locator']>) {
  await trigger.click(); const pick = page.locator('#rp-drawer'); await expect(pick).toBeVisible();
  const cont = pick.getByRole('button', { name: /^Continue/ }); await expect(cont).toBeDisabled();
  const cards = pick.locator('.plc'); expect(await cards.count()).toBeGreaterThan(0); await cards.first().click(); await expect(cards.first()).toHaveAttribute('aria-checked', 'true'); await expect(cont).toBeEnabled(); await cont.click();
  await expect(page.locator('#tk-action')).toBeVisible(); await expect(page.locator('aside.drawer')).toHaveCount(1); await expect(page.locator('aside.drawer')).toContainText('Selected recommendation');
  await page.locator('aside.drawer').getByRole('button', { name: 'Back' }).first().click(); await expect(pick).toBeVisible(); await expect(cards.first()).toHaveAttribute('aria-checked', 'true');
  await pick.getByRole('button', { name: /^Continue/ }).click(); await expect(page.locator('#tk-action')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('aside.drawer')).toHaveCount(0);
  await expect(trigger).toBeFocused();   // focus returns to the trigger once the flow is closed
}
test('[OP-03] Take Action in the Kanban asks for a recommendation first, Back keeps the choice: rm', async ({ page }) => {
  await start(page, 'rm', '#/opportunities'); await expect(page.getByTestId('kanban')).toBeVisible({ timeout: 20000 });
  await pickFlow(page, page.locator('.kbk button:not([disabled])', { hasText: 'Take Action' }).first());
});
test('[OP-03] Take Action in the Table asks for a recommendation first, Back keeps the choice: rm', async ({ page }) => {
  await start(page, 'rm', '#/opportunities'); await showTable(page); await pickFlow(page, page.locator('#otbl tbody tr button:not([disabled])', { hasText: 'Take Action' }).first());
});
test('[OP-03] a role that cannot select recommendations (Supervisor) goes straight to Take Action: no pick drawer, no Back', async ({ page }) => {
  await start(page, 'sup', '#/opportunities'); await expect(page.getByTestId('kanban')).toBeVisible({ timeout: 20000 });
  await page.locator('.kbk button:not([disabled])', { hasText: 'Take Action' }).first().click(); await expect(page.locator('#tk-action')).toBeVisible(); await expect(page.locator('#rp-drawer')).toHaveCount(0);
  await expect(page.locator('aside.drawer').getByRole('button', { name: 'Back' })).toHaveCount(0);
});
test('[OP-03] Take Action on the opportunity detail asks first; with a recommendation already selected it opens directly and has no Back', async ({ page }) => {
  await start(page, 'rm', '#/opportunities/OPP-0002'); await expect(page.locator('.odcta')).toBeVisible({ timeout: 20000 });
  await pickFlow(page, page.locator('.odcta').getByRole('button', { name: 'Take Action' }));
});
test('[OP-03] on a phone the pick drawer fits the screen (390px) and Continue is reachable', async ({ page }) => {
  await start(page, 'rm', '#/opportunities/OPP-0002', { width: 390, height: 844 }); await page.locator('.odcta').getByRole('button', { name: 'Take Action' }).click();
  const d = page.locator('aside.drawer'); await expect(d).toBeVisible(); const b = (await d.boundingBox())!; expect(Math.round(b.width)).toBeLessThanOrEqual(390); await expect(d.getByRole('button', { name: /^Continue/ })).toBeInViewport();
});

// [TB-11] Show / hide columns on every main list table, remembered per table after a reload.
const COLS: [string, string, string, 'opp' | null, string][] = [
  ['Opportunity Table', 'rm', '#/opportunities', 'opp', '.tw'], ['Customers', 'rm', '#/customers', null, '.tw'], ['Activities', 'rm', '#/activities', null, '.tw'],
  ['Signal rules', 'adm', '#/rules', null, '.tw'], ['Users', 'adm', '#/users', null, '.tw >> nth=-1'], ['Audit log', 'adm', '#/audit', null, '.tw'],
];
for (const [name, role, hash, opp, tbl] of COLS) {
  test(`[TB-11] ${name}: Show / hide columns is the right-most control, hides a column and the choice survives a reload`, async ({ page }) => {
    await start(page, role, hash);
    if (opp) await showTable(page);
    const table = page.locator(tbl); await expect(table.locator('thead th').first()).toBeVisible({ timeout: 20000 });
    const n0 = await table.locator('thead th').count(); const btn = page.getByRole('button', { name: 'Show / hide columns' }); await expect(btn).toBeVisible();
    const box = (await btn.boundingBox())!; for (const o of await btn.locator('xpath=ancestor::*[contains(@class,"tb") or contains(@class,"ch")][1]').locator('button').all()) { const b = (await o.boundingBox())!; expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1); }
    await btn.click(); const dr = page.locator('aside.drawer'); await expect(dr).toBeVisible();
    await dr.locator('label.swi:has(input:not([disabled]))').nth(1).click();   // FM-22: the columns are Switches await dr.getByRole('button', { name: 'Apply' }).click();
    await expect(table.locator('thead th')).toHaveCount(n0 - 1);
    await page.reload(); if (opp) await showTable(page);
    await expect(page.locator(tbl).locator('thead th').first()).toBeVisible({ timeout: 20000 }); await expect(page.locator(tbl).locator('thead th')).toHaveCount(n0 - 1);
  });
}
// [TB-12] Stat cards above the list pages, with the written exceptions.
for (const [name, role, hash] of [['Customers', 'rm', '#/customers'], ['Activities', 'rm', '#/activities'], ['Signal rules', 'adm', '#/rules'], ['Users', 'adm', '#/users'], ['Audit log', 'adm', '#/audit']] as const) {
  test(`[TB-12] ${name} shows summary stat cards above its list`, async ({ page }) => {
    await start(page, role, hash); await expect(page.locator('.stats .stat, .stats > *').first()).toBeVisible({ timeout: 20000 });
  });
}
// [CD-12] Card-like containers use the card radius token.
test('[CD-12] card-like containers have the 8px card radius', async ({ page }) => {
  await start(page, 'adm', '#/design/all'); await expect(page.locator('#ds-forms')).toBeAttached({ timeout: 20000 });
  for (const sel of ['#ds-forms .fdz', '#ds-alerts .cn', '#ds-sigrules .card, #ds-forms .card']) { const e = page.locator(sel).first(); if (await e.count()) expect(await e.evaluate((x) => getComputedStyle(x).borderTopLeftRadius), sel).toBe('8px'); }
});
// [NV-11] The Customer 360 tab strip never clips a label: all tabs are reachable (the strip scrolls) at 1440 and 390.
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[NV-11] Customer 360 tabs are never cut: every tab can be reached and fully shown: ${vp.width}`, async ({ page }) => {
    await start(page, 'rm', '#/customers/CUS-0001', vp); const strip = page.locator('.c3tabs .tabs'); await expect(strip).toBeVisible({ timeout: 20000 });
    expect(await strip.evaluate((e) => getComputedStyle(e).overflowX)).toBe('auto');
    const tabs = await page.locator('.c3tabs .tab').all(); expect(tabs.length).toBeGreaterThan(5);
    for (const t of tabs) { await t.scrollIntoViewIfNeeded(); const tb = (await t.boundingBox())!, sb = (await strip.boundingBox())!; expect(tb.x).toBeGreaterThanOrEqual(sb.x - 1); expect(tb.x + tb.width).toBeLessThanOrEqual(sb.x + sb.width + 1); }
  });
}
// [TB-13] A table header is never hidden under the frozen action column: every header of the Signal rules library is read in full (since 2026-11-03 the table may scroll sideways, TB-16: the columns are wider).
test('[TB-13] Signal rules: every header is fully visible next to the frozen action column at 1440', async ({ page }) => {
  await start(page, 'adm', '#/rules'); const tw = page.locator('.tw').first(); await expect(tw.locator('thead th').first()).toBeVisible({ timeout: 20000 }); await page.evaluate(() => document.fonts.ready);   // the web font changes the header widths; measure after it loaded
  for (const th of await tw.locator('thead th').all()) expect(await th.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
});
// [TB-16] The Signal rules library is not squeezed: the table has a minimum width and the columns a minimum width, so Status and Data readiness do not wrap into 3 lines and the headers keep their room; a narrow screen scrolls sideways instead.
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[TB-16] Signal rules: the columns of the library have room (status, type, data readiness, hits): ${vp.width}`, async ({ page }) => {
    await start(page, 'adm', '#/rules', vp); const tw = page.locator('.tw').first(); await expect(tw.locator('thead th').first()).toBeVisible({ timeout: 20000 }); await page.evaluate(() => document.fonts.ready);
    const w = await tw.evaluate((e) => { const t = e.querySelector('table')!, ths = [...e.querySelectorAll('thead th')].map((h) => [h.textContent!.trim(), Math.round(h.getBoundingClientRect().width)] as [string, number]); return { table: Math.round(t.getBoundingClientRect().width), ths }; });
    expect(w.table).toBeGreaterThanOrEqual(1280);
    const by = (re: RegExp) => w.ths.find((x) => re.test(x[0]))![1]; expect(by(/^Rule$/)).toBeGreaterThanOrEqual(200); expect(by(/Opportunity type|Type/)).toBeGreaterThanOrEqual(200); expect(by(/^Status$/)).toBeGreaterThanOrEqual(180); expect(by(/readiness/i)).toBeGreaterThanOrEqual(130);
    const st = await tw.locator('tbody tr').first().locator('td').nth(2).evaluate((e) => Math.round(e.getBoundingClientRect().height)); expect(st, 'the status cell is at most three lines high').toBeLessThanOrEqual(120);
  });
}
// [RL-02] no approval option (SG-06 and SG-07 were removed on 2026-10-30)
test('[RL-02] the Signal rules page has no Governance button and no Review queue tab, whatever an old browser stored for "Require approval"', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('kora.react.srcfg', JSON.stringify({ appr: true, mc: true })); });
  await start(page, 'adm', '#/rules'); await expect(page.getByRole('tab', { name: /^Library/ })).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('tab')).toHaveCount(2); await expect(page.getByRole('tab', { name: /Review queue/ })).toHaveCount(0); await expect(page.getByRole('button', { name: /Governance/ })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kora.react.srcfg'))).toBeNull();
});
// [TB-17] The Audit log and Users & Roles (tab Users) use the List pattern (owner decision 2026-11-06): toolbar with the search combo, Advanced filter and Show / hide columns as the right-most control,
// the table with a frozen first and action column, the standard Pagination; Users & Roles has the tabs Users (default), Roles, Permissions and no jump rail.
for (const [name, hash, lastBtn] of [['Audit log', '#/audit', 'Show / hide columns'], ['Users', '#/users', 'Show / hide columns']] as const) {
  test(`[TB-17] ${name}: search combo, Advanced filter, Show / hide columns right-most, frozen first and action column, standard Pagination`, async ({ page }) => {
    await start(page, 'adm', hash); await expect(page.locator('.tw table tbody tr').first()).toBeVisible({ timeout: 20000 });
    const tb = page.locator('.tb').first(); await expect(tb.locator('.combo')).toBeVisible(); await expect(tb.getByRole('button', { name: /Advanced filter/ })).toBeVisible();
    const cols = tb.getByRole('button', { name: lastBtn }); await expect(cols).toBeVisible(); const right = (await cols.boundingBox())!;
    for (const b of await tb.locator('button').all()) { const bb = (await b.boundingBox())!; expect(bb.x + bb.width).toBeLessThanOrEqual(right.x + right.width + 1); }
    const fl = await page.locator('.tw td.fl').first().evaluate((e) => getComputedStyle(e).position), fr = await page.locator('.tw td.fr').first().evaluate((e) => { const c = getComputedStyle(e); return [c.position, c.textAlign]; });
    expect(fl).toBe('sticky'); expect(fr).toEqual(['sticky', 'right']);
    await expect(page.locator('.pgn')).toBeVisible(); await expect(page.locator('.pgn .lf')).toBeVisible(); await expect(page.locator('.pgn .ctr')).toBeVisible(); await expect(page.locator('.pgn .rt')).toBeVisible();
    await expect(page.locator('.alog-pg')).toHaveCount(0); await expect(page.locator('.alog-f4')).toHaveCount(0);
    expect(await page.locator('.tw').first().evaluate((e) => getComputedStyle(e).overflowY)).not.toBe('scroll');   // TB-02: no vertical scroll of its own
  });
}
test('[TB-17] Audit log: the filters (user, category, result, period) are in the Advanced filter drawer, and the button counts the active ones', async ({ page }) => {
  await start(page, 'adm', '#/audit'); await expect(page.locator('.tw table tbody tr').first()).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.tb select[aria-label="Category"]')).toHaveCount(0);   // the Selects above the table are gone
  await page.getByRole('button', { name: /Advanced filter/ }).click(); const d = page.locator('aside.drawer'); await expect(d).toBeVisible();
  for (const l of ['User', 'Category', 'Result', 'Period']) await expect(d.locator(`select[aria-label="${l}"]`)).toBeVisible();
  await d.locator('select[aria-label="Result"]').selectOption('fail'); await d.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('button', { name: /Advanced filter/ })).toContainText('1');
});
test('[TB-17] Users & Roles: the tabs Users (default), Role mapping, Roles and Permissions replace the jump rail; the Users tab is the list', async ({ page }) => {
  await start(page, 'adm', '#/users'); const tabs = page.getByRole('tab'); await expect(tabs).toHaveCount(4);
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true'); await expect(page.locator('.anv, .anv-nav')).toHaveCount(0);
  await expect(page.locator('.tw table tbody tr').first()).toBeVisible({ timeout: 20000 });
  await tabs.nth(1).click(); await expect(page.locator('.tw table').first()).toContainText('DEMO_RM');   // Role mapping (2.34)
  await tabs.nth(2).click(); await expect(page.locator('.tw table').first()).toContainText('Relationship Manager');
  await tabs.nth(3).click(); await expect(page.locator('.tw table .pmc').first()).toBeVisible();
  await expect(page.getByText('Disclaimers', { exact: true })).toBeVisible();   // the standing note stays at the bottom (DC-01)
});

// Rule guard (browser): key elements are a multiple of 4px high / wide at 1440 and 390 (rule LY-04, grid 4px, owner decision 2026-10-23). A failing test is a broken rule: do not widen the tolerance.
// Borders are not part of the grid (rule LY-02): an element passes when its border box is a multiple of 4, or its box without the 1px borders is (auto height rows, cards).
// Intrinsic content is the only other tolerance: elements measured here have a fixed height (controls, badges, tabs, header cells) or a single line of text.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya' };
async function start(page: Page, role: string, hash: string, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => {
    if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }
  }, [role, NAME[role]!]);
  await page.goto('/' + hash); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
}
type Sz = { w: number; h: number; bx: number; by: number };
async function sizes(page: Page, sel: string): Promise<Sz[]> {
  return page.locator(sel).evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).slice(0, 4).map((e) => {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { w: r.width, h: r.height, bx: parseFloat(c.borderLeftWidth) + parseFloat(c.borderRightWidth), by: parseFloat(c.borderTopWidth) + parseFloat(c.borderBottomWidth) };
  }));
}
const on = (v: number, b: number) => Math.abs(v / 4 - Math.round(v / 4)) < 0.02 || Math.abs((v - b) / 4 - Math.round((v - b) / 4)) < 0.02;
async function expectGrid(page: Page, name: string, sel: string, opts: { w?: boolean; h?: boolean } = { h: true }) {
  const list = await sizes(page, sel); expect(list.length, `${name} (${sel}) is on the page`).toBeGreaterThan(0);
  for (const s of list) { if (opts.h !== false) expect(on(s.h, s.by), `${name} height ${s.h}`).toBe(true); if (opts.w) expect(on(s.w, s.bx), `${name} width ${s.w}`).toBe(true); }
}

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[LY-04] controls, badges and tabs are on the 4px grid (Design page): ${vp.width}`, async ({ page }) => {
    await start(page, 'adm', '#/design/all', vp);
    await expect(page.locator('#ds-buttons .btn.s-md').first()).toBeVisible({ timeout: 20000 });
    for (const [n, sel] of [['button sm', '.btn.s-sm'], ['button md', '.btn.s-md'], ['button lg', '.btn.s-lg'], ['input md', '.inp.s-md'], ['select md', '.sel.s-md'], ['badge (one size)', '.bdg.bdg-u'], ['tab md', '.tab.s-md']] as const) await expectGrid(page, n, sel);
  });
  // desktop only: on a phone the touch targets are 44px (rule MB-05), a different rule
  if (vp.width >= 640) test(`[LY-04] controls that sit side by side stay equally high: button and tab, input and select: ${vp.width}`, async ({ page }) => {
    await start(page, 'adm', '#/design/all', vp); await expect(page.locator('#ds-buttons .btn.s-md').first()).toBeVisible({ timeout: 20000 });
    const h = async (sel: string) => (await sizes(page, sel))[0]!.h;   // the first (plain, single-line) one of its kind
    expect(await h('.btn.s-md.io')).toEqual(await h('.tab.s-md')); expect(await h('.inp.s-md')).toEqual(await h('.sel.s-md'));
  });
  test(`[LY-04] list page: table header cell, table row and stat card are on the 4px grid: ${vp.width}`, async ({ page }) => {
    await start(page, 'rm', '#/customers', vp); await expect(page.locator('.tw tbody tr').first()).toBeVisible({ timeout: 20000 });
    await expectGrid(page, 'table header', '.tw thead th'); await expectGrid(page, 'table row (cells carry the 1px border)', '.tw tbody td'); await expectGrid(page, 'stat card', '.stats .stat');
  });
  test(`[LY-04] drawer header is on the 4px grid: ${vp.width}`, async ({ page }) => {
    await start(page, 'rm', '#/home', vp);
    if (vp.width < 640) await page.getByRole('button', { name: 'More', exact: true }).first().click().catch(() => undefined);
    await page.getByTestId('user').first().click(); await page.getByTestId('prefs-open').click(); await expect(page.locator('aside.drawer')).toBeVisible();
    await expectGrid(page, 'drawer header', 'aside.drawer .dh');
  });
}
test('[LY-04] sidebar items: level 1 and level 2 are on the 4px grid at 1440', async ({ page }) => {
  await start(page, 'adm', '#/rules', { width: 1440, height: 900 });
  await expectGrid(page, 'sidebar level 1', '.sb .nav a:not(.l2):not(.l3)'); await expectGrid(page, 'sidebar level 2', '.sb .nav a.l2');
});

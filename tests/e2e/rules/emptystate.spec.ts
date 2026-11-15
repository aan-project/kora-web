// Rule guards (browser): the button of an empty state or an error state is 16px under its description, everywhere (ES-01; owner decisions 2026-10-24).
import { expect, test, type Page } from '@playwright/test';
import { openQa } from '../helpers/shell';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
async function open(page: Page, role: string, hash: string, mode: string, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, m]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); }, [role, NAME[role]!, mode]);
  await page.goto('/' + hash); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 }); await page.waitForTimeout(900);
}
/** Gap from the bottom of the description to the top of the button, for every empty state that has a button in or right after it. */
const gaps = (page: Page) => page.evaluate(() => Array.from(document.querySelectorAll('.state')).flatMap((s) => {
  const btn = s.querySelector('.btn') ?? (s.nextElementSibling?.querySelector(':scope > .btn:only-child') ?? null); if (!btn) return [];
  const p = s.querySelector('p')!.getBoundingClientRect(), b = btn.getBoundingClientRect(); return [{ title: s.querySelector('h3')?.textContent ?? '', gap: Math.round((b.top - p.bottom) * 10) / 10 }];
}));
for (const mode of ['light', 'dark']) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[ES-01] Design page: the empty state button is 16px under the description (all sizes): ${mode} ${vp.width}`, async ({ page }) => {
    await open(page, 'adm', '#/design/all', mode, vp); await expect(page.locator('#ds-feedback')).toBeAttached({ timeout: 20000 });
    const g = (await gaps(page)).filter((x) => /report preview/i.test(x.title)); expect(g.length).toBeGreaterThan(0); for (const x of g) expect(x.gap, x.title).toBe(16);
  });
  test(`[ES-01] Reports: "No report preview yet" has its button 16px under the description: ${mode} ${vp.width}`, async ({ page }) => {
    await open(page, 'sup', '#/reports', mode, vp); const st = page.locator('.rpr .state'); await expect(st.first()).toBeVisible({ timeout: 20000 });
    const g = await gaps(page); expect(g.length).toBeGreaterThan(0); for (const x of g) expect(x.gap, x.title).toBe(16);
  });
}
for (const mode of ['light', 'dark']) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[ES-01] ErrorState: the Retry button is 16px under the description (Design page, every size): ${mode} ${vp.width}`, async ({ page }) => {
    await open(page, 'adm', '#/design/all', mode, vp); await expect(page.locator('#ds-feedback .state.err')).toHaveCount(2, { timeout: 20000 });
    const g = (await gaps(page)).filter((x) => /unavailable|went wrong/i.test(x.title)); expect(g.length).toBe(2); for (const x of g) expect(x.gap, x.title).toBe(16);
  });
}
test('[ES-01] a real page: the error state of the Signal rule detail (scenario "result fails") has its Retry button 16px under the description', async ({ page }) => {
  await open(page, 'adm', '#/rules/SRL-001', 'light', { width: 1440, height: 900 });
  await openQa(page); await page.getByTestId('sc-on-rd-resfail').click(); await page.keyboard.press('Escape'); await page.waitForTimeout(800);
  const g = (await gaps(page)).filter((x) => /could not|unavailable|went wrong|result/i.test(x.title)); expect(g.length).toBeGreaterThan(0); for (const x of g) expect(x.gap, x.title).toBe(16);
});
test('[ES-01] a "no results" table state with its Clear filters button: the same 16px (Customers, search without a match)', async ({ page }) => {
  await open(page, 'rm', '#/customers', 'light', { width: 1440, height: 900 });
  const q = page.locator('#kq-c'); await expect(q).toBeVisible({ timeout: 20000 }); await q.fill('zzzzqqqq'); await page.waitForTimeout(900);
  const g = await gaps(page); expect(g.length).toBeGreaterThan(0); for (const x of g) expect(x.gap, x.title).toBe(16);
});

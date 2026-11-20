// Rule guards (browser): what waits for the person on Signal rules (AC-01, AC-02, AC-03; owner decision 2026-11-20). 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
type Vp = { width: number; height: number };
const D: Vp = { width: 1440, height: 900 }, M: Vp = { width: 390, height: 844 };
const errors = new WeakMap<Page, string[]>();
async function newPage(ctx: BrowserContext, role: string, vp: Vp, theme: string): Promise<Page> {
  const page = await ctx.newPage(), errs: string[] = []; errors.set(page, errs);
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, th]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th }));
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
  }, [role, NAME[role]!, theme] as const);
  return page;
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

for (const [vp, theme] of [[D, 'light'], [M, 'dark']] as const) {
  test(`[AC-01] [AC-02] ${vp.width} ${theme}: the Branch Manager has the tab Needs my action with a soft row that says what to do; the Administrator has none`, async ({ context }) => {
    const sup = await newPage(context, 'sup', vp, theme); await sup.goto('/#/rules'); await expect(sup.getByRole('tab', { name: /^Library/ })).toBeVisible({ timeout: 20000 });
    const tab = sup.getByRole('tab', { name: /^Needs my action/ }); await expect(tab).toBeVisible(); await expect(tab).toContainText('1');
    await expect(sup.getByRole('tab')).toHaveText([/^Library/, /^Needs my action/, /^Monitoring/]);
    const soft = sup.locator('#ktbl-sr tr.tr-act'); await expect(soft).toHaveCount(1); await expect(soft).toContainText('SRL-004'); await expect(soft.getByTestId('sr-action')).toHaveText('Waiting for your approval');
    const bg = await soft.locator('td').first().evaluate((e) => getComputedStyle(e).backgroundColor); expect(bg).not.toBe('rgba(0, 0, 0, 0)');   // a tint, not a plain row
    await tab.click(); await expect(sup.locator('#ktbl-sr tbody tr')).toHaveCount(1); await expect(sup.locator('#ktbl-sr tbody tr').first()).toContainText('SRL-004'); await noOverflow(sup);
    await sup.getByRole('tab', { name: /^Library/ }).click(); await expect(sup.locator('#ktbl-sr tbody tr').first()).toBeVisible();
    const adm = await newPage(context, 'adm', vp, theme); await adm.goto('/#/rules'); await expect(adm.getByRole('tab', { name: /^Library/ })).toBeVisible({ timeout: 20000 });
    await expect(adm.getByRole('tab', { name: /^Needs my action/ })).toHaveCount(0); await expect(adm.locator('#ktbl-sr tr.tr-act')).toHaveCount(0);
    for (const p of [sup, adm]) expect(errors.get(p)).toEqual([]);
  });
  test(`[AC-03] ${vp.width} ${theme}: the menu item Signal rules has the count; it follows the approval: Administrator sees it after the Branch Manager approves`, async ({ context }) => {
    const sup = await newPage(context, 'sup', vp, theme); await sup.goto('/#/home'); await expect(sup.getByTestId('route')).toBeVisible({ timeout: 20000 });
    const link = (p: Page) => (vp.width <= 640 ? p.locator('nav.bn') : p.locator('aside')).getByRole('link', { name: /Signal rules|Rules/ });
    if (vp.width > 640) await expect(link(sup).first()).toContainText('1');
    await sup.goto('/#/rules/SRL-004'); await sup.getByRole('tab', { name: /^Proposal/ }).click(); await sup.locator('.odbody').getByRole('button', { name: 'Approve' }).click(); await expect(sup.locator('.toast').filter({ hasText: /approved/i }).first()).toBeVisible({ timeout: 10000 });
    await sup.goto('/#/rules'); await expect(sup.getByRole('tab', { name: /^Needs my action/ })).toHaveCount(0);   // nothing waits for the Branch Manager any more
    const adm = await newPage(context, 'adm', vp, theme); await adm.goto('/#/rules'); await expect(adm.getByRole('tab', { name: /^Needs my action/ })).toBeVisible({ timeout: 20000 });
    await expect(adm.locator('#ktbl-sr tr.tr-act').first().getByTestId('sr-action')).toHaveText('Ready to publish'); await noOverflow(adm);
    for (const p of [sup, adm]) expect(errors.get(p)).toEqual([]);
  });
}

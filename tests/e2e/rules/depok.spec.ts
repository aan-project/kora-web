// Rule guards (browser): the demo pack of the branch of Depok (AR-07, AR-08; owner decision 2026-11-20). 1440 and 390. A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

type Vp = { width: number; height: number };
const D: Vp = { width: 1440, height: 900 }, M: Vp = { width: 390, height: 844 };
const errors = new WeakMap<Page, string[]>();
async function newPage(ctx: BrowserContext, name: string, role: string, vp: Vp, pack: boolean): Promise<Page> {
  const page = await ctx.newPage(), errs: string[] = []; errors.set(page, errs);
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewportSize(vp);
  await page.addInitScript(([n, r, on]) => {
    if (on) localStorage.setItem('kora.react.integration.depok', JSON.stringify({ v: 1, on: true }));
    if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }
  }, [name, role, pack] as const);
  return page;
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

for (const vp of [D, M]) {
  test(`[AR-07] ${vp.width}: the Administrator switches the demo branch of Depok on and off; nothing of Depok is there when it is off`, async ({ context }) => {
    const adm = await newPage(context, 'Fikri Ramadhan', 'adm', vp, false); await adm.goto('/#/integration/entities'); await expect(adm.locator('#dpk-pack-sw')).toBeVisible({ timeout: 20000 });
    await expect(adm.locator('#dpk-pack-sw')).not.toBeChecked(); await expect(adm.getByTestId('dpk-count')).toHaveCount(0);
    await adm.locator('#dpk-pack-sw').check(); await expect(adm.getByTestId('dpk-count')).toHaveText('12 customers and 20 opportunities of Depok.'); await expect(adm.locator('.toast').filter({ hasText: /demo branch of Depok is on/i }).first()).toBeVisible();
    expect(await adm.evaluate(() => localStorage.getItem('kora.react.integration.depok'))).toContain('"on":true');
    await adm.goto('/#/users'); await expect(adm.getByText('Teguh Wibisono').first()).toBeVisible({ timeout: 20000 });
    await adm.goto('/#/integration/entities'); await adm.locator('#dpk-pack-sw').uncheck(); await expect(adm.getByTestId('dpk-count')).toHaveCount(0);
    await adm.goto('/#/users'); await expect(adm.locator('main')).toBeVisible({ timeout: 20000 }); await expect(adm.getByText('Teguh Wibisono')).toHaveCount(0); await noOverflow(adm);
    expect(errors.get(adm)).toEqual([]);
  });
  test(`[AR-07] ${vp.width}: with the pack on, an RM of Depok sees the customers and opportunities of Depok only and a Branch Manager of Depok the twelve; the Jakarta people see nothing of Depok`, async ({ context }) => {
    const dina = await newPage(context, 'Dina Marlina', 'rm', vp, true); await dina.goto('/#/customers'); await expect(dina.locator('h1').first()).toBeVisible({ timeout: 20000 });
    await expect(dina.getByText('Ayu Kartika').first()).toBeVisible({ timeout: 20000 }); await expect(dina.getByText('Budi Santoso')).toHaveCount(0); await noOverflow(dina);
    const teguh = await newPage(context, 'Teguh Wibisono', 'sup', vp, true); await teguh.goto('/#/customers'); await expect(teguh.getByText('Ayu Kartika').first()).toBeVisible({ timeout: 20000 }); await expect(teguh.getByText('Farid Maulana').first()).toBeVisible(); await expect(teguh.getByText('Budi Santoso')).toHaveCount(0);
    const andi = await newPage(context, 'Andi Wijaya', 'rm', vp, true); await andi.goto('/#/customers'); await expect(andi.getByText('Budi Santoso').first()).toBeVisible({ timeout: 20000 }); await expect(andi.getByText('Ayu Kartika')).toHaveCount(0);
    for (const p of [dina, teguh, andi]) expect(errors.get(p)).toEqual([]);
  });
}

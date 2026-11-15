// Rule guards (browser): Data & Integration is a sidebar group with four submenus, each with its own route (DI-10), the old address opens the first one (DI-11), permission and pack state (DI-12).
// Ids: docs/design-system/rules-register.md. Administrator at 1440 and 390, light and dark. A failing test here means a rule is broken: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
type Vp = { id: string; width: number; height: number };
const VPS: Vp[] = [{ id: '1440', width: 1440, height: 900 }, { id: '390', width: 390, height: 844 }];
const PAGES = [
  { k: 'sources', label: 'Source systems', mark: '[data-int-src="Core Banking"]' },
  { k: 'signals', label: 'External signals', mark: '[data-testid="xs-sum"]' },
  { k: 'outbox', label: 'Outbox', mark: 'text=Outbound log' },
  { k: 'entities', label: 'Entity pack', mark: '#ent-pack-sw' },
  { k: 'routing', label: 'Execution routing', mark: '[data-xr-route]' },   // XR-06: the fifth submenu
];
async function newPage(ctx: BrowserContext, role: string, vp: Vp, theme: string, seed: Record<string, unknown> = {}): Promise<Page> {
  const page = await ctx.newPage(), errs: string[] = [];
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  (page as unknown as { errs: string[] }).errs = errs;
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, th, sd]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th }));
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r));
      for (const [k, v] of Object.entries(sd as Record<string, unknown>)) localStorage.setItem(k, JSON.stringify(v));
    }
  }, [role, NAME[role]!, theme, seed] as const);
  return page;
}
const hash = (page: Page) => page.evaluate(() => location.hash);
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
/** The menu is the sidebar; on a phone it is the off-canvas panel opened from More. Returns the group of Data & Integration, open. */
async function group(page: Page, vp: Vp) {
  if (vp.width < 641) { const more = page.locator('nav.bn button').last(); if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click(); }
  const g = page.locator('.sb .nvp', { has: page.locator('button.nvt', { hasText: 'Data & Integration' }) }), t = g.locator('button.nvt').first();
  await expect(t).toBeVisible(); if ((await t.getAttribute('aria-expanded')) !== 'true') await t.click(); await expect(t).toHaveAttribute('aria-expanded', 'true');
  return g;
}

for (const v of VPS) for (const theme of ['light', 'dark']) {
  test.describe(`[DI-10] ${v.id} ${theme}`, () => {
    test('the group has five submenus; each opens its own route and page, marks itself current, and the group opens by itself on a page of it', async ({ context }) => {
      const page = await newPage(context, 'adm', v, theme); await page.goto('/#/integration/sources'); await expect(page.locator('h1')).toHaveText('Source systems', { timeout: 25000 });
      const g = await group(page, v);
      await expect(g.locator('button.nvt').first()).toHaveClass(/has-on/);
      await expect(g.locator('.nvk a.nvi')).toHaveText(PAGES.map((p) => p.label)); await expect(g.locator('.nvk a.nvi svg, .nvk a.nvi .ic')).toHaveCount(0);   // level 2 has no icon (SB-11)
      for (const p of PAGES) {
        const g2 = await group(page, v); await g2.locator('.nvk a.nvi', { hasText: new RegExp('^' + p.label + '$') }).click();
        await expect.poll(() => hash(page)).toBe('#/integration/' + p.k); await expect(page.locator('h1')).toHaveText(p.label); await expect(page.locator(p.mark).first()).toBeVisible();
        await expect(page.locator('.crumb [aria-current]')).toHaveText(p.label); await expect(page.locator('.crumb')).toContainText('Data & Integration');
        const g3 = await group(page, v); await expect(g3.locator('a.nvi[aria-current="page"]')).toHaveText(p.label); await expect(g3.locator('a.nvi[aria-current="page"]')).toHaveCount(1);
        await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);   // a list level page has no Back icon (NV-01)
        await noOverflow(page);
      }
      expect((page as unknown as { errs: string[] }).errs).toEqual([]);
    });
    test('each page keeps to its part: the other parts and their test ids are not on it', async ({ context }) => {
      const page = await newPage(context, 'adm', v, theme);
      await page.goto('/#/integration/sources'); await expect(page.getByTestId('di-load-Core Banking')).toBeVisible({ timeout: 25000 }); await expect(page.getByTestId('xs-demo')).toHaveCount(0); await expect(page.locator('#ent-pack-sw')).toHaveCount(0);
      await page.goto('/#/integration/signals'); await expect(page.getByTestId('xs-demo')).toBeVisible(); await expect(page.getByRole('heading', { name: 'Unmapped queue' })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Outbound log' })).toHaveCount(0); await expect(page.getByTestId('di-load-Core Banking')).toHaveCount(0);
      await page.goto('/#/integration/outbox'); await expect(page.getByRole('heading', { name: 'Outbound log' })).toBeVisible(); await expect(page.getByTestId('xs-demo')).toHaveCount(0);
      await page.goto('/#/integration/entities'); await expect(page.locator('#ent-pack-sw')).toBeVisible(); await expect(page.getByTestId('pack-load')).toBeVisible(); await expect(page.locator('[data-int-src]')).toHaveCount(0);
      await noOverflow(page);
    });
  });
  test.describe(`[DI-11] ${v.id} ${theme}`, () => {
    test('the old address opens the first submenu without a history entry of its own; a deep link opens its page; an unknown page opens the first', async ({ context }) => {
      const page = await newPage(context, 'adm', v, theme); await page.goto('/#/home'); await expect(page.locator('h1').first()).toBeVisible({ timeout: 25000 });
      await page.evaluate(() => { location.hash = '#/integration'; }); await expect.poll(() => hash(page)).toBe('#/integration/sources'); await expect(page.locator('h1')).toHaveText('Source systems');
      await page.goBack(); await expect.poll(() => hash(page)).toBe('#/home');   // the redirect left no entry: Back does not loop
      await page.goto('/#/integration/outbox'); await expect(page.locator('h1')).toHaveText('Outbox', { timeout: 25000 });
      await page.evaluate(() => { location.hash = '#/integration/nope'; }); await expect.poll(() => hash(page)).toBe('#/integration/sources');
      await page.goto('/#/integration'); await expect.poll(() => hash(page)).toBe('#/integration/sources'); await expect(page.getByTestId('di-load-Core Banking')).toBeVisible();   // the test ids of the old page are where they were
    });
  });
}

for (const v of VPS) test.describe(`[DI-12] ${v.id}`, () => {
  test('the other roles get the restricted view at every page and no Data & Integration group', async ({ context }) => {
    for (const role of ['rm', 'sup', 'mkt']) {
      const page = await newPage(context, role, v, 'light');
      for (const p of ['#/integration', ...PAGES.map((x) => '#/integration/' + x.k)]) { await page.goto('/' + p); await expect(page.getByText('This page is not available for the current role.')).toBeVisible({ timeout: 25000 }); await expect(page.getByTestId('di-load-Core Banking')).toHaveCount(0); await expect(page.locator('#ent-pack-sw')).toHaveCount(0); }
      if (v.width >= 641) await expect(page.locator('.sb button.nvt', { hasText: 'Data & Integration' })).toHaveCount(0);
      await page.close();
    }
  });
  test('the pack state hides no submenu: with the pack off the Entity pack page is there and holds the switch; turning it on adds the Insurance row to Source systems only', async ({ context }) => {
    const page = await newPage(context, 'adm', v, 'light'); await page.goto('/#/integration/entities'); await expect(page.locator('#ent-pack-sw')).toBeVisible({ timeout: 25000 });
    const kids = '.sb .nvp:has(button.nvt:has-text("Data & Integration")) .nvk a.nvi';   // the sidebar group is checked in the phone drawer by the DI-10 test
    await expect(page.locator(kids)).toHaveCount(5);
    await expect(page.locator('#ent-pack-sw')).not.toBeChecked(); await page.evaluate(() => { location.hash = '#/integration/sources'; }); await expect(page.locator('[data-int-src]')).toHaveCount(5);
    await page.evaluate(() => { location.hash = '#/integration/entities'; }); await page.locator('#ent-pack-sw').click(); await expect(page.locator('#ent-pack-sw')).toBeChecked();
    await expect(page.locator(kids)).toHaveCount(5);   // still five with the pack on
    await page.evaluate(() => { location.hash = '#/integration/sources'; }); await expect(page.locator('[data-int-src]')).toHaveCount(6); await expect(page.locator('[data-int-src="Insurance System"]')).toBeVisible();
    await page.evaluate(() => { location.hash = '#/integration/signals'; }); await expect(page.locator('[data-int-src]')).toHaveCount(0);
  });
});

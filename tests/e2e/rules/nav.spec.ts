// Rule guards (browser): the Back icon of a detail or editor page follows the navigation history (BK-01). Ids: docs/design-system/rules-register.md.
// A failing test here means a rule is broken: do not weaken it.
import { expect, test, type Page } from '@playwright/test';
import { showTable } from '../helpers/oppView';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
async function start(page: Page, role: string, hash: string, vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
  }, [role, NAME[role]!]);
  await page.goto('/' + hash);
}
const hash = (page: Page) => page.evaluate(() => location.hash);
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true }).first();
/** Presses the Back icon; the mouse leaves the sidebar first (a collapsed sidebar widens over the page while the pointer is on it). */
const pressBack = async (page: Page) => { await page.mouse.move(700, 500); await back(page).click(); };
/** A link of the app: a new history entry, like a click on an `<a href="#/...">`. */
const go = (page: Page, h: string) => page.evaluate((x) => { location.hash = x; }, h);
const VPS = [{ id: '1440', width: 1440, height: 900 }, { id: '390', width: 390, height: 844 }];

for (const v of VPS) {
  test.describe(`[BK-01] ${v.id}`, () => {
    test('Library -> Detail -> Editor -> Back -> Back goes back through the screens it came from', async ({ page }) => {
      await start(page, 'adm', '#/rules', v);
      const row = page.locator('tr', { hasText: 'SRL-001' }); await expect(row.getByRole('link', { name: 'View', exact: true })).toBeVisible({ timeout: 20000 });
      await row.getByRole('link', { name: 'View', exact: true }).click();
      await expect.poll(() => hash(page)).toBe('#/rules/SRL-001'); const detail = await hash(page);
      await go(page, detail + '/edit'); await expect(page.locator('#srstp')).toBeVisible({ timeout: 20000 });
      await pressBack(page); await expect.poll(() => hash(page)).toBe(detail);
      await expect(page.getByTestId('sr-summary')).toBeVisible();
      await pressBack(page); await expect.poll(() => hash(page)).toBe('#/rules');
    });
    test('a rule detail opened from another screen goes back to that screen, not to the Library', async ({ page }) => {
      await start(page, 'adm', '#/design', v); await expect(page.locator('h1').first()).toBeVisible({ timeout: 20000 });
      await go(page, '#/rules/SRL-001'); await expect(page.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
      await pressBack(page); await expect.poll(() => hash(page)).toBe('#/design');
    });
    test('Opportunity list -> Detail -> Back returns to the list; a detail opened from Customer 360 returns to the customer', async ({ page }) => {
      await start(page, 'rm', '#/opportunities', v); await showTable(page);
      await page.locator('#otbl tbody tr').first().getByRole('link', { name: 'View' }).click();
      await expect.poll(() => hash(page)).toMatch(/^#\/opportunities\/OPP-\d+$/); const opp = await hash(page);
      await pressBack(page); await expect.poll(() => hash(page)).toBe('#/opportunities');
      await go(page, '#/customers'); await expect(page.locator('h1').first()).toHaveText('Customers', { timeout: 20000 });
      await go(page, opp); await expect(page.locator('h1').first()).toHaveText('Opportunity detail', { timeout: 20000 });
      await pressBack(page); await expect.poll(() => hash(page)).toBe('#/customers');
    });
    test('a page opened by a direct link (no earlier screen in the app) goes back to its logical parent', async ({ page }) => {
      await start(page, 'rm', '#/opportunities', v); await showTable(page);
      await page.locator('#otbl tbody tr').first().getByRole('link', { name: 'View' }).click();
      await expect.poll(() => hash(page)).toMatch(/^#\/opportunities\/OPP-\d+$/); const opp = await hash(page);
      const fresh = await page.context().newPage(); await fresh.setViewportSize(v);   // a new tab: no history of its own
      await fresh.addInitScript(([r, n]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, ['rm', NAME.rm!]);
      await fresh.goto('/' + opp); await expect(back(fresh)).toBeVisible({ timeout: 20000 });
      await pressBack(fresh); await expect.poll(() => hash(fresh)).toBe('#/opportunities');
      const rule = await page.context().newPage(); await rule.setViewportSize(v);
      await rule.addInitScript(([r, n]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, ['adm', NAME.adm!]);
      await rule.goto('/#/rules/SRL-001/edit'); await expect(rule.locator('#srstp')).toBeVisible({ timeout: 20000 });
      await pressBack(rule); await expect.poll(() => hash(rule)).toBe('#/rules/SRL-001');   // the editor of a rule: its detail
      await pressBack(rule); await expect.poll(() => hash(rule)).toBe('#/rules');
    });
    test('a refresh keeps the history: Back after a refresh still returns to the previous screen', async ({ page }) => {
      await start(page, 'adm', '#/design', v); await expect(page.locator('h1').first()).toBeVisible({ timeout: 20000 });
      await go(page, '#/rules/SRL-001'); await expect(page.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
      await page.reload(); await expect(page.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
      await pressBack(page); await expect.poll(() => hash(page)).toBe('#/design');
    });
    test('the unsaved-changes dialog still comes first: Stay keeps the editor, Leave goes back to the previous screen', async ({ page }) => {
      await start(page, 'adm', '#/rules', v); await expect(page.getByRole('link', { name: 'View', exact: true }).first()).toBeVisible({ timeout: 20000 });
      await go(page, '#/rules/new'); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 });
      await page.locator('#srd-name').fill('A rule I did not save');
      await pressBack(page); const dlg = page.locator('#srcfmodal'); await expect(dlg).toBeVisible();
      expect(await hash(page)).toBe('#/rules/new');
      await dlg.getByRole('button', { name: 'Cancel' }).click(); await expect(dlg).toHaveCount(0); expect(await hash(page)).toBe('#/rules/new'); await expect(page.locator('#srd-name')).toHaveValue('A rule I did not save');
      await pressBack(page); await expect(dlg).toBeVisible(); await dlg.getByRole('button', { name: 'Leave' }).click();
      await expect.poll(() => hash(page)).toBe('#/rules'); await expect(page.locator('#srd-name')).toHaveCount(0);
    });
    test('the browser Back button with unsaved changes asks first too and does not skip a screen', async ({ page }) => {
      await start(page, 'adm', '#/rules', v); await expect(page.getByRole('link', { name: 'View', exact: true }).first()).toBeVisible({ timeout: 20000 });
      await go(page, '#/rules/new'); await page.locator('#srd-name').fill('Draft in progress');
      await page.goBack(); const dlg = page.locator('#srcfmodal'); await expect(dlg).toBeVisible(); await expect.poll(() => hash(page)).toBe('#/rules/new');   // held on the editor
      await dlg.getByRole('button', { name: 'Leave' }).click(); await expect.poll(() => hash(page)).toBe('#/rules');
    });
  });
}

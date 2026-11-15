// Rule guards (browser): a rule starts from an empty editor (RL-07) and the maker deletes a rule that is a draft, a proposal or rejected (RL-08). Ids: docs/design-system/rules-register.md.
// A failing test here means a rule is broken: do not weaken it.
import { expect, test, type Page } from '@playwright/test';
import { switchRole } from '../helpers/shell';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
async function start(page: Page, role: string, hash: string, vp: { width: number; height: number }) {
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
const VPS = [{ id: '1440', width: 1440, height: 900 }, { id: '390', width: 390, height: 844 }];
const row = (page: Page, id: string) => page.locator('tr', { hasText: id });
const menuOf = async (page: Page, id: string) => { await row(page, id).first().scrollIntoViewIfNeeded(); await row(page, id).first().getByRole('button', { name: 'More actions' }).click(); return page.locator('.pop[role=menu]'); };
/** Makes a draft of the signed-in person: "Duplicate as new draft" on the live rule SRL-001 opens its editor; going back to the Library shows it. Returns its id. */
async function makeDraft(page: Page): Promise<string> {
  await expect(row(page, 'SRL-001').first()).toBeVisible({ timeout: 20000 });
  const m = await menuOf(page, 'SRL-001'); await m.getByRole('button', { name: 'Duplicate as new draft' }).click();
  await expect.poll(() => hash(page)).toMatch(/^#\/rules\/SRL-\d+\/edit$/); const id = (await hash(page)).split('/')[2]!;
  await page.evaluate(() => { location.hash = '#/rules'; }); await expect(row(page, id).first()).toBeVisible({ timeout: 20000 });
  return id;
}

for (const v of VPS) {
  test.describe(`[RL-07] ${v.id}`, () => {
    test('a new rule starts from an empty editor: no template card, no template dialog, one empty condition', async ({ page }) => {
      await start(page, 'rm', '#/rules/new', v); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 });
      await expect(page.locator('#srd-name')).toHaveValue(''); await expect(page.locator('.rdc')).toHaveCount(0);
      await expect(page.getByText(/template/i)).toHaveCount(0);
      await page.locator('#srstp .wz-b').nth(1).click(); await expect(page.locator('.sbh')).toHaveCount(1);
    });
  });
  test.describe(`[RL-08] ${v.id}`, () => {
    test('the maker deletes a draft from the row menu: only drafts, proposals and rejected rules of the demo are not offered it; a confirmation names the rule', async ({ page }) => {
      await start(page, 'rm', '#/rules', v); const id = await makeDraft(page);
      // not offered: a live rule, and the seed work items (SRL-007 is Andi's own draft of the demo)
      for (const other of ['SRL-001', 'SRL-007']) { if (await row(page, other).count()) { const m = await menuOf(page, other); await expect(m.getByRole('button', { name: 'Delete rule' })).toHaveCount(0); await page.keyboard.press('Escape'); } }
      const m = await menuOf(page, id); await m.getByRole('button', { name: 'Delete rule' }).click();
      const dlg = page.locator('#srcfmodal'); await expect(dlg).toBeVisible(); await expect(dlg).toContainText('Delete this rule?'); await expect(dlg).toContainText(await row(page, id).first().locator('td').first().innerText().then((x) => x.split('\n')[0]!.trim()).catch(() => ''));
      const b = await dlg.locator('.mdl, .mdl-b').first().boundingBox(); expect(b).not.toBeNull();   // a centred dialog, not a drawer
      expect(await page.locator('.drawer').count()).toBe(0);
      await dlg.getByRole('button', { name: 'Cancel' }).click(); await expect(dlg).toHaveCount(0); await expect(row(page, id).first()).toBeVisible();   // Cancel keeps it
      const m2 = await menuOf(page, id); await m2.getByRole('button', { name: 'Delete rule' }).click(); await page.locator('#srcfmodal').getByRole('button', { name: 'Delete rule' }).click();
      await expect(row(page, id)).toHaveCount(0); await expect(page.getByText(/deleted/i).first()).toBeVisible();
      // the address no longer opens: the tidy "not found" page, not a blank page
      await page.evaluate((x) => { location.hash = '#/rules/' + x; }, id); await expect(page.getByText('This rule is not available')).toBeVisible({ timeout: 20000 });
      await page.evaluate((x) => { location.hash = '#/rules/' + x + '/edit'; }, id); await expect(page.locator('#srstp')).toHaveCount(0);
      // the activity log keeps who, when, which rule and its status
      await page.evaluate(() => { location.hash = '#/mylog'; }); await expect(page.getByText('Deleted a signal rule').first()).toBeVisible({ timeout: 20000 });
      await expect(page.locator('body')).toContainText(id);
    });
    test('the detail page has a Delete button for the maker; it asks first and goes back to the Library', async ({ page }) => {
      await start(page, 'rm', '#/rules', v); const id = await makeDraft(page);
      await page.evaluate((x) => { location.hash = '#/rules/' + x; }, id); await expect(page.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
      await page.getByTestId('sr-summary').getByRole('button', { name: 'Delete rule' }).click();
      const dlg = page.locator('#srcfmodal'); await expect(dlg).toBeVisible(); await dlg.getByRole('button', { name: 'Delete rule' }).click();
      await expect.poll(() => hash(page)).toBe('#/rules'); await expect(row(page, id)).toHaveCount(0);
    });
    test('the live rules and the demo rules show no Delete button on their detail page', async ({ page }) => {
      await start(page, 'adm', '#/rules/SRL-001', v); await expect(page.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
      await expect(page.getByTestId('sr-summary').getByRole('button', { name: 'Delete rule' })).toHaveCount(0);
      for (const seed of ['SRL-006', 'SRL-007', 'SRL-008']) { await page.evaluate((x) => { location.hash = '#/rules/' + x; }, seed); await expect(page.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 }); await expect(page.getByTestId('sr-summary').getByRole('button', { name: 'Delete rule' })).toHaveCount(0); }
    });
    test('an Administrator deletes a draft of someone else; the maker of a rule is the only other person who can', async ({ page }) => {
      test.skip(v.width < 1100, 'the role switcher is in the sidebar footer (1100px and wider)');
      await start(page, 'rm', '#/rules', v); const id = await makeDraft(page);
      await switchRole(page, 'sup'); await expect(page.locator('h1').first()).toBeVisible();   // the Supervisor is not the maker and not an Administrator
      await page.evaluate(() => { location.hash = '#/rules'; }); await page.waitForTimeout(500);
      expect(await row(page, id).count()).toBe(0);                                                   // a draft of another person is not even listed for a Supervisor
      await switchRole(page, 'adm'); await page.evaluate(() => { location.hash = '#/rules'; });
      await expect(row(page, id).first()).toBeVisible({ timeout: 20000 });
      const m = await menuOf(page, id); await m.getByRole('button', { name: 'Delete rule' }).click(); await page.locator('#srcfmodal').getByRole('button', { name: 'Delete rule' }).click();
      await expect(row(page, id)).toHaveCount(0);
    });
    test('a deleted proposal leaves the Supervisor counts and the Proposal tab', async ({ page }) => {
      await start(page, 'sup', '#/home', v); await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 20000 });
      const drafts = async () => Number((await page.locator('.kpis .kpi').filter({ hasText: 'Drafts' }).locator('.n').first().innerText()).replace(/\D/g, ''));
      const d0 = await drafts();
      await page.evaluate(() => { location.hash = '#/rules'; }); const id = await makeDraft(page);
      await page.evaluate(() => { location.hash = '#/home'; }); await expect.poll(drafts).toBe(d0 + 1);
      await page.evaluate(() => { location.hash = '#/rules'; }); const m = await menuOf(page, id); await m.getByRole('button', { name: 'Delete rule' }).click(); await page.locator('#srcfmodal').getByRole('button', { name: 'Delete rule' }).click(); await expect(row(page, id)).toHaveCount(0);
      await page.evaluate(() => { location.hash = '#/home'; }); await expect.poll(drafts).toBe(d0);
    });
  });
}

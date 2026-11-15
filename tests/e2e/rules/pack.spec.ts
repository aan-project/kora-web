// Rule guards (browser): the switch of the entity pack and the commands of the demo rule pack R01-R20 (PK-02, PK-03, PK-09, PK-10; owner decision 2026-10-29). Administrator and RM, at 1440 and 390, light and dark.
// A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', adm: 'Fikri Ramadhan', sup: 'Yohanes Setiawan' };
const errors = new WeakMap<Page, string[]>();
type Vp = { width: number; height: number };
const D: Vp = { width: 1440, height: 900 }, M: Vp = { width: 390, height: 844 };

async function newPage(ctx: BrowserContext, role: string, vp: Vp, theme: string, seed: Record<string, unknown> = {}): Promise<Page> {
  const page = await ctx.newPage(), errs: string[] = []; errors.set(page, errs);
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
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
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const toast = (page: Page, re: RegExp) => expect(page.locator('.toast').filter({ hasText: re }).first()).toBeVisible({ timeout: 10000 });
const store = (page: Page) => page.evaluate(() => ({ rules: JSON.parse(localStorage.getItem('kora.react.srules') || '[]') as { id: string; name: string; status: string; pack?: { key: string }; scope?: { kind: string } }[], ent: JSON.parse(localStorage.getItem('kora.react.integration.entities') || 'null') as { on: boolean } | null }));
const dialog = (page: Page) => page.locator('#srcfmodal');
const gotoInt = async (page: Page) => { await page.goto('/#/integration/entities'); await expect(page.locator('#ent-pack-sw')).toBeVisible({ timeout: 20000 }); };

test('[PK-09] [PK-10] rm 390 light: a role that is not the Administrator sees neither the card nor the commands', async ({ context }) => {
  for (const role of ['rm', 'sup', 'mkt']) {
    const page = await newPage(context, role, M, 'light'); await page.goto('/#/integration'); await page.locator('aside.sb, nav.bn').first().waitFor({ timeout: 25000 });
    await expect(page.locator('#ent-pack-sw')).toHaveCount(0); await expect(page.getByTestId('pack-load')).toHaveCount(0); await expect(page.getByTestId('pack-del')).toHaveCount(0); await expect(page.getByText('Goal and insurance entities')).toHaveCount(0);
    expect(errors.get(page)).toEqual([]);
  }
});

for (const [vp, theme] of [[D, 'light'], [M, 'dark']] as const) {
  test(`[PK-02] [PK-03] [PK-09] adm ${vp.width} ${theme}: turn on the entities, load the 19 drafts (once), open a scope rule and try it, delete the pack, turn the entities off`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme); await gotoInt(page);
    const sw = page.locator('#ent-pack-sw'); await expect(sw).toBeVisible(); await expect(sw).not.toBeChecked(); await expect(page.getByTestId('pack-count')).toContainText('0 of 19'); await expect(page.getByTestId('pack-del')).toBeDisabled();
    expect((await store(page)).ent).toBeNull();   // off by default, nothing stored
    // with the entities off the command asks (the central confirmation) to turn them on first
    await page.getByTestId('pack-load').click(); await expect(dialog(page)).toBeVisible(); await expect(dialog(page)).toContainText('Turn on the entities first?'); await dialog(page).getByRole('button', { name: 'Cancel' }).click(); await expect(dialog(page)).toHaveCount(0); expect((await store(page)).rules.some((r) => r.pack)).toBe(false);
    await page.getByTestId('pack-load').click(); await dialog(page).getByRole('button', { name: 'Turn on and load' }).click(); await toast(page, /Demo pack loaded: 19 draft rules made/);
    await expect(sw).toBeChecked(); await expect(page.getByTestId('pack-count')).toContainText('19 of 19'); await noOverflow(page);
    let st = await store(page); expect(st.ent).toEqual({ v: 1, on: true } as never); const mine = st.rules.filter((r) => r.pack); expect(mine.length).toBe(19); expect(mine.every((r) => r.status === 'draft')).toBe(true); expect(mine.map((r) => r.pack!.key)).toEqual(['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10', 'R11', 'R12', 'R13', 'R14', 'R15', 'R16', 'R17', 'R18', 'R20']);
    // idempotent
    await page.getByTestId('pack-load').click(); await toast(page, /already loaded/); st = await store(page); expect(st.rules.filter((r) => r.pack).length).toBe(19);
    // the drafts in the Library, and a rule with a scope in the editor and the result drawer
    await page.goto('/#/rules'); await expect(page.getByRole('heading', { name: 'Signal rules' }).first()).toBeVisible({ timeout: 20000 }); await page.locator('#kq-sr').fill('R04'); await expect(page.getByText('R04 · Investment goal 60 days or more behind').first()).toBeVisible();
    const r04 = mine.find((r) => r.pack!.key === 'R04')!; await page.goto('/#/rules/' + r04.id + '/edit'); await expect(page.locator('#srstp')).toBeVisible({ timeout: 20000 }); await page.locator('#srstp button').nth(1).click();
    await expect(page.getByRole('combobox', { name: 'Evaluate per', includeHidden: true }).and(page.locator('select'))).toHaveValue('goals'); await expect(page.locator('[data-scope-row="scope"]')).toHaveCount(2);
    await page.getByRole('button', { name: 'View result' }).click(); const dr = page.locator('aside.drawer'); await expect(dr).toBeVisible({ timeout: 20000 }); await expect(dr.getByTestId('sr-ent-sum')).toContainText(/Instances: \d+ evaluated · 20 matched/); await dr.locator('tr[data-srx]').first().getByRole('button', { name: 'More information' }).click(); await expect(page.locator('#srresinfo [data-ent-ev]').first()).toContainText('Days behind schedule');
    await noOverflow(page); await page.keyboard.press('Escape'); await expect(page.locator('aside.drawer')).toHaveCount(0);
    // turning the entities off while rules have a scope asks first; Cancel keeps them on
    await gotoInt(page); await sw.click(); await expect(dialog(page)).toContainText('Turn off the entities?'); await dialog(page).getByRole('button', { name: 'Cancel' }).click(); await expect(sw).toBeChecked(); expect((await store(page)).ent).toEqual({ v: 1, on: true } as never);
    // delete the pack: asks, removes only the marked rules
    const others = (await store(page)).rules.filter((r) => !r.pack).map((r) => r.id); await page.getByTestId('pack-del').click(); await expect(dialog(page)).toContainText('Delete the demo pack?'); await dialog(page).getByRole('button', { name: 'Delete pack' }).click(); await toast(page, /Demo pack deleted: 19 rules removed/);
    st = await store(page); expect(st.rules.filter((r) => r.pack).length).toBe(0); expect(st.rules.map((r) => r.id)).toEqual(others); await expect(page.getByTestId('pack-count')).toContainText('0 of 19'); await expect(page.getByTestId('pack-del')).toBeDisabled();
    // no rule has a scope now: turning the entities off needs no question, and the seed is untouched
    await sw.uncheck(); await expect(sw).not.toBeChecked(); expect((await store(page)).ent).toEqual({ v: 1, on: false } as never);
    expect(errors.get(page)).toEqual([]);
  });
}

test('[PK-03] adm 1440 light: turning the entities off with the scope rules confirmed, the rules stay as they are (they cannot be evaluated)', async ({ context }) => {
  const page = await newPage(context, 'adm', D, 'light', { 'kora.react.integration.entities': { v: 1, on: true } }); await gotoInt(page);
  await page.getByTestId('pack-load').click(); await toast(page, /Demo pack loaded/); await page.locator('#ent-pack-sw').click(); await dialog(page).getByRole('button', { name: 'Turn off' }).click(); await expect(page.locator('#ent-pack-sw')).not.toBeChecked();
  const st = await store(page); expect(st.ent).toEqual({ v: 1, on: false } as never); expect(st.rules.filter((r) => r.pack).length).toBe(19);   // the pack is still there, its rules unchanged
  expect(errors.get(page)).toEqual([]);
});

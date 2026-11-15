// Rule guards (browser): the interface of the evaluation per entity (UI-01, UI-02, UI-03, UI-04, UI-05, UI-07, UI-08, UI-09, UI-11, UI-12; owner decision 2026-10-29, P6c stage 3). Administrator and RM, at 1440 and 390, light and dark.
// A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', adm: 'Fikri Ramadhan' };
const errors = new WeakMap<Page, string[]>();
const PACK = { 'kora.react.integration.entities': { v: 1, on: true } };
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
/** The conditions step of an existing rule or of a new one. */
async function conditions(page: Page, id = 'new') {
  await page.goto('/#/rules/' + (id === 'new' ? 'new' : id + '/edit')); await expect(page.locator('#srstp')).toBeVisible({ timeout: 20000 });
  await page.locator('#srstp button').nth(1).click(); await expect(page.locator('.sbfb').first()).toBeVisible({ timeout: 20000 });
}
/** Picks a field in the list that a condition row opened. */
async function pick(row: ReturnType<Page['locator']>, name: RegExp | string) {
  await row.locator('.sbfb').click(); const fp = row.locator('.sbfp'); await expect(fp).toBeVisible(); await fp.locator('.sbfo').filter({ hasText: name }).first().click();
}

test('[UI-01] [UI-11] 1440 light: with the pack off there is no control, no section, no group and no insurance row; the screens are what they were', async ({ context }) => {
  const page = await newPage(context, 'adm', D, 'light'); await conditions(page);
  await expect(page.getByRole('heading', { name: 'Evaluate per' })).toHaveCount(0); await expect(page.getByRole('heading', { name: 'Related records' })).toHaveCount(0); await expect(page.getByRole('heading', { name: 'Any of' })).toHaveCount(0);
  await expect(page.locator('[data-scope-row]')).toHaveCount(0);
  await page.goto('/#/integration/sources'); await expect(page.locator('[data-int-src="Core Banking"]')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('[data-int-src]')).toHaveCount(5); await expect(page.locator('[data-int-src="Insurance System"]')).toHaveCount(0); await expect(page.getByText('Insurance system')).toHaveCount(0);
  expect(errors.get(page)).toEqual([]);
});

for (const [vp, theme] of [[D, 'light'], [M, 'dark']] as const) {
  test(`[UI-02] [UI-03] [UI-04] [UI-05] [UI-07] [UI-12] adm ${vp.width} ${theme}: a rule with a scope, a relation block and a group "Any of" is built, tried in the result drawer and saved as a draft (not published)`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme, PACK); await page.goto('/#/rules/new'); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 });
    await page.locator('#srd-name').fill('Entity rule'); await page.locator('#srd-obj').fill('Late goals with a maturing product'); await page.locator('#srstp button').nth(1).click(); await expect(page.locator('.sbfb').first()).toBeVisible();
    // the customer condition: assets at least 0 (every customer)
    const first = page.locator('.sbn[data-nid]').first(); await first.locator('.sbfb').click(); await page.locator('#sbfp-q').fill('assets'); await page.locator('.sbfo').first().click();
    await page.locator('.sbo select').first().selectOption('gte'); await page.locator('.sbv input').first().fill('0');
    // UI-02: the control "Evaluate per"
    await expect(page.getByRole('heading', { name: 'Evaluate per' })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Related records' })).toHaveCount(0);
    await page.getByRole('combobox', { name: 'Evaluate per', includeHidden: true }).and(page.locator('select')).selectOption('goals'); await expect(page.getByRole('heading', { name: 'Related records' })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Any of' })).toBeVisible();
    // UI-03/UI-05: a condition on the goal; the list offers the attributes and the features of a goal, the features under a Badge of their category outside the option buttons, and no customer field
    await page.getByRole('button', { name: 'Add a condition' }).first().click();
    const r0 = page.locator('[data-scope-row="scope"]').first(); await r0.locator('.sbfb').click(); const fp = r0.locator('.sbfp'); await expect(fp).toBeVisible();
    await expect(fp.locator('.sbml').first()).toContainText('Attributes'); await expect(fp.locator('li[role="presentation"] .bdg').first()).toBeVisible(); expect(await fp.locator('.sbfo .bdg').count()).toBe(0);
    await expect(fp.locator('.sbfo').filter({ hasText: 'Days behind schedule' })).toHaveCount(1); await expect(fp.locator('.sbfo').filter({ hasText: /^AUM/ })).toHaveCount(0); await expect(fp.locator('.sbfo').filter({ hasText: 'Cash balance' })).toHaveCount(0);
    await fp.locator('.sbfo').filter({ hasText: 'Days behind schedule' }).click(); await r0.locator('.sbo select').selectOption('gte'); await r0.locator('.sbv input').first().fill('60');
    // the relation block: the goal's product holdings that mature in 30 days
    await page.getByRole('button', { name: 'Add a relation block' }).click(); const b0 = page.locator('[data-block]').first(); await expect(b0.getByRole('combobox', { name: 'Relation', includeHidden: true }).and(page.locator('select'))).toHaveValue('holdings');
    const br = b0.locator('[data-scope-row]').first(); await pick(br, 'Days to maturity'); await br.locator('.sbo select').selectOption('lte'); await br.locator('.sbv input').first().fill('30');
    // UI-04: the group "Any of": the instance is active, OR a customer condition
    await page.getByRole('button', { name: 'Add a branch' }).click(); await page.getByRole('button', { name: 'Add a branch' }).click();
    const br1 = page.locator('[data-branch]').nth(0), br2 = page.locator('[data-branch]').nth(1);
    await br1.getByRole('combobox', { name: 'Level of the branch', includeHidden: true }).and(page.locator('select')).selectOption('scope'); const a1 = br1.locator('[data-scope-row]').first(); await pick(a1, /^Goal status/); await a1.locator('.sbv select').selectOption('active');
    const a2 = br2.locator('[data-scope-row]').first(); await pick(a2, /^AUM/); await a2.locator('.sbo select').selectOption('gte'); await a2.locator('.sbv input').first().fill('0');
    await noOverflow(page);
    // UI-07: the result drawer: the summary line, one row per instance, the evidence
    await page.getByRole('button', { name: 'View result' }).click(); const dr = page.locator('aside.drawer'); await expect(dr).toBeVisible({ timeout: 20000 });
    await expect(dr.getByTestId('sr-ent-sum')).toContainText(/Instances: \d+ evaluated · \d+ matched · \d+ not matched · \d+ cannot be evaluated/);
    await expect(dr.locator('tr[data-srx]').first()).toContainText(/Goal GL.\d{4}/); await dr.locator('tr[data-srx]').first().getByRole('button', { name: 'More information' }).click(); const ev = page.locator('#srresinfo [data-ent-ev]').first(); await expect(ev).toBeVisible(); await expect(ev).toContainText('Triggering entity'); await expect(ev).toContainText('Days behind schedule'); await expect(ev).toContainText('Branches that held');
    await noOverflow(page); await page.keyboard.press('Escape'); await expect(page.locator('aside.drawer')).toHaveCount(0);
    // the draft is saved, not published
    await page.getByRole('button', { name: 'Save draft' }).click(); await toast(page, /saved/i);
    const st = await page.evaluate(() => ({ rules: JSON.parse(localStorage.getItem('kora.react.srules') || '[]'), schema: localStorage.getItem('kora.react.srschema') }));
    const r = st.rules.find((x: { name: string }) => x.name === 'Entity rule'); expect(r).toBeTruthy(); expect(r.status).toBe('draft'); expect(st.schema).toBe('6');   // on purpose, RL-04 (2026-10-30): 5 -> 6
    expect(r.scope.kind).toBe('goals'); expect(r.relationBlocks[0].rel).toBe('holdings'); expect(r.anyOf.length).toBe(2); expect(r.anyOf.map((a: { lv: string }) => a.lv)).toEqual(['scope', 'customer']);
    expect(errors.get(page)).toEqual([]);
  });
}

test('[UI-03] [UI-04] rm 390 light: the refusals are shown under the controls with their messages (an empty block, a single branch)', async ({ context }) => {
  const page = await newPage(context, 'rm', M, 'light', PACK); await conditions(page);
  await page.getByRole('combobox', { name: 'Evaluate per', includeHidden: true }).and(page.locator('select')).selectOption('policies'); await page.getByRole('button', { name: 'Add a relation block' }).click(); await page.getByRole('button', { name: 'Add a branch' }).click();
  await page.locator('[data-block] [data-scope-row]').first().getByRole('button', { name: /Remove condition 1/ }).click();   // the block is left with no condition
  await page.locator('#srd-name').count(); await page.locator('#srstp button').nth(0).click(); await page.locator('#srd-name').fill('Bad entity rule'); await page.locator('#srd-obj').fill('x'); await page.getByRole('button', { name: 'Save draft' }).click();
  await page.locator('#srstp button').nth(1).click();
  await expect(page.getByText('A relation block needs at least one condition.').first()).toBeVisible({ timeout: 10000 }); await expect(page.getByText('The OR across the levels needs 2 to 4 branches.').first()).toBeVisible();
  await noOverflow(page); expect(errors.get(page)).toEqual([]);
});

test('[UI-02] adm 1440 dark: changing the kind clears the conditions, the relation blocks and the branches that depended on the old one; "Customer" makes it a customer rule again', async ({ context }) => {
  const page = await newPage(context, 'adm', D, 'dark', PACK); await conditions(page); const per = page.getByRole('combobox', { name: 'Evaluate per', includeHidden: true }).and(page.locator('select'));
  await per.selectOption('goals'); await page.getByRole('button', { name: 'Add a relation block' }).click(); await page.getByRole('button', { name: 'Add a branch' }).click(); await expect(page.locator('[data-block]')).toHaveCount(1); await expect(page.locator('[data-branch]')).toHaveCount(1);
  await per.selectOption('portfolios'); await expect(page.locator('[data-block]')).toHaveCount(0); await expect(page.locator('[data-branch] [data-scope-row="any:x"]')).toHaveCount(0);
  await per.selectOption(''); await expect(page.getByRole('heading', { name: 'Related records' })).toHaveCount(0); await expect(page.getByRole('heading', { name: 'Any of' })).toHaveCount(0);
  expect(errors.get(page)).toEqual([]);
});

for (const [vp, theme] of [[D, 'light'], [M, 'dark']] as const) {
  test(`[UI-09] adm ${vp.width} ${theme}: Data & Integration shows the insurance system only with the pack on, with the controls of the other sources; a disconnected source is stored beside the five`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme, PACK); await page.goto('/#/integration/sources'); const row = page.locator('[data-int-src="Insurance System"]'); await expect(row).toBeVisible({ timeout: 20000 });
    await expect(page.locator('[data-int-src]')).toHaveCount(6); await expect(row).toContainText('Insurance system'); await expect(row).toContainText('Fresh');
    await page.getByTestId('di-fail-Insurance System').click(); await expect(row).toContainText('Disconnected'); await expect(row).toContainText('Missing');
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('kora.react.integration') || '{}')); expect(st.v).toBe(1); expect(st.src['Insurance System'].conn).toBe('disconnected'); expect(Object.keys(st.src).length).toBe(6);
    await page.getByTestId('di-restore-Insurance System').click(); await expect(row).toContainText('Connected'); await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}

test('[UI-09] [UI-07] adm 1440 light: a rule on policies cannot be evaluated while the insurance system is disconnected, with the source named', async ({ context }) => {
  const down = { v: 1, src: Object.fromEntries(['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master'].map((n) => [n, { conn: 'connected', last: '2026-10-02', thr: 2 }]).concat([['Insurance System', { conn: 'disconnected', last: '2026-10-02', thr: 2 }]])) };
  const page = await newPage(context, 'adm', D, 'light', { ...PACK, 'kora.react.integration': down }); await page.goto('/#/rules/new'); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 });
  await page.locator('#srd-name').fill('Policy rule'); await page.locator('#srd-obj').fill('x'); await page.locator('#srstp button').nth(1).click(); await expect(page.locator('.sbfb').first()).toBeVisible();
  const first = page.locator('.sbn[data-nid]').first(); await first.locator('.sbfb').click(); await page.locator('#sbfp-q').fill('assets'); await page.locator('.sbfo').first().click(); await page.locator('.sbo select').first().selectOption('gte'); await page.locator('.sbv input').first().fill('0');
  await page.getByRole('combobox', { name: 'Evaluate per', includeHidden: true }).and(page.locator('select')).selectOption('policies'); await page.getByRole('button', { name: 'Add a condition' }).first().click();
  const r0 = page.locator('[data-scope-row="scope"]').first(); await pick(r0, /^Policy status/); await r0.locator('.sbv select').selectOption('active');
  await page.getByRole('button', { name: 'View result' }).click(); const dr = page.locator('aside.drawer'); await expect(dr).toBeVisible({ timeout: 20000 });
  await expect(dr).toContainText('Insurance System'); await dr.getByRole('tab', { name: /Not evaluated/ }).click(); await expect(dr.locator('tr[data-srx]').first()).toBeVisible(); expect(errors.get(page)).toEqual([]);
});

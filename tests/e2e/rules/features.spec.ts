// Rule guards (browser): derived features, the negation of a group (NOT) and the comparison of a field with a field (FT-03, FT-04, FT-05, FT-07; the domain rules FT-01, FT-02, FT-06, FT-08 and FT-09 are in
// tests/unit/rules/features.rules.test.ts; owner decision 2026-10-29, P6b). Administrator and RM, at 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', adm: 'Fikri Ramadhan' };
const errors = new WeakMap<Page, string[]>();
const PACK = { 'kora.react.integration.entities': { v: 1, on: true } };
const SOURCES = ['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master'];
const down = (name: string) => ({ v: 1, src: Object.fromEntries(SOURCES.map((n) => [n, { conn: n === name ? 'disconnected' : 'connected', last: '2026-10-02', thr: 2 }])) });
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
/** The conditions step of an existing rule. */
async function conditions(page: Page, id = 'SRL-001') {
  await page.goto('/#/rules/' + id + '/edit'); await expect(page.locator('#srstp')).toBeVisible({ timeout: 20000 });
  await page.locator('#srstp button').nth(1).click(); await expect(page.locator('.sbfb').first()).toBeVisible({ timeout: 20000 });
}

for (const [role, vp, theme] of [['adm', D, 'light'], ['rm', M, 'dark']] as const) {
  test(`[FT-03] [FT-04] [FT-05] ${role} ${vp.width} ${theme}: with the entity pack off the field list, the group and the condition rows are what they were (no Derived group, no NOT, no Value / Field switch)`, async ({ context }) => {
    const page = await newPage(context, role, vp, theme); await conditions(page);
    await expect(page.locator('[data-testid^="sr-not-"]')).toHaveCount(0); await expect(page.locator('.sgc[id^="rf"]')).toHaveCount(0);
    await page.locator('.sbfb').first().click(); await expect(page.locator('.sbfp')).toBeVisible();
    await expect(page.locator('.sbfp')).not.toContainText('Derived'); await expect(page.locator('.sbfo')).toHaveCount(13); await expect(page.locator('.sbfp .bdg')).toHaveCount(0);
    await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Add group' }).first().click(); await expect(page.locator('.sbg:not(.sbroot)')).toHaveCount(1); await expect(page.locator('[data-testid^="sr-not-"]')).toHaveCount(0);   // a nested group has no NOT either
    await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
  test(`[FT-03] [FT-04] [FT-05] ${role} ${vp.width} ${theme}: with the entity pack on the field list has the group Derived with a category Badge (outside the option buttons), each group has a NOT chip and a numeric condition has the Value / Field switch`, async ({ context }) => {
    const page = await newPage(context, role, vp, theme, PACK); await conditions(page);
    await expect(page.locator('[data-testid^="sr-not-"]').first()).toBeVisible(); await expect(page.locator('.sgc[id^="rf"]').first()).toBeVisible();
    await page.locator('.sbfb').first().click(); await expect(page.locator('.sbfp')).toBeVisible();
    await expect(page.locator('.sbfp')).toContainText('Derived'); expect(await page.locator('.sbfo').count()).toBe(13 + 38);
    await expect(page.locator('.sbfp li[role="presentation"] .bdg').first()).toBeVisible(); expect(await page.locator('.sbfo .bdg').count()).toBe(0);   // a category Badge, never inside a button (BD-10)
    await page.locator('#sbfp-q').fill('lowest cash balance, 45'); await expect(page.locator('.sbfo')).toHaveCount(1); await expect(page.locator('.sbfo')).toContainText('Core Banking');
    await page.locator('#sbfp-q').fill('goal'); await expect(page.locator('.sbfo')).toHaveCount(0);   // the features of an entity are not fields (FT-09)
    await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}
test('[FT-03] 1440: a feature whose source is disconnected is not offered (Core Banking: no cash feature), the others stay', async ({ context }) => {
  const page = await newPage(context, 'adm', D, 'light', { ...PACK, 'kora.react.integration': down('Core Banking') }); await conditions(page);
  await page.locator('.sbfb').first().click(); await page.locator('#sbfp-q').fill('cash'); await expect(page.locator('.sbfo').filter({ hasText: 'Lowest cash balance' })).toHaveCount(0); await expect(page.locator('.sbfo').filter({ hasText: 'Cash balance' })).toHaveCount(0);
  await page.locator('#sbfp-q').fill('transactions in the last'); await expect(page.locator('.sbfo').first()).toBeVisible();
  expect(errors.get(page)).toEqual([]);
});

for (const [vp, theme] of [[D, 'light'], [M, 'dark']] as const) {
  test(`[FT-04] [FT-05] [FT-07] adm ${vp.width} ${theme}: a rule with a feature, a NOT group and a field-to-field condition is built in the editor, the result shows the values and "history not available", and the draft is saved (not published)`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme, PACK);
    await page.goto('/#/rules/new'); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 });
    await page.locator('#srd-name').fill('Features rule'); await page.locator('#srd-obj').fill('Check the features'); await page.locator('#srstp button').nth(1).click(); await expect(page.locator('.sbfb').first()).toBeVisible();
    // 1: the feature "lowest cash balance, 45 days" at least Rp100.000.000
    await page.locator('.sbfb').first().click(); await page.locator('#sbfp-q').fill('lowest cash balance, 45'); await page.locator('.sbfo').filter({ hasText: 'Lowest cash balance, 45 days' }).first().click();
    await page.locator('.sbo select').first().selectOption('gte'); await page.locator('.sbv input').first().fill('100000000');
    // 2: a group that is negated, with the condition "AUM > 20 x the lowest cash balance, 45 days" (a field with a field)
    await page.getByRole('button', { name: 'Add group' }).first().click();
    const not = page.locator('[data-testid^="sr-not-"]').last(); await expect(not).toHaveAttribute('aria-pressed', 'false'); await not.click(); await expect(not).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.sgc[id^="rf"]').last().getByRole('radio', { name: 'Field' }).click();
    await page.locator('select[aria-label="Field to compare with"]').selectOption('cash_balance_min_45d'); await page.locator('input[aria-label="Multiplier"]').fill('20');
    await expect(page.locator('.sbk').first()).toContainText('AUM'); await expect(page.getByText('NOT (AUM > 20 × Lowest cash balance, 45 days)')).toBeVisible();   // the logic in words says NOT and the field on the right
    await noOverflow(page);
    // the result: the three states, the history of the feature, the values of the evidence
    await page.getByRole('button', { name: 'View result' }).click(); const dr = page.locator('aside.drawer'); await expect(dr).toBeVisible();
    await expect(dr).toContainText('customers have no history that covers a feature the rule reads');
    await dr.getByRole('tab', { name: /Not evaluated/ }).click(); await expect(dr.locator('tr[data-srx]').first()).toBeVisible(); await expect(dr.locator('tr[data-srx] .bdg').filter({ hasText: 'History not available' }).first()).toBeVisible();
    await dr.locator('tr[data-srx]').first().getByRole('button', { name: 'More information' }).click(); await expect(page.locator('#srresinfo table')).toContainText('history of Lowest cash balance, 45 days does not cover its window');   // DT-14: the drawer of the customer, in place of the result
    await page.getByTestId('dback').click(); await expect(page.locator('#srresdrawer')).toBeVisible();
    await dr.getByRole('tab', { name: /^Matched/ }).click(); await expect(dr.locator('tr[data-srx]').first()).toBeVisible(); await dr.locator('tr[data-srx]').first().getByRole('button', { name: 'More information' }).click();
    const met = page.locator('#srresinfo table'); await expect(met).toContainText('NOT · '); await expect(met).toContainText('against'); await expect(met).toContainText('Lowest cash balance, 45 days');   // the value of both sides
    await noOverflow(page); await page.keyboard.press('Escape'); await expect(page.locator('aside.drawer')).toHaveCount(0);
    // the draft is saved, not published; the negation, the reference and the feature are in the stored rule, schema 3
    await page.getByRole('button', { name: 'Save draft' }).click(); await toast(page, /saved/i);
    const st = await page.evaluate(() => ({ rules: JSON.parse(localStorage.getItem('kora.react.srules') || '[]'), schema: localStorage.getItem('kora.react.srschema') }));
    const r = st.rules.find((x: { name: string }) => x.name === 'Features rule'); expect(r).toBeTruthy(); expect(r.status).toBe('draft'); expect(st.schema).toBe('6');   // on purpose, RL-04 (2026-10-30): 5 -> 6 (4 -> 5 by PE-14)
    expect(r.tree.kids[0]).toMatchObject({ f: 'cash_balance_min_45d', op: 'gte' }); expect(r.tree.kids[1]).toMatchObject({ not: true }); expect(r.tree.kids[1].kids[0].ref).toEqual({ f: 'cash_balance_min_45d', k: '20' });
    expect(errors.get(page)).toEqual([]);
  });
}
test('[FT-04] [FT-05] rm 390 light: an invalid reference (the same field on both sides) blocks the draft with the message of the condition; the validation says why', async ({ context }) => {
  const page = await newPage(context, 'rm', M, 'light', PACK); await page.goto('/#/rules/new'); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 });
  await page.locator('#srd-name').fill('Bad reference'); await page.locator('#srd-obj').fill('x'); await page.locator('#srstp button').nth(1).click();
  await page.locator('.sbfb').first().click(); await page.locator('#sbfp-q').fill('aum'); await page.locator('.sbfo').filter({ hasText: /^AUM/ }).first().click();
  await page.locator('.sgc[id^="rf"]').first().getByRole('radio', { name: 'Field' }).click();
  await expect(page.locator('select[aria-label="Field to compare with"]')).toBeVisible(); await expect(page.locator('select[aria-label="Field to compare with"] option[value="aum"]')).toHaveCount(0);   // the list does not offer the field itself
  await page.locator('input[aria-label="Multiplier"]').fill('0'); await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('The multiplier must be a number above 0.').first()).toBeVisible({ timeout: 10000 }); await noOverflow(page); expect(errors.get(page)).toEqual([]);
});

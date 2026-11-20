// Rule guards (browser): the roles and the proposal flow without maker-checker (RL-01, RL-02, RL-03, RL-06; owner decisions 2026-10-30 and 2026-11-19: a Branch Manager approves, an Administrator publishes). 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
type Vp = { width: number; height: number };
const D: Vp = { width: 1440, height: 900 }, M: Vp = { width: 390, height: 844 };
const errors = new WeakMap<Page, string[]>();
async function newPage(ctx: BrowserContext, role: string, vp: Vp, theme: string, raw?: string): Promise<Page> {
  const page = await ctx.newPage(), errs: string[] = []; errors.set(page, errs);
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, th, rr]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th }));
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', rr ? rr : JSON.stringify(r));
    }
  }, [role, NAME[role] ?? NAME.rm!, theme, raw ?? ''] as const);
  return page;
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const toast = (page: Page, re: RegExp) => expect(page.locator('.toast').filter({ hasText: re }).first()).toBeVisible({ timeout: 10000 });
const proposal = (page: Page) => page.getByRole('tab', { name: /^Proposal/ });

const storedRev = (page: Page, id: string) => page.evaluate((i) => (JSON.parse(localStorage.getItem('kora.react.srules') || '[]') as { id: string; ver: number; status: string; rev: null | { status: string; dec?: { reason: string; by: string; kind: string } } }[]).find((r) => r.id === i), id);

for (const [vp, theme] of [[D, 'light'], [M, 'dark']] as const) {
  test(`[RL-02] [RL-03] ${vp.width} ${theme}: the Branch Manager rejects a proposal of someone else with a reason (required); the Administrator has no decision to take`, async ({ context }) => {
    // SRL-004 has an open revision proposed by Maya Putri: the Branch Manager decides on it, Reject needs a reason
    const sup = await newPage(context, 'sup', vp, theme); await sup.goto('/#/rules/SRL-004'); await expect(sup.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
    await proposal(sup).click(); await expect(sup.locator('.odbody').getByRole('button', { name: 'Approve' })).toBeVisible(); await expect(sup.locator('.odbody').getByRole('button', { name: 'Reject' })).toBeVisible(); await expect(sup.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0);
    await sup.locator('.odbody').getByRole('button', { name: 'Reject' }).click(); await expect(sup.locator('#srv-reason')).toHaveAttribute('aria-invalid', 'true'); await expect(sup.getByText('This field is required.')).toBeVisible();
    expect((await storedRev(sup, 'SRL-004'))).toBeUndefined();   // nothing was written: the rejection without a reason changed nothing
    await sup.locator('#srv-reason').fill('The 5% drop is too sensitive for the Priority customers.'); await sup.locator('.odbody').getByRole('button', { name: 'Reject' }).click(); await toast(sup, /^Rejected/);
    const r = await storedRev(sup, 'SRL-004'); expect(r?.rev?.status).toBe('rejected'); expect(r?.rev?.dec).toMatchObject({ kind: 'rejected', by: NAME.sup, reason: 'The 5% drop is too sensitive for the Priority customers.' });
    await sup.getByRole('tab', { name: 'Activity log' }).click(); await expect(sup.getByText(/rejected/).first()).toBeVisible(); await noOverflow(sup);
    // the Administrator neither approves, rejects nor publishes a proposal
    const adm = await newPage(context, 'adm', vp, theme); await adm.goto('/#/rules/SRL-006'); await expect(adm.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
    for (const n of ['Approve', 'Reject', 'Publish']) await expect(adm.getByRole('button', { name: n })).toHaveCount(0);
    for (const p of [sup, adm]) expect(errors.get(p)).toEqual([]);
  });
  test(`[RL-02] [RL-06] ${vp.width} ${theme}: the Branch Manager approves a proposal, the Administrator publishes it; nobody decides on their own proposal`, async ({ context }) => {
    const sup = await newPage(context, 'sup', vp, theme); await sup.goto('/#/rules/SRL-006'); await expect(sup.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });   // proposed by the Branch Manager of the demo
    for (const n of ['Approve', 'Reject', 'Publish']) await expect(sup.getByRole('button', { name: n })).toHaveCount(0);
    await sup.goto('/#/rules/SRL-004'); await expect(sup.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 }); await proposal(sup).click(); await sup.locator('.odbody').getByRole('button', { name: 'Approve' }).click(); await toast(sup, /approved/i);
    expect((await storedRev(sup, 'SRL-004'))?.rev?.status).toBe('approved'); await expect(sup.getByRole('button', { name: 'Approve' })).toHaveCount(0); await noOverflow(sup);
    const adm = await newPage(context, 'adm', vp, theme); await adm.goto('/#/rules/SRL-004'); await expect(adm.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 }); await proposal(adm).click();
    await expect(adm.locator('.odbody').getByRole('button', { name: 'Publish', exact: true })).toBeVisible(); await expect(adm.getByRole('button', { name: 'Reject' })).toHaveCount(0); const ver = (await storedRev(adm, 'SRL-004'))?.ver ?? 1;
    await adm.locator('.odbody').getByRole('button', { name: 'Publish', exact: true }).click(); await toast(adm, /published/i);
    const done = await storedRev(adm, 'SRL-004'); expect(done?.rev).toBeNull(); expect(done?.ver).toBe(ver + 1); expect(done?.status).toMatch(/active|paused|scheduled/);
    for (const p of [sup, adm]) expect(errors.get(p)).toEqual([]);
  });
}

test('[RL-02] rm 390 light: a Relationship Manager proposes (Propose, never Publish) and has no Governance button or Review queue', async ({ context }) => {
  const page = await newPage(context, 'rm', M, 'light'); await page.goto('/#/rules'); await expect(page.getByRole('tab', { name: /^Library/ })).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('tab')).toHaveCount(2); await expect(page.getByRole('button', { name: /Governance/ })).toHaveCount(0);
  await page.goto('/#/rules/new'); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 }); await page.locator('#srstp button').nth(4).click();
  await expect(page.getByRole('button', { name: 'Propose' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0); await noOverflow(page); expect(errors.get(page)).toEqual([]);
});

test('[AR-05] adm 1440 light: the Administrator publishes a rule of their own from the editor (Publish, no Propose step); nobody else does', async ({ context }) => {
  const page = await newPage(context, 'adm', D, 'light'); await page.goto('/#/rules/new'); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 }); await page.locator('#srstp button').nth(4).click();
  await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Propose' })).toHaveCount(0); expect(errors.get(page)).toEqual([]);
});

for (const [vp, theme] of [[D, 'light'], [M, 'dark']] as const) {
  test(`[RL-01] ${vp.width} ${theme}: the Approver and Auditor are not roles: a stored role apr or aud is RM, the role switcher has four options`, async ({ context }) => {
    for (const raw of ['"apr"', '"aud"']) {
      const page = await newPage(context, 'rm', vp, theme, raw); await page.goto('/#/home'); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
      if (vp.width <= 640) await page.locator('nav.bn').getByRole('button', { name: 'More' }).click();
      await page.getByTestId('user').click(); await expect(page.getByRole('menuitemradio')).toHaveCount(4); await expect(page.getByTestId('role-rm')).toHaveAttribute('aria-checked', 'true');
      for (const k of ['apr', 'aud']) await expect(page.getByTestId('role-' + k)).toHaveCount(0);
      expect(JSON.parse((await page.evaluate(() => sessionStorage.getItem('kora.react.role')))!)).toBe('rm');   // an unknown stored role is read as RM and written back as rm
      await noOverflow(page); expect(errors.get(page)).toEqual([]);
    }
  });
}

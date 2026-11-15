// Rule guards (browser): the roles and the proposal flow without maker-checker (RL-01, RL-02, RL-03; owner decision 2026-10-30). 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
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
const stored = (page: Page, id: string) => page.evaluate((i) => (JSON.parse(localStorage.getItem('kora.react.srules') || '[]') as { id: string; status: string; rej?: string; dec?: { reason: string; by: string; kind: string }; ev: { act: string; note: string }[] }[]).find((r) => r.id === i), id);
const proposal = (page: Page) => page.getByRole('tab', { name: /^Proposal/ });

for (const [vp, theme] of [[D, 'light'], [M, 'dark']] as const) {
  test(`[RL-02] [RL-03] ${vp.width} ${theme}: the Administrator rejects a proposal with a reason (required), the proposer sees it and sends it again, the Administrator publishes`, async ({ context }) => {
    // Administrator: the Proposal tab of SRL-006 (proposed by the Supervisor) offers Publish and Reject; Reject needs a reason
    const adm = await newPage(context, 'adm', vp, theme); await adm.goto('/#/rules/SRL-006'); await expect(adm.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
    await expect(adm.getByRole('tab')).toHaveText([/Overview/, /Logic/, /Proposal/, /Versions/, /Activity log/]); await expect(adm.getByTestId('sr-summary-status')).toContainText('Proposed');
    await proposal(adm).click(); await expect(adm.getByRole('button', { name: 'Publish' }).last()).toBeVisible(); await expect(adm.locator('.odbody').getByRole('button', { name: 'Reject' })).toBeVisible();
    await adm.locator('.odbody').getByRole('button', { name: 'Reject' }).click(); await expect(adm.locator('#srv-reason')).toHaveAttribute('aria-invalid', 'true'); await expect(adm.getByText('This field is required.')).toBeVisible();
    expect(await stored(adm, 'SRL-006')).toBeUndefined();   // nothing was written: the rejection without a reason changed nothing
    await adm.locator('#srv-reason').fill('The threshold is too low for the Priority customers.'); await adm.locator('.odbody').getByRole('button', { name: 'Reject' }).click(); await toast(adm, /^Rejected/);
    const r = await stored(adm, 'SRL-006'); expect(r?.status).toBe('rejected'); expect(r?.dec).toMatchObject({ kind: 'rejected', reason: 'The threshold is too low for the Priority customers.' }); expect(r?.ev.at(-1)).toMatchObject({ act: 'rejected', note: 'The threshold is too low for the Priority customers.' });
    await adm.getByRole('tab', { name: 'Activity log' }).click(); await expect(adm.getByText(/rejected/).first()).toBeVisible(); await noOverflow(adm);
    // the proposer (Supervisor) sees the reason on the page, on the Proposal tab and in the editor, edits and sends it again
    const sup = await newPage(context, 'sup', vp, theme); await sup.goto('/#/rules/SRL-006'); await expect(sup.getByTestId('sr-summary-status')).toContainText('Rejected', { timeout: 20000 });
    await expect(proposal(sup)).toHaveAttribute('aria-selected', 'true');   // a proposal that needs its owner opens on the Proposal tab, which shows the reason
    await sup.getByRole('tab', { name: /^Overview/ }).click(); await expect(sup.locator('.c3m > .al')).toContainText(/Rejected by an Administrator/); await proposal(sup).click(); await expect(sup.getByTestId('sr-reject-reason')).toHaveText('The threshold is too low for the Priority customers.');
    await expect(sup.getByRole('button', { name: 'Reject' })).toHaveCount(0); await expect(sup.getByRole('button', { name: 'Publish' })).toHaveCount(0); await noOverflow(sup);
    await sup.goto('/#/rules/SRL-006/edit'); await expect(sup.locator('#srd-obj')).toBeVisible({ timeout: 20000 }); await expect(sup.locator('.sbmain .al').first()).toContainText('The threshold is too low for the Priority customers.');
    await sup.locator('#srd-obj').fill('Reach customers with a large cash inflow, risk profile above conservative, threshold raised to Rp2B.');
    await sup.locator('#srstp button').nth(4).click(); await sup.getByRole('button', { name: 'Resubmit' }).click(); await toast(sup, /Proposal sent/);
    expect((await stored(sup, 'SRL-006'))?.status).toBe('proposed'); expect((await stored(sup, 'SRL-006'))?.ev.at(-1)?.act).toBe('resubmitted');
    // the Administrator publishes it directly
    await adm.goto('/#/rules/SRL-006'); await adm.reload(); await expect(adm.getByTestId('sr-summary-status')).toContainText('Proposed', { timeout: 20000 }); await proposal(adm).click(); await adm.getByRole('button', { name: 'Publish' }).last().click();
    await toast(adm, /published/i); expect((await stored(adm, 'SRL-006'))?.status).toMatch(/active|scheduled/);
    for (const p of [adm, sup]) expect(errors.get(p)).toEqual([]);
  });
}

test('[RL-02] rm 390 light: a Relationship Manager proposes (Propose, never Publish) and has no Governance button or Review queue', async ({ context }) => {
  const page = await newPage(context, 'rm', M, 'light'); await page.goto('/#/rules'); await expect(page.getByRole('tab', { name: /^Library/ })).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('tab')).toHaveCount(2); await expect(page.getByRole('button', { name: /Governance/ })).toHaveCount(0);
  await page.goto('/#/rules/new'); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 }); await page.locator('#srstp button').nth(4).click();
  await expect(page.getByRole('button', { name: 'Propose' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Publish' })).toHaveCount(0); await noOverflow(page); expect(errors.get(page)).toEqual([]);
});

test('[RL-02] adm 1440 light: the Administrator publishes their own rule directly (Publish, no Propose step)', async ({ context }) => {
  const page = await newPage(context, 'adm', D, 'light'); await page.goto('/#/rules/new'); await expect(page.locator('#srd-name')).toBeVisible({ timeout: 20000 }); await page.locator('#srstp button').nth(4).click();
  await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Propose' })).toHaveCount(0); expect(errors.get(page)).toEqual([]);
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

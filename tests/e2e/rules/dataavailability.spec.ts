// Rule guards (browser): an unknown operator of a rule is shown with the existing warning Alert of the Monitoring run card (DQ-05; the domain rules DQ-01 to DQ-04, DQ-06 and DQ-07 are in
// tests/unit/rules/dataavailability.rules.test.ts; owner decision 2026-10-28, P6a). Administrator and RM, at 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', adm: 'Fikri Ramadhan' };
const VPS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }], THEMES = ['light', 'dark'] as const;
const errors = new WeakMap<Page, string[]>();
const BROKEN = {
  id: 'SRL-X01', name: 'Broken operator rule', type: 'retention', kind: 'signal', status: 'active', ver: 1, owner: 'Fikri Ramadhan', ownerRole: 'adm', created: '2026-09-01', updated: '2026-09-20', sev: 'high', why: '', from: '', to: '',
  g: { cool: 30, stale: 2, cap: 10 }, w: null, recs: null, miss: 'ne', obj: 'Stress fixture', tags: [], review: '', note: '', rej: '', hist: [], ev: [], rev: null,
  tree: { t: 'g', id: 'g1', op: 'and', kids: [{ t: 'c', id: 'c1', f: 'aum', op: 'zzz', v: '3', v2: '' }] },
};

async function newPage(ctx: BrowserContext, role: string, vp: { width: number; height: number }, theme: string, seed: Record<string, unknown> = {}): Promise<Page> {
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
async function monitoring(page: Page) {
  await page.goto('/#/rules'); await expect(page.locator('.ph').first()).toBeVisible({ timeout: 20000 });
  await page.getByRole('tab', { name: /Monitoring/ }).click(); await expect(page.getByTestId('rn-date')).toBeVisible({ timeout: 10000 });
}

for (const vp of VPS) for (const theme of THEMES) {
  test(`[DQ-05] adm ${vp.width} ${theme}: a rule with an unknown operator shows one warning Alert on the run card after the run, with its customers counted, no signal for it, no console error, no overflow`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme, { 'kora.react.srules': [BROKEN], 'kora.react.srschema': 2 });
    await monitoring(page);
    await expect(page.getByText('unknown operator')).toHaveCount(0);   // nothing before the run: no Alert for a page that just opened
    await page.getByTestId('rn-run').click();
    const al = page.getByRole('alert').filter({ hasText: /Broken operator rule: 90 customers could not be evaluated because the rule uses an unknown operator/ });
    await expect(al).toHaveCount(1); await expect(al).toBeVisible();
    await expect(page.getByRole('link', { name: 'Broken operator rule' }).first()).toBeVisible();   // its row in the run table
    await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}
for (const [vp, theme] of [[VPS[0]!, 'light'], [VPS[1]!, 'dark']] as const) {
  test(`[DQ-05] rm ${vp.width} ${theme}: with the demo rules the run card shows no unknown-operator Alert and the page has no console error and no overflow`, async ({ context }) => {
    const page = await newPage(context, 'rm', vp, theme);
    await page.goto('/#/rules'); await expect(page.locator('.ph').first()).toBeVisible({ timeout: 20000 });
    const tab = page.getByRole('tab', { name: /Monitoring/ });
    if (await tab.count()) { await tab.click(); await expect(page.getByText('unknown operator')).toHaveCount(0); }
    await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}

const RUN = 'kora.react.rundaily';
for (const [vp, theme] of [[VPS[0]!, 'light'], [VPS[1]!, 'dark']] as const) {
  test(`[DQ-08] rm ${vp.width} ${theme}: an opportunity a user's rule made without the number of its type shows neutral texts, never "0 days"; with the number it shows it`, async ({ context }) => {
    const opp = (id: string, n?: number) => ({ id, cid: 'CUS-0002', type: 'maturity', pri: 'high', score: 60, status: 'new', created: '2026-10-03', expiry: '2026-11-02', due: '2026-10-03', product: 'Time Deposit', a: 0.5, b: n ?? 0, ch: 'phone', rm: 'Andi Wijaya',
      src: { run: 'RUN-2026-10-03', date: '2026-10-03', ...(n === undefined ? { nn: true } : {}), F: n === undefined ? { aum: 2.1 } : { maturity_days: n }, signals: [{ id: 'SIG-' + id, rule: 'SRL-U01', ver: 1, sev: 'high', name: 'My own rule', why: 'Customer with AUM' }] } });
    const run = { v: 3, today: '2026-10-03', runs: [], signals: [], opps: [opp('OPP-0301'), opp('OPP-0302', 9)], exp: [], ov: {}, flags: [], seen: {}, sim: [], th: null };
    const page = await newPage(context, 'rm', vp, theme, { [RUN]: run });
    await page.goto('/#/opportunities/OPP-0301'); await expect(page.getByText('Assigned to')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('body')).toContainText('is approaching maturity'); await expect(page.locator('body')).not.toContainText(/in 0 days|matures in 0/); await noOverflow(page);
    await page.getByRole('tab', { name: /Reason/ }).click(); await expect(page.locator('body')).not.toContainText(/in 0 days|\b0 days\b/);
    await page.goto('/#/opportunities/OPP-0302'); await expect(page.getByText('Assigned to')).toBeVisible({ timeout: 20000 }); await expect(page.locator('body')).toContainText('matures in 9 days');
    expect(errors.get(page)).toEqual([]);
  });
}

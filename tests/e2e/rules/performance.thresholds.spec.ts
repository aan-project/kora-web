// Rule guards (browser): the thresholds of the performance of the rules (PM-15, PM-16, PM-18, PM-20, PM-22; the domain rules are in tests/unit/rules/performance.thresholds.test.ts; owner decision 2026-10-27, P2b).
// Administrator, RM, Supervisor and Marketing, at 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openQa } from '../helpers/shell';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
const VPS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }], THEMES = ['light', 'dark'] as const;
const errors = new WeakMap<Page, string[]>();

async function newPage(ctx: BrowserContext, role: string, vp = VPS[0]!, theme: string = 'light'): Promise<Page> {
  const page = await ctx.newPage(), errs: string[] = []; errors.set(page, errs);
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, th]) => {
    localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th }));
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r));
  }, [role, NAME[role]!, theme]);
  return page;
}
async function monitoring(page: Page) {
  await page.goto('/#/rules'); await expect(page.locator('.ph').first()).toBeVisible({ timeout: 20000 });
  await page.getByRole('tab', { name: /Monitoring/ }).click(); await expect(page.getByRole('heading', { name: 'Performance (from outcomes)' })).toBeVisible({ timeout: 10000 });
}
const toast = (page: Page, re: RegExp) => expect(page.locator('.toast').filter({ hasText: re }).first()).toBeVisible({ timeout: 10000 });
const stored = (page: Page) => page.evaluate(() => window.localStorage.getItem('kora.react.rundaily'));
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const row = (page: Page) => page.getByTestId('pf-row-SRL-002-1');
/** the flagged state of 1.97: SRL-002, 9 opportunities of 14 days, engaged 1 (11%), converted 0 (0%), dismissed 3 (33%) */
async function flagged(page: Page) {
  await page.getByTestId('rn-run').click(); await toast(page, /on hold/); await page.getByTestId('rn-conf-SRL-002').click(); await toast(page, /Confirmed: 9 new opportunities/);
  for (let i = 0; i < 14; i++) await page.getByTestId('rn-adv').click();
  await expect(page.getByTestId('rn-date')).toHaveText('17 Oct 2026');
  await page.getByTestId('pf-sim').click(); await toast(page, /Demo outcomes made for 9 opportunities/); await expect(row(page)).toContainText('Needs review');
}
async function qa(page: Page, id: string) {
  await openQa(page); await page.getByTestId('sc-on-' + id).click(); await page.locator('#qadrawer').getByTestId('dclose').click(); await expect(page.locator('#qadrawer')).toHaveCount(0);
}
const drawer = (page: Page) => page.locator('#pfthresholds');
const field = (page: Page, k: string) => page.locator('#pt-' + k);
const open = async (page: Page) => { await page.getByTestId('pf-th').click(); await expect(drawer(page)).toBeVisible(); };
const apply = (page: Page) => page.getByTestId('pt-apply');
const DEFAULTS: Record<string, string> = { minSample: '5', matureDays: '14', windowDays: '30', engagedPct: '20', convertedPct: '5', dismissedPct: '50' };

for (const vp of VPS) for (const theme of THEMES) {
  test(`[PM-16] [PM-15] adm ${vp.width} ${theme}: the button and the drawer; the defaults; each field shows its own error; Apply stays off until the values are valid and different; Reset to defaults; nothing clipped`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme); await monitoring(page); await expect(page.getByTestId('pf-th')).toBeVisible(); await expect(page.getByTestId('pf-th-note')).toHaveCount(0); await open(page);
    for (const [k, v] of Object.entries(DEFAULTS)) await expect(field(page, k)).toHaveValue(v);                              // the defaults of PERF_CFG
    await expect(apply(page)).toBeDisabled(); await expect(page.getByTestId('pt-preview')).toContainText('No rule version changes its flag.'); await noOverflow(page);
    await field(page, 'minSample').fill('5.5'); await expect(page.getByText('Enter a whole number.')).toBeVisible(); await expect(apply(page)).toBeDisabled();
    await field(page, 'minSample').fill('0'); await expect(page.getByText('Enter a whole number from 1 to 100.')).toBeVisible();
    await field(page, 'minSample').fill('101'); await expect(page.getByText('Enter a whole number from 1 to 100.')).toBeVisible(); await field(page, 'minSample').fill('8');
    await field(page, 'matureDays').fill('91'); await expect(page.getByText('Enter a whole number from 0 to 90.')).toBeVisible(); await field(page, 'matureDays').fill('14');
    await field(page, 'windowDays').fill('6'); await expect(page.getByText('Enter a whole number from 7 to 180.')).toBeVisible(); await field(page, 'windowDays').fill('181'); await expect(page.getByText('Enter a whole number from 7 to 180.')).toBeVisible();
    await field(page, 'windowDays').fill('10'); await expect(page.getByText('The window must be at least the minimum age.')).toBeVisible(); await expect(apply(page)).toBeDisabled(); await field(page, 'windowDays').fill('30');
    await field(page, 'engagedPct').fill('101'); await expect(page.getByText('Enter a whole number from 0 to 100.')).toBeVisible(); await field(page, 'engagedPct').fill('20');
    await expect(apply(page)).toBeEnabled(); await noOverflow(page);                                                         // minSample 8 is valid and different
    await page.getByTestId('pt-reset').click(); for (const [k, v] of Object.entries(DEFAULTS)) await expect(field(page, k)).toHaveValue(v); await expect(apply(page)).toBeDisabled();
    await page.getByRole('button', { name: 'Cancel' }).click(); await expect(drawer(page)).toHaveCount(0); expect(await stored(page)).toBeNull();   // nothing was written
    expect(errors.get(page)).toEqual([]);
  });
}

for (const role of ['rm', 'sup', 'mkt'] as const) {
  test(`[PM-16] ${role}: no button, the thresholds in force as a small note that follows a change`, async ({ context }) => {
    const adm = await newPage(context, 'adm'); await monitoring(adm); await open(adm); await field(adm, 'minSample').fill('6'); await field(adm, 'dismissedPct').fill('40'); await apply(adm).click(); await toast(adm, /Performance thresholds applied/);
    const page = await newPage(context, role); await monitoring(page);
    await expect(page.getByTestId('pf-th')).toHaveCount(0); await expect(page.getByTestId('pf-th-note')).toHaveText('Thresholds in force: sample 6, minimum age 14 days, window 30 days; engaged at least 20%, converted at least 5%, dismissed at most 40%.');
    await expect(page.getByText(/judged on its opportunities at least 14 days old and needs 6 of them/)).toBeVisible();
    for (const p of [adm, page]) expect(errors.get(p)).toEqual([]);
  });
}

test('[PM-18] [PM-20] Apply recomputes the flags: the preview says what changes, the flag clears, the audit log and the Activity log of the rule record it, a reload keeps it, Reset to defaults flags it again', async ({ context }) => {
  const page = await newPage(context, 'adm'); await monitoring(page); await flagged(page); const before = await stored(page);
  await open(page); await field(page, 'engagedPct').fill('5'); await field(page, 'convertedPct').fill('0');                      // engaged 11% and converted 0% now pass
  await expect(page.getByTestId('pt-preview')).toContainText('0 newly flagged, 1 flag(s) would clear.'); await expect(page.getByTestId('pt-preview')).toContainText('Would clear: No transaction for 30 days v1');
  expect(await stored(page)).toBe(before);                                                                                       // the preview wrote nothing
  await apply(page).click(); await toast(page, /Performance thresholds applied/); await expect(drawer(page)).toHaveCount(0);
  await expect(row(page)).toContainText('Healthy'); await expect(page.getByText(/Needs review: /)).toHaveCount(0);
  const st = JSON.parse((await stored(page))!); expect(st.th).toEqual({ minSample: 5, matureDays: 14, windowDays: 30, engagedPct: 5, convertedPct: 0, dismissedPct: 50 });
  await page.getByRole('tab', { name: /Library/ }).click(); await expect(page.getByTestId('pf-flag-SRL-002')).toHaveCount(0);
  await page.goto('/#/rules/SRL-002'); await page.getByRole('tab', { name: 'Activity log' }).click(); await expect(page.getByText(/flag cleared after the performance thresholds changed/)).toHaveCount(1);
  await page.goto('/#/audit'); await expect(page.getByText('Changed the performance thresholds of the signal rules').first()).toBeVisible({ timeout: 15000 });
  await page.goto('/#/rules'); await page.reload(); await page.getByRole('tab', { name: /Monitoring/ }).click(); await expect(row(page)).toContainText('Healthy');   // a reload keeps the values
  await open(page); await expect(field(page, 'engagedPct')).toHaveValue('5'); await page.getByTestId('pt-reset').click(); await expect(page.getByTestId('pt-preview')).toContainText('1 newly flagged, 0 flag(s) would clear.'); await apply(page).click();
  await toast(page, /Performance thresholds applied/); await expect(row(page)).toContainText('Needs review'); expect(JSON.parse((await stored(page))!).th).toBeNull();
  await page.goto('/#/rules/SRL-002'); await page.getByRole('tab', { name: 'Activity log' }).click(); await expect(page.getByText(/was flagged after the performance thresholds changed/)).toHaveCount(1); await expect(page.getByText(/was flagged: needs review/)).toHaveCount(1);   // one generic and one for the change
  expect(errors.get(page)).toEqual([]);
});

test('[PM-18] an Ignore is evaluated again with the new thresholds: it stays while the failing criteria did not grow and is lost when a new one fails', async ({ context }) => {
  const page = await newPage(context, 'adm'); await monitoring(page); await flagged(page);
  await page.getByTestId('pf-ignore-SRL-002-1').click(); await page.locator('#pf-note').fill('Known dip.'); await page.getByTestId('pf-ignore-go').click(); await toast(page, /Flag ignored/); await expect(row(page)).toContainText('Flag ignored');
  await open(page); await field(page, 'engagedPct').fill('15'); await expect(page.getByTestId('pt-preview')).toContainText('No rule version changes its flag.'); await apply(page).click(); await toast(page, /Performance thresholds applied/);
  await expect(row(page)).toContainText('Flag ignored');                                                                          // the same criteria fail (engaged 11% is below 15%, converted 0%): the Ignore stays
  await open(page); await field(page, 'dismissedPct').fill('30'); await expect(page.getByTestId('pt-preview')).toContainText('1 newly flagged'); await apply(page).click(); await toast(page, /Performance thresholds applied/);
  await expect(row(page)).toContainText('Needs review');                                                                          // dismissed 33% is above 30%: a new criterion fails
  await page.goto('/#/rules/SRL-002'); await page.getByRole('tab', { name: 'Activity log' }).click(); await expect(page.getByText(/was flagged after the performance thresholds changed/)).toHaveCount(1); await expect(page.getByText(/ignored the flag/)).toHaveCount(1);
  expect(errors.get(page)).toEqual([]);
});

const SCEN = ['pt-save', 'pt-invalid', 'pt-conflict'] as const;
for (const id of SCEN) {
  test(`[PM-22] scenario ${id}: the effect shows and the state stays valid`, async ({ context }) => {
    const page = await newPage(context, 'adm'); await monitoring(page); await flagged(page);
    if (id === 'pt-invalid') { await open(page); await field(page, 'minSample').fill('6'); await apply(page).click(); await toast(page, /Performance thresholds applied/); expect(JSON.parse((await stored(page))!).th).not.toBeNull(); }
    const before = await stored(page); await qa(page, id);
    if (id === 'pt-invalid') {
      await toast(page, /The saved thresholds were not valid\. The defaults apply\./); expect(JSON.parse((await stored(page))!).th).toBeNull(); await open(page); await expect(field(page, 'minSample')).toHaveValue('5');
    } else if (id === 'pt-save') {
      await open(page); await field(page, 'engagedPct').fill('5'); await field(page, 'convertedPct').fill('0'); await apply(page).click(); await toast(page, /The thresholds could not be saved\. Nothing changed\./);
      expect(await stored(page)).toBe(before); await expect(drawer(page)).toBeVisible(); await page.getByRole('button', { name: 'Cancel' }).click(); await expect(row(page)).toContainText('Needs review');
      await page.goto('/#/audit'); await expect(page.getByText('Changed the performance thresholds of the signal rules')).toHaveCount(0);   // no audit entry for a change that did not happen
    } else {
      await open(page); await field(page, 'minSample').fill('7'); await apply(page).click(); await expect(page.getByText('The thresholds or the Ignore decisions changed while you were editing.')).toBeVisible();
      expect(await stored(page)).toBe(before); await page.getByTestId('pt-refresh').click(); await expect(page.getByText('The thresholds or the Ignore decisions changed while you were editing.')).toHaveCount(0); await expect(field(page, 'minSample')).toHaveValue('5');
    }
    await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}

test('[PM-22] the QA panel lists the thirteen scenarios of the Monitoring tab', async ({ context }) => {
  const page = await newPage(context, 'adm'); await monitoring(page); await openQa(page);
  for (const id of [...SCEN, 'pf-nodata', 'pf-sample', 'pf-corrupt', 'pf-noperm', 'pf-conflict', 'rn-fail', 'rn-stale', 'rn-flood', 'rn-dup', 'rn-deny']) await expect(page.getByTestId('sc-' + id)).toBeVisible();
});

test('[PM-20] an Ignore is refused after the thresholds changed in the same session (the signature of the metrics contains them)', async ({ context }) => {
  const page = await newPage(context, 'adm'); await monitoring(page); await flagged(page);
  await page.getByTestId('pf-ignore-SRL-002-1').click(); await expect(page.locator('#pfignore')).toBeVisible(); await page.locator('#pf-note').fill('x');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await open(page); await field(page, 'minSample').fill('6'); await apply(page).click(); await toast(page, /Performance thresholds applied/); await expect(row(page)).toContainText('Needs review');
  await page.getByTestId('pf-ignore-SRL-002-1').click(); await page.locator('#pf-note').fill('after the change'); await page.getByTestId('pf-ignore-go').click(); await toast(page, /Flag ignored/);   // a fresh drawer reads the new metrics
  expect(JSON.parse((await stored(page))!).flags).toHaveLength(1); expect(errors.get(page)).toEqual([]);
});

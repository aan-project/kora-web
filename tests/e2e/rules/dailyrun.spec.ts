// Rule guards (browser): the daily run, Rules to Opportunity (RN-14; the domain rules RN-01 to RN-13 are in tests/unit/rules/dailyrun.rules.test.ts; owner decision 2026-10-27).
// Administrator, RM and Supervisor, at 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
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
  await page.getByRole('tab', { name: /Monitoring/ }).click(); await expect(page.getByRole('heading', { name: 'Daily run' })).toBeVisible({ timeout: 10000 });
}
const toast = (page: Page, re: RegExp) => expect(page.locator('.toast').filter({ hasText: re }).first()).toBeVisible({ timeout: 10000 });
const stored = (page: Page) => page.evaluate(() => window.localStorage.getItem('kora.react.rundaily'));
const kpi = (page: Page, label: string) => page.locator('.kpis.k5 .kpi', { has: page.getByText(label, { exact: true }) }).locator('.n');
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
async function runAndConfirm(page: Page) {
  await page.getByTestId('rn-run').click(); await toast(page, /on hold/); await expect(page.getByTestId('rn-conf-SRL-002')).toBeVisible();
  await page.getByTestId('rn-conf-SRL-002').click(); await toast(page, /Confirmed: 9 new opportunities/);
}
async function qa(page: Page, id: string) {
  await openQa(page); await page.getByTestId('sc-on-' + id).click(); await page.locator('#qadrawer').getByTestId('dclose').click(); await expect(page.locator('#qadrawer')).toHaveCount(0);
}

for (const vp of VPS) for (const theme of THEMES) {
  test(`[RN-14] adm ${vp.width} ${theme}: the Daily run card, Run holds the flooded rule, Confirm makes the opportunities; the card, the numbers and the page fit`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme); await monitoring(page);
    await expect(page.getByTestId('rn-date')).toHaveText('03 Oct 2026'); await expect(page.getByText('Not run on this date')).toBeVisible(); await expect(page.getByText('No run yet')).toBeVisible();
    for (const id of ['rn-run', 'rn-adv', 'rn-reset']) await expect(page.getByTestId(id)).toBeVisible();
    expect(await stored(page)).toBeNull();                                                             // nothing is written before the first run
    await expect(page.getByText(/Run today \(Monitoring tab\) runs the live rules on the demo customers and creates real Signals and Opportunities in this app\. View result is only a simulated preview and creates nothing\./)).toBeVisible();   // RN-15
    await expect(page.getByText(/do not create opportunities/)).toHaveCount(0);
    await page.getByTestId('rn-run').click(); await toast(page, /1 rule on hold/);
    await expect(page.getByText(/is on hold: it matched 12 of 90 customers \(13%\)/)).toBeVisible(); await expect(page.getByText('Waiting for confirmation').first()).toBeVisible();
    await expect(kpi(page, 'Opportunities')).toHaveText('0'); await noOverflow(page);
    await page.getByTestId('rn-conf-SRL-002').click(); await toast(page, /Confirmed: 9 new opportunities/);
    await expect(kpi(page, 'Opportunities')).toHaveText('9'); await expect(page.getByText('Run done')).toBeVisible(); await expect(page.getByTestId('rn-conf-SRL-002')).toHaveCount(0);
    expect(JSON.parse((await stored(page))!)).toMatchObject({ v: 3, today: '2026-10-03' }); await noOverflow(page);
    expect(errors.get(page)).toEqual([]);
  });
}

for (const role of ['rm', 'sup', 'mkt'] as const) {
  test(`[RN-14] ${role}: sees the card and the last run but no Run, Advance or Reset button`, async ({ context }) => {
    const page = await newPage(context, role); await monitoring(page);
    await expect(page.getByText('Only an Administrator can run, move the date or reset.')).toBeVisible();
    for (const id of ['rn-run', 'rn-adv', 'rn-reset']) await expect(page.getByTestId(id)).toHaveCount(0);
    expect(errors.get(page)).toEqual([]);
  });
}

test('[RN-14] the opportunities a run made reach the RM of the customer: Home and the detail with "Created by rule", the rule link and the owner; the other roles keep their own scope', async ({ context }) => {
  const rm = await newPage(context, 'rm'); await rm.goto('/#/home'); await expect(rm.locator('.kpis .kpi').first()).toBeVisible({ timeout: 20000 });
  const before = Number(await rm.locator('.kpis .kpi .n').first().innerText());
  const adm = await newPage(context, 'adm'); await monitoring(adm); await runAndConfirm(adm);
  await rm.reload(); await expect(rm.locator('.kpis .kpi').first()).toBeVisible({ timeout: 20000 });
  expect(Number(await rm.locator('.kpis .kpi .n').first().innerText())).toBe(before + 3);               // Andi Wijaya is the RM of three of the nine customers
  await rm.goto('/#/opportunities/OPP-0091'); await expect(rm.getByText('Assigned to')).toBeVisible({ timeout: 20000 });
  await expect(rm.locator('.odbody, main').first()).toContainText('Andi Wijaya');
  await rm.getByRole('tab', { name: /Reason/ }).click();
  await expect(rm.getByRole('heading', { name: 'Created by rule' })).toBeVisible();
  const sig = rm.getByTestId('rn-sig-SRL-002'); await expect(sig).toContainText('No transaction for 30 days'); await expect(sig).toContainText('v1'); await expect(sig).toContainText(/No transaction for 63 days/);
  await expect(sig.getByRole('link', { name: 'No transaction for 30 days' })).toHaveAttribute('href', '#/rules/SRL-002');
  await expect(rm.getByText('RUN-2026-10-03')).toBeVisible();
  await rm.getByRole('link', { name: 'View rule' }).click(); await expect(rm.locator('.ph h1, .ph').first()).toContainText('Signal rule');
  const seed = await newPage(context, 'rm'); await seed.goto('/#/opportunities/OPP-0002'); await seed.getByRole('tab', { name: /Reason/ }).click();
  await expect(seed.getByRole('heading', { name: 'Why this opportunity?' })).toBeVisible(); await expect(seed.getByRole('heading', { name: 'Created by rule' })).toHaveCount(0);   // a seed opportunity has no source
  await expect(rm.locator('body')).not.toContainText('undefined');
  for (const p of [rm, adm, seed]) expect(errors.get(p)).toEqual([]);
});

test('[RN-14] a second run of the same date creates nothing; Advance moves the date for the whole app and keeps it after a reload; Reset puts the seed and the date back', async ({ context }) => {
  const page = await newPage(context, 'adm'); await monitoring(page); await runAndConfirm(page);
  const one = await stored(page);
  await page.getByTestId('rn-run').click(); await toast(page, /already done/); expect(await stored(page)).toBe(one); await expect(kpi(page, 'Opportunities')).toHaveText('9');
  await page.getByTestId('rn-adv').click(); await toast(page, /Demo date moved to 04 Oct 2026/);
  await expect(page.getByTestId('rn-date')).toHaveText('04 Oct 2026'); await expect(page.getByText('Not run on this date')).toBeVisible(); await expect(page.getByText('Last run: 03 Oct 2026')).toBeVisible();
  await page.reload(); await page.getByRole('tab', { name: /Monitoring/ }).click(); await expect(page.getByTestId('rn-date')).toHaveText('04 Oct 2026');
  await page.getByTestId('rn-run').click(); await toast(page, /Daily run done|on hold/); expect(JSON.parse((await stored(page))!).runs).toHaveLength(2);
  await page.getByTestId('rn-reset').click(); await page.getByRole('alertdialog').getByRole('button', { name: 'Reset', exact: true }).click(); await toast(page, /Demo data restored/);
  await expect(page.getByTestId('rn-date')).toHaveText('03 Oct 2026'); await expect(page.getByText('No run yet')).toBeVisible(); expect(await stored(page)).toBeNull();
  const rm = await newPage(context, 'rm'); await rm.goto('/#/opportunities/OPP-0091'); await expect(rm.getByText(/not found|no longer|could not|unavailable/i).first()).toBeVisible({ timeout: 20000 });
  expect(errors.get(page)).toEqual([]);
});

const SCEN: [string, RegExp][] = [
  ['rn-fail', /The run failed\. Nothing was saved\./],
  ['rn-stale', /could not be evaluated/],
  ['rn-flood', /is on hold/],
  ['rn-dup', /already done/],
  ['rn-deny', /permission|not allowed|cannot/i],
];
for (const [id, re] of SCEN) {
  test(`[RN-14] scenario ${id}: the Monitoring tab shows the effect and the state stays valid`, async ({ context }) => {
    const page = await newPage(context, 'adm'); await monitoring(page); await qa(page, id);
    await page.getByTestId('rn-run').click();
    if (id === 'rn-stale') await expect(page.getByText(re).first()).toBeVisible({ timeout: 10000 });
    else if (id === 'rn-flood') { await expect(page.getByText(re).first()).toBeVisible({ timeout: 10000 }); expect((await page.getByText(/is on hold/).count())).toBeGreaterThan(1); }
    else await toast(page, re);
    if (id === 'rn-fail' || id === 'rn-deny') { expect(await stored(page)).toBeNull(); await expect(page.getByText('No run yet')).toBeVisible(); await expect(page.getByTestId('rn-date')).toHaveText('03 Oct 2026'); }
    if (id === 'rn-dup') expect(JSON.parse((await stored(page))!).runs).toHaveLength(1);
    if (id === 'rn-stale') expect(JSON.parse((await stored(page))!).signals.every((g: { cid: string }) => Number(g.cid.slice(4)) % 2 === 0)).toBe(true);   // the even-numbered customers (odd index) are the fresh ones
    await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}

test('[RN-14] the QA panel lists the five run scenarios on the Monitoring tab only', async ({ context }) => {
  const page = await newPage(context, 'adm'); await page.goto('/#/rules'); await expect(page.locator('.ph').first()).toBeVisible({ timeout: 20000 });
  await openQa(page); await expect(page.getByTestId('sc-rn-fail')).toHaveCount(0); await page.locator('#qadrawer').getByTestId('dclose').click();
  await page.getByRole('tab', { name: /Monitoring/ }).click(); await openQa(page);
  for (const [id] of SCEN) await expect(page.getByTestId('sc-' + id)).toBeVisible();
});

// RN-12 (P1b, owner decision 2026-10-27): the demo clock is a live binding. After Advance 1 day and Reset demo data the clock is back at the base date and the two flows that timed out under the
// load of the full suite (the scoring weights of rulescfg.spec and the d-expired scenario of scenarios.spec) still work in the same browser, with their own steps and signatures.
test('[RN-12] after Advance 1 day and Reset demo data the scoring weights flow and the d-expired scenario work; the date is the base date again', async ({ context }) => {
  const adm = await newPage(context, 'adm'); await monitoring(adm);
  await adm.getByTestId('rn-adv').click(); await toast(adm, /Demo date moved to 04 Oct 2026/); await expect(adm.getByTestId('rn-date')).toHaveText('04 Oct 2026');
  await adm.getByTestId('rn-reset').click(); await adm.getByRole('alertdialog').getByRole('button', { name: 'Reset', exact: true }).click(); await toast(adm, /Demo data restored/);
  await expect(adm.getByTestId('rn-date')).toHaveText('03 Oct 2026'); expect(await stored(adm)).toBeNull();
  await adm.goto('/#/scoring'); const needs = adm.locator('[data-rxw="needs"]'); await expect(needs).toBeVisible({ timeout: 15000 });
  await needs.fill('40'); await expect(adm.locator('.al.i-danger')).toBeVisible(); await adm.getByRole('button', { name: 'Save weights' }).click(); await expect(adm.locator('.al.i-danger')).toBeVisible();
  await adm.locator('[data-rxw="timing"]').fill('5'); await expect(adm.locator('.al.i-danger')).toHaveCount(0);
  await adm.getByRole('button', { name: 'Save weights' }).click(); await toast(adm, /Scoring weights saved/);
  await adm.reload(); await expect(adm.locator('[data-rxw="needs"]')).toHaveValue('40', { timeout: 15000 });
  await adm.getByRole('button', { name: 'Reset to default' }).click(); await expect(adm.locator('[data-rxw="needs"]')).toHaveValue('30');
  const plan = JSON.parse(readFileSync('baseline/golden/scenarios-m7.json', 'utf8'))['d-expired'] as { signature: string[] };
  const rm = await newPage(context, 'rm'); await rm.goto('/#/opportunities/OPP-0002'); await expect(rm.getByText('Assigned to')).toBeVisible({ timeout: 20000 });
  await qa(rm, 'd-expired'); expect(plan.signature.length).toBeGreaterThan(0);
  for (const line of plan.signature) await expect(rm.locator('body')).toContainText(new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), { timeout: 10000 });
  for (const p of [adm, rm]) expect(errors.get(p)).toEqual([]);
});

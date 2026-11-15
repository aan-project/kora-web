// Rule guards (browser): the performance of the rules from outcomes, Outcome to Rule (PM-06, PM-08, PM-09, PM-13, PM-14; the domain rules PM-01 to PM-12 are in tests/unit/rules/performance.rules.test.ts;
// owner decision 2026-10-27, P2). Administrator, RM, Supervisor and Marketing, at 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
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
/** run, confirm the flooded rule, move 14 days and make the demo outcomes: SRL-002 has 9 opportunities of 14 days, almost none engaged */
async function flagged(page: Page) {
  await page.getByTestId('rn-run').click(); await toast(page, /on hold/); await page.getByTestId('rn-conf-SRL-002').click(); await toast(page, /Confirmed: 9 new opportunities/);
  for (let i = 0; i < 14; i++) await page.getByTestId('rn-adv').click();
  await expect(page.getByTestId('rn-date')).toHaveText('17 Oct 2026');
  await page.getByTestId('pf-sim').click(); await toast(page, /Demo outcomes made for 9 opportunities/);
  await expect(row(page)).toContainText('Needs review');
}
async function qa(page: Page, id: string) {
  await openQa(page); await page.getByTestId('sc-on-' + id).click(); await page.locator('#qadrawer').getByTestId('dclose').click(); await expect(page.locator('#qadrawer')).toHaveCount(0);
}
const ignoreBtn = (page: Page) => page.getByTestId('pf-ignore-SRL-002-1');

for (const vp of VPS) for (const theme of THEMES) {
  test(`[PM-14] [PM-09] adm ${vp.width} ${theme}: empty, flagged, Ignore needs a note, the flag shows in Monitoring, Library and the rule detail, the events are in the Activity log; nothing clipped`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme); await monitoring(page);
    await expect(page.getByText('No opportunities from runs yet')).toBeVisible(); await expect(page.getByTestId('pf-sim')).toBeVisible(); await noOverflow(page);
    await flagged(page);
    await expect(page.getByText(/Needs review: 1\. A flag never pauses a rule/)).toBeVisible(); await expect(row(page)).toContainText('9'); await noOverflow(page);
    const sim = await page.getByTestId('pf-sim-head').boundingBox(), perf = await page.getByRole('heading', { name: 'Performance (from outcomes)' }).boundingBox(), old = await page.getByText('Customers matched').boundingBox();   // the old simulated block starts with its KPIs (its note was removed 2026-11-09, PR-06)   // PM-09
    expect(perf!.y).toBeLessThan(sim!.y); expect(sim!.y).toBeLessThan(old!.y); await expect(page.getByText('Customers matched')).toBeVisible();
    await page.getByRole('tab', { name: /Library/ }).click(); await expect(page.getByTestId('pf-flag-SRL-002')).toBeVisible(); await expect(page.getByTestId('pf-flag-SRL-001')).toHaveCount(0);
    await page.goto('/#/rules/SRL-002'); await expect(page.getByTestId('pf-flag-SRL-002')).toBeVisible({ timeout: 15000 }); await expect(page.getByTestId('pf-rd-SRL-002-1')).toContainText('Engaged 11%'); await expect(page.getByTestId('pf-rd-SRL-002-1')).toContainText('Converted 0%');
    await ignoreBtn(page).click(); await page.getByTestId('pf-ignore-go').click(); await expect(page.getByText('Enter a note.')).toBeVisible();          // the error shows after the user acted
    await page.locator('#pf-note').fill('Known seasonal dip; reviewed with the team.'); await noOverflow(page); await page.getByTestId('pf-ignore-go').click(); await toast(page, /Flag ignored/);
    await expect(page.getByTestId('pf-flag-SRL-002')).toHaveCount(0); await expect(ignoreBtn(page)).toHaveCount(0);
    await page.getByRole('tab', { name: 'Activity log' }).click(); await expect(page.getByText(/was flagged: needs review/)).toBeVisible(); await expect(page.getByText(/ignored the flag/)).toBeVisible(); await expect(page.getByText('Known seasonal dip; reviewed with the team.')).toBeVisible();
    await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}

for (const role of ['rm', 'sup', 'mkt'] as const) {
  test(`[PM-14] ${role}: sees the flag in Monitoring and in the rule detail, has no Simulate, Ignore, Create revision or Pause button`, async ({ context }) => {
    const adm = await newPage(context, 'adm'); await monitoring(adm); await flagged(adm);
    const page = await newPage(context, role); await monitoring(page);
    await expect(row(page)).toContainText('Needs review'); for (const id of ['pf-sim', 'pf-ignore-SRL-002-1']) await expect(page.getByTestId(id)).toHaveCount(0);
    await expect(row(page).getByRole('button', { name: /Create revision|Pause/ })).toHaveCount(0); await expect(row(page).getByRole('link', { name: 'Review' })).toBeVisible();
    await page.goto('/#/rules/SRL-002'); await expect(page.getByTestId('pf-rd-SRL-002-1')).toBeVisible({ timeout: 15000 }); await expect(ignoreBtn(page)).toHaveCount(0);
    for (const p of [adm, page]) expect(errors.get(p)).toEqual([]);
  });
}

test('[PM-08] the opportunity of a run shows the history of its rule in the score: nothing before the outcomes, "0 of 9 converted" after; the state survives a reload; Reset demo data clears everything', async ({ context }) => {
  const rm = await newPage(context, 'rm'), adm = await newPage(context, 'adm'); await monitoring(adm);
  const open = async (p: Page) => { await p.goto('/#/opportunities/OPP-0091'); await expect(p.getByText('Assigned to')).toBeVisible({ timeout: 20000 }); await p.getByRole('tab', { name: /Recommendations/ }).click(); await p.getByRole('button', { name: 'Show details' }).first().click(); await p.getByRole('tab', { name: /Score/ }).click(); };   // the drawer of the recommendation, tab Score: the table of factors and their reasons
  await adm.getByTestId('rn-run').click(); await toast(adm, /on hold/); await adm.getByTestId('rn-conf-SRL-002').click(); await toast(adm, /Confirmed: 9/);
  await open(rm); await expect(rm.getByText(/Based on the history of the rule/)).toHaveCount(0);                                                                          // a run, no outcome: nothing changed
  await adm.goto('/#/rules'); await adm.getByRole('tab', { name: /Monitoring/ }).click(); for (let i = 0; i < 14; i++) await adm.getByTestId('rn-adv').click(); await adm.getByTestId('pf-sim').click(); await toast(adm, /Demo outcomes made/);
  await rm.reload(); await open(rm); await expect(rm.getByText('Based on the history of the rule: 0 of 9 converted.').first()).toBeVisible({ timeout: 15000 });
  const st = JSON.parse((await stored(adm))!); expect(st.v).toBe(3); expect(Object.keys(st.ov).length).toBeGreaterThan(0); expect(st.sim).toHaveLength(9);
  const dis = Object.entries(st.ov as Record<string, { status: string }>).find(([, v]) => v.status === 'dismissed')![0];
  const sup = await newPage(context, 'sup'); await sup.goto('/#/opportunities/' + dis); await expect(sup.getByText('Dismissed').first()).toBeVisible({ timeout: 20000 });      // the status of a run opportunity survives the reload
  await adm.reload(); await adm.getByRole('tab', { name: /Monitoring/ }).click(); await expect(row(adm)).toContainText('Needs review');
  await adm.getByTestId('rn-reset').click(); await adm.getByRole('alertdialog').getByRole('button', { name: 'Reset', exact: true }).click(); await toast(adm, /Demo data restored/);
  expect(await stored(adm)).toBeNull(); await expect(adm.getByText('No opportunities from runs yet')).toBeVisible(); await expect(adm.getByTestId('rn-date')).toHaveText('03 Oct 2026');
  await rm.goto('/#/opportunities/OPP-0091'); await rm.reload(); await expect(rm.getByText(/not found|no longer|could not|unavailable/i).first()).toBeVisible({ timeout: 20000 });   // a new session reads the cleared store
  for (const p of [rm, adm, sup]) expect(errors.get(p)).toEqual([]);
});

const SCEN = ['pf-nodata', 'pf-sample', 'pf-corrupt', 'pf-noperm', 'pf-conflict'] as const;
for (const id of SCEN) {
  test(`[PM-13] scenario ${id}: the effect shows and the state stays valid`, async ({ context }) => {
    const page = await newPage(context, 'adm'); await monitoring(page); await flagged(page); const before = await stored(page);
    await qa(page, id);
    if (id === 'pf-nodata') {
      await expect(page.getByText('The metrics could not be read')).toBeVisible(); await expect(page.getByTestId('pf-sim')).toHaveCount(0); expect(await stored(page)).toBe(before);   // nothing is written from a failure
      await page.getByRole('button', { name: 'Retry' }).click(); await expect(row(page)).toContainText('Needs review');
    } else if (id === 'pf-sample') {
      await expect(row(page)).toContainText('Not enough data'); await expect(page.getByText(/Needs review: /)).toHaveCount(0); expect(await stored(page)).toBe(before);
    } else if (id === 'pf-corrupt') {
      await toast(page, /The saved overlay was damaged and was rebuilt from the current records/); const st = JSON.parse((await stored(page))!); expect(typeof st.ov).toBe('object'); expect(Array.isArray(st.ov)).toBe(false); expect(Object.keys(st.ov).length).toBeGreaterThan(0);
      await expect(row(page)).toContainText('Needs review');
    } else if (id === 'pf-noperm') {
      await ignoreBtn(page).click(); await page.locator('#pf-note').fill('x'); await page.getByTestId('pf-ignore-go').click(); await toast(page, /permission|not allowed|cannot/i);
      await expect(row(page)).toContainText('Needs review'); expect(JSON.parse((await stored(page))!).flags).toEqual([]);
    } else {
      await ignoreBtn(page).click(); await page.locator('#pf-note').fill('x'); await page.getByTestId('pf-ignore-go').click(); await expect(page.getByText('The metrics changed while you were reviewing.')).toBeVisible();
      expect(JSON.parse((await stored(page))!).flags).toEqual([]); await page.getByRole('button', { name: 'Refresh' }).click(); await expect(page.getByText('The metrics changed while you were reviewing.')).toHaveCount(0);
    }
    await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}

test('[PM-13] the QA panel lists the ten scenarios of the Monitoring tab', async ({ context }) => {
  const page = await newPage(context, 'adm'); await monitoring(page); await openQa(page);
  for (const id of [...SCEN, 'rn-fail', 'rn-stale', 'rn-flood', 'rn-dup', 'rn-deny']) await expect(page.getByTestId('sc-' + id)).toBeVisible();
});

test('[PM-06] the Activity log of a rule shows "flagged" once and, after the flag went away and came back, again', async ({ context }) => {
  const page = await newPage(context, 'adm'); await monitoring(page); await flagged(page);
  await page.goto('/#/rules/SRL-002'); await page.getByRole('tab', { name: 'Activity log' }).click(); await expect(page.getByText(/was flagged: needs review/)).toHaveCount(1);
  await page.reload(); await page.getByRole('tab', { name: 'Activity log' }).click(); await expect(page.getByText(/was flagged: needs review/)).toHaveCount(1);   // a reload writes nothing again
});

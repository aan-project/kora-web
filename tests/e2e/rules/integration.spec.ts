// Rule guards (browser): Data & Integration, the state of the source systems that decides what the Signal rules can evaluate (DI-06, DI-07, DI-09; the domain rules are in tests/unit/rules/integration.rules.test.ts;
// owner decision 2026-10-27, P4). Administrator, RM, Supervisor and Marketing, at 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openQa } from '../helpers/shell';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
const VPS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }], THEMES = ['light', 'dark'] as const;
const errors = new WeakMap<Page, string[]>();
const KEY = 'kora.react.integration';

async function newPage(ctx: BrowserContext, role: string, vp = VPS[0]!, theme: string = 'light', seed: unknown = null): Promise<Page> {
  const page = await ctx.newPage(), errs: string[] = []; errors.set(page, errs);
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, th, sd]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th }));
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r));
      if (sd) localStorage.setItem('kora.react.integration', JSON.stringify(sd));
    }
  }, [role, NAME[role]!, theme, seed] as const);
  return page;
}
const src = (page: Page, n: string) => page.locator(`[data-int-src="${n}"]`);
const toast = (page: Page, re: RegExp) => expect(page.locator('.toast').filter({ hasText: re }).first()).toBeVisible({ timeout: 10000 });
const stored = (page: Page, k = KEY) => page.evaluate((x) => window.localStorage.getItem(x), k);
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
async function integration(page: Page) { await page.goto('/#/integration/sources'); await expect(page.getByRole('heading', { name: 'Source systems', level: 2 }).first()).toBeVisible({ timeout: 20000 }); }
async function monitoring(page: Page) {
  await page.goto('/#/rules'); await expect(page.locator('.ph').first()).toBeVisible({ timeout: 20000 });
  await page.getByRole('tab', { name: /Monitoring/ }).click(); await expect(page.getByTestId('rn-date')).toBeVisible({ timeout: 10000 });
}
const card = (page: Page) => page.getByRole('heading', { name: 'Data sources impact' });
async function qa(page: Page, id: string) {
  await openQa(page); await page.getByTestId('sc-on-' + id).click(); await page.locator('#qadrawer').getByTestId('dclose').click(); await expect(page.locator('#qadrawer')).toHaveCount(0);
}
const hashTo = async (page: Page, h: string) => { await page.evaluate((x) => { window.location.hash = x; }, h); };
const down = (conn: Record<string, unknown>) => ({ v: 1, src: Object.fromEntries(['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master'].map((n) => [n, { conn: 'connected', last: '2026-10-02', thr: 2, ...(conn[n] as object | undefined) }])) });

for (const vp of VPS) for (const theme of THEMES) {
  test(`[DI-07] [DI-06] adm ${vp.width} ${theme}: the page lists the five sources (all connected and fresh, ages 1, 1, 1, 2, 1), the mapping, the controls; the Monitoring tab has no card; nothing is written`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme); await integration(page);
    await expect(page.locator('[data-int-src]')).toHaveCount(5);
    for (const [n, a] of [['Core Banking', '1 day'], ['Transaction System', '1 day'], ['CRM', '1 day'], ['WMS', '2 days'], ['Customer Master', '1 day']] as const) {
      const r = src(page, n); await expect(r).toContainText('Connected'); await expect(r).toContainText('Fresh'); await expect(r).toContainText('02 Oct 2026'); await expect(r.locator('td').nth(4)).toHaveText(a); await expect(r.locator('td').nth(5)).toHaveText('2 days');
      await expect(page.getByTestId('di-load-' + n)).toBeVisible(); await expect(page.getByTestId('di-fail-' + n)).toBeVisible(); await expect(page.getByTestId('di-thr-' + n)).toBeVisible();
    }
    await expect(page.locator('[data-int-map]')).toHaveCount(13); await expect(page.locator('[data-int-map="cash_balance"]')).toContainText('CBS.CASH_BAL'); await expect(page.locator('[data-int-map="cash_balance"]')).toContainText('Core Banking');
    expect(await stored(page)).toBeNull(); await noOverflow(page);
    await monitoring(page); await expect(card(page)).toHaveCount(0); expect(await stored(page)).toBeNull(); await noOverflow(page);
    expect(errors.get(page)).toEqual([]);
  });
}

for (const vp of VPS) for (const theme of THEMES) {
  test(`[DI-06] [DI-07] adm ${vp.width} ${theme}: Simulate failure removes the fields from the editor and lists the live rule on Monitoring; the run records the impact; Restore and Load now bring it back; the audit log has every change`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme); await integration(page);
    await page.getByTestId('di-fail-Core Banking').click(); await toast(page, /Core Banking is disconnected/);
    await expect(src(page, 'Core Banking')).toContainText('Disconnected'); await expect(src(page, 'Core Banking')).toContainText('Missing'); await expect(page.getByTestId('di-load-Core Banking')).toBeDisabled(); await expect(page.getByTestId('di-restore-Core Banking')).toBeVisible();
    await expect(page.locator('[data-int-map="cash_balance"]')).toContainText('Missing'); expect(JSON.parse((await stored(page))!).src['Core Banking'].conn).toBe('disconnected'); await noOverflow(page);
    await monitoring(page); await expect(card(page)).toBeVisible();
    const imp = page.locator('[data-int-imp="SRL-001"]'); await expect(imp).toContainText('Core Banking'); await expect(imp).toContainText('Source not available'); await expect(imp).toContainText('90'); await expect(page.locator('[data-int-imp]')).toHaveCount(1); await noOverflow(page);
    await page.getByTestId('rn-run').click(); await toast(page, /on hold|new opportunit/);
    await expect(page.getByText(/Idle cash > 30 days: 90 customers could not be evaluated because Core Banking: Source not available\./)).toBeVisible();
    await hashTo(page, '#/rules/SRL-001/edit'); await page.locator('#srstp button').nth(1).click(); await expect(page.locator('.sbfb').first()).toBeVisible({ timeout: 20000 }); await page.locator('.sbfb').first().click();
    await expect(page.locator('.sbfo').filter({ hasText: 'AUM' }).first()).toBeVisible(); await expect(page.locator('.sbfo').filter({ hasText: 'Cash balance' })).toHaveCount(0); await expect(page.locator('.sbfo').filter({ hasText: 'Days cash has been idle' })).toHaveCount(0);
    await integration(page); await page.getByTestId('di-restore-Core Banking').click(); await toast(page, /connected again/); await expect(src(page, 'Core Banking')).toContainText('Connected'); await expect(src(page, 'Core Banking')).toContainText('Fresh');
    await page.getByTestId('di-load-WMS').click(); await toast(page, /WMS: data loaded/); await expect(src(page, 'WMS').locator('td').nth(3)).toContainText('03 Oct 2026'); await expect(src(page, 'WMS').locator('td').nth(4)).toHaveText('1 day');
    await monitoring(page); await expect(card(page)).toHaveCount(0);
    await hashTo(page, '#/rules/SRL-001/edit'); await page.locator('#srstp button').nth(1).click(); await expect(page.locator('.sbfb').first()).toBeVisible({ timeout: 20000 }); await page.locator('.sbfb').first().click(); await expect(page.locator('.sbfo').filter({ hasText: 'Cash balance' })).toHaveCount(1);
    await page.goto('/#/audit'); await page.getByRole('textbox', { name: 'Search user, action, object or ID' }).fill('source system'); await expect(page.getByText('Disconnected a source system').first()).toBeVisible({ timeout: 20000 }); await expect(page.getByText('Reconnected a source system').first()).toBeVisible(); await expect(page.getByText('Loaded the data of a source system').first()).toBeVisible();
    expect(errors.get(page)).toEqual([]);
  });
}

for (const vp of VPS) {
  test(`[DI-06] adm ${vp.width}: Advance 1 day makes the sources stale by themselves; Load now makes them fresh; the Monitoring card names the rules and the cause; Reset demo data brings the sources back`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp); await monitoring(page); await page.getByTestId('rn-adv').click(); await toast(page, /04 Oct 2026/);
    await expect(card(page)).toBeVisible(); await expect(page.locator('[data-int-imp]')).toHaveCount(2); await expect(page.locator('[data-int-imp="SRL-003"]')).toContainText('WMS'); await expect(page.locator('[data-int-imp="SRL-003"]')).toContainText('Data too old'); await expect(page.locator('[data-int-imp="SRL-004"]')).toContainText('Data too old'); await noOverflow(page);
    await page.getByTestId('rn-adv').click(); await expect(page.locator('[data-int-imp]')).toHaveCount(4);   // two days on: every source is stale, and each of the four live rules reads one
    await page.getByTestId('di-mon-link').click(); await expect(page.getByRole('heading', { name: 'Source systems', level: 2 })).toBeVisible();
    for (const n of ['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master']) await expect(src(page, n)).toContainText('Stale');
    await page.getByTestId('di-load-CRM').click(); await toast(page, /CRM: data loaded/); await expect(src(page, 'CRM')).toContainText('Fresh'); await expect(src(page, 'CRM').locator('td').nth(3)).toContainText('05 Oct 2026');
    await monitoring(page); await page.getByTestId('rn-reset').click(); await page.getByRole('alertdialog').getByRole('button', { name: 'Reset', exact: true }).click(); await toast(page, /Demo data restored/);
    expect(await stored(page)).toBeNull(); await expect(card(page)).toHaveCount(0); await integration(page); for (const n of ['Core Banking', 'WMS']) await expect(src(page, n)).toContainText('Fresh');
    expect(errors.get(page)).toEqual([]);
  });
}

for (const vp of VPS) {
  test(`[DI-06] adm ${vp.width}: the freshness threshold takes a whole number from 1 to 30; anything else is refused with a message and nothing is saved; the change is in the audit log`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp); await integration(page); await page.getByTestId('di-thr-WMS').click();
    const dr = page.locator('.ct'); await expect(page.locator('#di-thr')).toBeVisible(); await expect(dr.locator('#di-thr')).toHaveValue('2');
    for (const bad of ['0', '31', '2.5', 'abc', '']) { await dr.locator('#di-thr').fill(bad); await page.getByTestId('di-thr-save').click(); await expect(dr.getByText('Enter a whole number from 1 to 30.')).toBeVisible(); expect(await stored(page)).toBeNull(); }
    await noOverflow(page); await dr.locator('#di-thr').fill('1'); await page.getByTestId('di-thr-save').click(); await toast(page, /WMS: the threshold is now 1 days/); await expect(page.locator('#di-thr')).toHaveCount(0);
    await expect(src(page, 'WMS').locator('td').nth(5)).toHaveText('1 day'); await expect(src(page, 'WMS')).toContainText('Stale'); expect(JSON.parse((await stored(page))!).src.WMS.thr).toBe(1);
    await page.goto('/#/audit'); await page.getByRole('textbox', { name: 'Search user, action, object or ID' }).fill('source system'); await expect(page.getByText('Changed the freshness threshold of a source system').first()).toBeVisible({ timeout: 20000 });
    expect(errors.get(page)).toEqual([]);
  });
}

for (const role of ['rm', 'sup', 'mkt'] as const) for (const [vp, theme] of [[VPS[0]!, 'light'], [VPS[1]!, 'dark']] as const) {
  test(`[DI-06] [DI-07] ${role} ${vp.width} ${theme}: a role without the permission sees the card with the numbers and no controls and no link; healthy sources show nothing; the page is not theirs`, async ({ context }) => {
    const page = await newPage(context, role, vp, theme); await monitoring(page); await expect(card(page)).toHaveCount(0); await noOverflow(page);
    const bad = await newPage(context, role, vp, theme, down({ WMS: { conn: 'disconnected' } })); await monitoring(bad);
    await expect(card(bad)).toBeVisible(); await expect(bad.locator('[data-int-imp]')).toHaveCount(2); await expect(bad.locator('[data-int-imp="SRL-003"]')).toContainText('Source not available'); await expect(bad.getByTestId('di-mon-link')).toHaveCount(0); await expect(bad.getByTestId('rn-run')).toHaveCount(0); await noOverflow(bad);
    await hashTo(bad, '#/integration'); await expect(bad.locator('[data-testid^="di-load-"]')).toHaveCount(0); await expect(bad.locator('[data-testid^="di-fail-"]')).toHaveCount(0);
    expect(errors.get(page)).toEqual([]); expect(errors.get(bad)).toEqual([]);
  });
}

test('[DI-09] adm 1440: a source that fails in the middle of a run stores nothing and does not touch the state of the sources', async ({ context }) => {
  const page = await newPage(context, 'adm', VPS[0]!, 'light', down({ CRM: { conn: 'disconnected' } })); await monitoring(page);
  const before = await stored(page); await qa(page, 'rn-fail'); await page.getByTestId('rn-run').click(); await toast(page, /The run failed\. Nothing was saved\./);
  expect(await stored(page, 'kora.react.rundaily')).toBeNull(); expect(await stored(page)).toBe(before); await expect(page.getByText('No run yet')).toBeVisible(); expect(errors.get(page)).toEqual([]);
});
test('[DI-09] adm 1440: a disconnected source with live rules that read it: the scenario disconnects Core Banking and the rule cannot be evaluated', async ({ context }) => {
  const page = await newPage(context, 'adm', VPS[0]!); await integration(page); await qa(page, 'di-down'); await toast(page, /Core Banking is disconnected/);
  await expect(src(page, 'Core Banking')).toContainText('Disconnected'); await monitoring(page); await expect(page.locator('[data-int-imp="SRL-001"]')).toContainText('Source not available'); expect(errors.get(page)).toEqual([]);
});
test('[DI-09] adm 1440: a field with no mapping is shown as not mapped', async ({ context }) => {
  const page = await newPage(context, 'adm', VPS[0]!); await integration(page); await qa(page, 'di-nomap');
  await expect(page.locator('[data-int-map="kyc_valid_until"]')).toContainText('Not mapped'); await expect(page.locator('[data-int-map="aum"]')).not.toContainText('Not mapped'); expect(errors.get(page)).toEqual([]);
});
test('[DI-09] adm 1440: a partial load puts the source in error, keeps its old data and date, and the failure is in the audit log', async ({ context }) => {
  const page = await newPage(context, 'adm', VPS[0]!); await integration(page); await qa(page, 'di-partial'); await page.getByTestId('di-load-WMS').click(); await toast(page, /WMS: the load failed midway\. The source keeps its old data\./);
  await expect(src(page, 'WMS')).toContainText('Load error'); await expect(src(page, 'WMS').locator('td').nth(3)).toContainText('02 Oct 2026'); expect(JSON.parse((await stored(page))!).src.WMS).toMatchObject({ conn: 'error', last: '2026-10-02' });
  expect(errors.get(page)).toEqual([]);
});
test('[DI-09] adm 1440: a stored threshold out of range, or a damaged saved state, is thrown away with a message and the defaults apply', async ({ context }) => {
  const page = await newPage(context, 'adm', VPS[0]!); await integration(page); await qa(page, 'di-thr'); await toast(page, /saved state of the sources was not valid/);
  for (const n of ['CRM', 'WMS']) await expect(src(page, n).locator('td').nth(5)).toHaveText('2 days'); expect(JSON.parse((await stored(page))!).v).toBe(1);
  await qa(page, 'di-corrupt'); await toast(page, /saved state of the sources was not valid/); await expect(src(page, 'Core Banking')).toContainText('Connected');
  const dmg = await newPage(context, 'adm', VPS[0]!, 'light', { v: 99, src: 'broken' }); await integration(dmg); await toast(dmg, /saved state of the sources was not valid/);
  for (const n of ['Core Banking', 'WMS']) await expect(src(dmg, n)).toContainText('Fresh'); expect(errors.get(page)).toEqual([]); expect(errors.get(dmg)).toEqual([]);
});
test('[DI-09] adm 1440: the permission is withdrawn while the page is open: every command is refused and nothing changes', async ({ context }) => {
  const page = await newPage(context, 'adm', VPS[0]!); await integration(page); await qa(page, 'di-noperm');
  await page.getByTestId('di-fail-CRM').click(); await toast(page, /does not have permission/); await expect(src(page, 'CRM')).toContainText('Connected'); expect(await stored(page)).toBeNull();
  await page.getByTestId('di-thr-CRM').click(); await toast(page, /does not have permission/); await expect(page.locator('#di-thr')).toHaveCount(0); expect(errors.get(page)).toEqual([]);
});

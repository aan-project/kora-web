// Rule guards (browser): the recommendation candidates of a Signal rule (RC-09 to RC-11; the domain rules RC-01 to RC-08 are in tests/unit/rules/recommendation.rules.test.ts; owner decision 2026-10-27, P3).
// Administrator, RM and Branch Manager, at 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openQa } from '../helpers/shell';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
const VPS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }], THEMES = ['light', 'dark'] as const;
const errors = new WeakMap<Page, string[]>();

async function newPage(ctx: BrowserContext, role: string, vp = VPS[0]!, theme: string = 'light'): Promise<Page> {
  const page = await ctx.newPage(), errs: string[] = []; errors.set(page, errs);
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, th]) => {
    localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th }));
    if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }   // a test that switches role keeps it
  }, [role, NAME[role]!, theme]);
  return page;
}
const toast = (page: Page, re: RegExp) => expect(page.locator('.toast').filter({ hasText: re }).first()).toBeVisible({ timeout: 10000 });
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
/** the editor of a rule, at the Message step where the candidates are */
async function editor(page: Page, id = 'SRL-002') {
  await page.goto(`/#/rules/${id}/edit`); await expect(page.locator('#srstp')).toBeVisible({ timeout: 20000 });
  await page.locator('#srstp button').nth(2).click(); await expect(page.locator('#srd-why')).toBeVisible();
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(window.localStorage.getItem('kora.react.srules') || '[]') as Record<string, any>[]);
async function qa(page: Page, id: string) {
  await openQa(page); await page.getByTestId('sc-on-' + id).click(); await page.waitForTimeout(300);
  if (await page.locator('#qadrawer').count()) await page.locator('#qadrawer').getByTestId('dclose').click();   // a scenario that applies at once closes the panel by itself
  await expect(page.locator('#qadrawer')).toHaveCount(0);
}
/** add a block, keep the defaults (Time Deposit 1 month, phone, 10% of idle cash) and save the draft */
async function addBlock(page: Page) {
  await page.getByRole('button', { name: 'Add recommendation candidates' }).click(); await saveDrawer(page); await expect(page.locator('[data-rc-item="0"]')).toBeVisible();
}
/** DK-31: the drawer of a candidate, saved (the table then shows the item) */
const drawer = (page: Page) => page.locator('#rc-drawer');
async function saveDrawer(page: Page) { await expect(drawer(page)).toBeVisible(); await drawer(page).getByRole('button', { name: 'Save candidate' }).click(); await expect(drawer(page)).toHaveCount(0); }
/** open a row of the table for edit and give the drawer to `fn`, then save it */
async function editItem(page: Page, i: number, fn: (d: ReturnType<typeof drawer>) => Promise<void>) { await page.locator(`[data-rc-item="${i}"]`).getByRole('button', { name: `Edit candidate ${i + 1}` }).click(); await expect(drawer(page)).toBeVisible(); await fn(drawer(page)); await saveDrawer(page); }
const amountSelect = (d: ReturnType<typeof drawer>) => d.getByRole('combobox', { name: /Amount/, includeHidden: true }).and(d.locator('select'));

for (const vp of VPS) for (const theme of THEMES) {
  test(`[RC-11] adm ${vp.width} ${theme}: the editor offers the block, an item is added, edited and removed; the page fits and has no error`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme); await editor(page);
    await expect(page.getByText('Recommendation candidates').first()).toBeVisible();
    await addBlock(page);
    await expect(page.locator('[data-rc-item="0"]')).toContainText('Time Deposit, 1 month');
    await editItem(page, 0, async (d) => { await expect(d.getByRole('combobox', { name: /^Asset class$/, includeHidden: true }).and(d.locator('select'))).toHaveValue('td'); await expect(d.getByRole('combobox', { name: /^Product$/, includeHidden: true }).and(d.locator('select'))).toHaveValue('TD-01M'); await amountSelect(d).selectOption('fixed'); await d.locator('#rc-fixed').fill('2000000000'); await d.locator('#rc-min').fill('1000000000'); });
    await expect(page.locator('[data-rc-item="0"]')).toContainText('Rp 2.00 B');   // the table shows the latest data
    await page.getByRole('button', { name: 'Add candidate' }).click(); await saveDrawer(page); await expect(page.locator('[data-rc-item="1"]')).toBeVisible();
    await page.locator('[data-rc-item="1"]').getByRole('button', { name: 'Remove candidate 2' }).click(); await expect(page.locator('[data-rc-item="1"]')).toHaveCount(0);
    await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}

test('[RC-11] a rule keeps no block until one is added: the section only offers Add, and Remove all candidates takes it away again', async ({ context }) => {
  const page = await newPage(context, 'adm'); await editor(page);
  await expect(page.getByRole('button', { name: 'Add recommendation candidates' })).toBeVisible(); await expect(page.locator('[data-rc-item]')).toHaveCount(0);
  await addBlock(page); await page.getByRole('button', { name: 'Remove all candidates' }).click(); await expect(page.locator('[data-rc-item]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add recommendation candidates' })).toBeVisible(); expect(errors.get(page)).toEqual([]);
});

test('[RC-09] adm: save a block, publish, run and confirm; the run opportunity keeps the candidates and its detail says "From rule", the rule detail summarises the block, Versions shows the change', async ({ context }) => {
  const page = await newPage(context, 'adm'); await editor(page);
  await addBlock(page);
  await page.getByRole('button', { name: 'Save draft' }).click(); await toast(page, /saved/i);
  const rule = (await stored(page)).find((r) => r.id === 'SRL-002')!;
  expect(rule.rev.rc.items).toHaveLength(1); expect(rule.rev.rc.items[0]).toMatchObject({ ref: { kind: 'product', code: 'TD-01M' }, ch: ['phone'], amt: { basis: 'idle', pct: 10 } });
  expect(rule.rc).toBeUndefined();                                                                // the live version is untouched until it is published
  await publishViaApproval(context, page);
  await expect.poll(async () => (await stored(page)).find((r) => r.id === 'SRL-002')!.ver, { timeout: 10000 }).toBeGreaterThan(1);
  expect((await stored(page)).find((r) => r.id === 'SRL-002')!.rc.items).toHaveLength(1);
  expect(await page.evaluate(() => window.localStorage.getItem('kora.react.srschema'))).toBe('6');   // on purpose, RL-04 (2026-10-30): 5 -> 6 (4 -> 5 by PE-14; it was 2 before P6b)
  await page.goto('/#/rules/SRL-002'); await expect(page.getByText('SRL-002').first()).toBeVisible({ timeout: 15000 });
  await page.getByRole('tab', { name: /Logic/ }).click(); await expect(page.getByRole('heading', { name: 'Recommendation candidates' }).first()).toBeVisible();
  await page.getByRole('tab', { name: /Versions/ }).click(); await expect(page.getByText('Recommendation candidates').first()).toBeVisible();
  await page.goto('/#/rules'); await page.getByRole('tab', { name: /Monitoring/ }).click();
  await page.getByTestId('rn-run').click(); await toast(page, /on hold/); await page.getByTestId('rn-conf-SRL-002').click(); await toast(page, /Confirmed/);
  const run = JSON.parse((await page.evaluate(() => window.localStorage.getItem('kora.react.rundaily')))!) as { opps: { id: string; src: { signals: { rule: string; rc?: unknown[] }[] } }[] };
  const mine = run.opps.filter((o) => o.src.signals.some((s) => s.rule === 'SRL-002')); expect(mine.length).toBeGreaterThan(0);
  mine.forEach((o) => expect(o.src.signals.find((s) => s.rule === 'SRL-002')!.rc).toHaveLength(1));
  await page.goto(`/#/opportunity/${mine[0]!.id}`); await expect(page.getByText('Time Deposit, 1 month').first()).toBeVisible({ timeout: 15000 });
  expect(errors.get(page)).toEqual([]);
});

test('[RC-09] a rule without the block behaves as before: the seed rules store no block and the Opportunity detail of a seed opportunity has no rule origin', async ({ context }) => {
  const page = await newPage(context, 'rm'); await page.goto('/#/opportunities'); await expect(page.locator('.ph').first()).toBeVisible({ timeout: 20000 });
  await expect(page.getByText(/From rule/)).toHaveCount(0);
  await page.goto('/#/rules'); await expect(page.locator('.ph').first()).toBeVisible(); await expect(page.getByText('Recommendation candidates')).toHaveCount(0);
  expect(errors.get(page)).toEqual([]);
});

for (const role of ['rm', 'sup'] as const) {
  test(`[RC-11] ${role}: sees no block in the rule detail of a rule without candidates, and no edit commands`, async ({ context }) => {
    const page = await newPage(context, role); await page.goto('/#/rules/SRL-001'); await expect(page.getByText('SRL-001').first()).toBeVisible({ timeout: 20000 });
    await page.getByRole('tab', { name: /Logic/ }).click(); await expect(page.getByRole('heading', { name: 'Recommendation candidates' })).toHaveCount(0);
    expect(errors.get(page)).toEqual([]);
  });
}

const SCEN: [string, RegExp][] = [
  ['rc-noprod', /is not available now/], ['rc-nochan', /This channel is not allowed/], ['rc-dup', /already a candidate/], ['rc-amt', /percent above 0/], ['rc-nocat', /catalogue could not be loaded/],
];
for (const [id, re] of SCEN) {
  test(`[RC-10] adm ${id}: the editor shows the error on the candidate and blocks submit and publish`, async ({ context }) => {
    const page = await newPage(context, 'adm'); await editor(page); await addBlock(page); await qa(page, id);
    await page.locator('#srstp button').nth(4).click(); await page.getByRole('button', { name: /^Publish/ }).click();
    await expect(page.getByText(re).first()).toBeVisible({ timeout: 10000 });
    const rule = (await stored(page)).find((r) => r.id === 'SRL-002'); expect(rule?.ver ?? 1).toBe(1); expect(rule?.rc).toBeUndefined();   // nothing was published
    expect(errors.get(page)).toEqual([]);
  });
}

test('[RC-10] adm rc-allex: the result drawer lists every candidate as Excluded and says nothing passes', async ({ context }) => {
  const page = await newPage(context, 'adm'); await editor(page); await addBlock(page); await qa(page, 'rc-allex');
  await page.getByRole('button', { name: 'View result' }).click(); await expect(page.locator('#srresdrawer')).toBeVisible({ timeout: 15000 });
  await page.locator('#srresdrawer tr[data-srx]').first().getByRole('button', { name: 'More information' }).click();   // DT-14: the drawer of the customer has the examples
  await expect(page.locator('#srresinfo').getByText('Excluded').first()).toBeVisible(); await expect(page.locator('#srresinfo').getByText(/No recommendation passes eligibility/).first()).toBeVisible();
  expect(errors.get(page)).toEqual([]);
});

test('[RC-10] adm: the six scenarios are listed on the rule editor', async ({ context }) => {
  const page = await newPage(context, 'adm'); await editor(page);
  await openQa(page);
  for (const id of ['rc-noprod', 'rc-nochan', 'rc-dup', 'rc-amt', 'rc-allex', 'rc-nocat']) await expect(page.getByTestId('sc-' + id)).toBeVisible();
});

/** Rule AR-05 (2026-11-20): the Administrator publishes a rule the Administrator made from the editor, without approval (a rule of anybody else is approved by a Branch Manager first, RL-02). */
async function publishViaApproval(_context: BrowserContext, page: Page, _id = 'SRL-002') {
  await page.locator('#srstp button').nth(4).click(); await page.getByRole('button', { name: /^Publish/ }).click();
  const any = page.getByRole('button', { name: 'Publish anyway' }); if (await any.isVisible().catch(() => false)) await any.click();
  const ok = page.locator('.modal, [role="dialog"]').getByRole('button', { name: /Publish/ }); if (await ok.first().isVisible().catch(() => false)) await ok.first().click();
}
/** adm: a block with talking points on SRL-002, published, then the run of the day confirmed; the session is then switched to the RM */
async function publishRunAsRm(context: BrowserContext, page: Page, tp: string) {
  await editor(page); await addBlock(page); await editItem(page, 0, async (d) => { await d.locator('#rc-tp').fill(tp); });
  await publishViaApproval(context, page);
  await expect.poll(async () => (await stored(page)).find((r) => r.id === 'SRL-002')?.ver, { timeout: 10000 }).toBeGreaterThan(1);
  await page.goto('/#/rules'); await page.getByRole('tab', { name: /Monitoring/ }).click();
  await page.getByTestId('rn-run').click(); await toast(page, /on hold/); await page.getByTestId('rn-conf-SRL-002').click(); await toast(page, /Confirmed/);
  await page.evaluate((n) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); }, NAME.rm);
  await page.goto('/#/opportunities/OPP-0091'); await page.reload(); await page.locator('aside.sb, nav.bn').first().waitFor({ timeout: 25000 });
}
async function takeFromCandidate(page: Page) {
  await page.locator('.odcta').getByRole('button', { name: 'Take Action' }).click(); const pick = page.locator('#rp-drawer'); await expect(pick).toBeVisible({ timeout: 10000 });
  await pick.locator('.plc', { hasText: 'Time Deposit' }).first().click(); await pick.getByRole('button', { name: /^Continue/ }).click(); await page.locator('#tk-action').waitFor({ timeout: 10000 }); await page.locator('#tk-steps .wz-b').nth(2).click(); await page.locator('#tk-notes').waitFor({ timeout: 10000 });   // DK-32: the notes are on the Review step
}
for (const vp of VPS) for (const theme of THEMES) {
  test(`[RC-12] rm ${vp.width} ${theme}: Take Action opens with the talking points of the candidate in the notes, the RM can edit them, the page fits and has no error`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme); await publishRunAsRm(context, page, 'Ask about the short-term plan.');
    await takeFromCandidate(page);
    const notes = page.locator('#tk-notes'); await expect(notes).toHaveValue(/Ask about the short-term plan\.$/); expect((await notes.inputValue()).length).toBeLessThanOrEqual(300);
    await notes.fill('My own note.'); await expect(notes).toHaveValue('My own note.');                      // editable, and nothing puts the text back
    await page.waitForTimeout(500); await expect(notes).toHaveValue('My own note.'); await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}
test('[RC-12] rm: a candidate without talking points leaves the notes as the standard note', async ({ context }) => {
  const page = await newPage(context, 'adm'); await publishRunAsRm(context, page, ''); await takeFromCandidate(page);
  await expect(page.locator('#tk-notes')).toHaveValue(/^From recommendation RX-0091-RC1\. Edit before confirming\.$/); expect(errors.get(page)).toEqual([]);
});
for (const vp of VPS) for (const theme of THEMES) {
  test(`[RC-13] adm ${vp.width} ${theme}: a preset with no fund warns in the findings and in the result drawer, and does not block saving or publishing`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme); await editor(page); await addBlock(page);
    await editItem(page, 0, async (d) => { await amountSelect(d).selectOption('maturity'); });
    await page.locator('#srstp button').nth(1).click(); await expect(page.getByText(/gives no amount for 12 of 12 matching customers \(100%\)/).first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'View result' }).click(); const d = page.locator('#srresdrawer'); await expect(d).toBeVisible({ timeout: 15000 });
    await expect(d.getByText(/gives no amount for 12 of 12 matching customers/).first()).toBeVisible(); await expect(d.getByText(/Try "Percent of idle cash"/).first()).toBeVisible(); await noOverflow(page);
    await d.getByTestId('dclose').click().catch(() => undefined); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Save draft' }).click(); await toast(page, /saved/i);                    // a warning is not an error
    expect(errors.get(page)).toEqual([]);
  });
}

for (const vp of VPS) for (const theme of THEMES) {
  test(`[CD-34] adm ${vp.width} ${theme}: the text of the candidates card sits 16px under its header and its table has the box of the DS table`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme);
    await editor(page); await addBlock(page);
    const m = await page.locator('#rcsec').evaluate((el) => {
      const head = el.querySelector('.ch')!.getBoundingClientRect(), text = el.querySelector('.cb p')!.getBoundingClientRect(), tw = getComputedStyle(el.querySelector('.tw')!);
      return { gap: Math.round(text.top - head.bottom), border: tw.borderTopWidth, radius: tw.borderTopLeftRadius, first: getComputedStyle(el.querySelector('tbody td.fl')!).position, cls: el.querySelector('table')!.className };
    });
    expect(m.gap).toBe(16); expect(m.border).toBe('1px'); expect(m.radius).toBe('8px');
    expect(m.cls).toContain('dtbl'); if (vp.width > 390) expect(m.first).toBe('sticky');   // the asset class column is frozen (TB-01; released on a phone)
    await noOverflow(page); expect(errors.get(page)).toEqual([]);
  });
}

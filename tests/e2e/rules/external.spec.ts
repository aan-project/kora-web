// Rule guards (browser): external signals, events from the systems the client already runs, merged with the Kora rules (XS-03, XS-14, XS-15; the domain rules XS-01 to XS-13 are in tests/unit/rules/external.rules.test.ts;
// owner decision 2026-10-28, P5). Administrator, RM, Supervisor and Marketing, at 1440 and 390, light and dark. A failing test is a broken rule: do not weaken it.
import { setDt } from '../helpers/dt';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { pickIfAsked } from '../helpers/take';
import { openQa } from '../helpers/shell';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
const VPS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }], THEMES = ['light', 'dark'] as const;
const errors = new WeakMap<Page, string[]>();
const KEY = 'kora.react.external', RUN = 'kora.react.rundaily';

async function newPage(ctx: BrowserContext, role: string, vp = VPS[0]!, theme: string = 'light', seed: Record<string, unknown> = {}): Promise<Page> {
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
const toast = (page: Page, re: RegExp) => expect(page.locator('.toast').filter({ hasText: re }).first()).toBeVisible({ timeout: 10000 });
const stored = (page: Page, k = KEY) => page.evaluate((x) => window.localStorage.getItem(x), k);
const state = async (page: Page, k = KEY) => JSON.parse((await stored(page, k)) ?? 'null');
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const hashTo = async (page: Page, h: string) => { await page.evaluate((x) => { window.location.hash = x; }, h); };
async function outbox(page: Page) { await page.goto('/#/integration/outbox'); await expect(page.getByRole('heading', { name: 'Outbound log' })).toBeVisible({ timeout: 20000 }); }
async function integration(page: Page) { await page.goto('/#/integration/signals'); await expect(page.getByRole('heading', { name: 'External signals', level: 2 }).first()).toBeVisible({ timeout: 20000 }); await expect(page.getByTestId('xs-sum')).toBeVisible(); }
async function monitoring(page: Page) {
  await page.goto('/#/rules'); await expect(page.locator('.ph').first()).toBeVisible({ timeout: 20000 });
  await page.getByRole('tab', { name: /Monitoring/ }).click(); await expect(page.getByTestId('rn-date')).toBeVisible({ timeout: 10000 });
}
async function qa(page: Page, id: string, on = true) {
  await openQa(page); await page.getByTestId((on ? 'sc-on-' : 'sc-off-') + id).click(); await page.locator('#qadrawer').getByTestId('dclose').click(); await expect(page.locator('#qadrawer')).toHaveCount(0);
}
const map = (page: Page, key: string) => page.locator(`[data-xs-map="${key}"]`);
const queueRow = (page: Page, id: string) => page.locator(`[data-xs-q="${id}"]`);
/** Run today (the SRL-002 rule is held), receive the demo events, map WMS_AUM_DROP; the page is then on Monitoring, ready to Confirm. */
async function prepare(page: Page, prio = false) {
  await monitoring(page); await page.getByTestId('rn-run').click(); await toast(page, /on hold/);
  await integration(page); await page.getByTestId('xs-demo').click(); await toast(page, /12 demo events received/);
  await expect(page.locator('[data-xs-q]')).toHaveCount(2); await queueRow(page, 'XEV-010').getByTestId('xs-qmap-XEV-010').click();
  const dr = page.locator('.ct'); await expect(page.locator('#xs-code')).toBeVisible(); await dr.getByTestId('xs-map-save').click(); await toast(page, /Mapping WMS · WMS_AUM_DROP saved/); await expect(page.locator('#xs-code')).toHaveCount(0);
  await expect(page.locator('[data-xs-q]')).toHaveCount(0); await expect(map(page, 'EXT:WMS:WMS_AUM_DROP')).toContainText('Retention');
  if (prio) { await page.getByTestId('xs-up-external').click(); await toast(page, /Order saved: External systems first/); }
  await monitoring(page);
}
async function confirm(page: Page) { await page.getByTestId('rn-conf-SRL-002').click(); await toast(page, /Confirmed: 12 new opportunities/); }
const oppOf = async (page: Page, cid: string): Promise<string> => ((await state(page, RUN)).opps as { id: string; cid: string }[]).find((o) => o.cid === cid)!.id;

for (const vp of VPS) for (const theme of THEMES) {
  test(`[XS-14] [XS-12] adm ${vp.width} ${theme}: before any event the sections show the two mappings, nothing waiting, no message; nothing is stored; Monitoring and the run are as before; Receive demo events loads 12 and again adds nothing`, async ({ context }) => {
    const page = await newPage(context, 'adm', vp, theme); await integration(page);
    await expect(page.getByTestId('xs-sum')).toHaveText('No external event has been received yet.');
    await expect(page.locator('[data-xs-map]')).toHaveCount(2); await expect(map(page, 'EXT:WMS:WMS_MATURITY')).toContainText('High'); await expect(map(page, 'EXT:CRM:CRM_CAMPAIGN_RESP')).toContainText('Customer Inactivity');
    await expect(page.getByRole('heading', { name: 'Unmapped queue' })).toBeVisible(); await expect(page.getByText('Nothing is waiting')).toBeVisible();
    await expect(page.locator('[data-xs-prio]')).toHaveCount(2); await expect(page.getByTestId('xs-stale')).toHaveText('3 days'); await expect(page.getByTestId('xs-proc')).toBeDisabled();
    await page.evaluate(() => { location.hash = '#/integration/outbox'; }); await expect(page.getByText('No message yet')).toBeVisible(); await page.evaluate(() => { location.hash = '#/integration/signals'; }); await expect(page.getByTestId('xs-sum')).toBeVisible();
    expect(await stored(page)).toBeNull(); await noOverflow(page);
    await monitoring(page); await expect(page.getByTestId('xs-run-sum')).toHaveCount(0); await expect(page.getByText('External events')).toHaveCount(0);
    await page.getByTestId('rn-run').click(); await toast(page, /on hold/); expect(JSON.parse((await stored(page, RUN))!).runs[0]).not.toHaveProperty('ext'); await expect(page.getByTestId('xs-run-sum')).toHaveCount(0); expect(await stored(page)).toBeNull();
    await integration(page); await page.getByTestId('xs-demo').click(); await toast(page, /12 demo events received/);
    await expect(page.getByTestId('xs-sum')).toHaveText('12 events received, 12 waiting, 0 processed.'); await expect(page.locator('[data-xs-q]')).toHaveCount(2);
    await expect(queueRow(page, 'XEV-010')).toContainText('WMS_AUM_DROP'); await expect(queueRow(page, 'XEV-010')).toContainText('No mapping'); await expect(queueRow(page, 'XEV-011')).toContainText('CUS-0099'); await noOverflow(page);
    const one = await stored(page); await page.getByTestId('xs-demo').click(); await toast(page, /already received/); expect(await stored(page)).toBe(one); expect((await state(page)).events).toHaveLength(12);
    await page.goto('/#/audit'); await page.getByRole('textbox', { name: 'Search user, action, object or ID' }).fill('demo events'); await expect(page.getByText('Received the demo events of the source systems').first()).toBeVisible({ timeout: 20000 });
    expect(errors.get(page)).toEqual([]);
  });
}

const extOpp = (n: number) => ({ id: 'OPP-' + (200 + n), cid: 'CUS-0013', type: 'inactivity', pri: 'medium', score: 50, status: 'new', created: '2026-09-12', expiry: '2026-12-01', due: '2026-09-12', product: 'Mutual Fund', a: 0, b: 0, ch: 'phone', rm: 'Dewi Lestari',
  src: { run: 'RUN-2026-09-12', date: '2026-09-12', F: {}, signals: [{ id: 'SIG-' + n, rule: 'EXT:CRM:CRM_CAMPAIGN_RESP', ver: 1, sev: 'medium', name: 'CRM · CRM_CAMPAIGN_RESP', why: 'No reply', origin: 'external', source: 'CRM', ref: 'R-' + n, code: 'CRM_CAMPAIGN_RESP', sigType: 'inactivity' }] } });
const extRun = { v: 3, today: '2026-10-03', runs: [], signals: [], opps: [1, 2, 3, 4, 5, 6].map(extOpp), exp: [], ov: {}, flags: [], seen: {}, sim: [], th: null };

for (const role of ['rm', 'sup', 'mkt'] as const) for (const [vp, theme] of [[VPS[0]!, 'light'], [VPS[1]!, 'dark']] as const) {
  test(`[XS-14] ${role} ${vp.width} ${theme}: a role without the permission does not get the page of the sources and sees no control anywhere; the performance per mapping is there to read, with no Pause`, async ({ context }) => {
    const st = { v: 1, events: [{ id: 'XEV-010', source: 'WMS', ref: 'R-2', cid: 'CUS-0004', code: 'WMS_AUM_DROP', at: '2026-10-02', recv: '2026-10-03', summary: 'AUM fell' }], maps: [{ key: 'EXT:CRM:CRM_CAMPAIGN_RESP', source: 'CRM', code: 'CRM_CAMPAIGN_RESP', sigType: 'inactivity', oppType: 'inactivity', sev: 'medium', active: true, ver: 1 }],
      prio: ['rule', 'external'], stale: 3, out: [{ id: 'MSG-001', source: 'CRM', ref: 'R-1', opp: 'OPP-0091', kind: 'action', rec: 'ACT-1', at: '2026-10-03', status: 'failed', tries: 1 }] };
    const page = await newPage(context, role, vp, theme, { [KEY]: st, [RUN]: extRun }); await page.goto('/#/integration');
    await expect(page.getByText('This page is not available for the current role.')).toBeVisible({ timeout: 20000 }); await expect(page.getByRole('heading', { name: 'External signals', level: 2 })).toHaveCount(0);
    for (const id of ['xs-demo', 'xs-proc', 'xs-add', 'xs-stale-btn', 'xs-up-external', 'xs-edit-EXT:CRM:CRM_CAMPAIGN_RESP', 'xs-pause-EXT:CRM:CRM_CAMPAIGN_RESP', 'xs-qmap-XEV-010', 'xs-retry-MSG-001']) await expect(page.getByTestId(id), id).toHaveCount(0);
    await monitoring(page); const row = page.getByTestId('xp-row-EXT:CRM:CRM_CAMPAIGN_RESP-1'); await expect(page.getByRole('heading', { name: 'Performance by external mapping' })).toBeVisible(); await expect(row).toContainText('Needs review'); await expect(row.locator('td').nth(4)).toHaveText('6');
    await expect(page.locator('[data-testid^="xp-pause-"]')).toHaveCount(0); await expect(page.getByTestId('rn-run')).toHaveCount(0); await noOverflow(page);
    expect(await state(page)).toEqual(st); expect(errors.get(page)).toEqual([]);
  });
}

for (const [vp, theme] of [[VPS[0]!, 'light'], [VPS[1]!, 'dark']] as const) {
  test(`[XS-03] [XS-12] adm + rm ${vp.width} ${theme}: demo events -> part of them Unmapped -> map -> Confirm: ONE opportunity with the evidence of the rule and of the source, the badge "CRM alert · <reference>", the run summary; a seed opportunity has no badge`, async ({ context }) => {
    const adm = await newPage(context, 'adm', vp, theme); await prepare(adm); await confirm(adm);
    await expect(adm.getByTestId('xs-run-sum')).toContainText('8 processed (5 merged with a rule signal), 1 repeated, 1 too old, 1 unknown customer, 1 skipped, 0 waiting'); await noOverflow(adm);
    const run = await state(adm, RUN); expect(run.opps).toHaveLength(12); expect(run.runs[0].ext).toMatchObject({ processed: 8, merged: 5, dedupe: 1, stale: 1, unknown: 1, skipped: 1 });
    expect(run.opps.filter((o: { cid: string }) => o.cid === 'CUS-0005')).toHaveLength(1);
    const id = await oppOf(adm, 'CUS-0005'), rm = await newPage(context, 'rm', vp, theme);
    await rm.goto('/#/opportunities/' + id); await expect(rm.getByText('Assigned to')).toBeVisible({ timeout: 20000 }); await rm.getByRole('tab', { name: /Reason/ }).click();
    await expect(rm.getByRole('heading', { name: 'Created by rule' })).toBeVisible();
    const rule = rm.getByTestId('rn-sig-SRL-002'), ext = rm.getByTestId('rn-sig-EXT:CRM:CRM_CAMPAIGN_RESP');
    await expect(rule).toContainText('No transaction for 30 days'); await expect(ext).toContainText('CRM alert · CRM-CMP-2102'); await expect(ext).toContainText('External signal'); await expect(ext).toContainText('Campaign "Q4 Savings Boost": opened the message, no reply'); await expect(ext).toContainText('does not change the alert in the source system');
    await expect(rule.locator('.bdg')).toHaveCount(1); await expect(ext.locator('.bdg')).toHaveCount(2);   // the severity and the source: a category Badge, no handler, no link
    await expect(ext.locator('.bdg').first()).not.toHaveAttribute('role', /button|link/);
    expect(await rm.locator('[data-testid^="rn-sig-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')))).toEqual(['rn-sig-SRL-002', 'rn-sig-EXT:CRM:CRM_CAMPAIGN_RESP']);
    await expect(rm.getByRole('link', { name: 'View rule' })).toHaveAttribute('href', '#/rules/SRL-002'); await noOverflow(rm);
    const solo = await oppOf(adm, 'CUS-0010'); await rm.goto('/#/opportunities/' + solo); await expect(rm.getByTestId('rn-sig-EXT:WMS:WMS_MATURITY')).toHaveCount(0);   // CUS-0010 belongs to Maya Putri: Andi cannot open it
    const seed = await newPage(context, 'rm', vp, theme); await seed.goto('/#/opportunities/OPP-0002'); await seed.getByRole('tab', { name: /Reason/ }).click(); await expect(seed.getByRole('heading', { name: 'Why this opportunity?' })).toBeVisible(); await expect(seed.locator('[data-origin="external"]')).toHaveCount(0);
    for (const p of [adm, rm, seed]) expect(errors.get(p)).toEqual([]);
  });
}

test('[XS-05] adm 1440: the source priority is saved, is in the audit log, and changes the order of the evidence of the opportunities the next run makes', async ({ context }) => {
  const adm = await newPage(context, 'adm'); await prepare(adm, true); await confirm(adm);
  expect((await state(adm)).prio).toEqual(['external', 'rule']);
  const rm = await newPage(context, 'rm'); await rm.goto('/#/opportunities/' + await oppOf(adm, 'CUS-0005')); await expect(rm.getByText('Assigned to')).toBeVisible({ timeout: 20000 }); await rm.getByRole('tab', { name: /Reason/ }).click();
  expect(await rm.locator('[data-testid^="rn-sig-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')))).toEqual(['rn-sig-EXT:CRM:CRM_CAMPAIGN_RESP', 'rn-sig-SRL-002']);
  await adm.goto('/#/audit'); await adm.getByRole('textbox', { name: 'Search user, action, object or ID' }).fill('priority'); await expect(adm.getByText('Changed the priority of the signal sources').first()).toBeVisible({ timeout: 20000 });
  await integration(adm); await adm.getByTestId('xs-dn-external').click(); await expect(adm.locator('[data-xs-prio]').first()).toContainText('Kora rules');
  for (const p of [adm, rm]) expect(errors.get(p)).toEqual([]);
});

test('[XS-15] adm 1440: freshness is a whole number 1 to 30 (anything else is refused, nothing is saved) and is in the audit log; a mapping can be changed and paused, and a paused one waits in the queue', async ({ context }) => {
  const page = await newPage(context, 'adm'); await integration(page); await page.getByTestId('xs-stale-btn').click();
  const dr = page.locator('.ct'); await expect(dr.locator('#xs-stale-in')).toHaveValue('3');
  for (const bad of ['0', '31', '2.5', 'abc', '']) { await dr.locator('#xs-stale-in').fill(bad); await page.getByTestId('xs-stale-save').click(); await expect(dr.getByText('Enter a whole number from 1 to 30.')).toBeVisible(); expect(await stored(page)).toBeNull(); }
  await dr.locator('#xs-stale-in').fill('5'); await page.getByTestId('xs-stale-save').click(); await toast(page, /Events older than 5 days are ignored/); await expect(page.getByTestId('xs-stale')).toHaveText('5 days'); expect((await state(page)).stale).toBe(5);
  await page.getByTestId('xs-edit-EXT:WMS:WMS_MATURITY').click(); const md = page.locator('.ct'); await expect(md.locator('#xs-code')).toBeDisabled(); await md.locator('select[aria-label="Severity"]').selectOption('low'); await md.getByTestId('xs-map-save').click(); await toast(page, /Mapping WMS · WMS_MATURITY saved/); await expect(map(page, 'EXT:WMS:WMS_MATURITY')).toContainText('Low'); await expect(map(page, 'EXT:WMS:WMS_MATURITY')).toContainText('v2');
  await page.getByTestId('xs-demo').click(); await toast(page, /12 demo events received/);
  await page.getByTestId('xs-pause-EXT:CRM:CRM_CAMPAIGN_RESP').click(); await toast(page, /paused in Kora\. The source system is not changed/); await expect(map(page, 'EXT:CRM:CRM_CAMPAIGN_RESP')).toContainText('Paused');
  await expect(page.locator('[data-xs-q]')).toHaveCount(8); await expect(queueRow(page, 'XEV-001')).toContainText('Mapping paused');
  await page.getByTestId('xs-pause-EXT:CRM:CRM_CAMPAIGN_RESP').click(); await toast(page, /resumed/); await expect(page.locator('[data-xs-q]')).toHaveCount(2);
  await page.goto('/#/audit'); await page.getByRole('textbox', { name: 'Search user, action, object or ID' }).fill('signal'); await expect(page.getByText('Changed a signal mapping').first()).toBeVisible({ timeout: 20000 }); await expect(page.getByText('Paused or resumed a signal mapping').first()).toBeVisible();
  await page.getByRole('textbox', { name: 'Search user, action, object or ID' }).fill('external events'); await expect(page.getByText('Changed the freshness of external events').first()).toBeVisible();
  expect(errors.get(page)).toEqual([]);
});

test('[XS-15] adm 1440: Process now takes the events that were mapped after the run of the day; nothing is left waiting; the run summary shows it', async ({ context }) => {
  const page = await newPage(context, 'adm'); await monitoring(page); await page.getByTestId('rn-run').click(); await toast(page, /on hold/);
  await integration(page); await page.getByTestId('xs-demo').click(); await toast(page, /12 demo events received/); await expect(page.getByTestId('xs-proc')).toBeEnabled();
  await page.getByTestId('xs-proc').click(); await toast(page, /Processed the external events: 7 opportunities created/);
  await expect(page.getByTestId('xs-sum')).toHaveText(/12 events received, 2 waiting, 10 processed\./); expect((await state(page, RUN)).opps).toHaveLength(7);
  await expect(page.getByTestId('xs-proc')).toBeDisabled(); await monitoring(page); await expect(page.getByTestId('xs-run-sum')).toContainText('2 waiting'); expect(errors.get(page)).toEqual([]);
});

test('[XS-15] adm + rm 1440: an Action on an opportunity with an external signal sends a message to its source; when it fails the Action is still there, Retry fails again while the cause stays and delivers after it is gone', async ({ context }) => {
  const adm = await newPage(context, 'adm'); await prepare(adm); await confirm(adm); const id = await oppOf(adm, 'CUS-0005');
  const rm = await newPage(context, 'rm'); await rm.goto('/#/integration'); await expect(rm.getByText('This page is not available for the current role.')).toBeVisible({ timeout: 20000 }); await qa(rm, 'xs-outfail');   // the panel lists the scenarios of the route; the scenario stays on while the RM moves to the opportunity
  await hashTo(rm, '#/opportunities/' + id); await expect(rm.getByText('Assigned to')).toBeVisible({ timeout: 20000 });
  await rm.locator('.odcta').getByRole('button', { name: 'Take Action' }).click(); await pickIfAsked(rm); await setDt(rm, 'tk-dt', '2099-01-01T08:00'); await rm.getByRole('button', { name: 'Confirm Action' }).click();
  await expect(rm.locator('aside.drawer')).toContainText('Action confirmed', { timeout: 10000 });   // the Action exists although its message failed
  await expect.poll(async () => ((await state(rm)) ?? { out: [] }).out.map((m: { status: string; ref: string; kind: string }) => [m.kind, m.ref, m.status]), { timeout: 10000 }).toEqual([['action', 'CRM-CMP-2102', 'failed']]);
  await outbox(adm); const row = adm.locator('[data-xs-out="MSG-001"]'); await expect(row).toContainText('CRM-CMP-2102'); await expect(row).toContainText('Action created'); await expect(row).toContainText('Failed'); await expect(row.locator('td').nth(5)).toHaveText('1');
  await qa(adm, 'xs-outfail'); await adm.getByTestId('xs-retry-MSG-001').click(); await toast(adm, /Message MSG-001 failed again/); await expect(row).toContainText('Failed'); await expect(row.locator('td').nth(5)).toHaveText('2');
  await qa(adm, 'xs-outfail', false); await adm.getByTestId('xs-retry-MSG-001').click(); await toast(adm, /Message MSG-001 delivered after a retry/); await expect(row).toContainText('Retried'); await expect(row.locator('td').nth(5)).toHaveText('3'); await expect(adm.getByTestId('xs-retry-MSG-001')).toHaveCount(0);
  await adm.goto('/#/audit'); await adm.getByRole('textbox', { name: 'Search user, action, object or ID' }).fill('outbound'); await expect(adm.getByText('Retried an outbound message').first()).toBeVisible({ timeout: 20000 });
  await noOverflow(adm); for (const p of [adm, rm]) expect(errors.get(p)).toEqual([]);
});

test('[XS-15] adm 1440: an event without a mapping, a duplicate, an old event and an unknown customer: each scenario adds its event; the queue and the run summary say what happened', async ({ context }) => {
  const page = await newPage(context, 'adm'); await integration(page);
  await qa(page, 'xs-nomap'); await toast(page, /Event WMS-NEW-5101 received/); await expect(queueRow(page, 'XEV-901')).toContainText('No mapping');
  await qa(page, 'xs-dup'); await qa(page, 'xs-stale'); await qa(page, 'xs-unknown'); expect((await state(page)).events.map((e: { id: string }) => e.id)).toEqual(['XEV-901', 'XEV-902', 'XEV-903', 'XEV-904']);
  await monitoring(page); await page.getByTestId('rn-run').click(); await toast(page, /on hold/);
  await expect(page.getByTestId('xs-run-sum')).toContainText('1 processed (0 merged with a rule signal), 0 repeated, 1 too old, 1 unknown customer, 0 skipped, 1 waiting');
  await integration(page); await expect(queueRow(page, 'XEV-901')).toBeVisible(); await expect(page.locator('[data-xs-q]')).toHaveCount(1); expect(errors.get(page)).toEqual([]);
});

test('[XS-15] adm 1440: a duplicate delivery of an event is processed once and counted', async ({ context }) => {
  const page = await newPage(context, 'adm'); await integration(page); await page.getByTestId('xs-demo').click(); await toast(page, /12 demo events received/);
  await monitoring(page); await page.getByTestId('rn-run').click(); await toast(page, /on hold/);
  await expect(page.getByTestId('xs-run-sum')).toContainText('7 processed (0 merged with a rule signal), 1 repeated, 1 too old, 0 unknown customer, 1 skipped, 2 waiting');
  expect(errors.get(page)).toEqual([]);
});

test('[XS-15] adm 1440: a source of events that is disconnected is not processed: the events wait, the Monitoring card lists them, and they are processed once the source is connected again', async ({ context }) => {
  const page = await newPage(context, 'adm'); await integration(page); await page.getByTestId('xs-demo').click(); await toast(page, /12 demo events received/); await qa(page, 'xs-down'); await toast(page, /CRM is disconnected/);
  await expect(page.locator('[data-xs-q]')).toHaveCount(8); await expect(queueRow(page, 'XEV-001')).toContainText('Source not connected'); await expect(page.getByTestId('xs-qmap-XEV-001')).toHaveCount(0);
  await monitoring(page); const card = page.locator('[data-int-imp="EXT:CRM"]'); await expect(card).toContainText('External events'); await expect(card).toContainText('6 events'); await expect(card).toContainText('CRM');
  await page.getByTestId('rn-run').click(); await toast(page, /on hold/); await expect(page.getByText('6 events from CRM are waiting because the source is not connected.')).toBeVisible();
  await expect(page.getByTestId('xs-run-sum')).toContainText('2 processed'); await page.evaluate(() => { location.hash = '#/integration/sources'; }); await page.getByTestId('di-restore-CRM').click(); await toast(page, /connected again/);
  await page.getByTestId('di-load-CRM').click(); await page.evaluate(() => { location.hash = '#/integration/signals'; }); await page.getByTestId('xs-proc').click(); await toast(page, /Processed the external events: 5 opportunities created/); expect(errors.get(page)).toEqual([]);
});

test('[XS-15] adm 1440: a mapping that is not valid is refused and nothing is saved; a mapping that changed meanwhile is refused as a conflict', async ({ context }) => {
  const page = await newPage(context, 'adm'); await integration(page); await qa(page, 'xs-invalid');
  await page.getByTestId('xs-add').click(); const dr = page.locator('.ct'); await dr.locator('#xs-code').fill('lower case'); await dr.getByTestId('xs-map-save').click(); await expect(dr.getByText('Use capital letters, digits and underscores, 2 to 40 characters.')).toBeVisible();
  await dr.locator('#xs-code').fill('WMS_NEW_ALERT'); await dr.getByTestId('xs-map-save').click(); await expect(dr.getByText('Choose a signal type from the list.')).toBeVisible(); expect(await stored(page)).toBeNull();
  await page.locator('.ct').getByRole('button', { name: 'Cancel' }).click(); await page.getByRole('button', { name: 'Leave' }).click();   // DR-06: the form was changed, so leaving asks first
  await expect(page.locator('[data-xs-map]')).toHaveCount(2); await qa(page, 'xs-invalid', false); await qa(page, 'xs-conflict');
  await page.getByTestId('xs-edit-EXT:WMS:WMS_MATURITY').click(); await page.locator('.ct').getByTestId('xs-map-save').click(); await toast(page, /The mapping changed meanwhile/); await expect(page.locator('#xs-code')).toHaveCount(0); expect(await stored(page)).toBeNull();
  expect(errors.get(page)).toEqual([]);
});

test('[XS-15] adm 1440: the permission is withdrawn while the page is open: every command is refused and nothing changes', async ({ context }) => {
  const page = await newPage(context, 'adm'); await integration(page); await qa(page, 'xs-noperm');
  await page.getByTestId('xs-demo').click(); await toast(page, /does not have permission/); expect(await stored(page)).toBeNull();
  await page.getByTestId('xs-pause-EXT:WMS:WMS_MATURITY').click(); await expect(map(page, 'EXT:WMS:WMS_MATURITY')).toContainText('Active'); await page.getByTestId('xs-add').click(); await expect(page.locator('#xs-code')).toHaveCount(0);
  await page.getByTestId('xs-stale-btn').click(); await expect(page.locator('#xs-stale-in')).toHaveCount(0); await page.getByTestId('xs-up-external').click(); expect(await stored(page)).toBeNull(); expect(errors.get(page)).toEqual([]);
});

test('[XS-15] adm 1440: damaged saved signals (at load, and by the scenario) are thrown away with a message and the defaults apply; Reset demo data clears them', async ({ context }) => {
  const dmg = await newPage(context, 'adm', VPS[0]!, 'light', { [KEY]: { v: 99, events: 'broken' } }); await integration(dmg); await toast(dmg, /saved external signals were damaged/); await expect(dmg.locator('[data-xs-map]')).toHaveCount(2);
  const page = await newPage(context, 'adm'); await integration(page); await page.getByTestId('xs-demo').click(); await toast(page, /12 demo events received/);
  await qa(page, 'xs-corrupt'); await toast(page, /saved external signals were damaged/); await expect(page.getByTestId('xs-sum')).toHaveText('No external event has been received yet.');
  await page.getByTestId('xs-demo').click(); await toast(page, /12 demo events received/); expect(await stored(page)).not.toBeNull();
  await monitoring(page); await page.getByTestId('rn-reset').click(); await page.getByRole('alertdialog').getByRole('button', { name: 'Reset', exact: true }).click(); await toast(page, /Demo data restored/);
  expect(await stored(page)).toBeNull(); await integration(page); await expect(page.getByTestId('xs-sum')).toHaveText('No external event has been received yet.'); expect(errors.get(page)).toEqual([]); expect(errors.get(dmg)).toEqual([]);
});

test('[XS-09] adm 1440: the performance per mapping has the funnel, the sample and the flag of a rule, with the source label; Pause switches the mapping off in Kora and says the source system is not changed', async ({ context }) => {
  const page = await newPage(context, 'adm', VPS[0]!, 'light', { [RUN]: extRun }); await monitoring(page);
  const card = page.getByRole('heading', { name: 'Performance by external mapping' }); await expect(card).toBeVisible(); const row = page.getByTestId('xp-row-EXT:CRM:CRM_CAMPAIGN_RESP-1');
  await expect(row).toContainText('CRM_CAMPAIGN_RESP'); await expect(row).toContainText('CRM'); await expect(row).toContainText('Needs review'); await expect(row.locator('td').nth(4)).toHaveText('6'); await expect(page.getByText('the rule or alert in the source system is not changed').first()).toBeVisible();
  await expect(page.locator('[data-testid^="pf-row-"]')).toHaveCount(0); await noOverflow(page);   // the table of the rules does not list a mapping
  await page.getByTestId('xp-pause-EXT:CRM:CRM_CAMPAIGN_RESP').click(); await toast(page, /paused in Kora\. The source system is not changed/); await expect(row).toContainText('Paused'); expect((await state(page)).maps.find((m: { code: string }) => m.code === 'CRM_CAMPAIGN_RESP')).toMatchObject({ active: false, ver: 2 });
  await page.getByTestId('xp-pause-EXT:CRM:CRM_CAMPAIGN_RESP').click(); await expect(row).toContainText('Active');
  await page.goto('/#/audit'); await page.getByRole('textbox', { name: 'Search user, action, object or ID' }).fill('signal mapping'); await expect(page.getByText('Paused or resumed a signal mapping').first()).toBeVisible({ timeout: 20000 });
  expect(errors.get(page)).toEqual([]);
});

for (const [vp, theme] of [[VPS[0]!, 'light'], [VPS[1]!, 'dark']] as const) {
  test(`[XS-16] rm ${vp.width} ${theme}: an opportunity that an event made without the number its source reports shows neutral texts, never "0 days"; with the number it shows it`, async ({ context }) => {
    const opp = (id: string, n?: number) => ({ id, cid: 'CUS-0002', type: 'maturity', pri: 'high', score: 60, status: 'new', created: '2026-10-03', expiry: '2026-11-02', due: '2026-10-03', product: 'Time Deposit', a: 0.5, b: n ?? 0, ch: 'phone', rm: 'Andi Wijaya',
      src: { run: 'RUN-2026-10-03', date: '2026-10-03', F: n === undefined ? {} : { maturity_days: n }, signals: [{ id: 'SIG-' + id, rule: 'EXT:WMS:WMS_MATURITY', ver: 1, sev: 'high', name: 'WMS · WMS_MATURITY', why: 'Time deposit matures soon', origin: 'external', source: 'WMS', ref: 'W-' + id, code: 'WMS_MATURITY', sigType: 'maturity' }] } });
    const run = { v: 3, today: '2026-10-03', runs: [], signals: [], opps: [opp('OPP-0301'), opp('OPP-0302', 9)], exp: [], ov: {}, flags: [], seen: {}, sim: [], th: null };
    const page = await newPage(context, 'rm', vp, theme, { [RUN]: run });
    await page.goto('/#/opportunities/OPP-0301'); await expect(page.getByText('Assigned to')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('body')).toContainText('is approaching maturity'); await expect(page.locator('body')).not.toContainText(/in 0 days|matures in 0/); await noOverflow(page);
    await page.getByRole('tab', { name: /Reason/ }).click(); await expect(page.locator('body')).not.toContainText(/in 0 days|\b0 days\b/);
    await page.goto('/#/opportunities/OPP-0302'); await expect(page.getByText('Assigned to')).toBeVisible({ timeout: 20000 }); await expect(page.locator('body')).toContainText('matures in 9 days');
    await page.evaluate(() => { localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: 'light', lang: 'id' })); }); await page.goto('/#/opportunities/OPP-0301'); await page.reload(); await expect(page.getByText('mendekati jatuh tempo').first()).toBeVisible({ timeout: 20000 }); await expect(page.locator('body')).not.toContainText(/dalam 0 hari/);
    expect(errors.get(page)).toEqual([]);
  });
}

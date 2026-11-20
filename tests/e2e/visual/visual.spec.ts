// Visual regression of the key pages and components (docs/design-system/rules-register.md, "Test penjaga"). Snapshots: tests/e2e/__screenshots__/. 1440x900 and 390x844, light and dark.
// Compare: `npm run test:visual`. Update ONLY with `npm run test:visual:update -- "reason"` (it writes the reason to docs/migration-log.md). Never accept a broken screen as the baseline.
import { expect, test, type Page } from '@playwright/test';
import { tol } from './tolerance';
import { perfState, type PerfKind } from './perfState';
import { XS_DEFAULT_MAPS, xsDemoEvents } from '../../../src/domain/integration/external.ts';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
const VIEWPORTS = [{ k: 'desktop', width: 1440, height: 900 }, { k: 'phone', width: 390, height: 844 }];
const THEMES = ['light', 'dark'] as const;

async function open(page: Page, role: string | null, hash: string, vp: { width: number; height: number }, theme: string) {
  await page.setViewportSize({ width: vp.width, height: vp.height });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-10-02T09:00:00'));   // the Home greeting (Good morning / evening) depends on the hour
  await page.addInitScript(([r, n, th]) => {
    localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th }));
    if (r && !sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }
  }, [role, role ? NAME[role] : '', theme]);
  await page.goto('/' + hash);
  await page.locator(role ? 'aside.sb, nav.bn' : '.lg, form, #u').first().waitFor({ timeout: 25000 });
  await expect(page.locator('#pgVeil')).not.toHaveClass(/\bon\b/, { timeout: 10000 });
  await page.waitForTimeout(900);
}
// [VR-05] A snapshot is taken only when the page is stable: the fonts (the icon font draws every badge icon and chip icon) are ready, two animation frames passed, and the document height and the height of the target are equal
// in two reads 200ms apart. Under four parallel workers a screenshot taken a few frames early differed by a few pixels from run to run (and passed alone); never loosen the tolerance for that.
async function stable(page: Page, sel?: string) {
  await page.evaluate(() => document.fonts.ready.then(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))));
  const read = () => page.evaluate((q) => [document.documentElement.scrollHeight, q ? (document.querySelector(q) as HTMLElement | null)?.getBoundingClientRect().height ?? 0 : 0, window.scrollY].join(), sel ?? '');
  for (let i = 0; i < 20; i++) { const a = await read(); await page.waitForTimeout(200); if (a === await read()) return; }
}
const shot = async (page: Page, name: string, opts: { full?: boolean } = {}) => { await stable(page); await expect(page).toHaveScreenshot(name + '.png', { animations: 'disabled', caret: 'hide', fullPage: !!opts.full, ...tol(name) }); };

for (const vp of VIEWPORTS) for (const theme of THEMES) {
  const tag = `${vp.k}-${theme}`;
  for (const role of Object.keys(NAME)) test(`home ${role} ${tag}`, async ({ page }) => { await open(page, role, '#/home', vp, theme); await shot(page, `home-${role}-${tag}`); });
  test(`products list ${tag}`, async ({ page }) => { await open(page, 'sup', '#/catalog', vp, theme); await expect(page.locator('#ktbl-products')).toBeVisible(); await page.waitForTimeout(400); await shot(page, `products-list-${tag}`); });
  test(`product detail ${tag}`, async ({ page }) => {
    await open(page, 'sup', '#/catalog/RDPT-D02', vp, theme); await expect(page.locator('[data-chart="pd-nav"] svg').first()).toBeVisible({ timeout: 15000 }); await expect(page.locator('[data-chart="pd-comp-b"] svg').first()).toBeVisible(); await page.waitForTimeout(600); await shot(page, `product-detail-${tag}`, { full: true });
  });
  test(`help front page ${tag}`, async ({ page }) => { await open(page, 'rm', '#/help', vp, theme); await expect(page.locator('.dshero.top')).toBeVisible(); await expect(page.locator('.hcb').first()).toBeVisible(); await page.waitForTimeout(400); await shot(page, `help-front-${tag}`, { full: true }); });
  test(`execution routing ${tag}`, async ({ page }) => { await open(page, 'adm', '#/integration/routing', vp, theme); await expect(page.locator('[data-xr-route]').first()).toBeVisible(); await page.waitForTimeout(400); await shot(page, `exec-routing-${tag}`); });
  const agree = async (page: Page) => {
    await page.locator('#atbl tbody').getByRole('button', { name: 'Complete', exact: true }).first().click(); const dw = page.locator('aside.drawer'); await expect(dw).toBeVisible();
    await dw.locator('[role="combobox"][aria-label="Outcome"]').click(); await page.locator('.fpop-fix [role="option"][data-v="agreed"]').click(); await dw.locator('select[aria-label="Product category"]').selectOption('td'); await dw.locator('select[aria-label="Deposit product"]').selectOption({ index: 1 });
    await dw.locator('#xr-amount').fill('250000000'); await dw.locator('select[aria-label="Interest paid to"]').selectOption({ index: 1 }); return dw;
  };
  test(`outcome customer agreed ${tag}`, async ({ page }) => { await open(page, 'rm', '#/activities', vp, theme); await expect(page.locator('#atbl')).toBeVisible(); const dw = await agree(page); await page.waitForTimeout(400); await expect(dw.getByText('Operations deposit team')).toBeVisible(); await shot(page, `exec-outcome-${tag}`); });
  test(`execution request card ${tag}`, async ({ page }) => {
    await open(page, 'rm', '#/activities', vp, theme); await expect(page.locator('#atbl')).toBeVisible(); const dw = await agree(page); await dw.getByRole('button', { name: 'Save and send request' }).click(); await expect(dw.locator('.state.ok')).toBeVisible({ timeout: 10000 });
    await dw.locator('a[href^="#/opportunities/OPP-"]').click(); await expect(page.locator('.card', { hasText: 'Execution request REQ-0001' })).toBeVisible({ timeout: 15000 }); await page.waitForTimeout(600); await shot(page, `exec-card-${tag}`, { full: true });
  });
  test(`opportunities kanban ${tag}`, async ({ page }) => { await open(page, 'rm', '#/opportunities', vp, theme); await expect(page.getByTestId('kanban')).toBeVisible(); await shot(page, `opp-kanban-${tag}`); });
  test(`opportunities table ${tag}`, async ({ page }) => {
    await open(page, 'rm', '#/opportunities', vp, theme); await page.locator('#oppview').getByRole('radio', { name: /Table/ }).click(); await expect(page.locator('#otbl')).toBeVisible(); await page.waitForTimeout(400); await shot(page, `opp-table-${tag}`);
  });
  test(`opportunity detail ${tag}`, async ({ page }) => { await open(page, 'rm', '#/opportunities/OPP-0002', vp, theme); await shot(page, `opp-detail-${tag}`); });
  test(`customer 360 ${tag}`, async ({ page }) => { await open(page, 'rm', '#/customers/CUS-0001', vp, theme); await shot(page, `customer-360-${tag}`); });
  test(`signal rules list ${tag}`, async ({ page }) => { await open(page, 'adm', '#/rules', vp, theme); await shot(page, `signal-rules-${tag}`); });
  // MN-01 / MN-02 (DS 2.12): the row menu of a table and the ⋮ menu of the condition builder, open
  test(`row menu signal rules ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/rules', vp, theme); await page.addStyleTag({ content: '.toast{display:none}' });
    const t = page.getByRole('button', { name: 'More actions' }).first(); await t.scrollIntoViewIfNeeded(); await t.click(); await expect(page.locator('.pop[role=menu]')).toBeVisible(); await page.mouse.move(vp.width - 4, 4); await shot(page, `rowmenu-rules-${tag}`);
  });
  test(`row menu opportunity table ${tag}`, async ({ page }) => {
    await open(page, 'rm', '#/opportunities', vp, theme); await page.addStyleTag({ content: '.toast{display:none}' }); await page.locator('#oppview').getByRole('radio', { name: /Table/ }).click(); await expect(page.locator('#otbl')).toBeVisible();
    const t = page.locator('#otbl').getByRole('button', { name: 'More actions' }).first(); await t.scrollIntoViewIfNeeded(); await t.click(); await expect(page.locator('.pop[role=menu]')).toBeVisible(); await page.mouse.move(vp.width - 4, 4); await shot(page, `rowmenu-opp-${tag}`);
  });
  test(`condition builder menu ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/rules/new', vp, theme); await page.addStyleTag({ content: '.toast{display:none}' }); await page.locator('#srstp .wz-b').nth(1).click(); await page.getByRole('button', { name: 'Add group' }).first().click();
    await page.getByRole('button', { name: 'Move and edit' }).nth(1).click(); await expect(page.locator('.srpop')).toBeVisible(); await page.mouse.move(vp.width - 4, 4); await shot(page, `builder-menu-${tag}`);
  });
  // RL-08 (DS 2.12): the Delete button of the detail page of a draft of the maker, the Delete button next to Withdraw on a proposal, and the confirmation
  const myDraft = async (page: Page, propose: boolean) => {
    await open(page, 'rm', '#/rules', vp, theme); await page.addStyleTag({ content: '.toast{display:none}' });
    const r = page.locator('tr', { hasText: 'SRL-001' }).first(); await r.scrollIntoViewIfNeeded(); await r.getByRole('button', { name: 'More actions' }).click(); await page.locator('.pop[role=menu]').getByRole('button', { name: 'Duplicate as new draft' }).click();
    await expect(page.locator('#srstp')).toBeVisible({ timeout: 20000 });
    if (propose) { await page.locator('#srstp .wz-b').nth(4).click(); await page.getByRole('button', { name: /^Propose/ }).last().click(); await expect(page.getByText(/proposal|Proposal/).first()).toBeVisible({ timeout: 20000 }); }
    await page.evaluate(() => { location.hash = '#/rules/SRL-011'; }); await expect(page.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 }); await page.addStyleTag({ content: '.toast{display:none}' }); await page.mouse.move(vp.width - 4, 4); await page.waitForTimeout(500);
  };
  test(`rule delete button draft ${tag}`, async ({ page }) => { await myDraft(page, false); await expect(page.getByTestId('sr-summary').getByRole('button', { name: 'Delete rule' })).toBeVisible(); await shot(page, `rule-delete-draft-${tag}`); });
  test(`rule delete button proposal ${tag}`, async ({ page }) => { await myDraft(page, true); await expect(page.getByTestId('sr-summary').getByRole('button', { name: 'Delete rule' })).toBeVisible(); await page.getByRole('tab', { name: /Proposal/ }).click(); await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300); await shot(page, `rule-delete-proposal-${tag}`); });
  test(`rule delete confirm ${tag}`, async ({ page }) => { await myDraft(page, false); await page.getByTestId('sr-summary').getByRole('button', { name: 'Delete rule' }).click(); await expect(page.locator('#srcfmodal')).toBeVisible(); await page.mouse.move(vp.width - 4, 4); await shot(page, `rule-delete-confirm-${tag}`); });
  // RL-02 (DS 2.143): the Proposal tab of the revision of SRL-004, proposed by Maya Putri, for the Branch Manager: the proposal flow with its fourth step, Approve and Reject
  test(`rule proposal tab ${tag}`, async ({ page }) => { await open(page, 'sup', '#/rules/SRL-004', vp, theme); await page.getByRole('tab', { name: /Proposal/ }).click(); await expect(page.locator('.odbody').getByRole('button', { name: 'Reject' })).toBeVisible(); await shot(page, `rule-proposal-tab-${tag}`); });
  // AC-01, AC-02 (DS 2.144): the Branch Manager list with the tab Needs my action and the soft row that says what waits
  test(`signal rules action ${tag}`, async ({ page }) => { await open(page, 'sup', '#/rules', vp, theme); await expect(page.locator('#ktbl-sr tr.tr-act')).toHaveCount(1); await page.addStyleTag({ content: '.toast{display:none}' }); await shot(page, `signal-rules-action-${tag}`); });
  // RN-14 (DS 1.95): the Monitoring tab before and after the daily run (admin), and the detail of an opportunity the run made (RM, tab Reason & evidence, "Created by rule")
  const runUi = async (page: Page) => { await page.getByRole('tab', { name: /Monitoring/ }).click(); await expect(page.getByRole('heading', { name: 'Daily run' })).toBeVisible(); await page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none}' }); };   // the sticky bars would be drawn inside the tall element
  const cardShot = async (page: Page, name: string) => { const c = page.locator('.card', { has: page.getByRole('heading', { name: 'Daily run' }) }).first(); await c.scrollIntoViewIfNeeded(); await stable(page); await expect(c).toHaveScreenshot(name + '.png', { animations: 'disabled', caret: 'hide', ...tol(name) }); };
  test(`rules monitoring before run ${tag}`, async ({ page }) => { await open(page, 'adm', '#/rules', vp, theme); await runUi(page); await cardShot(page, `rules-monitoring-before-${tag}`); });
  test(`rules monitoring after run ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/rules', vp, theme); await runUi(page);
    await page.getByTestId('rn-run').click(); await page.getByTestId('rn-conf-SRL-002').click(); await expect(page.getByText('Run done')).toBeVisible(); await cardShot(page, `rules-monitoring-after-${tag}`);
  });
  test(`opportunity detail from run ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/rules', vp, theme); await runUi(page);
    await page.getByTestId('rn-run').click(); await page.getByTestId('rn-conf-SRL-002').click(); await expect(page.getByText('Run done')).toBeVisible();
    await page.evaluate((n) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); }, NAME.rm);
    await page.goto('/#/opportunities/OPP-0091'); await page.reload(); await page.locator('aside.sb, nav.bn').first().waitFor({ timeout: 25000 }); await expect(page.locator('#pgVeil')).not.toHaveClass(/\bon\b/, { timeout: 10000 });
    await page.getByRole('tab', { name: /Reason/ }).click(); await expect(page.getByRole('heading', { name: 'Created by rule' })).toBeVisible(); await page.addStyleTag({ content: '.toast{display:none}' }); await page.waitForTimeout(600);
    await shot(page, `opp-detail-run-${tag}`);
  });
  // RC-xx (DS 1.99): the Recommendation candidates of a rule: the editor section (empty, filled, with an error), the example recommendations in the result drawer, and the origin of a candidate in the opportunity of a run
  const rcEditor = async (page: Page, bar = false) => { await page.locator('#srstp button').nth(2).click(); await expect(page.locator('#srd-why')).toBeVisible(); await page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none}' + (bar ? '' : ' .odbar{display:none}') }); };
  const rcSave = async (page: Page) => { await page.locator('#rc-drawer').getByRole('button', { name: 'Save candidate' }).click(); await expect(page.locator('#rc-drawer')).toHaveCount(0); };   // DK-31: the drawer of a candidate
  const rcShot = async (page: Page, name: string, sel = '#rcsec') => { const c = page.locator(sel); await page.mouse.move(vp.width - 2, vp.height - 2); await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await c.scrollIntoViewIfNeeded(); await stable(page); await expect(c).toHaveScreenshot(name + '.png', { animations: 'disabled', caret: 'hide', ...tol(name) }); };
  test(`rule editor candidates empty ${tag}`, async ({ page }) => { await open(page, 'adm', '#/rules/SRL-002/edit', vp, theme); await rcEditor(page); await rcShot(page, `rc-editor-empty-${tag}`); });
  test(`rule editor candidates filled ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/rules/SRL-002/edit', vp, theme); await rcEditor(page); await page.getByRole('button', { name: 'Add recommendation candidates' }).click(); await rcSave(page);
    await page.getByRole('button', { name: 'Add candidate' }).click(); const dw = page.locator('#rc-drawer');
    await dw.getByRole('combobox', { name: /^Asset class$/, includeHidden: true }).and(dw.locator('select')).selectOption('mf'); await dw.getByRole('combobox', { name: /^Product$/, includeHidden: true }).and(dw.locator('select')).selectOption('RDPU-D01'); await dw.getByRole('combobox', { name: /Amount/, includeHidden: true }).and(dw.locator('select')).selectOption('fixed'); await dw.locator('#rc-fixed').fill('500000000'); await dw.getByRole('button', { name: 'WhatsApp' }).click(); await rcSave(page);
    await rcShot(page, `rc-editor-filled-${tag}`);
  });
  test(`rule editor candidates error ${tag}`, async ({ page }) => {   // DK-31: the drawer checks a candidate before it goes in the table
    await open(page, 'adm', '#/rules/SRL-002/edit', vp, theme); await rcEditor(page); await page.getByRole('button', { name: 'Add recommendation candidates' }).click();
    await page.locator('#rc-drawer #rc-pct').fill('0'); await page.locator('#rc-drawer').getByRole('button', { name: 'Save candidate' }).click();
    await expect(page.getByText(/percent above 0/).first()).toBeVisible(); await rcShot(page, `rc-editor-error-${tag}`, '#rc-drawer');
  });
  test(`rule result drawer with examples ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/rules/SRL-002/edit', vp, theme); await rcEditor(page, true); await page.getByRole('button', { name: 'Add recommendation candidates' }).click(); await rcSave(page);
    await page.getByRole('button', { name: 'Add candidate' }).click(); await page.locator('#rc-drawer').getByRole('combobox', { name: /^Product$/, includeHidden: true }).and(page.locator('#rc-drawer select')).selectOption('RDS-D04'); await rcSave(page);
    await page.getByRole('button', { name: 'View result' }).click(); const d = page.locator('#srresdrawer'); await expect(d).toBeVisible({ timeout: 15000 });
    await d.locator('tr[data-srx]').first().getByRole('button', { name: 'More information' }).click(); const inf = page.locator('#srresinfo'); await expect(inf.getByText('Example recommendations').first().or(inf.getByText('Recommended').first())).toBeVisible();   // DT-14: the drawer of the customer
    await page.addStyleTag({ content: '.toast{display:none}' }); const row = inf.locator('.db'); await stable(page); await expect(row).toHaveScreenshot(`rc-result-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`rc-result-${tag}`) });
  });
  test(`rule result card no match ${tag}`, async ({ page }) => {   // DT-14: the drawer of a customer of the tab Not matched (facts, reason, the check of the conditions)
    await open(page, 'adm', '#/rules', vp, theme); await page.locator('tr', { hasText: 'SRL-001' }).first().getByRole('button', { name: 'View result' }).click(); const d = page.locator('#srresdrawer'); await expect(d).toBeVisible({ timeout: 15000 });   // the cards are the drawer's (DT-12)
    await d.getByRole('tab', { name: /Not matched/ }).click(); await d.locator('tr[data-srx]').first().getByRole('button', { name: 'More information' }).click(); const inf = page.locator('#srresinfo'); await expect(inf.locator('table')).toBeVisible();
    await page.addStyleTag({ content: '.toast{display:none}' }); const row = inf.locator('.db'); await stable(page); await expect(row).toHaveScreenshot(`sr-result-nomatch-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`sr-result-nomatch-${tag}`) });
  });
  test(`rule result table ${tag}`, async ({ page }) => {   // DT-12: the Overview tab, the customers as a table with a button More information
    await open(page, 'adm', '#/rules/SRL-001', vp, theme); const d = page.locator('#srresinline'); await expect(d).toBeVisible({ timeout: 15000 });
    await page.addStyleTag({ content: '.toast{display:none}' }); const tbl = d.locator('.tw'); await tbl.scrollIntoViewIfNeeded(); await stable(page); await expect(tbl).toHaveScreenshot(`sr-result-table-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`sr-result-table-${tag}`) });
  });
  test(`rule result more information ${tag}`, async ({ page }) => {   // DT-12: the drawer More information
    await open(page, 'adm', '#/rules/SRL-001', vp, theme); const d = page.locator('#srresinline'); await expect(d).toBeVisible({ timeout: 15000 });
    await d.locator('tbody tr[data-srx]').first().getByRole('button', { name: 'More information' }).click(); const dr = page.locator('#srresinfo'); await expect(dr).toBeVisible(); await page.waitForTimeout(600);
    await page.addStyleTag({ content: '.toast{display:none}' }); await stable(page); await expect(dr).toHaveScreenshot(`sr-result-info-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`sr-result-info-${tag}`) });
  });
  test(`opportunity detail from rule candidates ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/rules/SRL-002/edit', vp, theme); await rcEditor(page); await page.getByRole('button', { name: 'Add recommendation candidates' }).click(); await rcSave(page);
    await page.locator('#srstp button').nth(4).click(); await page.getByRole('button', { name: /^Propose/ }).click(); await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('kora.react.srules') || '[]') as { id: string; rev?: { status: string } | null }[])).find((r) => r.id === 'SRL-002')?.rev?.status, { timeout: 10000 }).toBe('proposed');   // the toasts are hidden on this page
    const sup = await page.context().newPage(); await open(sup, 'sup', '#/rules/SRL-002', vp, theme); await sup.getByRole('tab', { name: /Proposal/ }).click(); await sup.locator('.odbody').getByRole('button', { name: 'Approve' }).click(); await expect(sup.locator('.toast').filter({ hasText: /approved/i }).first()).toBeVisible({ timeout: 10000 }); await sup.close();   // RL-02: a Branch Manager approves, the Administrator publishes
    await page.goto('/#/rules/SRL-002'); await page.reload(); await expect(page.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 }); await page.getByRole('tab', { name: /Proposal/ }).click(); await page.locator('.odbody').getByRole('button', { name: 'Publish', exact: true }).click();
    const any = page.getByRole('button', { name: 'Publish anyway' }); if (await any.isVisible().catch(() => false)) await any.click();
    await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('kora.react.srules') || '[]') as { id: string; ver: number }[])).find((r) => r.id === 'SRL-002')?.ver, { timeout: 10000 }).toBeGreaterThan(1);
    await page.goto('/#/rules'); await runUi(page); await page.getByTestId('rn-run').click(); await page.getByTestId('rn-conf-SRL-002').click(); await expect(page.getByText('Run done')).toBeVisible();
    await page.evaluate((n) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); }, NAME.rm);
    await page.goto('/#/opportunities/OPP-0091'); await page.reload(); await page.locator('aside.sb, nav.bn').first().waitFor({ timeout: 25000 }); await expect(page.locator('#pgVeil')).not.toHaveClass(/\bon\b/, { timeout: 10000 });
    await page.locator('.rxp-more').nth(1).click(); const d = page.getByRole('dialog', { name: 'Recommendation detail' });   // #1 is the verify step; #2 is the candidate of the rule
    await expect(d.getByText(/From rule SRL-002/)).toBeVisible(); await d.getByText(/From rule SRL-002/).scrollIntoViewIfNeeded(); await page.addStyleTag({ content: '.toast{display:none}' }); await stable(page);
    await expect(d).toHaveScreenshot(`rc-opp-origin-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`rc-opp-origin-${tag}`) });
  });
  // PM-14 (DS 1.97): the Performance card in its three states, the flag in the Library, the Ignore drawer with its error, and the score of a run opportunity with the history of its rule. The stored state is built by `perfState`.
  // P4 (DS 2.01): the stored run state is dated 2026-10-20; the sources must be loaded on that day, or they are stale there (rule DI-04) and the Hits column of the Library shows 0, which shifts the columns by a sub-pixel (these snapshots are about performance, not about the sources)
  const freshSources = { v: 1, src: Object.fromEntries(['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master'].map((n) => [n, { conn: 'connected', last: '2026-10-19', thr: 2 }])) };
  const withState = async (page: Page, kind: PerfKind) => { await page.addInitScript(([v, i]) => { localStorage.setItem('kora.react.rundaily', v as string); localStorage.setItem('kora.react.integration', JSON.stringify(i)); }, [perfState(kind), freshSources]); };
  const perfCard = async (page: Page, name: string) => { await page.getByRole('tab', { name: /Monitoring/ }).click(); await page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none}' }); const c = page.locator('.card', { has: page.getByRole('heading', { name: 'Performance (from outcomes)' }) }).first(); await expect(c).toBeVisible(); await c.scrollIntoViewIfNeeded(); await stable(page); await expect(c).toHaveScreenshot(name + '.png', { animations: 'disabled', caret: 'hide', ...tol(name) }); };
  for (const kind of ['young', 'healthy', 'review'] as const) test(`performance ${kind} ${tag}`, async ({ page }) => { await withState(page, kind); await open(page, 'adm', '#/rules', vp, theme); await perfCard(page, `perf-${kind === 'young' ? 'insufficient' : kind}-${tag}`); });
  test(`performance flag in the library ${tag}`, async ({ page }) => {
    await withState(page, 'review'); await open(page, 'adm', '#/rules', vp, theme); await page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none}' });
    const c = page.locator('td', { has: page.getByTestId('pf-flag-SRL-002') }).first(); await expect(c).toBeVisible(); await c.scrollIntoViewIfNeeded(); await stable(page); await expect(c).toHaveScreenshot(`perf-library-flag-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`perf-library-flag-${tag}`) });
  });
  test(`performance ignore drawer ${tag}`, async ({ page }) => {
    await withState(page, 'review'); await open(page, 'adm', '#/rules/SRL-002', vp, theme); await page.addStyleTag({ content: '.toast{display:none}' });
    await page.getByTestId('pf-ignore-SRL-002-1').click(); await page.getByTestId('pf-ignore-go').click(); await expect(page.getByText('Enter a note.')).toBeVisible(); await page.waitForTimeout(400); await stable(page);
    await expect(page.locator('aside.drawer')).toHaveScreenshot(`perf-ignore-drawer-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`perf-ignore-drawer-${tag}`) });
  });
  // PM-16 (DS 1.98): the limits drawer (valid, with an error, with the effect on the flags) and the note of the limits in force for a role that cannot change them. The state is built by `perfState`.
  // (the drawer is found by its tag: this spec may not contain the word that names the setting, VR-01)
  const thOpen = async (page: Page) => { await page.getByRole('tab', { name: /Monitoring/ }).click(); await page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none} .qa{display:none}' }); await page.getByTestId('pf-th').click(); await expect(page.locator('aside.drawer')).toBeVisible(); };
  const thShot = async (page: Page, name: string) => { await page.waitForTimeout(400); await stable(page); await expect(page.locator('aside.drawer')).toHaveScreenshot(name + '.png', { animations: 'disabled', caret: 'hide', ...tol(name) }); };
  test(`performance limits drawer ${tag}`, async ({ page }) => { await withState(page, 'review'); await open(page, 'adm', '#/rules', vp, theme); await thOpen(page); await thShot(page, `perf-th-drawer-${tag}`); });
  test(`performance limits drawer error ${tag}`, async ({ page }) => {
    await withState(page, 'review'); await open(page, 'adm', '#/rules', vp, theme); await thOpen(page); await page.locator('#pt-minSample').fill('0'); await page.locator('#pt-windowDays').fill('10'); await page.locator('#pt-engagedPct').fill('5.5');
    await expect(page.getByText('Enter a whole number from 1 to 100.')).toBeVisible(); await thShot(page, `perf-th-error-${tag}`);
  });
  test(`performance limits drawer preview ${tag}`, async ({ page }) => {
    await withState(page, 'review'); await open(page, 'adm', '#/rules', vp, theme); await thOpen(page); await page.locator('#pt-engagedPct').fill('5'); await page.locator('#pt-convertedPct').fill('0');
    await expect(page.getByTestId('pt-preview')).toContainText('0 newly flagged, 1 flag(s) would clear.'); await thShot(page, `perf-th-preview-${tag}`);
  });
  test(`performance limits note ${tag}`, async ({ page }) => {
    await withState(page, 'review'); await open(page, 'rm', '#/rules', vp, theme); await perfCard(page, `perf-th-note-${tag}`); await expect(page.getByTestId('pf-th-note')).toBeVisible();
  });
  test(`performance score history ${tag}`, async ({ page }) => {
    await withState(page, 'review'); await open(page, 'rm', '#/opportunities/OPP-0091', vp, theme); await page.addStyleTag({ content: '.toast{display:none}' });
    await page.getByRole('tab', { name: /Recommendations/ }).click(); await page.getByRole('button', { name: 'Show details' }).first().click(); await page.getByRole('tab', { name: /Score/ }).click(); const why = page.getByText(/Based on the history of the rule: 0 of 9 converted\./).first(); await expect(why).toBeVisible(); await page.addStyleTag({ content: '.qa{display:none}' }); await why.scrollIntoViewIfNeeded();   // the sentence is the point of the snapshot: scroll the drawer to it
    await page.waitForTimeout(400); await stable(page); await expect(page.locator('aside.drawer')).toHaveScreenshot(`perf-score-history-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`perf-score-history-${tag}`) });
  });
  test(`branding ${tag}`, async ({ page }) => { await open(page, 'adm', '#/branding', vp, theme); await shot(page, `branding-${tag}`); });
  test(`login ${tag}`, async ({ page }) => { await open(page, null, '#/home', vp, theme); await shot(page, `login-${tag}`); });
  // DI-xx (DS 2.01): Data & Integration with all sources healthy, partly stale and partly failed, the Monitoring card "Data sources impact", and the rule editor with the fields of a disconnected source gone
  const intState = (o: Record<string, object>) => ({ v: 1, src: Object.fromEntries(['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master'].map((n) => [n, { conn: 'connected', last: '2026-10-02', thr: 2, ...(o[n] ?? {}) }])) });
  const seedInt = (page: Page, o: Record<string, object>) => page.addInitScript((st) => { if (!sessionStorage.getItem('kora.react.sess')) localStorage.setItem('kora.react.integration', JSON.stringify(st)); }, intState(o));
  const diShot = async (page: Page, heading: string, name: string) => {
    await page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none} .odbar{display:none}' }); await page.mouse.move(vp.width - 2, vp.height - 2);
    const c = page.locator('section.card', { has: page.getByRole('heading', { name: heading }) }).first(); await expect(c).toBeVisible(); await c.scrollIntoViewIfNeeded(); await stable(page); await expect(c).toHaveScreenshot(name + '.png', { animations: 'disabled', caret: 'hide', ...tol(name) });
  };
  test(`data integration healthy ${tag}`, async ({ page }) => { await open(page, 'adm', '#/integration/sources', vp, theme); await diShot(page, 'Source systems', `di-sources-healthy-${tag}`); });
  test(`data integration mapping ${tag}`, async ({ page }) => { await open(page, 'adm', '#/integration/sources', vp, theme); await diShot(page, 'Field mapping', `di-mapping-${tag}`); });
  test(`data integration stale ${tag}`, async ({ page }) => { await seedInt(page, { WMS: { last: '2026-09-29' }, CRM: { last: '2026-09-30' } }); await open(page, 'adm', '#/integration/sources', vp, theme); await diShot(page, 'Source systems', `di-sources-stale-${tag}`); });
  test(`data integration failed ${tag}`, async ({ page }) => { await seedInt(page, { 'Core Banking': { conn: 'disconnected' }, WMS: { conn: 'error', last: '2026-09-30' } }); await open(page, 'adm', '#/integration/sources', vp, theme); await diShot(page, 'Source systems', `di-sources-failed-${tag}`); });
  test(`monitoring data sources impact ${tag}`, async ({ page }) => {
    await seedInt(page, { 'Core Banking': { conn: 'disconnected' }, WMS: { last: '2026-09-29' } }); await open(page, 'adm', '#/rules', vp, theme); await page.getByRole('tab', { name: /Monitoring/ }).click(); await diShot(page, 'Data sources impact', `di-impact-${tag}`);
  });
  test(`rule editor field catalogue without a source ${tag}`, async ({ page }) => {
    await seedInt(page, { 'Core Banking': { conn: 'disconnected' } }); await open(page, 'adm', '#/rules/SRL-002/edit', vp, theme);
    await page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none} .odbar{display:none}' }); await page.locator('#srstp button').nth(1).click(); await page.locator('.sbfb').first().click();
    const c = page.locator('.sbfp').first(); await expect(c).toBeVisible(); await expect(page.locator('.sbfo').filter({ hasText: 'Cash balance' })).toHaveCount(0); await page.mouse.move(vp.width - 2, vp.height - 2); await c.scrollIntoViewIfNeeded(); await stable(page);
    await expect(c).toHaveScreenshot(`di-editor-catalogue-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`di-editor-catalogue-${tag}`) });
  });

  // XS-xx (DS 2.02): the external signals on Data & Integration (mapping, queue Unmapped, source priority, outbound log), the opportunity with the evidence of a rule and of a source, and the performance per mapping
  const xsMap = (code: string, source: string, p: object = {}) => ({ key: `EXT:${source}:${code}`, source, code, sigType: 'retention', oppType: 'retention', sev: 'high', active: true, ver: 1, ...p });
  const xsBase = { v: 1, events: xsDemoEvents('2026-10-03'), maps: [...XS_DEFAULT_MAPS], prio: ['rule', 'external'], stale: 3, out: [] as object[] };
  const seedXs = (page: Page, st: object, run?: object) => page.addInitScript(([e, r]) => { if (!sessionStorage.getItem('kora.react.sess')) { localStorage.setItem('kora.react.external', JSON.stringify(e)); if (r) localStorage.setItem('kora.react.rundaily', JSON.stringify(r)); } }, [st, run ?? null] as const);
  test(`external signals mapping ${tag}`, async ({ page }) => {
    await seedXs(page, { ...xsBase, maps: [...XS_DEFAULT_MAPS, xsMap('WMS_AUM_DROP', 'WMS', { active: false, ver: 2 })] }); await open(page, 'adm', '#/integration/signals', vp, theme); await diShot(page, 'Signal mapping', `xs-mapping-${tag}`);
  });
  test(`external signals queue ${tag}`, async ({ page }) => { await seedXs(page, xsBase); await open(page, 'adm', '#/integration/signals', vp, theme); await diShot(page, 'Unmapped queue', `xs-queue-${tag}`); });
  test(`external signals priority ${tag}`, async ({ page }) => { await seedXs(page, { ...xsBase, prio: ['external', 'rule'], stale: 5 }); await open(page, 'adm', '#/integration/signals', vp, theme); await diShot(page, 'Merging and freshness', `xs-prio-${tag}`); });
  test(`external signals outbound ${tag}`, async ({ page }) => {
    const out = [{ id: 'MSG-001', source: 'CRM', ref: 'CRM-CMP-2102', opp: 'OPP-0091', kind: 'action', rec: 'ACT-0030', at: '2026-10-03', status: 'sent', tries: 1 }, { id: 'MSG-002', source: 'CRM', ref: 'CRM-CMP-2102', opp: 'OPP-0091', kind: 'outcome', rec: 'OUT-0030', at: '2026-10-03', status: 'failed', tries: 1 },
      { id: 'MSG-003', source: 'WMS', ref: 'WMS-MAT-3102', opp: 'OPP-0094', kind: 'action', rec: 'ACT-0031', at: '2026-10-03', status: 'retried', tries: 2 }];
    await seedXs(page, { ...xsBase, out }); await open(page, 'adm', '#/integration/outbox', vp, theme); await diShot(page, 'Outbound log', `xs-outbound-${tag}`);
  });
  // NT-01, NT-02 (DS 2.14): the bell in the footer of the sidebar (expanded, and in the 68px rail of a detail page), the panel with unread rows, and the empty panel (Design page example)
  const ntShot = async (page: Page, loc: ReturnType<Page['locator']>, name: string) => { await page.addStyleTag({ content: '.toast{display:none}' }); await page.mouse.move(vp.width - 2, vp.height - 2); await page.waitForTimeout(400); await stable(page); await expect(loc).toHaveScreenshot(name + '.png', { animations: 'disabled', caret: 'hide', ...tol(name) }); };
  test(`notification bell expanded ${tag}`, async ({ page }) => {
    await open(page, 'rm', '#/home', vp, theme); if (vp.k === 'phone') await page.locator('nav.bn button').last().click();
    await expect(page.getByTestId('notif-badge')).toBeVisible(); await ntShot(page, page.locator('aside.sb .foot'), `nt-bell-expanded-${tag}`);
  });
  if (vp.k === 'desktop') test(`notification bell collapsed ${tag}`, async ({ page }) => {
    await open(page, 'rm', '#/opportunities/OPP-0001', vp, theme); await expect(page.locator('.shell.coll')).toBeVisible(); await expect(page.getByTestId('notif-badge')).toBeVisible(); await ntShot(page, page.locator('aside.sb'), `nt-bell-collapsed-${tag}`);
  });
  test(`notification popover ${tag}`, async ({ page }) => {
    await open(page, 'rm', '#/home', vp, theme); if (vp.k === 'phone') await page.locator('nav.bn button').last().click();
    await page.getByTestId('notif-open').click(); await expect(page.getByTestId('notif-list')).toBeVisible(); await ntShot(page, page.locator('#notifpop'), `nt-popover-${tag}`);
  });
  test(`notification popover empty ${tag}`, async ({ page }) => {
    await open(page, 'rm', '#/home', vp, theme); if (vp.k === 'phone') await page.locator('nav.bn button').last().click();
    await page.getByTestId('notif-open').click(); await page.locator('#notifpop').getByRole('tab', { name: 'Data' }).click(); await expect(page.locator('#notifpop')).toContainText('You are all caught up'); await ntShot(page, page.locator('#notifpop'), `nt-popover-empty-${tag}`);
  });
  test(`notification popover all read ${tag}`, async ({ page }) => {
    await open(page, 'rm', '#/home', vp, theme); if (vp.k === 'phone') await page.locator('nav.bn button').last().click();
    await page.getByTestId('notif-open').click(); await page.getByTestId('notif-markall').click(); await expect(page.getByTestId('notif-markall')).toHaveCount(0); await expect(page.locator('#notifpop [data-unread="0"]').first()).toBeVisible(); await ntShot(page, page.locator('#notifpop'), `nt-popover-read-${tag}`);
  });
  test(`notification drawer ${tag}`, async ({ page }) => {
    await open(page, 'rm', '#/home', vp, theme); if (vp.k === 'phone') await page.locator('nav.bn button').last().click();
    await page.getByTestId('notif-open').click(); await page.getByTestId('notif-viewall').click(); await expect(page.locator('#notifpanel')).toBeVisible(); await expect(page.getByTestId('notif-list')).toBeVisible(); await ntShot(page, page.locator('aside.drawer'), `nt-drawer-${tag}`);
  });
  // DI-10 (2.13): the sidebar with the group Data & Integration open, and each of the four pages (viewport shot; the page head shows the submenu as title)
  test(`integration menu ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/integration/signals', vp, theme); await page.addStyleTag({ content: '.toast{display:none}' });
    if (vp.k === 'phone') await page.locator('nav.bn button').last().click();
    const g = page.locator('.sb .nvp', { has: page.locator('button.nvt', { hasText: 'Data & Integration' }) }); await expect(g.locator('button.nvt').first()).toHaveAttribute('aria-expanded', 'true'); await expect(g.locator('.nvk a.nvi')).toHaveCount(5); await page.mouse.move(vp.width - 2, vp.height - 2); await page.waitForTimeout(400); await stable(page);
    await expect(page.locator('aside.sb')).toHaveScreenshot(`int-menu-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`int-menu-${tag}`) });
  });
  for (const k of ['sources', 'signals', 'outbox', 'entities']) test(`integration page ${k} ${tag}`, async ({ page }) => {
    await seedXs(page, { ...xsBase, out: [{ id: 'MSG-001', source: 'CRM', ref: 'CRM-CMP-2102', opp: 'OPP-0091', kind: 'action', rec: 'ACT-0030', at: '2026-10-03', status: 'sent', tries: 1 }] });
    await open(page, 'adm', '#/integration/' + k, vp, theme); await page.addStyleTag({ content: '.toast{display:none}' }); await expect(page.locator('h1')).toBeVisible(); await page.mouse.move(vp.width - 2, vp.height - 2); await shot(page, `int-page-${k}-${tag}`);
  });
  test(`external signals performance ${tag}`, async ({ page }) => {
    const opp = (n: number) => ({ id: 'OPP-' + (200 + n), cid: 'CUS-0013', type: 'inactivity', pri: 'medium', score: 50, status: n === 1 ? 'dismissed' : 'new', created: '2026-09-12', expiry: '2026-12-01', due: '2026-09-12', product: 'Mutual Fund', a: 0, b: 0, ch: 'phone', rm: 'Dewi Lestari',
      src: { run: 'RUN-2026-09-12', date: '2026-09-12', F: {}, signals: [{ id: 'SIG-' + n, rule: 'EXT:CRM:CRM_CAMPAIGN_RESP', ver: 1, sev: 'medium', name: 'CRM · CRM_CAMPAIGN_RESP', why: 'No reply', origin: 'external', source: 'CRM', ref: 'R-' + n, code: 'CRM_CAMPAIGN_RESP', sigType: 'inactivity' }] } });
    await seedXs(page, xsBase, { v: 3, today: '2026-10-03', runs: [], signals: [], opps: [1, 2, 3, 4, 5, 6].map(opp), exp: [], ov: {}, flags: [], seen: {}, sim: [], th: null });
    await open(page, 'adm', '#/rules', vp, theme); await page.getByRole('tab', { name: /Monitoring/ }).click(); await diShot(page, 'Performance by external mapping', `xs-perf-${tag}`);
  });
  test(`opportunity with a rule and a source ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/rules', vp, theme); await page.getByRole('tab', { name: /Monitoring/ }).click(); await expect(page.getByRole('heading', { name: 'Daily run' })).toBeVisible(); await page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none}' });
    await page.getByTestId('rn-run').click(); await expect(page.getByTestId('rn-conf-SRL-002')).toBeVisible();
    await page.evaluate((st) => { localStorage.setItem('kora.react.external', JSON.stringify(st)); }, { ...xsBase, maps: [...XS_DEFAULT_MAPS, xsMap('WMS_AUM_DROP', 'WMS')] });   // the events arrive after the run of the day, so Confirm merges them with the rule
    await page.reload(); await page.getByRole('tab', { name: /Monitoring/ }).click(); await page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none}' }); await page.getByTestId('rn-conf-SRL-002').click(); await expect(page.getByText('Run done')).toBeVisible();
    const id = await page.evaluate(() => (JSON.parse(localStorage.getItem('kora.react.rundaily')!).opps as { id: string; cid: string }[]).find((o) => o.cid === 'CUS-0005')!.id);
    await page.evaluate((n) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); }, NAME.rm);
    await page.goto('/#/opportunities/' + id); await page.reload(); await page.locator('aside.sb, nav.bn').first().waitFor({ timeout: 25000 }); await expect(page.locator('#pgVeil')).not.toHaveClass(/\bon\b/, { timeout: 10000 });
    await page.getByRole('tab', { name: /Reason/ }).click(); await expect(page.getByRole('heading', { name: 'Created by rule' })).toBeVisible(); await page.waitForTimeout(600);
    await diShot(page, 'Created by rule', `xs-opp-${tag}`);
  });

  // F6 (1.79): all 31 sections except `changes` ("What's new" grows with every changelog entry and is hidden for the snapshots).
  for (const sec of ['start', 'principles', 'colors', 'type', 'space', 'grid4', 'icons', 'motion', 'buttons', 'badges', 'chips', 'alerts', 'forms', 'selection', 'tabs', 'cards', 'lists', 'alog', 'sigrules', 'tables', 'widgets', 'kanban', 'tooltip', 'feedback', 'overlays', 'pagehead', 'layouts', 'nav', 'mobile', 'content', 'scenarios']) {
    test(`design ${sec} ${tag}`, async ({ page }) => {
      await open(page, 'adm', '#/design/all', vp, theme); await page.addStyleTag({ content: '#ds-changes{display:none} .dshero.mini,.dshero.hide{display:none} .topbar{display:none}' });   // the small hero is fixed: it would be drawn over the top of a tall section by the element screenshot (it has its own snapshots: design-hero-*)   // "What's new" grows with every changelog entry and shifts every section below it by a sub-pixel amount; hidden so a changelog line never breaks a baseline
      const s = page.locator('#ds-' + sec); await s.scrollIntoViewIfNeeded(); await page.waitForTimeout(250); await stable(page, '#ds-' + sec);
      await expect(s).toHaveScreenshot(`design-${sec}-${tag}.png`, { animations: 'disabled', caret: 'hide', ...(sec === 'principles' ? { mask: [page.getByTestId('rules-log-list'), page.getByTestId('rules-log-open')] } : {}), ...tol(`design-${sec}-${tag}`) });   // 2.93: the Rules log rows and their count come from the register, so the snapshot masks them and keeps the frame, the lead and the buttons
    });
  }
  // AL-01, AL-02, PC-01 (DS 1.84): the Activity log tab of the Signal rule detail in four statuses (active, draft, waiting for review, archived = inactive), and a profile card open
  for (const [st, id] of [['active', 'SRL-001'], ['draft', 'SRL-007'], ['review', 'SRL-006'], ['archived', 'SRL-010']] as const) {
    test(`activity log ${st} ${tag}`, async ({ page }) => {
      await open(page, 'adm', '#/rules/' + id, vp, theme); await page.addStyleTag({ content: 'nav.bn{display:none} .topbar{display:none}' }); await page.getByRole('tab', { name: /Activity log/ }).click(); await expect(page.locator('.alog-st').first()).toBeVisible();   // the phone bottom bar is fixed: it would be drawn over the tall element
      await expect(page.locator('.odbody')).toHaveScreenshot(`activity-log-${st}-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`activity-log-${st}-${tag}`) });
    });
  }
  test(`activity log profile card ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/rules/SRL-007', vp, theme); await page.addStyleTag({ content: 'nav.bn{display:none} .topbar{display:none}' }); await page.getByRole('tab', { name: /Activity log/ }).click();
    const t = page.locator('.alog-t .pcx-t:not(.pcx-ta)', { hasText: 'Andi Wijaya' }).first(); await t.scrollIntoViewIfNeeded(); await t.click(); await expect(page.getByRole('dialog')).toBeVisible(); await page.waitForTimeout(200);
    const a = (await t.boundingBox())!, b = (await page.getByRole('dialog').boundingBox())!, x = Math.max(0, Math.min(a.x, b.x) - 16), y = Math.max(0, Math.min(a.y, b.y) - 16);
    const clip = { x, y, width: Math.min(vp.width - x, Math.max(a.x + a.width, b.x + b.width) + 16 - x), height: Math.max(a.y + a.height, b.y + b.height) + 16 - y };
    await expect(page).toHaveScreenshot(`activity-card-${tag}.png`, { animations: 'disabled', caret: 'hide', clip, ...tol(`activity-card-${tag}`) });
  });
  // PC-05 (DS 1.86): the customer card (rm, Customers list: the customer name opens it, View Detail at the bottom)
  test(`customer card ${tag}`, async ({ page }) => {
    await open(page, 'rm', '#/customers', vp, theme); await page.addStyleTag({ content: 'nav.bn{display:none} .topbar{display:none}' });
    const t = page.locator('tbody .pcx-t').first(); await t.scrollIntoViewIfNeeded(); await t.click(); await expect(page.getByRole('dialog')).toBeVisible(); await page.waitForTimeout(200);
    const a = (await t.boundingBox())!, b = (await page.getByRole('dialog').boundingBox())!, x = Math.max(0, Math.min(a.x, b.x) - 16), y = Math.max(0, Math.min(a.y, b.y) - 16);
    const clip = { x, y, width: Math.min(vp.width - x, Math.max(a.x + a.width, b.x + b.width) + 16 - x), height: Math.max(a.y + a.height, b.y + b.height) + 16 - y };
    await expect(page).toHaveScreenshot(`customer-card-${tag}.png`, { animations: 'disabled', caret: 'hide', clip, ...tol(`customer-card-${tag}`) });
  });
  // DS-15: the Design page hero, large (default) and small (after scrolling down and a little up)
  test(`design hero ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/design', vp, theme);
    await expect(page.locator('.dshero')).toHaveClass(/\btop\b/);
    await expect(page.locator('.dshero')).toHaveScreenshot(`design-hero-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`design-hero-${tag}`) });
  });
  test(`design hero small ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/design', vp, theme);
    await page.mouse.move(vp.width / 2, 400); await page.mouse.wheel(0, 1500); await page.waitForTimeout(300); await page.mouse.wheel(0, -200); await page.waitForTimeout(500);
    await expect(page.locator('.dshero')).toHaveClass(/\bmini\b/);
    await expect(page.locator('.dshero')).toHaveScreenshot(`design-hero-small-${tag}.png`, { animations: 'disabled', caret: 'hide', ...tol(`design-hero-small-${tag}`) });
  });
  if (vp.k === 'desktop') {
    test(`sidebar expanded ${tag}`, async ({ page }) => { await open(page, 'adm', '#/branding', vp, theme); await expect(page.locator('aside.sb')).toHaveScreenshot(`sidebar-expanded-${tag}.png`, { animations: 'disabled', ...tol(`sidebar-expanded-${tag}`) }); });
    test(`sidebar collapsed ${tag}`, async ({ page }) => {
      await open(page, 'adm', '#/branding', vp, theme); await page.locator('aside.sb').getByTestId('sb-edge').click(); await page.mouse.move(900, 450); await page.waitForTimeout(500);
      await expect(page.locator('aside.sb')).toHaveScreenshot(`sidebar-collapsed-${tag}.png`, { animations: 'disabled', ...tol(`sidebar-collapsed-${tag}`) });
    });
    test(`sidebar hover-expand ${tag}`, async ({ page }) => {
      await open(page, 'rm', '#/home', vp, theme); await page.locator('aside.sb').getByTestId('sb-edge').click(); await page.mouse.move(900, 450); await page.waitForTimeout(500);
      await page.mouse.move(30, 450); await page.waitForTimeout(700); await expect(page.locator('aside.sb')).toHaveScreenshot(`sidebar-hover-expand-${tag}.png`, { animations: 'disabled', ...tol(`sidebar-hover-expand-${tag}`) });
    });
    test(`avatar menu ${tag}`, async ({ page }) => { await open(page, 'rm', '#/home', vp, theme); await page.getByTestId('user').click(); await expect(page.locator('.upop')).toBeVisible(); await page.waitForTimeout(300); await shot(page, `avatar-menu-${tag}`); });
  } else {
    test(`phone menu ${tag}`, async ({ page }) => { await open(page, 'rm', '#/home', vp, theme); await page.locator('nav.bn').getByRole('button', { name: 'More' }).click(); await page.waitForTimeout(500); await shot(page, `phone-menu-${tag}`); });
  }
}

// FT (P6b, DS 2.03): the editor with the group "Derived", a condition that compares a field with a field, a negated group, and the result drawer with the evidence of a feature (the entity pack is on).
for (const vp of VIEWPORTS) for (const theme of THEMES) {
  const tag = `${vp.k}-${theme}`;
  const ftOpen = async (page: Page, hash: string, bar = false) => {
    await page.addInitScript(() => localStorage.setItem('kora.react.integration.entities', JSON.stringify({ v: 1, on: true })));
    await open(page, 'adm', hash, vp, theme); await page.locator('#srstp button').nth(1).click(); await expect(page.locator('.sbfb').first()).toBeVisible();
    await page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none}' + (bar ? '' : ' .odbar{display:none}') });
  };
  const elShot = async (page: Page, sel: string, name: string) => { const c = page.locator(sel).first(); await page.mouse.move(vp.width - 2, vp.height - 2); await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await c.scrollIntoViewIfNeeded(); await stable(page); await expect(c).toHaveScreenshot(name + '.png', { animations: 'disabled', caret: 'hide', ...tol(name) }); };
  test(`rule editor derived group ${tag}`, async ({ page }) => {
    await ftOpen(page, '#/rules/SRL-001/edit'); await page.locator('.sbfb').first().click(); await page.locator('#sbfp-q').fill('lowest cash'); await expect(page.locator('.sbfo')).toHaveCount(3);
    await elShot(page, '.sbfp', `ft-derived-group-${tag}`);
  });
  test(`rule editor field to field ${tag}`, async ({ page }) => {
    await ftOpen(page, '#/rules/SRL-001/edit'); await page.locator('.sgc[id^="rf"]').nth(1).getByRole('radio', { name: 'Field' }).click();
    await page.locator('select[aria-label="Field to compare with"]').selectOption('cash_balance'); await page.locator('input[aria-label="Multiplier"]').fill('0.5');
    await elShot(page, '.sbn >> nth=1', `ft-field-to-field-${tag}`);
  });
  test(`rule editor not group ${tag}`, async ({ page }) => {
    await ftOpen(page, '#/rules/SRL-001/edit'); await page.getByRole('button', { name: 'Add group' }).first().click(); await page.locator('[data-testid^="sr-not-"]').last().click(); await page.getByRole('button', { name: 'Dismiss' }).first().click();
    await elShot(page, '.sbroot', `ft-not-group-${tag}`);
  });
  test(`rule result feature evidence ${tag}`, async ({ page }) => {
    await ftOpen(page, '#/rules/SRL-001/edit', true);
    await page.locator('.sbfb').first().click(); await page.locator('#sbfp-q').fill('lowest cash balance, 45'); await page.locator('.sbfo').filter({ hasText: 'Lowest cash balance, 45 days' }).first().click();
    await page.locator('.sbo select').first().selectOption('gte'); await page.locator('.sbv input').first().fill('100000000');
    await page.getByRole('button', { name: 'View result' }).click(); const dr = page.locator('aside.drawer'); await expect(dr).toBeVisible();
    await dr.getByRole('tab', { name: /^Matched/ }).click(); await dr.locator('tr[data-srx]').first().getByRole('button', { name: 'More information' }).click(); await page.waitForTimeout(400);
    await elShot(page, '#srresinfo .db', `ft-result-evidence-${tag}`);   // the drawer of the customer (DT-14): the values of the features and the evidence of the conditions
  });
}

// UI (P6c stage 3, DS 2.04): the editor with a scope, a relation block and a group "Any of", the result drawer with the evidence of an instance, the Opportunity Detail with "Triggering entity" and Data & Integration with the insurance system (the entity pack is on).
for (const vp of VIEWPORTS) for (const theme of THEMES) {
  const tag = `${vp.k}-${theme}`;
  const hide = (page: Page, bar = false) => page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none}' + (bar ? '' : ' .odbar{display:none}') });
  const uiPack = (page: Page) => page.addInitScript(() => localStorage.setItem('kora.react.integration.entities', JSON.stringify({ v: 1, on: true })));
  const elShot = async (page: Page, sel: string, name: string) => { const c = page.locator(sel).first(); await page.mouse.move(vp.width - 2, vp.height - 2); await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await c.scrollIntoViewIfNeeded(); await stable(page); await expect(c).toHaveScreenshot(name + '.png', { animations: 'disabled', caret: 'hide', ...tol(name) }); };
  const pick = async (row: ReturnType<Page['locator']>, name: RegExp | string) => { await row.locator('.sbfb').click(); await row.locator('.sbfp .sbfo').filter({ hasText: name }).first().click(); };
  /** the rule of the snapshots: goals late by 60 days or more with a holding that matures within 30 days; the instance is active, or the customer has assets */
  const build = async (page: Page, bar = false) => {
    await uiPack(page); await open(page, 'adm', '#/rules/SRL-001/edit', vp, theme); await page.locator('#srstp button').nth(1).click(); await expect(page.locator('.sbfb').first()).toBeVisible(); await hide(page, bar);
    await page.getByRole('combobox', { name: 'Evaluate per', includeHidden: true }).and(page.locator('select')).selectOption('goals'); await page.getByRole('button', { name: 'Add a condition' }).first().click();
    const r0 = page.locator('[data-scope-row="scope"]').first(); await pick(r0, 'Days behind schedule'); await r0.locator('.sbo select').selectOption('gte'); await r0.locator('.sbv input').first().fill('60');
    await page.getByRole('button', { name: 'Add a relation block' }).click(); const b0 = page.locator('[data-block] [data-scope-row]').first(); await pick(b0, 'Days to maturity'); await b0.locator('.sbo select').selectOption('lte'); await b0.locator('.sbv input').first().fill('30');
    await page.getByRole('button', { name: 'Add a branch' }).click(); await page.getByRole('button', { name: 'Add a branch' }).click();
    const q1 = page.locator('[data-branch]').nth(0); await q1.getByRole('combobox', { name: 'Level of the branch', includeHidden: true }).and(page.locator('select')).selectOption('scope'); const a1 = q1.locator('[data-scope-row]').first(); await pick(a1, /^Goal status/); await a1.locator('.sbv select').selectOption('active');
    const a2 = page.locator('[data-branch]').nth(1).locator('[data-scope-row]').first(); await pick(a2, /^AUM/); await a2.locator('.sbo select').selectOption('gte'); await a2.locator('.sbv input').first().fill('1');
  };
  test(`rule editor scope and relations ${tag}`, async ({ page }) => { await build(page); await page.mouse.move(vp.width - 2, vp.height - 2); await elShot(page, '.sbpane', `ui-scope-editor-${tag}`); });
  test(`rule result entity evidence ${tag}`, async ({ page }) => {
    await build(page, true); await page.getByRole('button', { name: 'View result' }).click(); const dr = page.locator('aside.drawer'); await expect(dr).toBeVisible({ timeout: 20000 });
    await dr.getByRole('tab', { name: /^Matched/ }).click(); await dr.locator('tr[data-srx]').first().getByRole('button', { name: 'More information' }).click(); await page.waitForTimeout(400); await elShot(page, '#srresinfo .db', `ui-scope-result-${tag}`);
  });
  test(`opportunity detail triggering entity ${tag}`, async ({ page }) => {
    const opp = { id: 'OPP-0900', cid: 'CUS-0005', type: 'maturity', pri: 'high', score: 70, status: 'new', created: '2026-10-03', expiry: '2026-11-02', due: '2026-10-10', product: 'Time Deposit', a: 0.8, b: 14, ch: 'phone', rm: 'Andi Wijaya',
      src: { run: 'RUN-2026-10-03', date: '2026-10-03', F: {}, signals: [{ id: 'SIG-2026-10-03-SRL-002-CUS-0005-GL-0007', rule: 'SRL-002', ver: 2, sev: 'high', name: 'Late goal with a maturing product', why: 'Goal {target_amount}, {days_behind_schedule} behind; the product of {holdings_maturity_amount} matures soon',
        ent: { kind: 'goals', id: 'GL-0007', v: { days_behind_schedule: 200, target_amount: 1, status: 'active' }, na: {}, blocks: [{ id: 'b1', rel: 'holdings', st: 'pass', to: 'holdings', rid: 'HX-0004', v: { days_to_maturity: 21, maturity_amount: 0.35 }, na: {} }],
          any: { passed: ['a2'], branches: [{ id: 'a1', lv: 'scope', st: 'fail' }, { id: 'a2', lv: 'customer', st: 'pass' }] } } }] } };
    await page.addInitScript((r) => { if (!sessionStorage.getItem('kora.react.sess')) localStorage.setItem('kora.react.rundaily', JSON.stringify(r)); }, { v: 3, today: '2026-10-03', runs: [], signals: [], opps: [opp], exp: [], ov: {}, flags: [], seen: {}, sim: [], th: null });
    await open(page, 'rm', '#/opportunities/OPP-0900', vp, theme); await page.getByRole('tab', { name: /Reason/ }).click(); await expect(page.getByRole('heading', { name: 'Created by rule' })).toBeVisible(); await expect(page.locator('[data-ent-ev]')).toBeVisible(); await hide(page); await page.waitForTimeout(400);
    await elShot(page, '.card:has([data-ent-ev])', `ui-opp-entity-${tag}`);
  });
  test(`integration insurance system ${tag}`, async ({ page }) => {
    await uiPack(page); await open(page, 'adm', '#/integration/sources', vp, theme); await expect(page.locator('[data-int-src="Insurance System"]')).toBeVisible(); await hide(page); await page.waitForTimeout(300);
    await elShot(page, '.card:has([data-int-src])', `ui-integration-insurance-${tag}`);
  });
}

// RP (rule pack R01-R20, DS 2.05): the card of the entity pack on Data & Integration (off, then with the pack loaded) and the draft rules of the pack in the Library of the Signal rules.
for (const vp of VIEWPORTS) for (const theme of THEMES) {
  const tag = `${vp.k}-${theme}`;
  const hide = (page: Page) => page.addStyleTag({ content: '.toast{display:none} nav.bn{display:none} .topbar{display:none}' });
  const elShot = async (page: Page, sel: string, name: string) => { const c = page.locator(sel).first(); await page.mouse.move(vp.width - 2, vp.height - 2); await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await c.scrollIntoViewIfNeeded(); await stable(page); await expect(c).toHaveScreenshot(name + '.png', { animations: 'disabled', caret: 'hide', ...tol(name) }); };
  const load = async (page: Page) => { await page.getByTestId('pack-load').click(); await page.locator('#srcfmodal').getByRole('button', { name: 'Turn on and load' }).click(); await expect(page.getByTestId('pack-count')).toContainText('19 of 19'); };
  test(`entity pack card off ${tag}`, async ({ page }) => { await open(page, 'adm', '#/integration/entities', vp, theme); await expect(page.locator('#ent-pack-sw')).toBeVisible(); await hide(page); await page.waitForTimeout(300); await elShot(page, '.card:has(#ent-pack-sw)', `rp-entity-card-off-${tag}`); });
  test(`entity pack card loaded ${tag}`, async ({ page }) => { await open(page, 'adm', '#/integration/entities', vp, theme); await load(page); await hide(page); await page.waitForTimeout(600); await elShot(page, '.card:has(#ent-pack-sw)', `rp-entity-card-loaded-${tag}`); });
  test(`pack draft rules in the library ${tag}`, async ({ page }) => {
    await open(page, 'adm', '#/integration/entities', vp, theme); await load(page); await page.goto('/#/rules'); await expect(page.locator('#kq-sr')).toBeVisible({ timeout: 20000 }); await page.locator('#kq-sr').fill('R1'); await expect(page.getByText('R10 ·').first()).toBeVisible(); await hide(page); await page.waitForTimeout(600);
    await elShot(page, '#ktbl-sr >> xpath=..', `rp-pack-rules-${tag}`);   // the scroll box of the table: at 390 the table scrolls inside it
  });
}

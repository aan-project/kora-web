// Visual sweep (principles.md "Design system changes"): screenshots of every changed area at 1440 and 390, light and dark, into test-results/shots/. Run: SHOTS=1 npx playwright test tests/e2e/visualSweep.spec.ts
import { expect, test, type Page } from '@playwright/test';

test.skip(!process.env.SHOTS, 'set SHOTS=1 to take the screenshots');
const NAME: Record<string, string> = { rm: 'Andi Wijaya', adm: 'Fikri Ramadhan' };
const OUT = 'test-results/shots/';

async function start(page: Page, role: string, hash: string, theme: string, extra: Record<string, unknown> = {}) {
  await page.addInitScript(([r, n, th, ex]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
    localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th, ...(ex as object) }));
  }, [role, NAME[role]!, theme, extra] as [string, string, string, Record<string, unknown>]);
  await page.goto('/' + hash);
  await page.locator('aside.sb, .bn').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
}
const sec = (page: Page, id: string) => page.locator('#ds-' + id);

for (const vp of [{ w: 1440, h: 900 }, { w: 390, h: 844 }]) {
  for (const theme of ['light', 'dark']) {
    const tag = `${vp.w}-${theme}`;
    // 2.120.0 (WG-07, PP-05): the looks of the number cards in two places and the drawer of My Preferences where they are chosen
    test(`number card looks ${tag}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await start(page, 'adm', '#/', theme, { cards: { statList: 'soft', kpiPage: 'trend', statGroup: 'one', kpiGroup: 'one' } });
      await page.locator('.kpis').first().screenshot({ path: `${OUT}cards-kpi-trend-${tag}.png`, animations: 'disabled' });
      await page.evaluate(() => { location.hash = '#/users'; }); await page.locator('.stats').first().waitFor(); await page.waitForTimeout(500);
      await page.locator('.stats').first().screenshot({ path: `${OUT}cards-stat-soft-${tag}.png`, animations: 'disabled' });
      if (vp.w > 800) {   // on a phone My Preferences opens from the bottom bar
        await page.getByTestId('user').click(); await page.getByTestId('prefs-open').click(); await page.locator('aside.drawer').first().waitFor(); await page.waitForTimeout(400);
        await page.locator('aside.drawer').first().screenshot({ path: `${OUT}prefs-drawer-${tag}.png`, animations: 'disabled' });
        await page.getByTestId('prefs-stat-open').click(); await page.locator('#pf-stat').waitFor(); await page.waitForTimeout(400);
        await page.locator('#pf-stat').screenshot({ path: `${OUT}stat-view-drawer-${tag}.png`, animations: 'disabled' });
        await page.getByRole('button', { name: 'Back' }).click(); await page.getByTestId('prefs-kpi-open').click(); await page.locator('#pf-kpi').waitFor(); await page.waitForTimeout(400);
        await page.locator('#pf-kpi').screenshot({ path: `${OUT}kpi-view-drawer-${tag}.png`, animations: 'disabled' });
      }
    });
    test(`design page areas ${tag}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await start(page, 'adm', '#/design/signal-rules', theme);
      for (const id of ['signal-rules', 'kanban', 'text-field', 'select', 'checkbox-radio', 'states', 'wizard', 'motion', 'drawer', 'card', 'alert', 'table', 'button', 'stat', 'kpi', 'widgets']) {   // DS 2.75: one page per item
        await page.goto('/#/design/' + id); await page.waitForTimeout(500);
        const s = sec(page, id); await s.scrollIntoViewIfNeeded(); await page.waitForTimeout(150);
        await s.screenshot({ path: `${OUT}design-${id}-${tag}.png`, animations: 'disabled' });
      }
      await page.goto('/#/design/signal-rules'); await page.waitForTimeout(500);
      await page.locator('.sbtips').first().screenshot({ path: `${OUT}rule-tip-${tag}.png` });
      await page.locator('.sbg.sbroot').first().screenshot({ path: `${OUT}condition-group-${tag}.png` });
      await page.goto('/#/design/kanban'); await page.waitForTimeout(500);
      await page.locator('#ds-kanban .kbk').first().screenshot({ path: `${OUT}kanban-card-${tag}.png` });
      if (vp.w > 640) await page.screenshot({ path: `${OUT}sidebar-expanded-${tag}.png` });
    });
    if (vp.w > 640) {
      test(`shell areas ${tag}`, async ({ page }) => {
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await start(page, 'rm', '#/opportunities', theme);
        await page.screenshot({ path: `${OUT}kanban-page-${tag}.png` });
        await page.getByTestId('user').click(); await page.waitForTimeout(300);
        await page.screenshot({ path: `${OUT}avatar-menu-${tag}.png` });
        await page.keyboard.press('Escape');
        await page.locator('aside.sb').getByTestId('sb-edge').click(); await page.mouse.move(900, 500); await page.waitForTimeout(400);
        await page.screenshot({ path: `${OUT}sidebar-collapsed-${tag}.png` });
        await page.evaluate(() => { location.hash = '#/opportunities/OPP-0002'; }); await page.waitForTimeout(1200);
        await page.screenshot({ path: `${OUT}detail-page-${tag}.png` });
      });
    }
  }
}

// Help Center and problem reports (DS 2.60): the front page, a topic, an article with a table, the report form (empty, with the error after a press, sent) and the Administrator screen with its drawers.
for (const vp of [{ w: 1440, h: 900 }, { w: 390, h: 844 }]) {
  for (const theme of ['light', 'dark']) {
    const tag = `${vp.w}-${theme}`;
    test(`help center ${tag}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await start(page, 'rm', '#/help', theme);
      await page.screenshot({ path: `${OUT}help-front-${tag}.png`, fullPage: true });
      await page.getByRole('textbox', { name: 'Search the help articles' }).fill('zzzz');
      await page.screenshot({ path: `${OUT}help-search-empty-${tag}.png` });
      for (const [name, hash] of [['topic', '#/help/topic-trouble'], ['article', '#/help/rm-execution'], ['glossary', '#/help/help-glossary-kora'], ['notfound', '#/help/adm-start']] as const) {
        await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(500);
        await page.screenshot({ path: `${OUT}help-${name}-${tag}.png`, fullPage: true });
      }
      await page.evaluate(() => { location.hash = '#/help/report'; }); await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}help-report-${tag}.png`, fullPage: true });
      await page.getByRole('button', { name: 'Send report' }).click(); await page.waitForTimeout(200);
      await page.screenshot({ path: `${OUT}help-report-error-${tag}.png`, fullPage: true });
      await page.getByLabel('What happened').fill('Tombol Simpan tidak muncul');
      await page.getByRole('button', { name: 'Send report' }).click(); await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}help-report-sent-${tag}.png`, fullPage: true });
    });
    test(`problem reports ${tag}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await start(page, 'adm', '#/issues', theme);
      await page.screenshot({ path: `${OUT}issues-list-${tag}.png`, fullPage: true });
      await page.getByTestId('ir-view-RPT-0001').click(); await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}issues-view-${tag}.png` });
      await page.getByRole('button', { name: 'Hold', exact: true }).click(); await page.waitForTimeout(200);
      await page.screenshot({ path: `${OUT}issues-hold-error-${tag}.png` });
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      await page.getByRole('button', { name: 'Export', exact: true }).click(); await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}issues-export-${tag}.png` });
    });
    // 2.137.0 (RS-01..RS-03): the reason of the customer and the call-back time in the Outcome form
    test(`outcome response ${tag}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await start(page, 'rm', '#/activities', theme);
      await page.locator('#atbl tbody').getByRole('button', { name: 'Complete', exact: true }).first().click();
      const dw = page.locator('aside.drawer'); await dw.waitFor();
      await dw.locator('[role="combobox"][aria-label="Outcome"]').click(); await page.locator('.fpop-fix [role="option"][data-v="not_interested"]').click(); await page.waitForTimeout(400);
      await dw.screenshot({ path: `${OUT}outcome-reason-${tag}.png`, animations: 'disabled' });
      await dw.locator('[role="combobox"][aria-label="Outcome"]').click(); await page.locator('.fpop-fix [role="option"][data-v="follow_up"]').click(); await page.waitForTimeout(400);
      await dw.locator('#ou-why').click(); await page.locator('[role="listbox"] [role="option"]').nth(1).click(); await page.waitForTimeout(300);
      await dw.screenshot({ path: `${OUT}outcome-followup-${tag}.png`, animations: 'disabled' });
    });
    // 2.138.0 (RS-06..RS-08): the card Response history on the Overview of Customer 360 (the seed has no customer with three interactions, so it shows the waiting line)
    test(`customer response history ${tag}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await start(page, 'rm', '#/customers/CUS-0005', theme);
      const card = page.locator('.card', { hasText: 'Response history' }).first(); await card.waitFor(); await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
      await card.screenshot({ path: `${OUT}customer-response-history-${tag}.png`, animations: 'disabled' });
    });
    // 2.142.0 (RS-11): the RM turned the pattern off for this customer
    test(`customer response history off ${tag}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await start(page, 'rm', '#/customers/CUS-0005', theme);
      await page.evaluate(() => localStorage.setItem('kora.react.respoff', JSON.stringify(['CUS-0005']))); await page.reload();
      const card = page.locator('.card', { hasText: 'Response history' }).first(); await card.waitFor(); await expect(card.getByText('Turned off by the RM')).toBeVisible(); await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
      await card.screenshot({ path: `${OUT}customer-response-history-off-${tag}.png`, animations: 'disabled' });
    });
  }
}

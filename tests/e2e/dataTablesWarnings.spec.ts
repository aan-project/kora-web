// DataTables reports problems with a blocking alert() ("DataTables warning: table id=... - Requested unknown parameter ...") and a console warning.
// Playwright dismisses dialogs silently, so the console sweep never saw it. This spec records every dialog and every DataTables console message and
// fails if there is one: every route of the golden role matrix for every role, then the table interactions (columns drawer, tabs, paging, both Opportunity views).
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, unknown>>;
delete (gold as Record<string, unknown>).mkt; for (const rows of Object.values(gold)) for (const k of Object.keys(rows as Record<string, unknown>)) if (k.startsWith('marketing')) delete (rows as Record<string, unknown>)[k];   // Marketing was removed (2026-11-20)

function watch(page: Page) {
  const bad: string[] = [];
  page.on('dialog', (d) => { bad.push(`dialog ${d.type()}: ${d.message()}`); void d.dismiss(); });
  page.on('console', (m) => { if (/datatables/i.test(m.text())) bad.push(`console.${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => { if (/datatables/i.test(String(e))) bad.push('pageerror: ' + String(e)); });
  return bad;
}
const go = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(700); };

for (const role of Object.keys(gold)) {
  test(`no DataTables warning: ${role}`, async ({ page }) => {
    test.setTimeout(300_000);
    const bad = watch(page);
    await page.addInitScript((r) => {
      if (!sessionStorage.getItem('kora.react.sess')) {
        sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'E2E User', role: 'x', email: 'e2e@kora-demo.id' }));
        sessionStorage.setItem('kora.react.role', JSON.stringify(r));
      }
    }, role);
    await page.goto('/#/home');
    await expect(page.getByTestId('route')).toBeVisible();
    const keys = Object.keys(gold[role]!).filter((k) => k !== 'login' && k !== 'no-such-route');
    for (const key of keys) {
      const from = bad.length;
      await go(page, '#/' + key);
      if (key === 'opportunities' && (await page.locator('#oppview').count())) { // both views, the table with the library
        await page.locator('#oppview').getByRole('radio', { name: /Table/ }).click(); await page.waitForTimeout(700);
        await page.locator('#oppview').getByRole('radio', { name: /Kanban/ }).click(); await page.waitForTimeout(300);
      }
      if (bad.length > from) bad.splice(from, bad.length - from, ...bad.slice(from).map((x) => `[${key}] ${x}`));
    }

    // table interactions: every table kit page toggles each column in its Columns drawer, switches tabs and pages
    for (const key of ['rules', 'customers', 'activities', 'analytics'].filter((k) => keys.includes(k))) {
      const from = bad.length;
      await go(page, '#/' + key);
      for (const tab of await page.getByRole('tab').all()) { await tab.click({ timeout: 3000 }).catch(() => undefined); await page.waitForTimeout(300); }
      const colsBtn = page.locator('button[aria-label="Show / hide columns"]');
      if (await colsBtn.count()) {
        await colsBtn.first().click({ timeout: 3000 }).catch(() => undefined);
        const boxes = page.locator('aside[role="dialog"] label.swi, aside[role="dialog"] label.chk');
        const n = Math.min(await boxes.count(), 8);
        for (let i = 0; i < n; i++) { await boxes.nth(i).click({ timeout: 3000 }).catch(() => undefined); await page.waitForTimeout(150); }
        for (let i = 0; i < n; i++) { await boxes.nth(i).click({ timeout: 3000 }).catch(() => undefined); await page.waitForTimeout(150); }
        await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      }
      const next = page.locator('.pgn button[aria-label="next"]');
      if (await next.count() && (await next.first().isEnabled())) { await next.first().click({ timeout: 3000 }).catch(() => undefined); await page.waitForTimeout(300); }
      if (bad.length > from) bad.splice(from, bad.length - from, ...bad.slice(from).map((x) => `[${key} interactions] ${x}`));
    }
    expect(bad).toEqual([]);
  });
}

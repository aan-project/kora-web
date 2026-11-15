// M12 acceptance (e2e per scenario): each Signal-rule scenario is switched on through the QA panel on its own screen; the screen must still render
// (header or its state card, never a blank page) and the scenario must be listed as active. Markup of every state is checked against the frozen prototype
// by the golden tests (rules-list, rules-detail, rules-editor-view); this spec proves the wiring in the real app: routes, providers, QA panel.
import { expect, test, type Page } from '@playwright/test';
import { openQa } from './helpers/shell';

async function signIn(page: Page, user: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.ph, .kpis .kpi').first()).toBeVisible({ timeout: 15000 });
}
async function activate(page: Page, id: string) {
  await openQa(page);
  await page.getByTestId('sc-on-' + id).click();
  await page.locator('#qadrawer').getByTestId('dclose').click();
  await expect(page.locator('#qadrawer')).toHaveCount(0);
}
const go = async (page: Page, h: string) => { await page.evaluate((x) => { location.hash = '#/' + x; }, h); await page.waitForTimeout(800); };

const LIST = ['r-r-restrict', 'sr-restrict', 'sr-empty', 'sr-run', 'sr-src', 'sr-store', 'sr-deny'];
const EDITOR = ['ed-deny', 'ed-stale', 'ed-miss', 'ed-map', 'ed-flood', 'ed-none', 'ed-thr', 'ed-contra', 'ed-empgrp', 'ed-ovl', 'ed-resfail', 'ed-save', 'ed-conflict', 'ed-dup', 'ed-resub', 'ed-src'];
const DETAIL = ['rd-gone', 'rd-resfail', 'rd-deny', 'rd-rb', 'rd-run'];

for (const [screen, hash, ids] of [['Signal rules list', 'rules', LIST], ['Rule editor', 'rules/SRL-001/edit', EDITOR], ['Rule detail', 'rules/SRL-001', DETAIL]] as const) {
  for (const id of ids) {
    test(`${id}: ${screen} renders with the scenario on`, async ({ page }) => {
      const errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
      await signIn(page, 'fikri.ramadhan'); await go(page, hash); await activate(page, id);
      await expect(page.locator('.ph, .al, .empty, .sbtree, .sbk').first()).toBeVisible({ timeout: 10000 });
      expect(errors).toEqual([]);
    });
  }
}

test('editor: dragging a condition handle onto its group list reorders the conditions', async ({ page }) => {
  await signIn(page, 'fikri.ramadhan'); await go(page, 'rules/new');
  await page.locator('#srstp .wz-b').nth(1).click(); await page.getByRole('button', { name: 'Add condition' }).click(); await page.getByRole('button', { name: 'Add condition' }).click();   // [RL-07] no template: three conditions are added by hand
  const ids = () => page.locator('.sbn .sbh').evaluateAll((hs) => hs.map((h) => h.getAttribute('data-drag')));
  const before = await ids();
  // Synthetic HTML5 events with a real DataTransfer: deterministic, and they exercise the same document listeners as a mouse drag.
  const last = page.locator('.sbn').last(); await last.scrollIntoViewIfNeeded(); const bb = (await last.boundingBox())!;
  const dt = await page.evaluateHandle(() => new DataTransfer()), zone = page.locator('.sbk').first();
  await page.locator('.sbn .sbh').first().dispatchEvent('dragstart', { dataTransfer: dt });
  await zone.dispatchEvent('dragover', { dataTransfer: dt, clientY: bb.y + bb.height - 2 });
  await expect(page.locator('.sbdi')).toHaveCount(1);
  await zone.dispatchEvent('drop', { dataTransfer: dt, clientY: bb.y + bb.height - 2 });
  const after = await ids(); expect(after.length).toBe(before.length); expect(after[after.length - 1]).toBe(before[0]);
});
test('editor: Alt+ArrowDown on a handle moves the condition down', async ({ page }) => {
  await signIn(page, 'fikri.ramadhan'); await go(page, 'rules/new');
  await page.locator('#srstp .wz-b').nth(1).click(); await page.getByRole('button', { name: 'Add condition' }).click(); await page.getByRole('button', { name: 'Add condition' }).click();   // [RL-07] no template: three conditions are added by hand
  const ids = () => page.locator('.sbn .sbh').evaluateAll((hs) => hs.map((h) => h.getAttribute('data-drag')));
  const before = await ids(); await page.locator('.sbn .sbh').first().focus(); await page.keyboard.press('Alt+ArrowDown');
  const after = await ids(); expect(after[1]).toBe(before[0]);
});

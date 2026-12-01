// M7 slice 7.3c acceptance (e2e per scenario): every M7 scenario (opportunity-list, opportunity-detail, take-action, activities, activity-outcome) is switched on through the QA panel
// after the steps its screen needs, and the page must show the text the frozen prototype shows with that scenario and not without it (baseline/golden/scenarios-m7.json,
// tools/m7_capture_scen.py). Scenarios the real table library owns (paging, sorting) or that need a recommendation selection are covered by unit tests; see docs/M7_Completion.md.
import { task } from './helpers/taskWords';
import { showTable } from './helpers/oppView';
import { expect, test, type Page } from '@playwright/test';
import { pickIfAsked } from './helpers/take';
import { readFileSync } from 'node:fs';
import { openQa } from './helpers/shell';

type Plan = { kind: 'load' | 'take' | 'out' | 'rxsel' | 'skip'; role: string; hash: string; confirm?: boolean; pick?: boolean; tab?: string; signature: string[] };
const plan = JSON.parse(readFileSync('baseline/golden/scenarios-m7.json', 'utf8')) as Record<string, Plan>;
const USER: Record<string, string> = { rm: 'andi.wijaya', sup: 'yohanes.setiawan' };
const SLOW = new Set(['l-timeout', 'd-timeout', 't-timeout']);
// DS 1.96 (P1b): d-expired took longer than its 30 s limit once in the full suite (it waited for the QA panel button while the page was still loading under four parallel workers) and passes in 5.6 s alone, 3 of 3 times,
// also after Advance 1 day and Reset demo data (tests/e2e/rules/dailyrun.spec.ts, RN-12). Not an effect of the live demo clock; only this scenario gets the longer limit.
const LOADED = new Set(['d-expired']);

async function signIn(page: Page, user: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
}
async function activate(page: Page, id: string) {
  await openQa(page);
  await page.getByTestId('sc-on-' + id).click();
  await page.locator('#qadrawer').getByTestId('dclose').click();
  await expect(page.locator('#qadrawer')).toHaveCount(0);
}

for (const [id, p] of Object.entries(plan).filter(([, x]) => x.kind !== 'skip')) {
  test(`${id}: ${p.kind} on ${p.hash} as ${p.role}`, async ({ page }) => {
    test.setTimeout(SLOW.has(id) || LOADED.has(id) ? 60000 : 30000);
    expect(p.signature.length, 'the prototype must show something that differs with the scenario').toBeGreaterThan(0);
    await signIn(page, USER[p.role]!);
    await page.evaluate((h) => { location.hash = '#/' + h; }, p.hash);
    await page.waitForTimeout(1500);
    if (p.hash === 'opportunities') await page.locator('#oppview').getByRole('radio', { name: /Table/ }).click(); // the golden signatures are the table's; Kanban is the default view
    if (p.tab) await page.getByRole('tab', { name: new RegExp(p.tab) }).click();
    if (p.kind === 'take') { await page.locator('.odcta').getByRole('button', { name: 'Take Action' }).click(); await pickIfAsked(page); }   // OP-03: the pick drawer comes first (opening step only)
    if (p.kind === 'out') {
      await page.locator('#atbl tbody').getByRole('button', { name: 'Complete', exact: true }).and(page.locator(':not([disabled])')).first().click();
      if (p.pick) { await page.locator('aside.drawer').locator('[role="combobox"][aria-label="Outcome"]').click(); await page.locator('.fpop-fix [role="option"][data-v="interested"]').click(); }   // 2.47: the Outcome is a RichSelect
    }
    await activate(page, id);
    if (p.kind === 'rxsel') await page.locator('.rxps').getByRole('button', { name: 'Select', exact: true }).and(page.locator(':not([disabled])')).first().click();
    if (p.confirm && p.kind === 'take') await page.locator('#tk-steps .wz-b').nth(2).click();   // DK-32: Confirm is on the last step
    if (p.confirm) await page.locator('aside.drawer').getByRole('button', { name: p.kind === 'take' ? 'Confirm Action' : 'Complete Task' }).click();
    for (const line0 of p.signature) { const line = p.kind === 'take' && line0 === 'Recommended action' ? 'Selected recommendation' : task(line0);   // OP-03 (the notes are prefilled from the recommendation, so the counter is not 0): Take Action now opens with a picked recommendation, whose box is titled "Selected recommendation" (the generic box title stays in the golden unit test)
      const re = p.kind === 'take' && line === 'Notes (0/300)' ? /Notes \(\d+\/300\)/i : new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ \\\((\d+)\\\)$/, '\\s*\\(?$1\\)?').replace(' · ', '\\s*·?\\s*'), 'i');   // the customer and the opportunity of the drawer summary are two elements (DrawerSummary, DS 2.193.0), no dot between them in the text
      if (p.kind === 'take') {   // DK-32: a line of the signature is on one of the three steps (the done view has no rail): look through the steps
        await expect.poll(async () => { const steps = page.locator('#tk-steps .wz-b'); for (let n = 0; n < Math.max(1, await steps.count()); n++) { if (await steps.count()) await steps.nth(n).click(); if (re.test(await page.locator('body').innerText())) return true; } return false; }, { timeout: SLOW.has(id) ? 15000 : 8000 }).toBe(true);
      } else await expect(page.locator('body')).toContainText(re, { timeout: SLOW.has(id) ? 15000 : 8000 }); }
  });
}

test('l-sort: with the real table library a failing sort keeps the order and shows the alert with Retry', async ({ page }) => {
  await signIn(page, 'andi.wijaya');
  await page.evaluate(() => { location.hash = '#/opportunities'; });
  await showTable(page); // Kanban is the default view
  await activate(page, 'l-sort');
  await page.locator('#otbl thead th', { hasText: 'Due' }).click();
  await expect(page.getByText('Sorting failed. The previous order is kept.')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('Sorting failed. The previous order is kept.')).toHaveCount(0);
});

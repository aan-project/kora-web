// M10 acceptance (e2e), the 25 drawer scenarios (audience builder, engagement brief / request submission, engagement request): each one is replayed with the same UI steps the frozen prototype ran
// (baseline/golden/scenarios-m10-drawers.json, tools/m10_capture_scen_drawers.py); the scenario is switched on through the QA panel at the 'scn' step, and the page must show the text the prototype shows
// with the scenario and not without it.
import { setDt } from './helpers/dt';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openQa } from './helpers/shell';

type Step = ['go', string] | ['click', string] | ['select', string, string] | ['fill', string, string] | ['wait', number] | ['scn'];
type Plan = { role: string; steps: Step[]; signature: string[] };
const plan = JSON.parse(readFileSync('baseline/golden/scenarios-m10-drawers.json', 'utf8')) as Record<string, Plan>;
const USER: Record<string, string> = { rm: 'andi.wijaya', sup: 'yohanes.setiawan', mkt: 'ratih.anggraeni' };

// Rule DK-01: the audience builder and the brief form moved from a drawer to a page; a step that named the drawer addresses the content of the page or the drawer (the request is a page since DS 2.67, DK-18: `.ct`).
const inPage = (sel: string) => sel.replace(/aside\.drawer/g, ':is(.ct, aside.drawer)');
async function signIn(page: Page, user: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi, .hmain').first()).toBeVisible({ timeout: 15000 });
}
async function activate(page: Page, id: string) {
  await openQa(page);
  await page.getByTestId('sc-on-' + id).click();
  await page.locator('#qadrawer').getByTestId('dclose').click();
  await expect(page.locator('#qadrawer')).toHaveCount(0);
}

for (const [id, p] of Object.entries(plan)) {
  test(`${id}: drawer scenario as ${p.role}`, async ({ page }) => {
    expect(p.signature.length, 'the prototype must show something that differs with the scenario').toBeGreaterThan(0);
    await signIn(page, USER[p.role]!);
    for (const s of p.steps) {
      if (s[0] === 'go') { await page.evaluate((h) => { location.hash = '#/' + h; }, s[1]); await page.waitForTimeout(1200); }
      else if (s[0] === 'click') await page.locator(inPage(s[1])).first().click();
      else if (s[0] === 'select') await page.locator(inPage(s[1])).first().selectOption(s[2]);
      else if (s[0] === 'fill') { if (/^#(brf-start|brf-end|brf-due)$/.test(s[1])) await setDt(page, s[1].slice(1), s[2]); else await page.locator(inPage(s[1])).first().fill(s[2]); }   // a date is a DateField (DS 2.81)
      else if (s[0] === 'wait') await page.waitForTimeout(s[1]);
      else await activate(page, id);
      if (s[0] === 'click' || s[0] === 'select' || s[0] === 'fill') await page.waitForTimeout(250);
    }
    // er-rejected: the prototype line "No request waits for your review." was the Home card behind the request drawer; the request is a page since DS 2.67 (DK-18), so Home is not on screen
    for (const line of p.signature.filter((l) => !(id === 'er-rejected' && l === 'No request waits for your review.'))) await expect(page.locator('body')).toContainText(new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), { timeout: 8000 });
  });
}

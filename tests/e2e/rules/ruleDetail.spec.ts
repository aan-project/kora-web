// Rule guard (browser): the Signal rule detail page per role at 1440 and 390 (DT-01 to DT-04, owner decision 2026-10-24). A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan', mkt: 'Ratih Anggraeni' };
async function start(page: Page, role: string, id: string, vp: { width: number; height: number }, fx = '') {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, [role, NAME[role]!]);
  await page.goto('/#/rules/' + id); await expect(page.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
  void fx;
}
// [role, rule, status badge, buttons of the call-to-action block of the summary card (the page head has no buttons since DT-10)]
const CASES: [string, string, string, string[]][] = [
  ['rm', 'SRL-007', 'Draft', ['Edit']], ['rm', 'SRL-001', 'Active', ['Propose a change']], ['sup', 'SRL-006', 'Proposed', []],
  ['adm', 'SRL-001', 'Active', ['Pause', 'Propose a change']], ['adm', 'SRL-005', 'Paused', ['Resume', 'Propose a change']],
  ['mkt', 'SRL-008', 'Rejected', ['Revise']], ['adm', 'SRL-006', 'Proposed', []], ['adm', 'SRL-007', 'Draft', []], ['sup', 'SRL-004', 'Active', ['Reject', 'Approve']],   // RL-02 (2026-11-19): the Administrator has no decision on a draft or a proposal; the Branch Manager decides on the proposal of someone else
];
const clean = (x: string[]) => x.map((v) => v.replace(/^[a-z_]+(?=[A-Z])/, '').trim());
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) for (const [role, id, status, btns] of CASES) {
  test(`[DT-04] ${role} on ${id}: Opportunity-detail layout, only the role's actions, nothing clipped or sideways: ${vp.width}`, async ({ page }) => {
    await start(page, role, id, vp);
    const sum = page.getByTestId('sr-summary'); await expect(page.getByTestId('sr-summary-status')).toContainText(status);
    await expect(page.getByTestId('sr-summary-result')).toContainText(/matched of \d+ evaluated|could not be calculated|No customers/);
    await expect(page.locator('.ph').getByRole('button', { name: 'View result' })).toHaveCount(0);   // DT-10: no View result in the head (the result is the Overview tab, DT-10 in ruledetail.rules.test.tsx)
    expect(clean(await sum.locator('.odmk').getByRole('button').allTextContents())).toEqual(btns);
    if (role !== 'adm') await expect(sum.getByRole('button', { name: /^(Pause|Resume)$/ })).toHaveCount(0);
    const panel = page.locator('.cpanel'), pb = (await panel.boundingBox())!, sb = (await page.getByTestId('sr-identity').boundingBox())!,   // DT-08: the identity card is the wide card, the lifecycle (sr-summary) is the panel
       tabs = (await page.locator('.c3tabs').boundingBox())!;
    if (vp.width >= 1100) { expect(sb.x + sb.width).toBeLessThanOrEqual(pb.x + 1); expect(Math.round(pb.width)).toBe(288); }   // DT-01 (2026-11-02): summary and tabs on the left, the panel (a stack of cards) on the right
    else { expect(sb.y).toBeLessThan(pb.y); expect(pb.y).toBeLessThan(tabs.y); }                                           // phone: summary, then the panel, then the tabs
    expect(sb.y).toBeLessThan(tabs.y);
    const dims = await page.evaluate(() => ({ sx: document.documentElement.scrollWidth <= document.documentElement.clientWidth, h2: [...document.querySelectorAll('.cpanel h2, [data-testid="sr-summary"] h2')].every((e) => e.scrollWidth <= e.clientWidth + 1) }));
    expect(dims.sx).toBe(true); expect(dims.h2).toBe(true);
    await expect(page.locator('.odbody')).toBeVisible();
  });
}
test('[DT-03] paused shows a warning Alert, a draft only the status and a next-step line (1440)', async ({ page }) => {
  await start(page, 'adm', 'SRL-005', { width: 1440, height: 900 }); await expect(page.locator('.c3m > .al')).toHaveCount(1);
  const p2 = await page.context().newPage(); await p2.setViewportSize({ width: 1440, height: 900 });
  await p2.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e@x.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); });
  await p2.goto('/#/rules/SRL-007'); await expect(p2.getByTestId('sr-summary-next')).toBeVisible({ timeout: 20000 }); await expect(p2.locator('.c3m > .al')).toHaveCount(0);
});

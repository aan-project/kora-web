// Rule guard (browser) DOT-03 (owner decision 2026-12-14): on the screens of the app no " · " is left as a text mark; each one is drawn by DotText.
import { expect, test, type Page } from '@playwright/test';

const ROLE: Record<string, [string, string]> = { 'andi.wijaya': ['Andi Wijaya', 'rm'], 'yohanes.setiawan': ['Yohanes Setiawan', 'sup'], 'fikri.ramadhan': ['Fikri Ramadhan', 'adm'] };
async function signIn(page: Page, user: string) {
  await page.addInitScript(([n, r]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, ROLE[user]!);
  await page.goto('/#/home'); await expect(page.getByTestId('user')).toBeVisible({ timeout: 20000 });
}
/** The texts that still hold the mark: not in the drawn element, not in a native option, not in a chart, and visible. */
const raw = (page: Page) => page.evaluate(() => {
  const out: string[] = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const s = n.textContent ?? '', p = (n as Text).parentElement!;
    if (/ · |^· /.test(s) && !p.closest('kr-t,option,svg,script,style,.apexcharts-canvas') && p.getClientRects().length) out.push(`${p.tagName}.${p.className}: ${s.slice(0, 80)}`);
  }
  return out;
});

const ROUTES: Record<string, string[]> = {
  'andi.wijaya': ['home', 'opportunities', 'opportunities/OPP-0001', 'activities', 'customers', 'customers/CUS-0001', 'catalog', 'catalog/RDPT-D02', 'analytics', 'reports', 'rules', 'log', 'help'],
  'yohanes.setiawan': ['home', 'opportunities', 'activities', 'analytics', 'analytics/Andi Wijaya', 'reports', 'rules', 'rules/SRL-001', 'log'],
  'fikri.ramadhan': ['home', 'rules', 'rules/SRL-001', 'rules/SRL-001/edit', 'scoring', 'quiet', 'logpolicy', 'integration', 'integration/external', 'integration/routing', 'users', 'audit', 'analytics', 'catalog', 'catalog/RDPT-D02'],
};
for (const [user, routes] of Object.entries(ROUTES)) {
  test(`[DOT-03] no written middle dot on the screens of ${user}`, async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, user);
    const found: string[] = [];
    for (const r of routes) {
      await page.evaluate((h) => { location.hash = h; }, '#/' + r);
      await page.waitForTimeout(700);
      found.push(...(await raw(page)).map((x) => r + ' | ' + x));
    }
    await page.getByTestId('user').click(); found.push(...(await raw(page)).map((x) => 'user menu | ' + x)); await page.keyboard.press('Escape');
    expect(found).toEqual([]);
  });
}

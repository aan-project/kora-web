// Rule guards (browser): every role's Home has content, (HM-01; owner decision 2026-10-24, F1 of the baseline review), and the card Signal rules & data (HM-03). The Approver and Auditor Homes (HM-02) were removed with the roles on 2026-10-30 (RL-01).
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
async function open(page: Page, role: string, vp: { width: number; height: number }, hash = '#/home') {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, [role, NAME[role]!]);
  await page.goto('/' + hash); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 }); await page.waitForTimeout(1500);
}
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) for (const role of Object.keys(NAME)) {
  test(`[HM-01] ${role}: Home has a heading and at least one section, card or empty state, not only the sidebar: ${vp.width}`, async ({ page }) => {
    await open(page, role, vp);
    await expect(page.locator('main.ct h1').first()).toContainText(NAME[role]!);
    expect(await page.locator('main.ct .card, main.ct .kpis, main.ct .state, main.ct .kpi').count()).toBeGreaterThan(0);
    expect(((await page.locator('main.ct').innerText()) ?? '').replace(/route=.*/, '').trim().length).toBeGreaterThan(80);
  });
}
// the two HM-02 tests (the Approver Home and the Auditor Home) were removed on 2026-10-30 with the roles (RL-01)

// HM-03 (owner decision 2026-11-03): every Home has the card Signal rules & data with what the rules, the daily run and the sources mean for the person today.
const WANT: Record<string, RegExp[]> = {
  rm: [/of your customers match today/, /Newer customers, no contact for 14 days/, /Your draft/],
  sup: [/customers of your team match today/, /Proposals waiting for your decision/, /1 waiting: SRL-004/],   // RL-02: the Branch Manager decides; SRL-006 and SRL-009 are their own proposals
  mkt: [/customers match today/, /Dormant high-value customers/, /was rejected/],
  adm: [/customers match today/, /Approved rules waiting to be published/, /Nothing is waiting/, /Daily run/, /Data sources/, /5 of 5 connected/],
};
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) for (const role of Object.keys(NAME)) {
  test(`[HM-03] ${role}: the Home has the card Signal rules & data with the rows of the role; every row with a chevron is a link: ${vp.width}`, async ({ page }) => {
    await open(page, role, vp);
    const c = page.getByTestId('home-rules'); await expect(c).toBeVisible(); const card = page.locator('section.card').filter({ has: c });
    await expect(card.locator('h2').first()).toHaveText('Signal rules & data'); await expect(card.getByRole('link', { name: /Open signal rules/ })).toHaveAttribute('href', '#/rules');
    for (const w of WANT[role]!) await expect(c, String(w)).toContainText(w);
    if (role !== 'adm') await expect(c).not.toContainText('Data sources');
    if (role !== 'sup') await expect(c).not.toContainText('Proposals waiting for your decision');
    if (role !== 'adm') await expect(c).not.toContainText('Approved rules waiting to be published');
    const hrefs = await c.locator('a.rem').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
    expect(hrefs.length).toBeGreaterThan(0); for (const h of hrefs) expect(h).toMatch(/^#\/(rules(\/SRL-\d{3})?|integration\/sources)$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (role === 'adm') { await expect(page.locator('.kpis .kpi').filter({ hasText: 'Connected data sources' })).toContainText('5 / 5'); await expect(page.getByText('Data & Integration is a placeholder')).toHaveCount(0); }
  });
}

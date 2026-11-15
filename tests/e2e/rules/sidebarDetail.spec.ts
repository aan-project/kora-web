// Rule guard (browser): the sidebar on detail-layout pages, per role and preference (SB-30, owner decision 2026-10-24). A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', adm: 'Fikri Ramadhan', sup: 'Yohanes Setiawan' };
async function start(page: Page, role: string, hash: string, sidebar?: string, vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, sb]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r));
      if (sb) localStorage.setItem('kora.react.prefs', JSON.stringify({ sidebar: sb }));
    }
  }, [role, NAME[role]!, sidebar ?? '']);
  await page.goto('/' + hash); await expect(page.locator('aside.sb').getByTestId('sb-edge')).toBeVisible({ timeout: 20000 });
}
const sb = (page: Page) => page.locator('aside.sb');
const w = async (page: Page) => Math.round((await sb(page).boundingBox())!.width);
const stored = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kora.react.prefs') || '{}') as { sidebar?: string }).sidebar ?? null);

const DETAIL: [string, string, string][] = [   // [role, label, hash]
  ['rm', 'Opportunity detail', '#/opportunities/OPP-0001'], ['rm', 'Customer 360', '#/customers/CUS-0001'], ['adm', 'Signal rule detail', '#/rules/SRL-001'], ['adm', 'Signal rule editor (edit)', '#/rules/SRL-001/edit'],
  ['adm', 'Signal rule editor (new)', '#/rules/new'], ['sup', 'Opportunity detail (supervisor)', '#/opportunities/OPP-0001'],
];
const LIST: Record<string, string> = { rm: '#/opportunities', sup: '#/opportunities', adm: '#/rules' };

for (const [role, label, hash] of DETAIL) for (const pref of ['auto', 'expanded', 'collapsed']) {
  test(`[SB-30] ${label}, preference ${pref}: opens collapsed (68px), hover widens it, the edge button overrides this page only and the list follows the preference again`, async ({ page }) => {
    await start(page, role, hash, pref === 'auto' ? undefined : pref);
    await expect.poll(() => w(page)).toBe(68);
    await sb(page).hover(); await expect.poll(() => w(page)).toBe(232);                         // hover / focus widens it temporarily
    await page.mouse.move(900, 450); await expect.poll(() => w(page)).toBe(68);
    const before = await stored(page);
    await sb(page).getByTestId('sb-edge').click(); await page.mouse.move(900, 450); await expect.poll(() => w(page)).toBe(232);   // override for this page
    expect(await stored(page)).toBe(before);                                                    // the stored preference did not change
    await page.evaluate((h) => { location.hash = h; }, LIST[role]!);
    await expect.poll(() => w(page)).toBe(pref === 'expanded' || pref === 'auto' ? 232 : 68);   // the list follows the stored preference
  });
}
test('[SB-30] moving between detail pages never shows the sidebar expanded, not even for a moment (preference Expanded)', async ({ page }) => {
  await start(page, 'rm', '#/opportunities/OPP-0001', 'expanded'); await expect.poll(() => w(page)).toBe(68);
  await page.evaluate(() => { (window as unknown as { __seen: boolean[] }).__seen = []; const s = document.querySelector('.shell')!; new MutationObserver(() => (window as unknown as { __seen: boolean[] }).__seen.push(s.classList.contains('coll'))).observe(s, { attributes: true, attributeFilter: ['class'] }); });
  for (const h of ['#/customers/CUS-0001', '#/rules/SRL-001', '#/rules/new', '#/opportunities/OPP-0002']) { await page.evaluate((x) => { location.hash = x; }, h); await expect(page.getByTestId('route')).toContainText(h.split('/')[1]!); await expect.poll(() => w(page)).toBe(68); }
  expect(await page.evaluate(() => (window as unknown as { __seen: boolean[] }).__seen.every(Boolean))).toBe(true);
});
test('[SB-30] an override on one detail page does not carry to the next detail page', async ({ page }) => {
  await start(page, 'adm', '#/opportunities/OPP-0001'); await sb(page).getByTestId('sb-edge').click(); await page.mouse.move(900, 450); await expect.poll(() => w(page)).toBe(232);
  await page.evaluate(() => { location.hash = '#/customers/CUS-0001'; }); await expect.poll(() => w(page)).toBe(68);
});
test('[SB-30] list, Home, Analytics, Reports and the admin lists still follow the preference', async ({ page }) => {
  await start(page, 'adm', '#/home', 'collapsed'); await expect.poll(() => w(page)).toBe(68);
  for (const h of ['#/rules', '#/users', '#/audit', '#/analytics', '#/reports']) { await page.evaluate((x) => { location.hash = x; }, h); await expect(page.getByTestId('route')).toContainText(h.slice(2)); await expect.poll(() => w(page), h).toBe(68); }
  await page.evaluate(() => localStorage.setItem('kora.react.prefs', JSON.stringify({ sidebar: 'expanded' }))); await page.reload(); await expect(sb(page).getByTestId('sb-edge')).toBeVisible({ timeout: 20000 }); await expect.poll(() => w(page)).toBe(232);
});

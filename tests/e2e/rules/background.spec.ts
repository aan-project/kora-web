// Rule guard (browser): no large decorative shape behind the content of a work page, and every SegmentedControl thumb stays inside its toggle (BG-07, owner decision 2026-10-24).
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
const ROUTES: Record<string, string[]> = {
  rm: ['#/home', '#/opportunities', '#/opportunities/OPP-0001', '#/customers', '#/customers/CUS-0001', '#/activities', '#/rules', '#/rules/SRL-007', '#/rules/new', '#/analytics', '#/reports'],
  sup: ['#/home', '#/opportunities', '#/analytics', '#/reports'], mkt: ['#/home', '#/marketing', '#/customers'],
  adm: ['#/home', '#/users', '#/audit', '#/branding', '#/design', '#/integration', '#/scoring', '#/rules', '#/rules/SRL-001', '#/rules/SRL-001/edit'],
};
/** Elements that look like a big circle or pill (radius 50% or 200px+) wider or higher than 600px, a radial gradient or a blur on a large element, outside the designed aura places. */
const scan = () => {
  const ok = (e: Element) => !!e.closest('.lga, .pgveil, .mdl-g, [data-aura]');
  const out: string[] = [];
  for (const e of Array.from(document.querySelectorAll('*'))) {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e);
    const round = /50%/.test(c.borderTopLeftRadius) || parseFloat(c.borderTopLeftRadius) >= 200;
    if (r.width > 600 && r.height > 300 && round && !ok(e) && c.display !== 'none') out.push(`${e.tagName}.${(e as HTMLElement).className} ${Math.round(r.width)}x${Math.round(r.height)} radius ${c.borderTopLeftRadius}`);
    if ((r.width > 600 || r.height > 600) && (/radial-gradient/.test(c.backgroundImage) || /blur/.test(c.filter)) && !ok(e)) out.push(`${e.tagName}.${(e as HTMLElement).className} gradient or blur`);
  }
  for (const th of Array.from(document.querySelectorAll('.sgc-th'))) { const t = th.getBoundingClientRect(), g = (th.parentElement as HTMLElement).getBoundingClientRect(); if (t.left < g.left - 1 || t.right > g.right + 1 || t.top < g.top - 1 || t.bottom > g.bottom + 1) out.push(`SegmentedControl thumb outside its toggle ${Math.round(t.width)}x${Math.round(t.height)}`); }
  return out;
};
async function open(page: Page, role: string, hash: string, mode: string, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, m]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); }, [role, NAME[role]!, mode]);
  await page.goto('/' + hash); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 }); await page.waitForTimeout(900);
}
for (const [role, routes] of Object.entries(ROUTES)) for (const mode of ['light', 'dark']) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[BG-07] ${role}: no big decorative circle behind the content on ${routes.length} pages, SegmentedControl thumbs stay inside: ${mode} ${vp.width}`, async ({ page }) => {
    await open(page, role, routes[0]!, mode, vp);
    for (const h of routes) { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(700); expect(await page.evaluate(scan), `${role} ${h}`).toEqual([]); }
  });
}
test('[BG-07] the same after signing in through the form: Opportunities Kanban and Table (the first page an owner sees)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/#/login'); await page.locator('#u').fill('andi.wijaya'); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 }); await page.waitForTimeout(3000);
  for (const h of ['#/opportunities', '#/home', '#/customers']) { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(1200); expect(await page.evaluate(scan), h).toEqual([]); }
});

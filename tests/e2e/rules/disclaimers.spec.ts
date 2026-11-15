// Rule guard (browser): the Disclaimers card at the very bottom of the page, in place of a standing p.mut under the page head (DC-01; owner decision 2026-11-02). A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const NAME = 'Fikri Ramadhan';
const PAGES = ['rules', 'integration/sources', 'users', 'branding'];
async function start(page: Page, hash: string, vp: { width: number; height: number }, theme: string) {
  await page.setViewportSize(vp);
  await page.addInitScript(([n, th]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th })); }, [NAME, theme]);
  await page.goto('/#/' + hash);
}
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) for (const theme of ['light', 'dark']) for (const hash of PAGES) {
  test(`[DC-01] ${hash}: the standing notes are in the Disclaimers card, the last card of the page, no p.mut of their own under the head: ${vp.width} ${theme}`, async ({ page }) => {
    await start(page, hash, vp, theme);
    const card = page.locator('.ct .card').filter({ has: page.getByRole('heading', { name: 'Disclaimers', exact: true }) }); await expect(card).toBeVisible({ timeout: 20000 });
    const d = await page.evaluate(() => {
      const ct = document.querySelector('.ct')!, cards = [...ct.querySelectorAll('.card')].filter((c) => !c.parentElement!.closest('.card')), last = cards[cards.length - 1]!;
      const lowest = Math.max(...[...ct.querySelectorAll('.card, .card-bare, .tw')].map((e) => e.getBoundingClientRect().bottom));
      const stray = [...ct.querySelectorAll<HTMLElement>(':scope > p.mut, :scope > div > p.mut')].filter((p) => !p.closest('.ph, .card, .card-bare, .jh, .sech')).map((p) => (p.textContent || '').slice(0, 40));
      return { last: last.querySelector('h2')?.textContent, bottom: Math.round(last.getBoundingClientRect().bottom), lowest: Math.round(lowest), stray, sx: document.documentElement.scrollWidth <= window.innerWidth };
    });
    expect(d.last).toBe('Disclaimers'); expect(d.bottom).toBeGreaterThanOrEqual(d.lowest - 1); expect(d.stray).toEqual([]); expect(d.sx).toBe(true);
    expect(await card.locator('.cb p.mut').count()).toBeGreaterThanOrEqual(1);
  });
}
test('[DC-01] Signal rules: the Monitoring tab adds no note of its own (removed 2026-11-09)', async ({ page }) => {
  await start(page, 'rules', { width: 1440, height: 900 }, 'light'); const card = page.locator('.ct .card').filter({ has: page.getByRole('heading', { name: 'Disclaimers', exact: true }) }); await expect(card).toBeVisible({ timeout: 20000 });
  const n = await card.locator('.cb p.mut').count(); await page.getByRole('tab', { name: /Monitoring/ }).click(); await expect(card.locator('.cb p.mut')).toHaveCount(n);
});

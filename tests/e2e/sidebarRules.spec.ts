// v1.66: sidebar rules (changelog / principles): 232px expanded and 68px collapsed, the round edge button is visible, clickable and keyboard operable on every role and route
// (a mouse user stays over the sidebar: it must really collapse), detail pages collapse it and a list restores it, a collapsed sidebar expands on hover.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
async function start(page: Page, role: string, hash: string) {
  await page.addInitScript(([r, n]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
  }, [role, NAME[role]!]);
  await page.goto('/' + hash);
  await expect(page.getByTestId('route')).toBeVisible();
  await expect(page.locator('aside.sb').getByTestId('sb-edge')).toBeVisible({ timeout: 15000 });
}
const width = async (page: Page) => Math.round((await page.locator('aside.sb').boundingBox())!.width);

const GO: Record<string, string> = { rm: '#/opportunities', sup: '#/analytics', mkt: '#/customers', adm: '#/design' };   // the Design page is for admin only
for (const role of Object.keys(NAME)) {
  for (const hash of ['#/home', GO[role]!]) {
    test(`edge button: visible, on top, mouse and keyboard toggle 232 <-> 68 (pointer stays on it): ${role} ${hash}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await start(page, role, hash);
      const edge = page.locator('aside.sb').getByTestId('sb-edge');
      const hit = await edge.evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && (t === e || e.contains(t)); });
      expect(hit).toBe(true);                                       // nothing covers it
      expect(await width(page)).toBe(232); await expect(edge).toHaveAttribute('aria-label', 'Toggle sidebar');
      await edge.click();                                           // the pointer stays over the sidebar
      await expect(edge).toHaveAttribute('aria-expanded', 'false'); await expect.poll(() => width(page)).toBe(68);
      await edge.click(); await expect.poll(() => width(page)).toBe(232);
      await edge.focus(); await page.keyboard.press('Enter'); await expect(edge).toHaveAttribute('aria-expanded', 'false');
      await page.mouse.move(900, 400); await expect.poll(() => width(page)).toBe(68);
      await edge.focus(); await page.keyboard.press('Space'); await expect(edge).toHaveAttribute('aria-expanded', 'true');
    });
  }
  // (the tip card test was removed with the card: owner decision 2026-10-25, rule SB-31; listed in docs/migration-log.md)
}

test('detail page collapses the sidebar, hover expands it, the list restores the preference', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page, 'rm', '#/opportunities');
  expect(await width(page)).toBe(232);
  await page.evaluate(() => { location.hash = '#/opportunities/OPP-0002'; });
  await expect.poll(() => width(page)).toBe(68);
  await page.mouse.move(40, 400); await expect.poll(() => width(page)).toBe(232);        // hover expands (overlay)
  await page.mouse.move(900, 400); await expect.poll(() => width(page)).toBe(68);
  await page.locator('aside.sb').getByTestId('sb-edge').click({ force: true }); await page.mouse.move(900, 400);   // override on the detail page only
  await expect.poll(() => width(page)).toBe(232);
  await page.evaluate(() => { location.hash = '#/opportunities'; });
  await expect.poll(() => width(page)).toBe(232);                                         // the preference (expanded) applies again
  await page.locator('aside.sb').getByTestId('sb-edge').click(); await page.mouse.move(900, 400);           // stored: collapsed
  await expect.poll(() => width(page)).toBe(68);
  await page.evaluate(() => { location.hash = '#/opportunities/OPP-0002'; }); await expect.poll(() => width(page)).toBe(68);
  await page.evaluate(() => { location.hash = '#/opportunities'; }); await expect.poll(() => width(page)).toBe(68);   // back on the list: the stored preference
  await page.reload(); await expect(page.locator('aside.sb').getByTestId('sb-edge')).toBeVisible(); await expect.poll(() => width(page)).toBe(68);
});

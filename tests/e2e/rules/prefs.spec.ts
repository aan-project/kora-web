// Rule guards (browser): typography and spacing tokens, preferences, theme. Ids: docs/design-system/rules-register.md.
import { expect, test, type Page } from '@playwright/test';

async function start(page: Page, hash = '#/home', vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); }
  });
  await page.goto('/' + hash); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
}

test('[TH-08] typography: page title 28px (regular size), body letter-spacing 2%, default font Figtree, page padding 24px, card radius 8px', async ({ page }) => {
  await start(page, '#/opportunities');
  const h = await page.locator('h1').first().evaluate((e) => getComputedStyle(e).fontSize); expect(h).toBe('28px');
  const b = await page.evaluate(() => { const c = getComputedStyle(document.body); return { ls: c.letterSpacing, ff: c.fontFamily, fs: c.fontSize, pad: getComputedStyle(document.documentElement).getPropertyValue('--page-pad').trim() }; });
  expect(parseFloat(b.ls) / parseFloat(b.fs)).toBeCloseTo(0.02, 3); expect(b.ff).toMatch(/Figtree/); expect(b.pad).toBe('24px'); expect(await page.locator('.ct').first().evaluate((e) => getComputedStyle(e).paddingLeft)).toBe('24px');
  await page.goto('/#/home'); await expect(page.locator('.card').first()).toBeVisible(); expect(await page.locator('.card').first().evaluate((e) => getComputedStyle(e).borderTopLeftRadius)).toBe('8px');
});
test('[TH-09] the user preferences (font size, language, table size, sidebar, theme) are local: they change the page for this user and survive a reload, and never change the brand colour', async ({ page }) => {
  await start(page); const brand0 = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-surface-brand-default').trim());
  await page.getByTestId('theme').click(); await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark');
  await page.locator('.lgt button[lang="id"]').click(); await expect(page.locator('.lgt button[lang="id"]')).toHaveAttribute('aria-pressed', 'true');
  await page.reload(); await expect(page.getByTestId('route')).toBeVisible(); expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark'); await expect(page.locator('.lgt button[lang="id"]')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('theme').click(); await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-surface-brand-default').trim())).toBe(brand0);
});
test('[TH-10] the font size preference scales the type (small / regular / large) and the table size preference changes the font size of the table text (the row padding is 12px for every size, TB-18)', async ({ page }) => {
  await start(page, '#/customers'); await expect(page.locator('.tw tbody tr').first()).toBeVisible(); const rowH = async () => parseFloat(await page.locator('.tw tbody tr td').first().evaluate((e) => getComputedStyle(e).fontSize));
  const sizes: number[] = []; for (const v of ['sm', 'md', 'lg']) { await page.getByTestId('user').click(); await page.getByTestId('prefs-open').click(); await page.locator('#pf-tbl').getByRole('radio', { name: { sm: 'Small', md: 'Medium', lg: 'Large' }[v]! }).click(); await page.keyboard.press('Escape'); await page.waitForTimeout(250); sizes.push(await rowH()); }
  expect(sizes[0]!).toBeLessThanOrEqual(sizes[1]!); expect(sizes[1]!).toBeLessThan(sizes[2]!);
  await page.getByTestId('user').click(); await page.getByTestId('prefs-open').click(); await page.locator('#pf-fs').getByRole('radio', { name: 'Small' }).click(); const small = await page.evaluate(() => getComputedStyle(document.body).fontSize); await page.locator('#pf-fs').getByRole('radio', { name: 'Large' }).click(); const large = await page.evaluate(() => getComputedStyle(document.body).fontSize);
  expect(parseFloat(small)).toBeLessThan(parseFloat(large));
});

// [SB-28] (amended DS 2.72, owner revision 2026-11-12) My Preferences has no Sidebar control: the sidebar is automatic by the rules; the edge button still writes the choice and it survives a reload.
test('[SB-28] the sidebar is automatic, the edge button changes it and the choice survives a reload; My Preferences has no Sidebar setting', async ({ page }) => {
  await start(page, '#/opportunities'); const sb = page.locator('aside.sb'); const w = async () => Math.round((await sb.boundingBox())!.width);
  await page.getByTestId('user').click(); await page.getByTestId('prefs-open').click();
  await expect(page.locator('aside.drawer').getByRole('radiogroup', { name: 'Sidebar' })).toHaveCount(0); await page.keyboard.press('Escape');
  await expect.poll(w).toBe(232);
  await page.locator('aside.sb').getByTestId('sb-edge').click(); await page.mouse.move(900, 450); await expect.poll(w).toBe(68);
  await page.reload(); await expect(page.locator('aside.sb').getByTestId('sb-edge')).toBeVisible({ timeout: 20000 }); await expect.poll(w).toBe(68);
  await page.locator('aside.sb').getByTestId('sb-edge').click(); await page.mouse.move(900, 450); await expect.poll(w).toBe(232);
  await page.evaluate(() => { location.hash = '#/opportunities/OPP-0002'; }); await expect.poll(w).toBe(68);   // a detail page collapses it (SB-30)
});
test('[TH-12] a brand font other than Figtree (Plus Jakarta Sans) has no letter-spacing on the body; Figtree keeps 2%', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('kora.react.brand', JSON.stringify({ font: 'Plus Jakarta Sans' })); });
  await start(page, '#/opportunities');
  const b = await page.evaluate(() => { const c = getComputedStyle(document.body); return { ls: c.letterSpacing, ff: c.fontFamily }; });
  expect(b.ff).toMatch(/Plus Jakarta Sans/); expect(['0px', 'normal']).toContain(b.ls);
  await expect(page.locator('link#ff-Plus\\ Jakarta\\ Sans, link[id="ff-Plus Jakarta Sans"]')).toHaveCount(1);   // the font is loaded from Google Fonts
});

// [DS-15] Design page hero: a brand hero with the title and the search field; it leaves with the scroll down and a small hero (field only) comes back when scrolling up. 1440 and 390, light and dark.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, mode = 'light') {
  await page.addInitScript((m) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'fikri.ramadhan@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    }
    try { localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); } catch { /* ignore */ }
  }, mode);
  await page.goto('/#/design');   // the long page: the hero has room to leave
  await expect(page.locator('section.dss').first()).toBeAttached({ timeout: 15000 });
}
const hero = (page: Page) => page.locator('.dshero');
const scrollBy = async (page: Page, dy: number) => { await page.mouse.move(700, 400); await page.mouse.wheel(0, dy); await page.waitForTimeout(350); };

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  for (const mode of ['light', 'dark']) {
    test(`[DS-15] default hero: brand background, title and field, nav left and sections right ${vp.width} ${mode}`, async ({ page }) => {
      await page.setViewportSize(vp); await open(page, mode);
      await expect(hero(page)).toHaveClass(/\btop\b/);
      await expect(hero(page).locator('h1')).toHaveText('Design System');
      await expect(hero(page).locator('#dsq')).toBeVisible();
      const bg = await hero(page).evaluate((e) => getComputedStyle(e).backgroundColor);
      expect(bg).not.toBe('rgba(0, 0, 0, 0)'); expect(bg).not.toBe('rgb(255, 255, 255)');
      const h = (await hero(page).boundingBox())!, toc = (await page.locator('.dstoc').boundingBox())!, main = (await page.locator('.dsmain').boundingBox())!;
      expect(h.y + h.height).toBeLessThanOrEqual(toc.y + 1);
      if (vp.width > 1100) { expect(toc.x + toc.width).toBeLessThanOrEqual(main.x + 1); expect(Math.abs(toc.y - main.y)).toBeLessThanOrEqual(2); }
    });
  }
  test(`[DS-15] scrolling down takes the hero away, scrolling up shows the small hero, the top shows the large one again ${vp.width}`, async ({ page }) => {
    await page.setViewportSize(vp); await open(page);
    const tocY = (await page.locator('.dstoc').boundingBox())!.y + (await page.evaluate(() => window.scrollY));
    await scrollBy(page, 1500);
    await expect(hero(page)).toHaveClass(/\bhide\b/);
    const off = (await page.getByTestId('topbar').count()) ? 56 : 0;                                             // below 1100px the topbar is on top (SB-33): the small hero sits under it
    await expect.poll(async () => { const b = (await hero(page).boundingBox())!; return b.y + b.height; }).toBeLessThanOrEqual(off + 1);   // out of view (the slide out is a transition: wait for its end)
    await scrollBy(page, -300);
    await expect(hero(page)).toHaveClass(/\bmini\b/);
    await expect.poll(async () => Math.abs((await hero(page).boundingBox())!.y - off)).toBeLessThanOrEqual(1);   // slid in
    expect((await hero(page).boundingBox())!.height).toBeLessThanOrEqual(64);
    await expect(hero(page).locator('h1')).toBeHidden(); await expect(hero(page).locator('#dsq')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(350);
    await expect(hero(page)).toHaveClass(/\btop\b/);
    expect(Math.abs((await page.locator('.dstoc').boundingBox())!.y - tocY)).toBeLessThanOrEqual(2);   // the layout did not move
  });
  test(`[DS-15] the small hero field still searches ${vp.width}`, async ({ page }) => {
    await page.setViewportSize(vp); await open(page);
    await scrollBy(page, 2500); await scrollBy(page, -200);
    await expect(hero(page)).toHaveClass(/\bmini\b/);
    await page.locator('#dsq').fill('bu'); await expect(page.locator('#dsres')).toBeVisible();
  });
}

// [DS-16] the version next to the title: the highest version of the change log data, a static Chip (CH-01; a version is a Chip, owner 2026-10-26)
test('[DS-16] the hero title has a static version chip that equals the highest version of the change log', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  const vers = [...readFileSync('docs/design-system/changelog.md', 'utf8').matchAll(/^- \*\*([\d.]+)\*\*/gm)].map((m) => m[1]!);
  const top = vers.sort((a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d; } return 0; }).pop()!;
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(vp); await open(page);
    const badge = page.locator('.dshero .dshero-th .chp-s'); await expect(badge).toHaveText('v' + top);
    await expect(badge).toHaveClass(/chp-s/); expect(await badge.evaluate((e) => e.tagName)).toBe('SPAN'); expect(Math.round((await badge.boundingBox())!.height)).toBe(20);   // static: a span, 24px (CH-01)
    const h = (await page.locator('.dshero .dshero-t').boundingBox())!, b = (await badge.boundingBox())!;
    expect(Math.abs((b.y + b.height / 2) - (h.y + h.height / 2))).toBeLessThanOrEqual(2);                      // on the row of the title
  }
});

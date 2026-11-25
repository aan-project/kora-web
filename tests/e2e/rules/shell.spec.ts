// Rule guards (browser): sidebar, avatar menu, navigation. Ids: docs/design-system/rules-register.md. A failing test here means a rule is broken: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
const HOME2: Record<string, string> = { rm: '#/opportunities', sup: '#/analytics', adm: '#/design' };
async function start(page: Page, role: string, hash = '#/home', vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
  }, [role, NAME[role]!]);
  await page.goto('/' + hash);
  await expect(page.locator('aside.sb').getByTestId('sb-edge')).toBeVisible({ timeout: 20000 });
}
const sb = (page: Page) => page.locator('aside.sb');
const edge = (page: Page) => sb(page).getByTestId('sb-edge');
const width = async (page: Page) => Math.round((await sb(page).boundingBox())!.width);

test('[SB-02] the sidebar is 232px expanded and 68px collapsed', async ({ page }) => {
  await start(page, 'rm', '#/opportunities'); expect(await width(page)).toBe(232);
  await edge(page).click(); await page.mouse.move(900, 400); await expect.poll(() => width(page)).toBe(68);
});
test('[SB-04] a list page is expanded by default and follows the stored preference', async ({ page }) => {
  await start(page, 'rm', '#/opportunities'); expect(await width(page)).toBe(232);
  await page.evaluate(() => localStorage.setItem('kora.react.prefs', JSON.stringify({ sidebar: 'collapsed' }))); await page.reload();
  await expect(edge(page)).toBeVisible(); await expect.poll(() => width(page)).toBe(68);
});
test('[SB-05] a detail page collapses the sidebar automatically (opportunity, customer)', async ({ page }) => {
  await start(page, 'rm', '#/opportunities/OPP-0002'); await expect.poll(() => width(page)).toBe(68);
  await page.evaluate(() => { location.hash = '#/customers/CUS-0001'; }); await expect.poll(() => width(page)).toBe(68);
});
test('[SB-05] the topic and the article of Help Center collapse the sidebar, the front page keeps it as the preference says', async ({ page }) => {
  await start(page, 'rm', '#/help'); await expect.poll(() => width(page)).toBe(232);
  await page.evaluate(() => { location.hash = '#/help/rm-start'; }); await expect.poll(() => width(page)).toBe(68);
  await page.evaluate(() => { location.hash = '#/help/topic-flow'; }); await expect.poll(() => width(page)).toBe(68);
});
test('[SB-06] going back to the list restores the sidebar according to the preference', async ({ page }) => {
  await start(page, 'rm', '#/opportunities'); await page.evaluate(() => { location.hash = '#/opportunities/OPP-0002'; }); await expect.poll(() => width(page)).toBe(68);
  await page.evaluate(() => history.back()); await expect.poll(() => width(page)).toBe(232);
});
test('[SB-07] a window narrower than 1100px collapses the sidebar automatically', async ({ page }) => {
  await start(page, 'rm', '#/opportunities', { width: 1000, height: 800 }); await expect.poll(() => width(page)).toBe(68);
});
test('[SB-08] a collapsed sidebar expands on hover as an overlay: the content does not shift', async ({ page }) => {
  await start(page, 'rm', '#/opportunities/OPP-0002'); await expect.poll(() => width(page)).toBe(68);
  const x0 = (await page.locator('.mn').boundingBox())!.x; await page.mouse.move(30, 400); await expect.poll(() => width(page)).toBe(232);
  expect(Math.round((await page.locator('.mn').boundingBox())!.x)).toBe(Math.round(x0)); await page.mouse.move(900, 400); await expect.poll(() => width(page)).toBe(68);
});
for (const role of Object.keys(NAME)) {
  test(`[SB-09] the round collapse button is visible, on top, clickable and keyboard operable: ${role}`, async ({ page }) => {
    await start(page, role, HOME2[role]);
    const e = edge(page); const hit = await e.evaluate((el) => { const r = el.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && (t === el || el.contains(t)); });
    expect(hit).toBe(true); await expect(e).toHaveAttribute('aria-label', 'Toggle sidebar'); await expect(e).toHaveAttribute('aria-expanded', 'true');
    await e.click(); await expect(e).toHaveAttribute('aria-expanded', 'false'); await expect.poll(() => width(page)).toBe(68);
    await e.click(); await expect.poll(() => width(page)).toBe(232);
    await e.focus(); await page.keyboard.press('Enter'); await expect(e).toHaveAttribute('aria-expanded', 'false'); await page.keyboard.press('Space'); await expect(e).toHaveAttribute('aria-expanded', 'true');
  });
  test(`[SB-31] the sidebar has no tip card and no lightbulb link, the footer is at the bottom without a gap, 232px expanded and 68px collapsed: ${role}`, async ({ page }) => {
    await start(page, role, '#/home');
    await expect(sb(page).locator('.tip, .tipi, .tipt')).toHaveCount(0); expect(await width(page)).toBe(232);
    const gap = async () => { const f = (await sb(page).locator('.foot').boundingBox())!, s2 = (await sb(page).boundingBox())!; return Math.round(s2.y + s2.height - (f.y + f.height)); };
    expect(await gap()).toBeLessThanOrEqual(16);                                                                  // the footer sits on the bottom edge (the sidebar padding), not in the middle
    await edge(page).click(); await page.mouse.move(900, 400); await expect.poll(() => width(page)).toBe(68);
    await expect(sb(page).locator('.tip, .tipi, .tipt')).toHaveCount(0); expect(await gap()).toBeLessThanOrEqual(16);
    await page.mouse.move(30, 450); await expect.poll(() => width(page)).toBe(232); await expect(sb(page).locator('.tip, .tipi')).toHaveCount(0);   // hover-expand still works
  });
}
test('[SB-20] the sidebar is exactly one screen high and the page does not scroll because of it', async ({ page }) => {
  await start(page, 'adm', '#/design');
  const h = Math.round((await sb(page).boundingBox())!.height); expect(h).toBe(900);
  await page.evaluate(() => window.scrollTo(0, 500)); expect(Math.round((await sb(page).boundingBox())!.y)).toBe(0);
});
test('[SB-21] no divider between menu groups when expanded; a divider when collapsed', async ({ page }) => {
  await start(page, 'rm', '#/opportunities'); const bt = () => page.locator('.nav .ng + .ng').first().evaluate((e) => getComputedStyle(e).borderTopWidth);
  expect(await bt()).toBe('0px'); await edge(page).click(); await page.mouse.move(900, 400); await expect.poll(bt).toBe('1px');
});
test('[SB-22] menu item heights: level 1 and level 2 are 32px (level 2 has padding-left 40px); the count of a menu item is a static Chip, 20px high (owner 2026-10-26)', async ({ page }) => {
  await start(page, 'adm', '#/home'); const group = page.locator('.nav button.nvt').first(); if ((await group.getAttribute('aria-expanded')) === 'false') await group.click();
  expect(Math.round((await page.locator('.nav a.nvi').first().boundingBox())!.height)).toBe(32);
  const l2 = page.locator('.nav a.l2').first(); await expect(l2).toBeVisible(); expect(Math.round((await l2.boundingBox())!.height)).toBe(32); expect(await l2.evaluate((e) => getComputedStyle(e).paddingLeft)).toBe('40px');
});
test('[SB-23] the count on a menu item is a static Chip, 20px high (owner 2026-10-26)', async ({ page }) => {
  await start(page, 'rm', '#/home'); const c = page.locator('.nav .chp-s.on').first(); await expect(c).toBeVisible(); expect(Math.round((await c.boundingBox())!.height)).toBe(20);   // the count of a menu item is a static Chip, 24px (SB-22, SB-23; owner 2026-10-26)
});

test('[AV-05] the avatar menu: stat cards use the card radius (8px), buttons are at least 36px high, the order is stats / preferences / history / sign out / role switcher', async ({ page }) => {
  await start(page, 'rm'); await page.getByTestId('user').click(); const m = page.locator('.upop'); await expect(m).toBeVisible();
  expect(await m.locator('.pfs').first().evaluate((e) => getComputedStyle(e).borderTopLeftRadius)).toBe('8px');
  for (const b of await m.locator(':scope > button.btn').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(36);
  const ids = await m.locator(':scope > *').evaluateAll((els) => els.map((e) => e.tagName === 'HR' ? 'hr' : e.classList.contains('uhb') ? 'head' : e.getAttribute('data-testid') ?? e.className));
  expect(ids.slice(0, 9)).toEqual(['head', 'profile-open', 'prefs-open', 'mylog', 'hr', 'user-help', 'hr', 'logout', 'hr']);   // NV-13: Help (and Branding / Design System for the roles that have them) sit between dividers
  await expect(m.getByTestId('user-head').locator('button, a')).toHaveCount(0); await m.getByTestId('user-head').click(); await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('[NV-01] the back icon / breadcrumb trail with a back link appears only on detail pages', async ({ page }) => {
  await start(page, 'rm', '#/opportunities'); await expect(page.locator('.ttl .btn .ic:text("arrow_back")')).toHaveCount(0);
  await page.evaluate(() => { location.hash = '#/opportunities/OPP-0002'; }); await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.locator('.ttl .btn .ic:text("arrow_back")')).toBeVisible();
});
test('[NV-04] every page opens at the top, also when Back returns to it (owner decision 2026-11-24)', async ({ page }) => {
  await start(page, 'rm', '#/customers'); await expect(page.locator('h1')).toBeVisible(); await expect.poll(async () => { await page.evaluate(() => window.scrollTo(0, 300)); return page.evaluate(() => window.scrollY); }, { timeout: 15000 }).toBeGreaterThan(0); const y0 = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => { location.hash = '#/analytics'; }); await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  expect(y0).toBeGreaterThan(0);
  await page.evaluate(() => history.back()); await expect(page.locator('h1')).toBeVisible(); await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

// (SB-29, the tip card on hover-expand, was removed with the card: owner decision 2026-10-25, SB-31; listed in docs/migration-log.md)

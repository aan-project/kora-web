// Menu of the Design System (DS 2.77, rules DS-19 to DS-22): the 54 pages one under the other, the menu always open in three levels with a line on the left of the children, the spy marks the page in view,
// a click scrolls to a page and writes its address (`#/design/<id>`), an old section id opens the page that took its place, the search finds a page by name or alias. 1440 and 390.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, hash = '#/design') {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'fikri.ramadhan@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    }
  });
  await page.goto('/' + hash);
  await expect(page.locator('section.dss').first()).toBeAttached({ timeout: 15000 });
}
const active = (page: Page) => page.locator('.dstoc button.on').first().getAttribute('data-id');
const topOf = (page: Page, id: string) => page.evaluate((i) => document.getElementById('ds-' + i)!.getBoundingClientRect().top, id);

test('[DS-19] the 67 pages are one under the other and every one has its entry; the menu is open, there is no group button', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await open(page);
  await expect(page.locator('section.dss')).toHaveCount(67); await expect(page.locator('.dstoc [data-act="dsgo"]')).toHaveCount(67);   // 2.171: Day timeline (SM-05); 2.160: Copy button (CB-01); 2.119: Stat and KPI cards is a page of its own (WG-04); 2.102: Highlight text is a page of its own (owner decision 2026-11-15, HT-01)
  await expect(page.locator('.dstoc button[aria-expanded]')).toHaveCount(0);
  await expect(page.locator('.dstoc .dsn-t')).toHaveCount(6); await expect(page.locator('.dstoc .dsn-s')).toHaveCount(7);   // 2.103: six groups (Assembled components, DG-01)
});

test('[DS-19] the pages of a group have a line on the left; from the second level down there is no line and no margin, and the caption of a group is brand', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await open(page);
  const st = (sel: string) => page.locator(sel).first().evaluate((e) => { const c = getComputedStyle(e); return { w: c.borderLeftWidth, m: c.marginLeft, col: c.color }; });
  expect((await st('.dstoc .dsn[data-g="guide"] > .dsn-l')).w).toBe('1px');
  const deep = await st('.dstoc .dsn[data-g="comp"] .dsn-l .dsn-l'); expect(deep.w).toBe('0px'); expect(deep.m).toBe('0px');
  const cap = await st('.dstoc .dsn-t'), sub = await st('.dstoc .dsn-s'); expect(cap.col).not.toBe(sub.col);   // the group caption is the brand colour, the kind caption stays grey
});

test('[DS-19] scrolling to a page marks its entry (aria-current=location, one entry); the last page is marked at the bottom of the page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await open(page);
  for (const id of ['colors', 'select', 'table', 'kanban']) {
    await page.evaluate((i) => { const s = document.getElementById('ds-' + i)!; window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 100); }, id);
    await expect.poll(() => active(page), { message: 'scrolled to ' + id }).toBe(id);
    await expect(page.locator('.dstoc [aria-current="location"]')).toHaveCount(1);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await expect.poll(() => active(page)).toBe('scenarios');
});

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[DS-19] a click on an entry scrolls to its page, marks it and writes the address ${vp.width}`, async ({ page }) => {
    await page.setViewportSize(vp); await open(page);
    for (const id of ['switch', 'table', 'drawer']) {
      const b = page.locator(`.dstoc button[data-id="${id}"]`); await b.scrollIntoViewIfNeeded(); await b.click();
      await expect(page).toHaveURL(new RegExp('#/design/' + id + '$'));
      await expect.poll(async () => Math.abs(await topOf(page, id))).toBeLessThan(200);
      await expect.poll(() => active(page)).toBe(id);   // still marked once the smooth scroll has ended and the spy runs again
    }
  });
  test(`[DS-19] the address of a page opens the long page at that page ${vp.width}`, async ({ page }) => {
    await page.setViewportSize(vp); await open(page, '#/design/select');
    await expect.poll(async () => Math.abs(await topOf(page, 'select'))).toBeLessThan(200); await expect.poll(() => active(page)).toBe('select');
  });
}

test('[DS-19] the marked entry is visible: a brand background and a bold weight of 500 (TH-13); the others have none', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await open(page, '#/design/select');
  const look = (id: string) => page.locator(`.dstoc button[data-id="${id}"]`).evaluate((b) => { const c = getComputedStyle(b); return { bg: c.backgroundColor, w: c.fontWeight }; });
  await expect.poll(() => active(page)).toBe('select');
  const on = await look('select'), off = await look('switch');
  expect(on.bg).not.toBe('rgba(0, 0, 0, 0)'); expect(on.w).toBe('500'); expect(off.bg).toBe('rgba(0, 0, 0, 0)');
});

test('[DS-19] on a phone the menu is one row of chips that scrolls sideways, without the captions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await open(page);
  await expect(page.locator('.dstoc .dsn-t').first()).toBeHidden();
  const m = await page.locator('.dstoc').evaluate((e) => ({ ox: getComputedStyle(e).overflowX, sw: e.scrollWidth, cw: e.clientWidth }));
  expect(m.ox).toBe('auto'); expect(m.sw).toBeGreaterThan(m.cw);
  expect((await page.locator('.dstoc').boundingBox())!.height).toBeLessThan(80);
});

test('[DS-21] an old section id opens the page that took its place and the address is rewritten', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await open(page, '#/design/forms');
  await expect(page).toHaveURL(/#\/design\/text-field$/); await expect.poll(() => active(page)).toBe('text-field');
  await page.goto('/#/design/chips'); await expect.poll(() => active(page)).toBe('chip');
});

test('[DS-22] the search finds a page by name and by alias, Enter goes to it; a name nobody has shows the empty card', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await open(page);
  const q = page.locator('#dsq');
  await q.fill('dropdown'); await expect(page.locator('#dsres li[data-id="select"]')).toBeVisible();
  await q.fill('toggle'); await expect(page.locator('#dsres li[data-id="switch"]')).toBeVisible();
  await q.fill('modal'); await q.press('Enter'); await expect(page).toHaveURL(/#\/design\/modal$/);
  await expect.poll(() => active(page)).toBe('modal');
  await q.fill('zzzz-no-match'); await expect(page.locator('#dsnone')).toBeVisible();
  await page.locator('#dsnone button').click(); await expect(q).toHaveValue(''); await expect(page.locator('#dsnone')).toHaveCount(0);
});

test('[DS-27] the search lists the code names in groups under the pages (Pages, Components in the code, Classes, Tokens); a class goes to its page and marks the first example that uses it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await open(page);
  const q = page.locator('#dsq');
  await q.fill('chip'); await expect(page.locator('#dsres .dsrg').first()).toContainText('Pages');
  await expect(page.locator('#dsres .dsrg', { hasText: 'Components in the code' })).toBeVisible();
  await q.fill('chp'); const caps = await page.locator('#dsres .dsrg').allTextContents(); expect(caps.join(' ')).toContain('Classes');
  const row = page.locator('#dsres li[data-kind="class"]', { hasText: '.chp-s' }).first(); await expect(row).toContainText('Chip'); await row.click();
  await expect(page).toHaveURL(/#\/design\/chip$/); await expect(page.locator('#ds-chip .ds-hit').first()).toBeVisible({ timeout: 5000 });
  await q.fill('color-text-sec'); await expect(page.locator('#dsres .dsrg', { hasText: 'Tokens' })).toBeVisible(); await expect(page.locator('#dsres li[data-kind="token"]').first()).toContainText('--color-text-secondary');
  const bad = await page.locator('#dsres li[role="option"]').count(); expect(bad).toBeGreaterThan(0);
  await q.press('Enter'); await expect(page).toHaveURL(/#\/design\/colors$/);
});

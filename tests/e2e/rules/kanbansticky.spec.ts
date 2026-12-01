// Rule guards (browser): the Kanban view of the Opportunities keeps the lane headers at the top of the board and the toolbar under the top of the window (KB-13, KB-14). Ids: docs/design-system/rules-register.md.
// A failing test here means a rule is broken: do not weaken it.
import { expect, test, type Page } from '@playwright/test';
import { showTable } from '../helpers/oppView';

async function open(page: Page, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); });
  await page.goto('/#/opportunities'); await expect(page.locator('.kb')).toBeVisible({ timeout: 25000 }); await expect(page.locator('.kbk').first()).toBeVisible(); await page.waitForTimeout(800);
}
const VPS = [{ id: '1440', width: 1440, height: 900 }, { id: '390', width: 390, height: 844 }];

for (const v of VPS) {
  test.describe(`[KB-13] ${v.id}`, () => {
    test('the board fits the window and scrolls inside itself; every lane header stays at its top and the lanes are as tall as their cards', async ({ page }) => {
      await open(page, v);
      const m = () => page.evaluate(() => {
        const kb = document.querySelector('.kb') as HTMLElement, r = kb.getBoundingClientRect(), bn = document.querySelector('nav.bn') as HTMLElement | null, bnTop = bn && getComputedStyle(bn).display !== 'none' ? bn.getBoundingClientRect().top : innerHeight;
        return { top: r.top, bottom: r.bottom, room: bnTop, sh: kb.scrollHeight, ch: kb.clientHeight, heads: [...document.querySelectorAll('.kbh')].map((h) => h.getBoundingClientRect().top), lanes: [...document.querySelectorAll('.kbl')].map((l) => l.getBoundingClientRect().height), cs: getComputedStyle(kb).overflowY };
      });
      const a = await m();
      expect(a.cs).toBe('auto'); expect(a.bottom, 'the board ends above the bottom of the window (above the bottom bar on a phone)').toBeLessThanOrEqual(a.room + 1);
      expect(a.sh, 'the cards are taller than the board').toBeGreaterThan(a.ch + 200);
      expect(a.lanes.every((h) => h >= a.sh - 16), 'a lane is as tall as the tallest lane, not as tall as the board').toBe(true);
      await page.evaluate(() => { (document.querySelector('.kb') as HTMLElement).scrollTop = 600; }); await page.waitForTimeout(250);
      const b = await m();
      expect(b.heads.length).toBe(5); for (const h of b.heads) expect(Math.abs(h - b.top), 'a lane header stays at the top of the board').toBeLessThanOrEqual(1.5);
      await page.evaluate(() => { const kb = document.querySelector('.kb') as HTMLElement; kb.scrollTop = kb.scrollHeight; }); await page.waitForTimeout(250);
      for (const h of (await m()).heads) expect(Math.abs(h - b.top), 'also at the end of the board').toBeLessThanOrEqual(1.5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll of the page').toBe(true);
    });
    test('the headers move with the lanes when the board scrolls sideways, and a card that scrolls by never shows above the header', async ({ page }) => {
      await open(page, v);
      await page.evaluate(() => { const kb = document.querySelector('.kb') as HTMLElement; kb.scrollTop = 300; kb.scrollLeft = 200; }); await page.waitForTimeout(250);
      const r = await page.evaluate(() => { const kb = document.querySelector('.kb') as HTMLElement, k = kb.getBoundingClientRect(), hs = [...document.querySelectorAll('.kbh')].map((h) => h.getBoundingClientRect()), ls = [...document.querySelectorAll('.kbl')].map((l) => l.getBoundingClientRect()); return { dx: hs.map((h, i) => Math.round(h.left - ls[i]!.left)), top: k.top, firstHeadH: hs[0]!.height, hy: hs.map((h) => h.top), sl: kb.scrollLeft }; });
      expect(r.sl).toBeGreaterThan(0); for (const d of r.dx) expect(Math.abs(d - 1), 'a header starts at the inner edge of its lane (the 1px border), so it spans the lane').toBeLessThanOrEqual(1.5);
      for (const y of r.hy) expect(Math.abs(y - r.top)).toBeLessThanOrEqual(1.5);
      const hit = await page.evaluate(() => { const k = (document.querySelector('.kb') as HTMLElement).getBoundingClientRect(), h = [...document.querySelectorAll('.kbh')].find((x) => { const b = x.getBoundingClientRect(); return b.left + b.width / 2 > k.left + 8 && b.left + b.width / 2 < k.right - 8; }) as HTMLElement, b = h.getBoundingClientRect(); const e = document.elementFromPoint(b.left + b.width / 2, b.bottom - 2); return !!e && (e === h || h.contains(e)); });   // a header that is in view
      expect(hit, 'the bottom edge of the header is the header, not a card').toBe(true);
    });
  });
}

// KB-14: a short window, so the page itself scrolls (the board is never shorter than 420px)
for (const v of [{ id: '1440', width: 1440, height: 480 }, { id: '390', width: 390, height: 560 }]) {
  test(`[KB-14] ${v.id}: the toolbar stays under the top of the window (under the top bar below 1100px) while the page scrolls; the table view keeps the plain toolbar`, async ({ page }) => {
    await open(page, v);
    const tb = () => page.evaluate(() => { const t = document.querySelector('.tb') as HTMLElement, c = getComputedStyle(t); return { top: t.getBoundingClientRect().top, pos: c.position, bg: c.backgroundColor, y: scrollY, max: document.documentElement.scrollHeight - innerHeight }; });
    const before = await tb(); expect(before.pos).toBe('sticky'); expect(before.bg).not.toBe('rgba(0, 0, 0, 0)');
    await page.evaluate(() => scrollTo(0, 100000)); await page.waitForTimeout(300);
    const after = await tb(); expect(after.y, 'the page scrolled').toBeGreaterThan(100);
    expect(Math.abs(after.top - (v.width < 1100 ? 56 : 0)), 'the toolbar sits right under the top of the window').toBeLessThanOrEqual(1.5);
    await expect(page.locator('.tb').getByRole('button', { name: /Advanced filter/ })).toBeInViewport();
    await showTable(page); const t = await tb(); expect(t.pos, 'the toolbar of the table view is not sticky').toBe('relative');
  });
}

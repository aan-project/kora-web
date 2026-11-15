// Rule guard (browser): the "Top pick" ribbon of the recommendation plans (RB-01; owner decision 2026-10-25, reversing 2026-10-24): WHITE text on the success fill; the low contrast (2.78:1) is known and accepted. The test FAILS when the text colour is not white.
import { expect, test } from '@playwright/test';

for (const mode of ['light', 'dark']) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[RB-01] the Top pick ribbon of an opportunity's recommendations has white text on the success fill (contrast known, 2.78:1): ${mode} ${vp.width}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.addInitScript((m) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e@x.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); }, mode);
    await page.goto('/#/opportunities/OPP-0002'); const rib = page.locator('.rxp-rib').first(); await expect(rib).toBeAttached({ timeout: 20000 }); await expect(rib).toContainText('Top pick');
    const r = await rib.evaluate((e) => { const c = getComputedStyle(e), n = (x: string) => (/rgba?\(([^)]+)\)/.exec(x)![1] as string).split(',').slice(0, 3).map((v) => parseFloat(v)); const lum = (a: number[]) => { const f = a.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0]! + 0.7152 * f[1]! + 0.0722 * f[2]!; }; const fg = n(c.color), bg = n(c.backgroundColor), x = lum(fg), y = lum(bg); return { fg, bg, ratio: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }; });
    expect(r.fg.join(), `ribbon text colour must be white, got ${r.fg}`).toBe('255,255,255'); expect(Math.round(r.ratio * 100) / 100, `fg ${r.fg} on ${r.bg}`).toBe(2.78);
  });
}

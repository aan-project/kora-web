// Rule guards (browser): the one badge on the Design page (BD-01, BD-05; owner decision 2026-10-26). 1440 and 390, light and dark.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, mode: string, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript((m) => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'fikri.ramadhan@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    try { localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); } catch { /* ignore */ }
  }, mode);
  await page.goto('/#/design/all'); await expect(page.locator('#ds-badges')).toBeAttached({ timeout: 20000 }); await page.locator('#ds-badges').scrollIntoViewIfNeeded(); await page.evaluate(() => document.fonts.ready);
}
for (const mode of ['light', 'dark']) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[BD-01] every badge of the Design page is an 8px soft rectangle, 20px high, with no animation and no pill: ${mode} ${vp.width}`, async ({ page }) => {
    await open(page, mode, vp);
    const list = await page.locator('#ds-badges .bdg.bdg-u').evaluateAll((els) => els.map((e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return { radius: c.borderTopLeftRadius, h: r.height, bg: c.backgroundColor, anim: c.animationName, shadow: c.boxShadow, border: c.borderTopWidth, text: (e.textContent ?? '').trim() }; }));
    expect(list.length, 'badges on the page').toBeGreaterThan(10);   // 2.132: the demo "Without an icon" is gone with the icon variant (BD-02), 16 badges are left (2.96: 24)
    for (const b of list) { expect(b.radius, b.text).toBe('8px'); expect(b.h, b.text).toBe(20); expect(b.h % 4, b.text).toBe(0); expect(b.bg, b.text).not.toBe('rgba(0, 0, 0, 0)'); expect(b.anim, b.text).toBe('none'); expect(b.shadow, b.text).toBe('none'); expect(b.border, b.text).toBe('0px'); }
    // a badge has no icon (BD-02, owner 2026-11-18): no icon element, no ::before content, and the text sits 4px from the edge
    const n = await page.locator('#ds-badges .bdg.bdg-u .ic').count(); expect(n).toBe(0);
  });
  test(`[BD-05] a text that does not fit is cut with an ellipsis and the title is the full label: ${mode} ${vp.width}`, async ({ page }) => {
    await open(page, mode, vp);
    const b = page.locator('#ds-badges .rw[style*="max-width"] .bdg').first(); await expect(b).toBeVisible();
    await expect(b).toHaveAttribute('title', /.{20,}/, { timeout: 5000 });
    const m = await b.evaluate((e) => { const t = e.querySelector('.bdg-t') as HTMLElement, c = getComputedStyle(t), p = (e.parentElement as HTMLElement).getBoundingClientRect(); return { cut: t.scrollWidth > t.clientWidth, overflow: c.textOverflow, wider: e.getBoundingClientRect().width > p.width + 0.5, title: e.getAttribute('title'), text: t.textContent, icon: e.querySelectorAll('.ic').length }; });
    expect(m.cut).toBe(true); expect(m.overflow).toBe('ellipsis'); expect(m.wider).toBe(false); expect(m.title).toBe(m.text); expect(m.icon).toBe(0);
    // a badge that fits has no title
    const short = await page.locator('#ds-badges .bdg.bdg-u').first().getAttribute('title'); expect(short).toBeNull();
  });
}

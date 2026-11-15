// Element checks on the Design page (rule VR-02, owner decision 2026-10-24): sizes in a sane range for the key components and nothing larger than its section.
// They catch what a pixel tolerance can hide (1.76: the SegmentedControl thumb was 718x892 px). Ranges are wide on purpose: they test "not broken", not the exact design (the rules LY-04 / FM-10 do that).
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, vp: { width: number; height: number }) {
  await page.setViewportSize(vp); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); });
  await page.goto('/#/design/all'); await expect(page.locator('#ds-buttons')).toBeAttached({ timeout: 25000 }); await page.waitForTimeout(1200);
}
type Box = { w: number; h: number; sel: string };
const sizes = (page: Page, sel: string, skip = '') => page.locator(sel).evaluateAll((els, s) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !(s && e.matches(s)); }).map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, sel: e.className } as Box; }), skip);

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[VR-02] key components on the Design page have a sane size: ${vp.width}`, async ({ page }) => {
    await open(page, vp);
    const bad: string[] = [], within = (name: string, list: Box[], minH: number, maxH: number, maxW = 1000) => { if (!list.length) bad.push(`${name}: none on the page`); for (const b of list) if (b.h < minH || b.h > maxH || b.w > maxW) bad.push(`${name} ${b.w}x${b.h} (${b.sel})`); };
    // SegmentedControl: the thumb is inside its toggle and not larger than it
    const seg = await page.locator('.sgc').evaluateAll((els) => els.map((g) => { const t = g.querySelector('.sgc-th') as HTMLElement, a = g.getBoundingClientRect(), b = t.getBoundingClientRect(); return { ok: b.left >= a.left - 1 && b.right <= a.right + 1 && b.top >= a.top - 1 && b.bottom <= a.bottom + 1 && b.height <= a.height && b.width <= a.width, toggle: `${Math.round(a.width)}x${Math.round(a.height)}`, thumb: `${Math.round(b.width)}x${Math.round(b.height)}` }; }));
    expect(seg.length, 'SegToggles on the page').toBeGreaterThan(1); for (const s of seg) expect(s.ok, `SegmentedControl thumb ${s.thumb} in a toggle ${s.toggle}`).toBe(true);
    const sw = await sizes(page, '.swt'); expect(sw.length).toBeGreaterThan(1); for (const b of sw) expect([b.w, b.h]).toEqual([40, 24]);   // switch track 40x24
    within('badge', await sizes(page, '.bdg, .chp-s'), 12, 32, 400);                                                                        // badges, status dots, counts
    within('button', await sizes(page, '.btn', '.full, .odmk .btn, .b-link'), 24, 56, 600);
    within('link button', await sizes(page, '.btn.b-link'), 16, 40, 400);                                                                       // a link button is a line of text, not a box                                                              // all sizes, label or icon only
    within('input', await sizes(page, '.inp.s-sm, .inp.s-md, .inp.s-lg', ':has(textarea)'), 28, 64, 1000);
    within('select', await sizes(page, '.sel.s-sm, .sel.s-md, .sel.s-lg', '[multiple]'), 28, 64, 1000);
    within('tab', await sizes(page, '.tab'), 24, 48, 600);
    expect(bad).toEqual([]);
  });
  // 1.79 (F4): the NumberInput demos and the pagination of Table no longer stick out of their section on a phone (formerly the known regression VR-02b), so every section is checked.
  const KNOWN: string[] = [];
  test(`[VR-02] nothing on the Design page is larger than its section: ${vp.width}`, async ({ page }) => {
    await open(page, vp);
    const out = await page.evaluate((known) => {
      const res: string[] = [];
      for (const sec of Array.from(document.querySelectorAll('section.dss'))) {
        if (known.includes(sec.id)) continue;
        const S = sec.getBoundingClientRect();
        for (const e of Array.from(sec.querySelectorAll('*'))) {
          const c = getComputedStyle(e); if (c.display === 'none' || c.position === 'fixed' || e.closest('.dstop, .tt, [hidden], .sr-only')) continue;
          let clipped = false; for (let p = e.parentElement; p && p !== sec; p = p.parentElement) { const o = getComputedStyle(p); if (o.overflowX !== 'visible' || o.overflowY !== 'visible') { clipped = true; break; } }
          if (clipped) continue;
          const r = e.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
          if (r.right > S.right + 2 || r.left < S.left - 2) res.push(`${sec.id} > ${e.tagName}.${(e as HTMLElement).className}: ${Math.round(r.width)}x${Math.round(r.height)} sticks out sideways (section ${Math.round(S.width)} wide)`);
          if (r.width > S.width + 2 || r.height > S.height + 2) res.push(`${sec.id} > ${e.tagName}.${(e as HTMLElement).className}: ${Math.round(r.width)}x${Math.round(r.height)} is larger than the section ${Math.round(S.width)}x${Math.round(S.height)}`);
        }
      }
      return res;
    }, KNOWN);
    expect(out).toEqual([]);
  });
}

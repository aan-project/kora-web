// Rule guards (browser): the Chip (CH-01, CH-02, CH-03; owner decision 2026-10-26), 1440 and 390, light and dark. Also: a Badge never sits in a button or a link.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, role: string, name: string, hash: string, mode: string, vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, m]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e@x.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); try { localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); } catch { /* ignore */ } }, [role, name, mode]);
  await page.goto('/' + hash);
}
for (const mode of ['light', 'dark']) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[CH-01] the interactive chips of the Design page are 28px pills, the static ones 20px spans; toggle, remove and a touch target of 40px or more on a phone: ${mode} ${vp.width}`, async ({ page }) => {
    await open(page, 'adm', 'Fikri Ramadhan', '#/design/all', mode, vp); const sec = page.locator('#ds-chips'); await expect(sec).toBeAttached({ timeout: 20000 }); await sec.scrollIntoViewIfNeeded();
    const info = await sec.locator('.chp').evaluateAll((els) => els.map((e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after'); return { h: r.height, radius: c.borderTopLeftRadius, tag: e.tagName, hit: a.content !== 'none' && a.content !== 'normal' ? parseFloat(a.height) : 0, removable: e.classList.contains('chp-r'), stat: e.classList.contains('chp-s'), cursor: c.cursor, pressed: e.getAttribute('aria-pressed') }; }));
    expect(info.length).toBeGreaterThan(12); expect(info.filter((c) => c.stat).length).toBeGreaterThan(6);
    for (const c of info) { expect(c.radius).toBe('999px'); expect(c.h % 4).toBe(0); if (c.stat) { expect(c.h).toBe(20); expect(c.tag).toBe('SPAN'); expect(c.cursor).not.toBe('pointer'); expect(c.pressed).toBeNull(); } else { expect(c.h).toBe(28); if (!c.removable) expect(c.tag).toBe('BUTTON'); if (vp.width < 641 && !c.removable) expect(c.hit, 'touch target of a phone').toBeGreaterThanOrEqual(40); } }
    const first = sec.locator('button.chp[aria-pressed]:has(.ic)').first(); const before = await first.getAttribute('aria-pressed'); await first.click(); expect(await first.getAttribute('aria-pressed')).toBe(before === 'true' ? 'false' : 'true');   // 2.97: the quick-filter group example is gone, the "With an icon" chips are the toggles
    const rm = sec.locator('.chp-r'); const n = await rm.count(); await rm.first().locator('.chp-x').click(); await expect(rm).toHaveCount(n - 1);
    expect(await sec.locator('.chp-r .chp-x').first().getAttribute('aria-label')).toMatch(/.+/);
    expect(await page.locator('#ds-chips button button, #ds-chips a button').count()).toBe(0);
  });
  test(`[CH-03] the suggestion chips of a field, the presets of the calendar and the tags of TagInput and MultiSelect are chips: ${mode} ${vp.width}`, async ({ page }) => {
    await open(page, 'adm', 'Fikri Ramadhan', '#/design/all', mode, vp); const f = page.locator('#ds-forms'); await expect(f).toBeAttached({ timeout: 20000 }); await f.scrollIntoViewIfNeeded();
    expect(await f.locator('.chp').count(), 'chips in the form section').toBeGreaterThan(2); expect(await page.locator('.chip, .fsg, .sbc').count()).toBe(0);
  });
}
test('[BD-10] a badge is never inside a button or a link (written exceptions: the plain labels inside the one action of a row: the header of an Accordion `.acc-b`, a Home list row `.hp-m` or `.si2`, an opportunity row of Customer 360 `.c3c`)', async ({ page }) => {
  const bad: string[] = [];
  for (const [role, name, hash] of [['adm', 'Fikri Ramadhan', '#/design/all'], ['rm', 'Andi Wijaya', '#/opportunities'], ['rm', 'Andi Wijaya', '#/opportunities/OPP-0002'], ['rm', 'Andi Wijaya', '#/customers'], ['adm', 'Fikri Ramadhan', '#/rules'], ['adm', 'Fikri Ramadhan', '#/rules/new'], ['mkt', 'Ratih Anggraeni', '#/home']] as const) {
    await open(page, role, name, hash, 'light'); await page.waitForTimeout(1500);
    bad.push(...await page.evaluate(() => [...document.querySelectorAll('button .bdg, a .bdg, [role=button] .bdg')].filter((b) => !b.closest('.acc-b, .ccb, .hp-m, .si2, .c3c')).map((b) => (b.closest('button,a,[role=button]')?.className ?? '') + ' > ' + (b.textContent ?? '').trim().slice(0, 24))));
  }
  expect([...new Set(bad)], 'a badge inside an interactive element: make it a Chip or move it out').toEqual([]);
});
for (const mode of ['light', 'dark']) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[CH-06] the count of a tab is a solid static chip: neutral fill in a tab that is not selected, brand fill in the selected one, tabs stay 36px, no overflow: ${mode} ${vp.width}`, async ({ page }) => {
    await open(page, 'rm', 'Andi Wijaya', '#/opportunities/OPP-0002', mode, vp); await expect(page.locator('.tab .chp-s').first()).toBeVisible({ timeout: 20000 });
    const r = await page.locator('.tab').evaluateAll((els) => els.filter((e) => e.querySelector('.chp-s')).map((e) => { const c = e.querySelector('.chp-s') as HTMLElement, cs = getComputedStyle(c); return { on: e.getAttribute('aria-selected') === 'true', bg: cs.backgroundColor, fg: cs.color, h: Math.round(c.getBoundingClientRect().height), th: Math.round(e.getBoundingClientRect().height), cls: c.className }; }));
    expect(r.length).toBeGreaterThan(3);
    for (const c of r) { expect(c.cls).toContain('chp-d'); expect(c.h).toBe(20); expect(c.th).toBe(36); expect(c.bg).not.toBe('rgba(0, 0, 0, 0)'); }
    const a = r.find((c) => c.on)!, b = r.find((c) => !c.on)!; expect(a.bg).not.toBe(b.bg); expect(a.cls).toContain('on'); expect(b.cls).not.toContain(' on');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}


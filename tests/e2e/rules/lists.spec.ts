// Rule guards (browser): list rows, row chevrons and the toggle switch in light and dark (IC-01, CD-15, FM-10; owner decision 2026-10-24). A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', adm: 'Fikri Ramadhan' };
async function start(page: Page, role: string, hash: string, mode: 'light' | 'dark', vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, m]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); }, [role, NAME[role]!, mode]);
  await page.goto('/' + hash); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
}
/** The colour a token resolves to in the current theme, as the browser prints it. */
const tokenColor = (page: Page, token: string) => page.evaluate((t) => { const e = document.createElement('i'); e.style.color = `var(${t})`; document.body.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c; }, token);
const colors = (page: Page, sel: string) => page.locator(sel).evaluateAll((els) => els.slice(0, 6).map((e) => getComputedStyle(e).color));

for (const mode of ['light', 'dark'] as const) {
  test(`[IC-01] the chevron of a list row is neutral subtle-3 in every user: Home reminders, Activity log (Design page and My log), list rows: ${mode}`, async ({ page }) => {
    await start(page, 'rm', '#/home', mode); await expect(page.locator('.rem').first()).toBeVisible({ timeout: 20000 });
    const want = await tokenColor(page, '--color-text-tertiary');
    const rem = await colors(page, '.rem > .ic'); expect(rem.length).toBeGreaterThan(0); for (const c of rem) expect(c).toBe(want);
    const li = await colors(page, '.li > .ic'); for (const c of li) expect(c).toBe(want);
    await page.evaluate(() => { location.hash = '#/mylog'; }); await expect(page.locator('.alog-chev').first()).toBeVisible({ timeout: 20000 });
    const ch = await colors(page, '.alog-chev, .alog-chev .ic'); expect(ch.length).toBeGreaterThan(0); for (const c of ch) expect(c).toBe(want);
  });
  test(`[IC-01] the same on the Design page (Activity log and List rows sections): ${mode}`, async ({ page }) => {
    await start(page, 'adm', '#/design/all', mode); await expect(page.locator('#ds-alog .alog-chev').first()).toBeAttached({ timeout: 20000 });
    const want = await tokenColor(page, '--color-text-tertiary');
    for (const sel of ['#ds-alog .alog-chev', '#ds-alog .alog-chev .ic', '#ds-lists .li > .ic', '#ds-lists .rem > .ic']) for (const c of await colors(page, sel)) expect(c, sel).toBe(want);
  });
}
test('[CD-15] a list row has no side padding of its own and the card gives the inset, nothing touches the card edge', async ({ page }) => {
  await start(page, 'rm', '#/home', 'light'); await expect(page.locator('.cb.flush > .li').first()).toBeVisible({ timeout: 20000 });
  const r = await page.evaluate(() => { const li = document.querySelector('.cb.flush > .li') as HTMLElement, cb = li.parentElement as HTMLElement, a = getComputedStyle(li), b = getComputedStyle(cb); const m = li.querySelector('.m, .t') as HTMLElement; return { l: a.paddingLeft, r: a.paddingRight, cbl: b.paddingLeft, cbr: b.paddingRight, gap: m.getBoundingClientRect().left - cb.getBoundingClientRect().left }; });
  expect(r.l).toBe('0px'); expect(r.r).toBe('0px'); expect(r.cbl).toBe('16px'); expect(r.cbr).toBe('16px'); expect(r.gap).toBeGreaterThanOrEqual(16);
});

for (const mode of ['light', 'dark'] as const) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[FM-10] the switch is a 40x24 track with a 16px knob, the knob sits right for off and on, click, label, Space and Enter work: ${mode} ${vp.width}`, async ({ page }) => {
    await start(page, 'adm', '#/design/all', mode, vp); const sw = page.locator('#ds-selection .swi').first(); await sw.scrollIntoViewIfNeeded(); await expect(sw).toBeVisible({ timeout: 20000 });
    const input = sw.locator('input'), track = sw.locator('.swt');
    const geo = async () => track.evaluate((t) => { const r = t.getBoundingClientRect(), k = getComputedStyle(t, '::after'), tr = new DOMMatrixReadOnly(k.transform === 'none' ? undefined : k.transform); return { w: r.width, h: r.height, top: parseFloat(k.top), left: parseFloat(k.left), kw: parseFloat(k.width), kh: parseFloat(k.height), tx: tr.m41, bg: getComputedStyle(t).backgroundColor }; });
    const sets = async (on: boolean) => { await expect(input).toBeChecked({ checked: on }); await page.waitForTimeout(250); };
    const first = await input.isChecked(); await sets(first); const a = await geo();
    expect([a.w, a.h, a.kw, a.kh, a.top, a.left]).toEqual([40, 24, 16, 16, 4, 4]); expect(Math.round(a.tx)).toBe(first ? 16 : 0);
    await track.click(); await sets(!first); const b = await geo(); expect(Math.round(b.tx)).toBe(first ? 0 : 16); expect(b.bg).not.toBe(a.bg);   // the track colour changes with the state
    // the knob stays inside the track in both states
    for (const g of [a, b]) { expect(g.top + g.kh + 4).toBeLessThanOrEqual(g.h); expect(g.left + g.kw + g.tx + 4).toBeLessThanOrEqual(g.w); }
    await sw.locator('span').last().click(); await sets(first);                           // the label text toggles it
    await input.focus(); await page.keyboard.press('Space'); await sets(!first); await page.keyboard.press('Enter'); await sets(first);
    await expect(sw.locator('input')).toHaveAttribute('role', 'switch');
    const dis = page.locator('#ds-selection .swi:has(input:disabled)').first(); if (await dis.count()) { const was = await dis.locator('input').isChecked(); await dis.locator('.swt').click({ force: true }); await expect(dis.locator('input')).toBeChecked({ checked: was }); }
  });
}

// Rule guards (browser): details of the Design page found by the baseline review (DS-08, DS-09; owner decision 2026-10-24, F7 and F5).
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, vp: { width: number; height: number }, prefs: Record<string, unknown> = {}) {
  await page.setViewportSize(vp); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((p) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); localStorage.setItem('kora.react.prefs', JSON.stringify(p)); }, prefs);
  await page.goto('/#/design/all'); await expect(page.locator('#ds-selection')).toBeAttached({ timeout: 25000 }); await page.waitForTimeout(800);
}
test('[DS-08] the language toggle demo is visible on a phone, in a narrow window and with the sidebar collapsed', async ({ page }) => {
  for (const [vp, prefs] of [[{ width: 390, height: 844 }, {}], [{ width: 1000, height: 800 }, {}], [{ width: 1440, height: 900 }, { sidebar: 'collapsed' }]] as const) {
    await open(page, vp, prefs); const t = page.locator('#ds-selection .lgt').first(); await t.scrollIntoViewIfNeeded(); await expect(t, `${vp.width} ${JSON.stringify(prefs)}`).toBeVisible();
    const b = (await t.boundingBox())!; expect(b.width).toBeGreaterThan(40); expect(b.height).toBeGreaterThan(20); await expect(t).toContainText('EN');
  }
});
test('[DS-09] on a phone the API tables are wide enough for the Notes column: at least 200px wide, rows at most 400px high (before: 325px in the Card table)', async ({ page }) => {
  await open(page, { width: 390, height: 844 });
  const m = await page.evaluate(() => { const out: string[] = []; for (const t of Array.from(document.querySelectorAll('#ds-cards .dsapi, #ds-buttons .dsapi, #ds-badges .dsapi'))) { const th = t.querySelectorAll('thead th'); const notes = th[th.length - 1]!.getBoundingClientRect().width; const rows = [...t.querySelectorAll('tbody tr')].map((r) => r.getBoundingClientRect().height); if (th.length === 4 && notes < 200) out.push(`notes ${Math.round(notes)}px`); if (th.length === 4 && Math.max(...rows) > 400) out.push(`row ${Math.round(Math.max(...rows))}px high`); } return out; });
  expect(m).toEqual([]);
});

// F8 (1.81): the "Rows per page" select showed no value on a phone (46px wide, 44px of it padding).
test('[DS-11] the Rows per page select shows its value on a phone: Design page and a real table, at least 80px wide and the selected option has a text', async ({ page }) => {
  await open(page, { width: 390, height: 844 }); await expect(page.locator('#ds-tables .pgn select').first()).toBeAttached({ timeout: 20000 });   // 2.92: the page has two examples (5 pages, 20 pages)
  const m = async () => page.evaluate(() => [...document.querySelectorAll('.pgn select')].map((s) => { const r = (s as HTMLElement).getBoundingClientRect(), o = (s as HTMLSelectElement).selectedOptions[0]; return { w: Math.round(r.width), val: o?.text ?? '' }; }));
  for (const x of await m()) { expect(x.w).toBeGreaterThanOrEqual(80); expect(x.val.length).toBeGreaterThan(0); }
  await page.evaluate(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e@x.id' })); location.hash = '#/rules'; }); await expect(page.locator('#ktbl-sr')).toBeVisible({ timeout: 20000 }); await page.waitForTimeout(800);
  const real = await m(); expect(real.length, 'a real table with pagination').toBeGreaterThan(0); for (const x of real) { expect(x.w).toBeGreaterThanOrEqual(80); expect(x.val.length).toBeGreaterThan(0); }
});
// 2.31: from 1024px the pagination is one row (owner decision 2026-11-05: "Pagination 1280px tidak boleh turun baris").
test('[DS-11] the pagination stays on one row at 1280 and 1024px: Design page and a real table', async ({ page }) => {
  for (const w of [1280, 1024]) {
    await open(page, { width: w, height: 800 }); await expect(page.locator('#ds-tables .pgn').first()).toBeAttached({ timeout: 20000 });
    const rows = () => page.evaluate(() => [...document.querySelectorAll('.pgn')].map((p) => { const t = [...p.children].map((c) => { const r = c.getBoundingClientRect(); return [r.top, r.bottom]; }); return { wrap: getComputedStyle(p).flexWrap, overlap: t.every((x) => x[0] < t[0]![1] && x[1] > t[0]![0]) }; }));
    for (const x of await rows()) { expect(x.wrap, `${w}`).toBe('nowrap'); expect(x.overlap, `${w}: the two groups share one row`).toBe(true); }
    await page.evaluate(() => { location.hash = '#/rules'; }); await expect(page.locator('#ktbl-sr')).toBeVisible({ timeout: 20000 });
    const real = await rows(); expect(real.length).toBeGreaterThan(0); for (const x of real) { expect(x.wrap, `${w} real`).toBe('nowrap'); expect(x.overlap, `${w} real`).toBe(true); }
  }
});
// F9 (1.81): in dark mode the finished step of the chevron stepper was a white box with white text.
test('[DS-12] the chevron stepper in dark mode: the finished step is not white and its text has at least 4.5:1', async ({ page }) => {
  await open(page, { width: 1440, height: 900 }, { mode: 'dark' }); await expect(page.locator('#ds-nav .wz-chevron .wz-s.done .wz-b').first()).toBeAttached({ timeout: 20000 });
  const r = await page.evaluate(() => { const b = document.querySelector('#ds-nav .wz-chevron .wz-s.done .wz-b') as HTMLElement, c = getComputedStyle(b); const num = (x: string) => (/rgba?\(([^)]+)\)/.exec(x)![1] as string).split(',').map((v) => parseFloat(v)); const lum = (a: number[]) => { const f = a.slice(0, 3).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0]! + 0.7152 * f[1]! + 0.0722 * f[2]!; }; const bg = num(c.backgroundColor), fg = num(c.color), x = lum(bg), y = lum(fg); return { bg: c.backgroundColor, white: bg[0] === 255 && bg[1] === 255 && bg[2] === 255, ratio: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }; });
  expect(r.white, r.bg).toBe(false); expect(r.ratio).toBeGreaterThanOrEqual(4.5);
});

// [DS-17] The widgets of the Design page each have their variant name on the left and the widget on the right, like the Badge section, so a variant is easy to find and to name.
// Amended 2026-11-03 (2.26): the KPI & stat cards too, and every other component of the page (see the second test).
test('[DS-17] the Widget section shows the name of every variant next to it: a label (the component name) on the left, the widget on the right', async ({ page }) => {
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await open(page, vp); const sec = page.locator('#ds-widgets'); await sec.scrollIntoViewIfNeeded();
    const rows = sec.locator('.dsx').filter({ has: page.locator('.wgrid') }); expect(await rows.count()).toBe(21);   // WG-17 (owner 2026-12-29): the stat card has the look Tile (StatTile, +1); 2.162 (WG-16): the plain KPI with a note is gone and there are four KPI icon cards (18 - 1 + 3); 2.121: the stat card has the look Soft (StatSoft, WG-11); before: 3 KPI + 4 compact + 5 trend + 5 share and progress
    const names = await rows.locator('.dsl').allTextContents(); for (const n of ['KPI', 'StatIcon', 'StatRing', 'StatSolid', 'StatSoft', 'StatTile', 'KpiCompact', 'KpiTrend', 'WArea', 'WLine', 'WBars', 'WDonut', 'WSegments', 'WGauge', 'WProgressList', 'WRingList']) expect(names.some((x) => x.includes(n)), `${n} at ${vp.width}`).toBe(true);
    expect(await sec.locator('.wgrid, .kpi, .stats').evaluateAll((g) => g.filter((x) => !x.closest('.dsx')).length), 'no widget, KPI or stat card outside a labelled row').toBe(0);
    expect((await sec.locator('.dsx .dsl').allTextContents()).some((x) => x.includes('StatCards')), 'the stat cards have their row').toBe(true);
    const b = await rows.first().evaluate((r) => { const l = r.querySelector('.dsl')!.getBoundingClientRect(), v = r.querySelector('.wgrid')!.getBoundingClientRect(); return { lx: l.left, vx: v.left, ly: l.top, vy: v.top }; });
    if (vp.width > 640) expect(b.vx).toBeGreaterThan(b.lx + 100); else expect(b.vy).toBeGreaterThanOrEqual(b.ly);   // wide: the label on the left; a phone: the label above
  }
});
test('[DS-17] every component example of the Design page has its variant name and its component name on the left: "name · Component", nothing shown outside a labelled row', async ({ page }) => {
  const SECS = ['buttons', 'badges', 'chips', 'copy', 'alerts', 'forms', 'selection', 'tabs', 'cards', 'lists', 'alog', 'sigrules', 'tables', 'widgets', 'timeline', 'kanban', 'tooltip', 'feedback', 'overlays', 'pagehead', 'nav'];
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await open(page, vp);
    const r = await page.evaluate((ids) => ids.map((id) => {
      const sec = document.querySelector('#ds-' + id)!, labels = [...sec.querySelectorAll('.dsx > .dsl')].map((x) => x.textContent ?? '');
      const loose = [...sec.querySelectorAll('.cb .fld, .cb .card, .cb .kpi, .cb .stats, .cb .li, .cb .tw:not(.dsapi), .cb .wgrid')].filter((x) => !x.closest('.dsx') && !x.closest('.dsapi') && !(id === 'feedback' && x.closest('.tw'))).length;
      return { id, n: labels.length, unnamed: labels.filter((l) => !/ · \S/.test(l)), loose };
    }), SECS);
    for (const x of r) { expect(x.n, `${x.id} at ${vp.width}`).toBeGreaterThan(0); expect(x.unnamed, `${x.id} at ${vp.width}: a label without " · Component"`).toEqual([]); expect(x.loose, `${x.id} at ${vp.width}: an example outside a labelled row`).toBe(0); }
    expect((await page.locator('#ds-forms .dsx .dsl').allTextContents()).filter((x) => / · (Input|Select|Textarea|SearchBar|PhoneInput|GroupedNumberInput|DateField|MultiSelect|TagInput|OtpInput|PasswordInput|NumberInput|FileUpload)\b/.test(x)).length, `every form field has its row at ${vp.width}`).toBe(35);   // 2.111: one more (the colour field, FM-18, owner request 2026-11-15); 2.74: two Select examples more (more than five options, small size); 2.93: one more (with a prefix and a suffix); 2.102: one more (the five states of a file row, UP-02, owner request 2026-11-15)
  }
});
// [DS-18] (owner decision 2026-11-03): the version Chip of What's new and of the change log keeps its width: never squeezed into a circle, its text never cut.
test('[DS-18] the version chip of What\'s new shows the whole version (v2.29), at 1440 and 390', async ({ page }) => {
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await open(page, vp); const chip = page.locator('#ds-changes .dslog .chp').first(); await chip.scrollIntoViewIfNeeded(); await expect(chip).toHaveText(/^v\d+\.\d+\.\d+$/);
    const m = await chip.evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, shrink: getComputedStyle(e).flexShrink }));
    expect(m.shrink).toBe('0'); expect(m.sw, `${vp.width}: the text fits`).toBeLessThanOrEqual(m.cw + 1); expect(m.w, 'a pill, wider than high').toBeGreaterThan(m.h + 8);
  }
});

// DS-28 (owner 2026-11-17): a change of the language keeps the page in view where it is on the screen (the pages are in A to Z order of the language shown, so the order changes).
test('[DS-28] changing the language does not move the page in view', async ({ page }) => {
  await open(page, { width: 1440, height: 900 }); await page.goto('/#/design/stat'); await expect(page.locator('#ds-stat')).toBeAttached({ timeout: 25000 }); await page.waitForTimeout(800);
  const sec = page.locator('#ds-stat'); await sec.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, 500)); await page.waitForTimeout(600);
  const top = async () => (await sec.boundingBox())!.y;
  const before = await top();
  await page.locator('.sb .lgt button[lang="id"]').first().click(); await page.waitForTimeout(800);
  const after = await top(); expect(Math.abs(after - before), `before ${before}, after ${after}`).toBeLessThan(80);
  await page.locator('.sb .lgt button[lang="en"]').first().click(); await page.waitForTimeout(800);
  const back = await top(); expect(Math.abs(back - before), `before ${before}, back ${back}`).toBeLessThan(80);
});

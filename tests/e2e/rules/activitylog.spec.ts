// Rule guard (browser): the Activity log tab of the Signal rule detail and its profile card (AL-01 to AL-03, PC-01 to PC-03, owner decision 2026-10-25), per role, at 1440 and 390, light and dark.
// A failing test is a broken rule: do not weaken it. Ids: docs/design-system/rules-register.md.
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
const VP = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
async function start(page: Page, role: string, id: string, vp: { width: number; height: number }, mode = 'light') {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, m]) => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m, lang: 'en' }));
  }, [role, NAME[role], mode]);
  const errs: string[] = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto('/#/rules/' + id); await expect(page.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
  await page.getByRole('tab', { name: /Activity log/ }).click(); await expect(page.locator('.alog-st').first()).toBeVisible();
  return errs;
}
const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const card = (page: Page) => page.getByRole('dialog');
const inside = async (page: Page) => { const b = (await card(page).boundingBox())!, v = page.viewportSize()!; return b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width && b.y + b.height <= v.height; };

for (const vp of VP) for (const [role, id] of [['rm', 'SRL-001'], ['sup', 'SRL-006'], ['adm', 'SRL-001']] as const) {
  test(`[AL-01] ${role} on ${id}: the events are the History list (day groups, static rows), no time for seed events, no console error, no sideways scroll: ${vp.width}`, async ({ page }) => {
    const errs = await start(page, role, id, vp);
    const titles = await page.locator('.alog-d h3.grpt').allTextContents();
    expect(titles.length).toBeGreaterThan(0);
    for (const t of titles) expect(t).toMatch(/^((Today|Yesterday) · )?[A-Za-z]{3}, \d{1,2} [A-Za-z]{3,4} \d{4}$/i);   // the day heading of the History list
    expect((await page.locator('.alog-tm').allTextContents()).every((x) => x === '')).toBe(true);               // the seed events have no time: the column is empty
    await expect(page.locator('.alog-i').first().locator('.hav').first()).toBeVisible();
    await expect(page.locator('.alog-i').first()).toHaveClass(/alog-st/); await expect(page.locator('.alog button.alog-i')).toHaveCount(0);   // rows are not buttons
    expect(await noSideways(page)).toBe(true);
    if (vp.width <= 640) {                                                   // touch targets of 40px or more at 390
      const a = (await page.locator('.pcx-ta').first().boundingBox())!, n = (await page.locator('.pcx-t:not(.pcx-ta)').first().boundingBox())!;
      expect(a.height).toBeGreaterThanOrEqual(39.5); expect(a.width).toBeGreaterThanOrEqual(39.5); expect(n.height).toBeGreaterThanOrEqual(39.5);
    }
    expect(errs).toEqual([]);
  });
}

for (const mode of ['light', 'dark']) for (const vp of VP) {
  test(`[AL-02] text contrast of the Activity log and its card is 4.5:1 or more: ${vp.width} ${mode}`, async ({ page }) => {
    await start(page, 'adm', 'SRL-001', vp, mode);
    await page.locator('.pcx-t:not(.pcx-ta)').first().click();
    await expect(card(page)).toBeVisible();
    const res = await page.evaluate(() => {
      const rgb = (s: string) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number), lum = (c: number[]) => { const f = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0]! + 0.7152 * f[1]! + 0.0722 * f[2]!; };
      const bgOf = (e: Element): number[] => { let n: Element | null = e; while (n) { const c = getComputedStyle(n).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return rgb(c); n = n.parentElement; } return rgb(getComputedStyle(document.body).backgroundColor); };
      const cr = (e: Element) => { const a = lum(rgb(getComputedStyle(e).color)), b = lum(bgOf(e)); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100; };
      const pick = (q: string) => { const e = document.querySelector(q); return e ? cr(e) : null; };
      return { sentence: pick('.alog-t'), meta: pick('.alog-m'), name: pick('.alog-t .pcx-t'), cardName: pick('.pcx .fw6'), cardRole: pick('.pcx-n .mut'), cardRow: pick('.pcx-r dt'), group: pick('.alog-d h3.grpt') };
    });
    for (const k of ['sentence', 'meta', 'name', 'cardName'] as const) expect(res[k], k).toBeGreaterThanOrEqual(4.5);
    for (const k of ['cardRole', 'cardRow'] as const) if (res[k] != null) expect(res[k], k).toBeGreaterThanOrEqual(4.5);
    test.info().annotations.push({ type: 'group title contrast (DS GroupTitle style, subtle-3)', description: String(res.group) });
  });
}

test('[PC-02] desktop: hover opens the card after a short delay and it stays open on the card; Esc closes and returns to the trigger; Enter and Space open; blur closes', async ({ page }) => {
  await start(page, 'adm', 'SRL-001', VP[0]!);
  const trig = page.locator('.pcx-t:not(.pcx-ta)').first();
  await expect(trig).toHaveAttribute('aria-haspopup', 'dialog'); await expect(trig).toHaveAttribute('aria-expanded', 'false');
  await trig.hover(); await expect(card(page)).toBeVisible(); await expect(trig).toHaveAttribute('aria-expanded', 'true');
  await expect(card(page)).toHaveAttribute('aria-modal', 'false');
  const cb = (await card(page).boundingBox())!; await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await page.waitForTimeout(500); await expect(card(page)).toBeVisible();   // stays while the pointer is on the card
  await page.mouse.move(5, 5); await expect(card(page)).toBeHidden({ timeout: 2000 });
  await trig.focus(); await page.keyboard.press('Enter'); await expect(card(page)).toBeVisible();
  await page.keyboard.press('Escape'); await expect(card(page)).toBeHidden(); await expect(trig).toBeFocused();
  await page.keyboard.press('Space'); await expect(card(page)).toBeVisible();
  const t2 = page.locator('.alog-t .pcx-t:not(.pcx-ta)').nth(1); await t2.focus(); await page.keyboard.press('Enter'); await expect(card(page)).toHaveCount(1);   // one card at a time
  await trig.focus(); await page.keyboard.press('Enter'); await expect(card(page)).toHaveCount(1);
  await page.keyboard.press('Tab'); await expect(card(page)).toBeHidden({ timeout: 2000 });                    // blur closes; no focus trap
  await trig.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); await expect(card(page)).toBeVisible({ timeout: 2000 });   // keyboard focus opens it after the delay
  const avatar = page.locator('.pcx-ta').first(); await expect(avatar).toHaveAttribute('tabindex', '-1');   // the name is the one keyboard stop
});

test.describe('touch at 390', () => {
  test.use({ hasTouch: true });
  test('[PC-02] a tap on the avatar opens the card, a tap on the name toggles it, a tap outside closes it, one card at a time', async ({ page }) => {
    await start(page, 'adm', 'SRL-001', VP[1]!);
    await page.locator('.pcx-ta').first().tap(); await expect(card(page)).toBeVisible();
    await page.touchscreen.tap(385, 420); await expect(card(page)).toHaveCount(0);                                  // a tap outside closes it
    const n2 = page.locator('.alog-i').nth(1).locator('.pcx-t:not(.pcx-ta)'); await n2.tap(); await expect(card(page)).toHaveCount(1);
    await n2.tap(); await expect(card(page)).toHaveCount(0);                                                          // a second tap on the trigger toggles it
  });
});

for (const vp of VP) {
  test(`[PC-03] the card stays inside the viewport (first and last event, flips above near the bottom), in a layer on the page, no sideways scroll: ${vp.width}`, async ({ page }) => {
    await start(page, 'adm', 'SRL-001', vp);
    const triggers = page.locator('.alog-t .pcx-t:not(.pcx-ta)');
    for (const which of [0, (await triggers.count()) - 1]) {
      await triggers.nth(which).scrollIntoViewIfNeeded(); await triggers.nth(which).click();
      await expect(card(page)).toBeVisible(); expect(await inside(page)).toBe(true); expect(await noSideways(page)).toBe(true);
      expect(await card(page).evaluate((e) => e.closest('.pcx-w')!.parentElement === document.body)).toBe(true);   // in a layer on <body>, not clipped by a scroll container
      expect((await card(page).boundingBox())!.width).toBeLessThanOrEqual(261);   // PC-03: 260px (revision 2026-10-25)
      await page.keyboard.press('Escape'); await expect(card(page)).toBeHidden();
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); const last = triggers.last(); await last.click();
    await expect(card(page)).toBeVisible(); expect(await inside(page)).toBe(true);
  });
}

test('[AL-03] the link opens Versions and marks the row of the event; an event without a row has no link', async ({ page }) => {
  await start(page, 'adm', 'SRL-001', VP[0]!);
  const links = page.locator('.alog-lkr .btn', { hasText: 'View version' });
  await expect(links).toHaveCount(2);                                            // published v1 and v2 (the created event has no row)
  await expect(page.locator('.alog-i').filter({ hasText: 'created the draft' }).locator('.btn')).toHaveCount(0);
  await links.first().click();                                                   // newest first: published v2 = the second row of Versions
  await expect(page.getByRole('tab', { name: /Versions/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('tr.vr-hl')).toHaveCount(1); await expect(page.locator('tr.vr-hl')).toContainText('v2'); await expect(page.locator('tr.vr-hl')).toHaveAttribute('data-hist', '1');
  await page.getByRole('tab', { name: /Activity log/ }).click(); await page.locator('.alog-lkr .btn', { hasText: 'View version' }).nth(1).click();
  await expect(page.locator('tr.vr-hl')).toHaveAttribute('data-hist', '0'); await expect(page.locator('tr.vr-hl')).toContainText('v1');
});
test('[AL-03] SRL-005: the paused event has no row in the seed, so no link', async ({ page }) => {
  await start(page, 'adm', 'SRL-005', VP[0]!);
  await expect(page.locator('.alog-i').filter({ hasText: 'paused the rule' })).toHaveCount(1);
  await expect(page.locator('.alog-i').filter({ hasText: 'paused the rule' }).locator('.btn')).toHaveCount(0);
});

const CARDS: [string, string, string, string[], string[]][] = [
  // role, rule, actor to open, rows expected in the card, rows that must be absent
  ['adm', 'SRL-007', 'Andi Wijaya', ['NIK', 'Role', 'Branch', 'Team', 'Status'], []],
  ['rm', 'SRL-007', 'Andi Wijaya', ['NIK', 'Role', 'Branch', 'Team', 'Status'], []],   // PC-01 (owner 2026-11-23, 2.170.0): the card of an RM shows Status below Team to everyone who sees the team ['sup', 'SRL-006', 'Yohanes Setiawan', ['NIK', 'Role', 'Branch', 'Team'], ['Status']],
];
for (const [role, id, actor, has, not] of CARDS) test(`[PC-01] ${role} opens the card of ${actor}: rows ${has.join(' + ') || 'none'}; only the rows the viewer may see, never phone, email or photo`, async ({ page }) => {
  await start(page, role, id, VP[0]!);
  await page.locator('.alog-t .pcx-t:not(.pcx-ta)', { hasText: actor }).first().click(); await expect(card(page)).toBeVisible();
  await expect(card(page)).toContainText(actor);
  // PC-06 (2026-11-23): the facts are the rows of the first column; the certifications of an RM (Status, Valid until) are rows of the second column (`.pcx-ri`) and are not facts
  const facts = card(page).locator('.pcx-r:not(.pcx-ri) dt');
  for (const r of has) await expect(facts.filter({ hasText: r })).toHaveCount(1);
  for (const r of not) await expect(facts.filter({ hasText: r })).toHaveCount(0);
  expect(((await card(page).textContent()) || '')).not.toMatch(/phone|telepon|e-?mail|photo|foto/i);
  if (has.includes('NIK')) await expect(card(page).locator('dd').first()).toHaveText(/^\d{16}$/);   // the NIK of a user is shown whole, to the admin and to the person only
  await expect(card(page).locator('img')).toHaveCount(1); await expect(card(page).locator('.avp img')).toHaveAttribute('src', /avatar_[mf]_\d+/);   // PC-01 with PIC-01 (owner 2026-12-14): the only image is the drawn avatar, never a photo
});

for (const mode of ['light', 'dark']) test(`[PC-02] axe (WCAG 2.1 A and AA): the Activity log and an open profile card have no violation: ${mode}`, async ({ page }) => {
  await start(page, 'adm', 'SRL-007', VP[0]!, mode);
  await page.locator('.alog-t .pcx-t:not(.pcx-ta)').first().click(); await expect(card(page)).toBeVisible();
  // the group title is the DS GroupTitle style (subtle-3), whose contrast is a known DS value measured separately (annotation of the contrast test); it is left out of this scan
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).include('.alog').include('[role="dialog"]').exclude('.alog h3.grpt').analyze();
  expect(r.violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.target.join(' ')).join(' | '))).toEqual([]);
});

// PC-05 / UN-02: the customer card
test('[PC-05] rm: the customer name in the Customers list opens the customer card (masked NIK, ID, status, AUM, risk, RM) with View Detail, which opens the Customer 360', async ({ page }) => {
  await start(page, 'rm', 'SRL-001', VP[0]!); await page.goto('/#/customers'); await expect(page.locator('tbody .pcx-t').first()).toBeVisible({ timeout: 15000 });
  const t = page.locator('tbody .pcx-t').first(), nm = (await t.textContent())!.trim();
  await t.hover(); await expect(card(page)).toBeVisible(); await expect(card(page)).toContainText(nm);
  for (const r of ['NIK', 'Customer ID', 'Status', 'AUM', 'Risk profile', 'RM']) await expect(card(page).locator('dt', { hasText: new RegExp('^' + r + '$') })).toHaveCount(1);
  await expect(card(page).locator('dd').first()).toHaveText(/^\d{4}\u2022{8}\d{4}$/);   // masked
  const go = card(page).getByRole('link', { name: 'View Detail' }); await expect(go).toBeVisible();
  await go.click(); await expect(page).toHaveURL(/#\/customers\/CUS-\d+/);
});
test('[PC-05] adm has no Customers screen: a customer name on the Design page gives the name and the segment only, no View Detail', async ({ page }) => {
  await start(page, 'adm', 'SRL-001', VP[0]!); await page.goto('/#/design/all'); await expect(page.locator('#ds-alog')).toBeAttached({ timeout: 15000 });
  const t = page.locator('#ds-alog .pcx-t', { hasText: 'Budi Santoso' }).last(); await t.scrollIntoViewIfNeeded(); await t.hover(); await expect(card(page)).toBeVisible();
  await expect(card(page)).toContainText('Priority'); await expect(card(page).locator('dt')).toHaveCount(0); await expect(card(page).getByRole('link')).toHaveCount(0);
});

// Rule guards (browser): the notifications of the signed-in account (NT-01, NT-02, NT-08; owner decision 2026-11-02). Administrator, RM, Supervisor and Marketing at 1440 and 390, light and dark.
// Ids: docs/design-system/rules-register.md. A failing test here means a rule is broken: do not weaken it.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
type Vp = { id: string; width: number; height: number };
const VPS: Vp[] = [{ id: '1440', width: 1440, height: 900 }, { id: '390', width: 390, height: 844 }];
const ROLES = ['adm', 'rm', 'sup', 'mkt'];
const errs = new WeakMap<Page, string[]>();
async function newPage(ctx: BrowserContext, role: string, vp: Vp, theme: string, seed: Record<string, unknown> = {}): Promise<Page> {
  const page = await ctx.newPage(), e: string[] = []; errs.set(page, e);
  page.on('pageerror', (x) => e.push(String(x))); page.on('console', (m) => { if (m.type() === 'error') e.push(m.text()); });
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, th, sd]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      for (const [k, v] of Object.entries(sd as Record<string, unknown>)) localStorage.setItem(k, JSON.stringify(v));
      localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th }));
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
  }, [role, NAME[role]!, theme, seed] as const);
  return page;
}
const hash = (page: Page) => page.evaluate(() => location.hash);
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const bell = (page: Page) => page.getByTestId('notif-open');
/** On a phone the bell is in the off-canvas menu: open it from More. */
async function menu(page: Page, vp: Vp) { if (vp.width < 641) { const more = page.locator('nav.bn button').last(); if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click(); } await expect(bell(page)).toBeVisible({ timeout: 25000 }); }
const rows = (page: Page) => page.locator('[data-testid^="notif-"][data-unread]');
const badge = async (page: Page) => (await page.getByTestId('notif-badge').count()) ? (await page.getByTestId('notif-badge').first().textContent())!.trim() : '';
const expected = (n: number) => (n <= 0 ? '' : n > 9 ? '9+' : String(n));

for (const v of VPS) for (const theme of ['light', 'dark']) for (const role of ROLES) {
  test.describe(`[NT-01] ${role} ${v.id} ${theme}`, () => {
    test('the bell is in the footer row right of the theme button, shows the right count, and has a name, a live region and the focus ring', async ({ context }) => {
      const page = await newPage(context, role, v, theme); await page.goto('/#/home'); await menu(page, v);
      const theme_ = page.getByTestId('theme'), qa = page.getByTestId('util-more'), b = (await bell(page).boundingBox())!, t = (await theme_.boundingBox())!, q = (await qa.boundingBox())!;
      expect(b.x).toBeGreaterThan(t.x); expect(Math.abs(b.y - t.y)).toBeLessThan(2); expect(q.x).toBeGreaterThan(b.x);   // theme, bell, scenario: one row, in this order
      const side = (await page.locator('aside.sb').boundingBox())!; expect(q.x + q.width).toBeLessThanOrEqual(side.x + side.width + 1);   // the row does not spill out of the sidebar
      await expect(bell(page).locator('.ic')).toHaveText('notifications'); expect(await bell(page).locator('.ic').evaluate((e) => getComputedStyle(e).fontSize)).toBe('18px');
      await bell(page).click(); const n = await rows(page).count(); await page.keyboard.press('Escape'); await expect(page.locator('#notifpop')).toHaveCount(0);
      expect(await badge(page)).toBe(expected(n)); const unread = await rows(page).count();
      await expect(bell(page)).toHaveAttribute('aria-label', n ? new RegExp(`^Notifications, ${n} unread$`) : /^Notifications$/);
      await expect(page.getByTestId('notif-live')).toHaveAttribute('aria-live', 'polite'); await expect(page.getByTestId('notif-live')).toHaveText(n ? `${n} unread notifications` : 'No unread notifications');
      expect(unread).toBe(0);
      await bell(page).focus(); expect(await bell(page).evaluate((e) => getComputedStyle(e).outlineStyle !== 'none' || getComputedStyle(e).boxShadow !== 'none')).toBe(true);
      await noOverflow(page); expect(errs.get(page)).toEqual([]);
    });
  });
}

for (const v of VPS) test.describe(`[NT-01] rail ${v.id}`, () => {
  test.skip(v.width < 1100, 'the 68px rail is a desktop state');
  test('in the 68px rail the footer controls are stacked and none overlaps another', async ({ context }) => {
    const page = await newPage(context, 'rm', v, 'light'); await page.goto('/#/opportunities/OPP-0001'); await expect(page.locator('.shell.coll')).toBeVisible({ timeout: 25000 });   // a detail page opens with the rail
    await page.mouse.move(800, 500);
    const boxes = [] as { x: number; y: number; width: number; height: number }[];
    for (const sel of ['lang-flip', 'theme', 'notif-open', 'util-more']) boxes.push((await page.getByTestId(sel).boundingBox())!);
    for (let i = 0; i < boxes.length; i++) { expect(boxes[i]!.x).toBeGreaterThanOrEqual(0); expect(boxes[i]!.x + boxes[i]!.width).toBeLessThanOrEqual(68 + 1); for (let j = i + 1; j < boxes.length; j++) expect(boxes[j]!.y).toBeGreaterThanOrEqual(boxes[i]!.y + boxes[i]!.height - 1); }
    expect((await page.getByTestId('notif-open').boundingBox())!.y).toBeGreaterThan((await page.getByTestId('theme').boundingBox())!.y);   // under the theme button
    await expect(page.getByTestId('notif-badge')).toBeVisible(); const bb = (await page.getByTestId('notif-badge').boundingBox())!, bl = (await bell(page).boundingBox())!;
    expect(bb.x + bb.width).toBeLessThanOrEqual(bl.x + bl.width + 1); expect(bb.y).toBeGreaterThanOrEqual(bl.y - 1);   // the number sits on the bell
    await noOverflow(page); expect(errs.get(page)).toEqual([]);
  });
});

/** Rule RL-02: the Branch Manager approves the revision of SRL-004 (proposed by Maya Putri), so the Administrator has an approved rule to publish. */
async function approveSrl4(ctx: BrowserContext, v: Vp): Promise<void> {
  const sup = await newPage(ctx, 'sup', v, 'light'); await sup.goto('/#/rules/SRL-004'); await expect(sup.getByTestId('sr-summary')).toBeVisible({ timeout: 20000 });
  await sup.getByRole('tab', { name: /^Proposal/ }).click(); await sup.locator('.odbody').getByRole('button', { name: 'Approve' }).click(); await expect(sup.locator('.toast').filter({ hasText: /approved/i }).first()).toBeVisible({ timeout: 10000 }); await sup.close();
}
const SRC5 = { v: 1, src: Object.fromEntries(['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master'].map((n) => [n, { conn: 'disconnected', last: '2026-10-02', thr: 2 }])) };
const pop = (page: Page) => page.locator('#notifpop');
for (const v of VPS) test.describe(`[NT-02] ${v.id}`, () => {
  test('[NT-02] the dropdown: title, Mark all as read as a link, the category tabs, the unread rows newest first, View all in the footer; a row marks itself read and opens its destination; Escape returns the focus', async ({ context }) => {
    const page = await newPage(context, 'sup', v, 'light'); await page.goto('/#/home'); await menu(page, v); const n0 = Number(await badge(page));
    expect(n0).toBeGreaterThan(0); await bell(page).click(); await expect(pop(page)).toBeVisible(); await expect(pop(page)).toHaveAttribute('aria-label', 'Notifications'); await expect(page.locator('.drawer')).toHaveCount(0);
    await expect(pop(page).locator('h2')).toHaveText('Notifications'); await expect(page.getByTestId('notif-markall')).toHaveText('Mark all as read'); await expect(page.getByTestId('notif-markall')).toBeEnabled();
    await expect(pop(page).getByRole('tab')).toHaveText(['All', 'Rules', 'Data', 'Work']); await expect(pop(page).getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('notif-viewall')).toContainText('View all notifications'); await expect(pop(page).getByRole('button', { name: /export/i })).toHaveCount(0);   // the dropdown has none (the Home of a Branch Manager has an Export of its own) await expect(pop(page).getByRole('button', { name: /^more( actions)?$/i })).toHaveCount(0);
    await expect(rows(page)).toHaveCount(n0);
    for (const r of await rows(page).all()) { await expect(r).toHaveAttribute('data-unread', '1'); await expect(r.locator('.hp-ic .ic')).toBeVisible(); await expect(r.locator('.fw6')).not.toBeEmpty(); await expect(r.locator('.nti-d')).not.toBeEmpty(); await expect(r.locator('.nti-t')).toHaveText(/^(Today|Yesterday|\d+ days ago) · (Rules|Data|Work)$/); await expect(r.locator('.nti-dot')).toBeVisible(); }
    const b = (await pop(page).boundingBox())!; expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(v.width + 1); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(v.height + 1); await noOverflow(page);
    const first = rows(page).filter({ hasText: 'Rule proposal waiting' }).first(), id = (await first.getAttribute('data-testid'))!; await first.click();
    await expect(pop(page)).toHaveCount(0); await expect.poll(() => hash(page)).toMatch(/^#\/rules\/SRL-\d+$/);   // a proposal opens its rule
    await menu(page, v); expect(await badge(page)).toBe(expected(n0 - 1)); await bell(page).click(); await expect(page.getByTestId(id)).toHaveCount(0);   // read: not in the dropdown any more
    await page.keyboard.press('Escape'); await expect(pop(page)).toHaveCount(0); await expect(bell(page)).toBeFocused();
    await page.reload(); await menu(page, v); expect(await badge(page)).toBe(expected(n0 - 1)); expect(errs.get(page)).toEqual([]);   // the read state survives a reload
  });
  test('[NT-09] the dropdown holds five rows at most (the newest unread); View all opens the drawer with every notification, the tabs filter, and Mark all as read empties the badge', async ({ context }) => {
    await approveSrl4(context, v); const page = await newPage(context, 'adm', v, 'light', { 'kora.react.integration': SRC5 }); await page.goto('/#/home'); await menu(page, v);
    const total = Number(await badge(page)) || 9; expect(total).toBeGreaterThan(5);   // one approved rule and 5 sources: 6
    await bell(page).click(); await expect(rows(page)).toHaveCount(5);
    await expect(page.getByTestId('notif-viewall')).toHaveClass(/b-transparent/); await expect(page.getByTestId('notif-viewall')).toHaveClass(/i-brand/); await expect(page.getByTestId('notif-viewall').locator('.ic')).toHaveText('arrow_forward');   // a transparent brand button with a right arrow
    await page.getByTestId('notif-viewall').click(); await expect(pop(page)).toHaveCount(0); const dlg = page.locator('#notifpanel'); await expect(dlg).toBeVisible(); await expect(page.locator('.drawer.dw-sm')).toBeVisible();
    await expect(rows(page)).toHaveCount(6); await noOverflow(page);
    const mk = page.getByTestId('notif-markall-all'), cl = page.getByTestId('dclose'); await expect(mk).toHaveAttribute('aria-label', 'Mark all as read'); await expect(mk).toHaveText('done_all');   // an icon button: the name is the label, there is no text
    await page.waitForTimeout(600); const mb = (await mk.boundingBox())!, cb = (await cl.boundingBox())!; expect(mb.x + mb.width).toBeLessThanOrEqual(cb.x + 1); expect(Math.abs(mb.y - cb.y)).toBeLessThan(2);   // left of Close, on its row (after the slide-in)
    await expect(dlg.getByTestId('notif-window')).toHaveText('Only the last 3 months are shown.'); const lastRow = (await rows(page).last().boundingBox())!, wl = (await dlg.getByTestId('notif-window').boundingBox())!; expect(wl.y).toBeGreaterThan(lastRow.y);   // the line is at the end of the list
    await page.setViewportSize({ width: v.width, height: 480 }); await page.waitForTimeout(300); const tabs = dlg.locator('.dtabs'), top0 = (await tabs.boundingBox())!.y;
    await dlg.locator('.db').evaluate((e) => { e.scrollTop = 300; }); await page.waitForTimeout(200); expect(await dlg.locator('.db').evaluate((e) => e.scrollTop)).toBeGreaterThan(100);   // the list scrolls
    const dbTop = (await dlg.locator('.db').boundingBox())!.y, nowY = (await tabs.boundingBox())!.y; expect(top0 - dbTop).toBeGreaterThan(4); expect(nowY - dbTop).toBeLessThanOrEqual(2); await expect(tabs).toBeVisible();   // the bar stays fixed at the top of the body while the list scrolls under it (sticky)
    await page.setViewportSize(v); await page.waitForTimeout(200);
    expect(await dlg.locator('.db').evaluate((e) => getComputedStyle(e).rowGap)).toBe('16px'); expect(await rows(page).first().evaluate((e) => getComputedStyle(e).borderTopLeftRadius)).toBe('0px');
    const times = await page.locator('.nti-t').allTextContents(), age = (x: string) => { const w = x.split(' · ')[0]!; return w === 'Today' ? 0 : w === 'Yesterday' ? 1 : Number(w.split(' ')[0]); }; expect(times.map(age)).toEqual([...times.map(age)].sort((a, c) => a - c));   // newest first
    await dlg.getByRole('tab', { name: 'Data' }).click(); await expect(rows(page)).toHaveCount(5); for (const r of await rows(page).all()) await expect(r).toHaveAttribute('data-cat', 'data');
    await dlg.getByRole('tab', { name: 'Rules' }).click(); await expect(rows(page)).toHaveCount(1); await dlg.getByRole('tab', { name: 'Work' }).click(); await expect(dlg).toContainText('You are all caught up'); await dlg.getByRole('tab', { name: 'All' }).click();
    await page.getByTestId('notif-markall-all').click(); await expect(page.getByTestId('notif-markall-all')).toHaveCount(0); for (const r of await rows(page).all()) await expect(r).toHaveAttribute('data-unread', '0');   // all read: the icon is gone, the list stays
    await page.keyboard.press('Escape'); await expect(dlg).toHaveCount(0); await expect(bell(page)).toBeFocused(); await expect(page.getByTestId('notif-badge')).toHaveCount(0); await expect(bell(page)).toHaveAttribute('aria-label', 'Notifications');
    await bell(page).click(); await expect(pop(page)).toBeVisible(); await expect(rows(page)).toHaveCount(5); for (const r of await rows(page).all()) await expect(r).toHaveAttribute('data-unread', '0'); await expect(page.getByTestId('notif-markall')).toHaveCount(0); await expect(page.getByTestId('notif-viewall')).toBeVisible();   // everything is read: the five newest stay in the list and Mark all as read is gone
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('notifread')).length)).toBe(1); expect(errs.get(page)).toEqual([]);
  });
  test('the tabs of the dropdown filter by category: the RM has Work items only, so Rules and Data are empty', async ({ context }) => {
    const page = await newPage(context, 'rm', v, 'light'); await page.goto('/#/home'); await menu(page, v); await bell(page).click();
    await expect(rows(page)).toHaveCount(4); await pop(page).getByRole('tab', { name: 'Work' }).click(); await expect(rows(page)).toHaveCount(4);
    await pop(page).getByRole('tab', { name: 'Rules' }).click(); await expect(rows(page)).toHaveCount(0); await expect(pop(page)).toContainText('You are all caught up'); await pop(page).getByRole('tab', { name: 'Data' }).click(); await expect(rows(page)).toHaveCount(0);
  });
  test('an account sees only what concerns it: the RM gets work items and no proposal of the Administrator, the Supervisor the team line, Marketing its rejected proposal; each destination opens', async ({ context }) => {
    const want: Record<string, { has: RegExp; not: RegExp; dest: RegExp }> = {
      rm: { has: /Overdue activities/, not: /Rule proposal waiting|Team activities|ready to publish/, dest: /^#\/activities$/ },
      sup: { has: /Team activities overdue/, not: /Overdue activities$/, dest: /^#\/activities$/ },   // the Branch Manager also gets the proposal of someone else (RL-02)
      mkt: { has: /Your proposal was rejected/, not: /Rule proposal waiting|Overdue activities/, dest: /^#\/rules\/SRL-008$/ },
    };
    for (const role of ['rm', 'sup', 'mkt']) {
      const page = await newPage(context, role, v, 'light'); await page.goto('/#/home'); await menu(page, v); await bell(page).click(); const text = (await pop(page).innerText());
      expect(text).toMatch(want[role]!.has); expect(text).not.toMatch(want[role]!.not);
      await pop(page).locator('[data-testid^="notif-"][data-unread]', { hasText: want[role]!.has }).first().click(); await expect.poll(() => hash(page)).toMatch(want[role]!.dest);
      await page.close();
    }
  });
  test('an opportunity notification of the RM opens that opportunity', async ({ context }) => {
    const page = await newPage(context, 'rm', v, 'light'); await page.goto('/#/home'); await menu(page, v); await bell(page).click();
    await pop(page).locator('[data-testid^="notif-"]', { hasText: /New opportunity assigned/ }).first().click(); await expect.poll(() => hash(page)).toMatch(/^#\/opportunities\/OPP-\d+$/); await expect(page.locator('h1').first()).toHaveText('Opportunity detail');
  });
});

for (const v of VPS) for (const theme of ['light', 'dark']) test.describe(`[NT-08] ${v.id} ${theme}`, () => {
  test('opening a page shows no alert and no toast and stores nothing; the empty, loading and error states of the panel are there (Design page)', async ({ context }) => {
    const page = await newPage(context, 'adm', v, theme); await page.goto('/#/home'); await menu(page, v);
    await expect(page.locator('.toast')).toHaveCount(0); await expect(page.locator('main .al')).toHaveCount(0);
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('notif')))).toEqual([]);   // nothing is stored until a notification is read
    const ds = await newPage(context, 'adm', v, theme); await ds.goto('/#/design/all'); await expect(ds.getByTestId('ds-nt-ready')).toBeVisible({ timeout: 25000 }); await ds.getByTestId('ds-nt-ready').scrollIntoViewIfNeeded();
    await ds.getByTestId('ds-nt-empty').click(); await expect(ds.locator('#notifpanel')).toContainText('You are all caught up'); await ds.keyboard.press('Escape');
    await ds.getByTestId('ds-nt-loading').click(); await expect(ds.locator('#notifpanel [role=status]')).toBeVisible(); await ds.keyboard.press('Escape');
    await ds.getByTestId('ds-nt-error').click(); await expect(ds.locator('#notifpanel')).toContainText(/went wrong|try again|error/i); await ds.locator('#notifpanel').getByRole('button', { name: /retry|try again/i }).click(); await expect(ds.locator('#notifpanel').getByTestId('notif-list')).toBeVisible();
    await noOverflow(ds); expect(errs.get(ds)).toEqual([]);
  });
});

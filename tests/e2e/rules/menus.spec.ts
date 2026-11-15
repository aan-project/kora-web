// Rule guards (browser): the action menus (`.pop`). MN-01 the row menu of every table is sized to its items and stays inside the viewport; MN-02 the ⋮ menu of the
// condition builder (group and condition rows) opens and every item can be chosen with the mouse, the keyboard and a finger. Ids: docs/design-system/rules-register.md.
// A failing test here means a rule is broken: do not weaken it.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { showTable } from '../helpers/oppView';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
async function start(page: Page, role: string, hash: string, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
  }, [role, NAME[role]!]);
  await page.goto('/' + hash);
}
const VPS = [{ id: '1440', width: 1440, height: 900, touch: false }, { id: '390', width: 390, height: 844, touch: true }];
const noErrors = (page: Page) => { const errs: string[] = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); return errs; };
const sameBox = (a: { x: number; y: number; width: number; height: number } | null) => a!;

// ---- MN-01: the row menu of a table ----
const TABLES: { hash: string; role: string; ready: (p: Page) => Promise<void> }[] = [
  { hash: '#/rules', role: 'adm', ready: async (p) => { await expect(p.getByRole('button', { name: 'More actions' }).first()).toBeVisible({ timeout: 20000 }); } },
  { hash: '#/opportunities', role: 'rm', ready: async (p) => { await showTable(p); } },
  { hash: '#/customers', role: 'rm', ready: async (p) => { await expect(p.getByRole('button', { name: 'More actions' }).first()).toBeVisible({ timeout: 20000 }); } },
  { hash: '#/activities', role: 'rm', ready: async (p) => { await expect(p.getByRole('button', { name: 'More actions' }).first()).toBeVisible({ timeout: 20000 }); } },
  { hash: '#/marketing', role: 'mkt', ready: async (p) => { await expect(p.getByRole('button', { name: 'More actions' }).first()).toBeVisible({ timeout: 20000 }); } },
  { hash: '#/analytics', role: 'sup', ready: async (p) => { await expect(p.getByRole('button', { name: 'More actions' }).first()).toBeVisible({ timeout: 20000 }); } },
];
for (const v of VPS) {
  test.describe(`[MN-01] ${v.id}`, () => {
    test.use({ hasTouch: v.touch });
    for (const T of TABLES) {
      test(`the row menu of ${T.hash} is as wide as its items, inside the viewport, with no sideways scroll; Escape closes it and returns the focus`, async ({ page }) => {
        const errs = noErrors(page);
        await start(page, T.role, T.hash, v); await T.ready(page);
        const trig = page.getByRole('button', { name: 'More actions' }).first(); await trig.scrollIntoViewIfNeeded();
        await (v.touch ? trig.tap() : trig.click());
        const pop = page.locator('.pop[role=menu]'); await expect(pop).toBeVisible();
        const b = sameBox(await pop.boundingBox()), n = await pop.locator('button').count();
        expect(b.width).toBeGreaterThanOrEqual(176 - 1); expect(b.width).toBeLessThanOrEqual(320 + 1);   // content width between the minimum and the maximum, not the sum of the items
        expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(v.width); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(v.height);
        expect(b.height).toBeLessThanOrEqual(n * 40 + 12);   // one 36px row per item plus the padding, no extra space
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        expect(await pop.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
        await page.keyboard.press('Escape'); await expect(pop).toHaveCount(0); await expect(trig).toBeFocused();
        expect(errs).toEqual([]);
      });
    }
    test('a row near the bottom of the screen opens its menu above the trigger and inside the viewport', async ({ page }) => {
      await start(page, 'adm', '#/rules', v); await expect(page.getByRole('button', { name: 'More actions' }).first()).toBeVisible({ timeout: 20000 });
      const trigs = page.getByRole('button', { name: 'More actions' }), last = trigs.nth((await trigs.count()) - 1);
      await last.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(() => { document.body.style.minHeight = '3000px'; });
      await last.evaluate((e) => e.scrollIntoView({ block: 'end' })); await (v.touch ? last.tap() : last.click());
      const pop = page.locator('.pop[role=menu]'); await expect(pop).toBeVisible(); const b = sameBox(await pop.boundingBox());
      expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(v.height);
    });
  });
}

// ---- MN-02: the ⋮ menu of the condition builder ----
async function builder(page: Page, v: (typeof VPS)[number]) {
  await start(page, 'adm', '#/rules/new', v);
  await expect(page.locator('#srstp .wz-b').nth(1)).toBeVisible({ timeout: 20000 });
  await page.locator('#srstp .wz-b').nth(1).click();
  await page.getByRole('button', { name: 'Add group' }).first().click();   // a main group with a condition, plus "Group 1" with one condition
  await expect(page.locator('.sbh')).toHaveCount(3);
}
const handles = (page: Page) => page.locator('.sbh');
const sig = (page: Page) => handles(page).evaluateAll((hs) => hs.map((h) => (h as HTMLElement).dataset.drag + ':' + (() => { let d = 0; for (let e = h.parentElement; e; e = e.parentElement) if (e.classList.contains('sbk')) d++; return d; })()).join('|'));   // the id and the depth of every row
const trigger = (page: Page, i: number) => page.getByRole('button', { name: 'Move and edit' }).nth(i);
const tap = (l: Locator, touch: boolean) => (touch ? l.tap() : l.click());
const item = (page: Page, name: RegExp) => page.locator('.srpop').getByRole('button', { name });
// the three menus of the starting tree: 0 = the first condition (the main group's), 1 = Group 1, 2 = the condition inside Group 1
const MENUS: { i: number; label: string; items: { name: RegExp; changes: boolean; disabled?: boolean }[] }[] = [
  { i: 0, label: 'a condition in the main group', items: [{ name: /^Duplicate condition/, changes: true }, { name: /^Move up/, changes: false, disabled: true }, { name: /^Move down/, changes: true }, { name: /^Group 1/, changes: true }, { name: /^Delete condition/, changes: true }] },
  { i: 1, label: 'a group', items: [{ name: /^Duplicate group/, changes: true }, { name: /^Move up/, changes: true }, { name: /^Move down/, changes: false, disabled: true }, { name: /^Delete group/, changes: true }] },
  { i: 2, label: 'a condition inside a group', items: [{ name: /^Duplicate condition/, changes: true }, { name: /^Move up/, changes: false, disabled: true }, { name: /^Move down/, changes: false, disabled: true }, { name: /^Main group/, changes: true }, { name: /^Delete condition/, changes: true }] },
];
for (const v of VPS) {
  test.describe(`[MN-02] ${v.id}`, () => {
    test.use({ hasTouch: v.touch });
    test('every ⋮ opens its menu and the menu stays open; a second press, a press outside and Escape close it; the focus returns to the trigger', async ({ page }) => {
      const errs = noErrors(page); await builder(page, v);
      for (const m of MENUS) {
        await tap(trigger(page, m.i), v.touch); await expect(page.locator('.srpop')).toBeVisible(); await page.waitForTimeout(150); await expect(page.locator('.srpop')).toBeVisible();
        const b = sameBox(await page.locator('.srpop').boundingBox()); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(v.width); expect(b.y + b.height).toBeLessThanOrEqual(v.height);
        await tap(trigger(page, m.i), v.touch); await expect(page.locator('.srpop')).toHaveCount(0);                      // the trigger toggles
        await tap(trigger(page, m.i), v.touch); await expect(page.locator('.srpop')).toBeVisible();
        await tap(page.locator('h1'), v.touch); await expect(page.locator('.srpop')).toHaveCount(0);                      // a press outside closes
        await tap(trigger(page, m.i), v.touch); await expect(page.locator('.srpop')).toBeVisible();
        await page.keyboard.press('Escape'); await expect(page.locator('.srpop')).toHaveCount(0); await expect(trigger(page, m.i)).toBeFocused();
      }
      expect(errs).toEqual([]);
    });
    for (const m of MENUS) {
      for (const it of m.items) {
        test(`${m.label}: "${String(it.name).replace(/[/^]/g, '')}" is ${it.disabled ? 'shown disabled' : 'chosen'} with ${v.touch ? 'a tap' : 'the mouse'}`, async ({ page }) => {
          const errs = noErrors(page); await builder(page, v); const before = await sig(page);
          await tap(trigger(page, m.i), v.touch); const el = item(page, it.name); await expect(el).toBeVisible();
          if (it.disabled) { await expect(el).toBeDisabled(); await expect(page.locator('.srpop')).toBeVisible(); expect(await sig(page)).toBe(before); expect(errs).toEqual([]); return; }
          await tap(el, v.touch);
          const dlg = page.locator('#srcfmodal'); if (await dlg.count()) await dlg.getByRole('button', { name: /^Delete|^Remove/ }).first().click();   // deleting a group with conditions asks first
          await expect(page.locator('.srpop')).toHaveCount(0); expect(await sig(page)).not.toBe(before); expect(errs).toEqual([]);
        });
      }
    }
    if (!v.touch) {
      test('the menu is reached and operated with the keyboard only: Enter opens, arrows move, Enter chooses, Escape closes and returns the focus', async ({ page }) => {
        const errs = noErrors(page); await builder(page, v); const before = await sig(page);
        await trigger(page, 0).focus(); await page.keyboard.press('Enter'); await expect(page.locator('.srpop')).toBeVisible();
        await expect(item(page, /^Duplicate condition/)).toBeFocused();                       // the first enabled item takes the focus
        await page.keyboard.press('ArrowDown'); await expect(item(page, /^Move down/)).toBeFocused();   // Move up is disabled and skipped
        await page.keyboard.press('ArrowUp'); await expect(item(page, /^Duplicate condition/)).toBeFocused();
        await page.keyboard.press('End'); await expect(item(page, /^Delete condition/)).toBeFocused(); await page.keyboard.press('Home'); await expect(item(page, /^Duplicate condition/)).toBeFocused();
        await page.keyboard.press('Escape'); await expect(page.locator('.srpop')).toHaveCount(0); await expect(trigger(page, 0)).toBeFocused();
        await page.keyboard.press('Enter'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');   // Move down
        await expect(page.locator('.srpop')).toHaveCount(0); expect(await sig(page)).not.toBe(before);
        await trigger(page, 0).focus(); await page.keyboard.press('Enter'); await expect(page.locator('.srpop')).toBeVisible(); await page.keyboard.press('Tab'); await expect(page.locator('.srpop')).toHaveCount(0);
        expect(errs).toEqual([]);
      });
    }
  });
}

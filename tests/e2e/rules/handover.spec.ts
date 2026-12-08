// Rule guard (browser): an absence the Administrator saves hands the high priority task over (HO-06). 1440 light and 390 dark. A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const OWNER = 'Andi Wijaya', SUB = 'Dewi Lestari';
const signIn = async (page: Page, name: string, role: string) => {
  await page.evaluate(([n, r]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); }, [name, role] as const);
};
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const pickDay = async (page: Page, id: string, iso: string) => page.locator(`input[name="${id}-iso"]`).evaluate((el, v) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true }));
}, iso);

for (const [width, height, theme] of [[1440, 900, 'light'], [390, 844, 'dark']] as const) {
  test(`[HO-06] ${width} ${theme}: the absence is saved and the substitute finds the task with its marker`, async ({ page }) => {
    const errs: string[] = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.setViewportSize({ width, height });
    await page.addInitScript((th) => {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th }));
      if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); }
    }, theme);
    await page.goto('/#/users');
    await page.locator('tbody tr', { hasText: OWNER }).getByRole('button', { name: 'View', exact: true }).click({ timeout: 20000 });
    await page.getByRole('tab', { name: 'Absence' }).click();
    await pickDay(page, 'ab-from', '2026-10-03'); await pickDay(page, 'ab-to', '2026-10-09');
    await page.getByRole('button', { name: 'Save absence' }).click();
    await expect(page.locator('aside.drawer #ktbl-absence tbody tr')).toHaveCount(1);
    // the table is not squeezed by the form under it: the drawer scrolls instead (found on the 390 screenshot)
    expect(await page.locator('aside.drawer .tw').evaluate((el) => el.clientHeight >= el.scrollHeight - 1)).toBe(true);
    await noOverflow(page);
    await page.screenshot({ path: `test-results/shots/handover-absence-${width}-${theme}.png` });
    await signIn(page, SUB, 'rm'); await page.reload(); await page.goto('/#/activities');
    const row = page.locator('#atbl tbody tr', { hasText: 'ACT-0002' });
    await expect(row).toContainText('Handed over', { timeout: 20000 }); await expect(row).toContainText(OWNER);
    await noOverflow(page);
    await page.screenshot({ path: `test-results/shots/handover-tasks-${width}-${theme}.png` });
    expect(errs).toEqual([]);
  });
}

const SUB_ITEM = { v: 1, absences: [{ id: 'ABS-001', rm: OWNER, type: 'leave', from: '2026-10-03', to: '2026-10-09' }], items: [{ act: 'ACT-0002', from: OWNER, owner: OWNER, to: SUB, due: '2026-10-05', at: '14:00', wasDue: '2026-10-03', wasAt: '14:00', made: '2026-10-03', status: 'active', no: [] }] };

for (const [width, height, theme, kind] of [[1440, 900, 'light', 'move'], [390, 844, 'dark', 'explain']] as const) {
  test(`[HO-09] ${width} ${theme} ${kind}: the substitute refuses and the Branch Manager decides`, async ({ page }) => {
    const errs: string[] = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.setViewportSize({ width, height });
    await page.addInitScript(([th, state, name]) => {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: th }));
      if (!localStorage.getItem('kora.react.leave')) localStorage.setItem('kora.react.leave', state);
      if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); }
    }, [theme, JSON.stringify(SUB_ITEM), SUB] as const);
    const shot = (n: string) => page.screenshot({ path: `test-results/shots/handover-${n}-${width}-${theme}.png` });
    await page.goto('/#/activities');
    await page.getByRole('button', { name: 'Reject handover' }).click({ timeout: 20000 });
    await page.locator('aside.drawer .rdc').nth(kind === 'move' ? 0 : 1).click();
    await page.locator('#ho-why').fill('My day is already full');
    await noOverflow(page); await shot('reject');
    await page.getByRole('button', { name: 'Send refusal' }).click();
    await expect(page.locator('#atbl')).toContainText('Waiting for Branch Manager');
    await noOverflow(page); await shot('waiting');
    await signIn(page, 'Yohanes Setiawan', 'sup'); await page.reload(); await page.goto('/#/activities');
    await expect(page.locator('#ktbl-horef')).toContainText('My day is already full', { timeout: 20000 });
    await noOverflow(page); await shot('card');
    await page.locator('#ktbl-horef').getByRole('button', { name: 'Decide' }).click();
    if (kind === 'explain') await page.locator('#ho-bmwhy').fill('Please keep it, it is due soon');
    await noOverflow(page); await shot('decide');
    await page.getByRole('button', { name: 'Save decision' }).click();
    await expect(page.locator('#ktbl-horef')).toHaveCount(0);
    expect(errs).toEqual([]);
  });
}

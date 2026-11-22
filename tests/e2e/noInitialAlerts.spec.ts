// An Alert is a reaction to a real condition (error, stale or partial data, denied permission, a blocking status, validation after the user acted). It must not be on screen
// the first time a page or a drawer opens with no scenario active and no interaction. Permanent explanatory notes are helper text (.mut) or an info tooltip instead.
// For every role: open every route of the golden role matrix and check the page; then open the main drawers (filter, columns, export, card / row menu actions, Take Action,
// create / propose buttons, governance) and check that the drawer shows no alert when it opens.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, unknown>>;
delete (gold as Record<string, unknown>).mkt; for (const rows of Object.values(gold)) for (const k of Object.keys(rows as Record<string, unknown>)) if (k.startsWith('marketing')) delete (rows as Record<string, unknown>)[k];   // Marketing was removed (2026-11-20)
// the information note of a page or a drawer is an info Alert from the start (CD-08, owner decision 2026-11-11); warning, danger and success are conditions and must not be there
// SG-12 (owner decision 2026-11-15): the findings of the rule editor (blocking error, warning, information of the form being filled) are compact Alerts that are there when the editor opens, so `.sbfind .al` is not counted
const alertsIn = (page: Page, scope: string) => page.$$eval(scope + ' .al:not(.i-info):not(.sbfind .al)', (els) => els.map((e) => (e.textContent ?? '').trim().slice(0, 90)));
const go = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1100); };

async function probeDrawers(page: Page, where: string, bad: string[]) {
  const drawer = page.locator('aside.drawer');
  const check = async (what: string) => {
    await page.waitForTimeout(450);
    if (await drawer.count()) { const a = await alertsIn(page, 'aside.drawer'); if (a.length) bad.push(`[${where}] drawer "${what}": ${a.join(' | ')}`); }
    if (await drawer.count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); if (await drawer.count()) await page.locator('aside.drawer button[aria-label="Close"]').first().click({ timeout: 1500 }).catch(() => undefined); }
  };
  const tryClick = async (name: RegExp | string, what: string, opts: { exact?: boolean } = {}) => {
    const b = page.getByRole('button', { name, ...opts }).and(page.locator(':not([disabled])')).first();
    if (!(await b.count())) return false;
    await b.click({ timeout: 2500 }).catch(() => undefined);
    await check(what); return true;
  };
  for (const [name, what] of [[/^Advanced filter/, 'filter'], [/Show \/ hide columns/, 'columns'], [/^Export$/, 'export'], [/^Create engagement brief/, 'brief'], [/^New rule$|^Propose a rule$/, 'new rule'], [/Governance/i, 'governance'], [/^Take Action$/, 'take action']] as const) await tryClick(name, what);
  // an existing record opened in its drawer (the requests of execution)
  for (const name of [/^View$/, /^Open$/]) {
    const b = page.locator('main.ct table tbody').getByRole('button', { name }).first();
    if (await b.count()) { await b.click({ timeout: 2500 }).catch(() => undefined); await check('row ' + String(name)); }
  }
  // card / row menu: every action of the first menu that has one
  const more = page.getByRole('button', { name: 'More actions' }).and(page.locator(':not([disabled])'));
  for (let i = 0; i < 3 && (await more.count()); i++) {
    await more.first().click({ timeout: 2500 }).catch(() => undefined);
    const items = page.getByRole('menu').getByRole('button');
    const n = await items.count();
    if (!n) break;
    const label = (await items.nth(Math.min(i, n - 1)).getAttribute('aria-label')) ?? (await items.nth(Math.min(i, n - 1)).textContent()) ?? '';
    await items.nth(Math.min(i, n - 1)).click({ timeout: 2500 }).catch(() => undefined);
    await check('menu: ' + label.trim());
    await page.keyboard.press('Escape');
  }
}

for (const role of Object.keys(gold)) {
  test(`no alert on first open: ${role}`, async ({ page }) => {
    test.setTimeout(420_000);
    await page.addInitScript(([r, n]) => { // a real demo user, so the lists and exports have records
      if (!sessionStorage.getItem('kora.react.sess')) {
        sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
        sessionStorage.setItem('kora.react.role', JSON.stringify(r));
      }
    }, [role, NAME[role]!]);
    await page.goto('/#/home');
    await expect(page.getByTestId('route')).toBeVisible();
    const bad: string[] = [];
    const routes = Object.keys(gold[role]!).filter((k) => k !== 'login' && k !== 'no-such-route');
    for (const key of routes) {
      await go(page, '#/' + key);
      if (key !== 'design') { // the Design page shows every Alert variant on purpose
        const a = await alertsIn(page, 'main.ct');
        if (a.length) bad.push(`[${key}] page: ${a.join(' | ')}`);
        // every tab of the page, one after the other
        for (const tab of await page.getByRole('tab').all()) {
          await tab.click({ timeout: 2500 }).catch(() => undefined); await page.waitForTimeout(450);
          const ta = await alertsIn(page, 'main.ct'); if (ta.length) bad.push(`[${key}] tab "${(await tab.textContent())?.trim()}": ${ta.join(' | ')}`);
        }
      }
      if (key === 'opportunities' && (await page.locator('#oppview').count())) { // the Table view too
        await page.locator('#oppview').getByRole('radio', { name: /Table/ }).click(); await page.waitForTimeout(700);
        const t = await alertsIn(page, 'main.ct'); if (t.length) bad.push(`[${key} table] page: ${t.join(' | ')}`);
        await page.locator('#oppview').getByRole('radio', { name: /Kanban/ }).click();
      }
    }
    // drawers on the pages that have them
    for (const key of routes.filter((k) => !k.includes('/edit') && !['home', 'design', 'login'].includes(k))) {
      await go(page, '#/' + key);
      await probeDrawers(page, key, bad);
    }
    expect(bad).toEqual([]);
  });
}

// M2 acceptance: role x route matrix equals the frozen prototype's golden (baseline/golden/route-role-matrix.json),
// and each of the 6 demo accounts can really sign in through the UI. Prototype demonstration only: not production access control.
import { openUserMenu, signOut } from './helpers/shell';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { LG_ACCTS } from '../../src/domain/auth/authModel';

interface Cell { final_hash: string; pageAllowed: boolean | null; result: string }
const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, Cell>>;
delete (gold as Record<string, unknown>).mkt; for (const rows of Object.values(gold)) for (const k of Object.keys(rows as Record<string, unknown>)) if (k.startsWith('marketing')) delete (rows as Record<string, unknown>)[k];   // Marketing was removed (2026-11-20)
const roles = Object.keys(gold);

type Seen = { hash: string; state: 'page' | 'restricted' | 'other'; route: string };
const expectedOf = (c: Cell): Seen => {
  const restricted = c.result.startsWith('DENIED') || (c.result.startsWith('redirect') && c.pageAllowed === false);
  const route = c.final_hash.replace(/^#\//, '').split('/')[0] ?? '';
  return { hash: c.final_hash, state: restricted ? 'restricted' : 'page', route };
};

for (const role of roles) {
  test(`golden matrix: ${role} (${Object.keys(gold[role]!).length} cells)`, async ({ page }) => {
    await page.addInitScript((r) => {
      if (!sessionStorage.getItem('kora.react.sess')) {
        sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'E2E User', role: 'x', email: 'e2e@kora-demo.id' }));
        sessionStorage.setItem('kora.react.role', JSON.stringify(r));
      }
    }, role);
    await page.goto('/#/home');
    await expect(page.getByTestId('route')).toBeVisible();
    const bad: string[] = [];
    for (const [key, cell] of Object.entries(gold[role]!)) {
      const want = key === 'catalog' ? { hash: '#/catalog', state: 'page', route: 'catalog' } : expectedOf(cell);   // rule PD-01 (owner decision 2026-11-09): Products & rates is open to every role
      await page.evaluate((h) => { location.hash = h; }, '#/' + key);
      const read = (): Promise<Seen> => page.evaluate(() => {
        const r = document.querySelector('[data-testid="route"]')?.textContent ?? '';
        const state = document.querySelector('[data-testid="restricted"]') ? 'restricted' : r ? 'page' : 'other';
        return { hash: location.hash, state, route: /route=(\S+)/.exec(r)?.[1] ?? '' } as Seen;
      });
      let seen = await read();
      const t0 = Date.now();
      while (Date.now() - t0 < 2000 && (seen.hash !== want.hash || seen.state !== want.state)) { await page.waitForTimeout(40); seen = await read(); }
      const routeOk = want.state === 'restricted' || seen.route === want.route;
      if (seen.hash !== want.hash || seen.state !== want.state || !routeOk) bad.push(`${role} #/${key}: expected ${JSON.stringify(want)} got ${JSON.stringify(seen)}`);
    }
    expect(bad, bad.join('\n')).toEqual([]);
  });
}

for (const [user, name, role] of LG_ACCTS) {
  test(`real sign-in: ${user} lands on Home as ${role}, role stored under kora.react.*`, async ({ page }) => {
    await page.goto('/#/home');
    await expect(page.getByTestId('login-title')).toBeVisible();
    await page.locator('#u').fill(user);
    await page.locator('#pw').fill('demo1234');
    await page.getByTestId('submit').click();
    await expect(page.getByTestId('route')).toBeVisible({ timeout: 8000 }); // 600 ms request + ~0.5 s veil
    expect(await page.evaluate(() => location.hash)).toBe('#/home');
    const stored = await page.evaluate(() => ({ role: sessionStorage.getItem('kora.react.role'), sess: sessionStorage.getItem('kora.react.sess'), proto: Object.keys(sessionStorage).filter((k) => !k.startsWith('kora.react.')) }));
    expect(JSON.parse(stored.role!)).toBe(role);
    expect(JSON.parse(stored.sess!).name).toBe(name);
    expect(stored.proto).toEqual([]);
    await expect(page.getByTestId('user')).toContainText(name);              // the sidebar footer shows the signed-in user
    await openUserMenu(page);                                                  // the role switcher is in the user menu
    await expect(page.getByTestId('role-' + role)).toHaveAttribute('aria-checked', 'true');
  });
}

test('sign out returns to the login screen and clears the session', async ({ page }) => {
  await page.goto('/#/home');
  await page.locator('#u').fill('andi.wijaya'); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.getByTestId('route')).toBeVisible({ timeout: 8000 });
  await signOut(page);
  await expect(page.getByTestId('login-title')).toBeVisible({ timeout: 8000 });
  expect(await page.evaluate(() => sessionStorage.getItem('kora.react.sess'))).toBeNull();
  expect(await page.evaluate(() => location.hash)).toBe('#/login');
});

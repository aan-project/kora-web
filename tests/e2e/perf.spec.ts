// M13.4 performance report: JavaScript bytes downloaded (a) on the login screen, (b) up to the first Home render, (c) per route when it is first opened,
// plus the time from the hash change to the page being visible. Each route is opened by the first role the golden role matrix allows on it.
// Report mode writes baseline/perf/perf-report.json; PERF_STRICT=1 enforces baseline/perf/perf-budget.json ({ loginKb, homeKb }).
import { expect, test, type Browser } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

interface Cell { final_hash: string; pageAllowed: boolean | null; result: string }
const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, Cell>>;
delete (gold as Record<string, unknown>).mkt; for (const rows of Object.values(gold)) for (const k of Object.keys(rows as Record<string, unknown>)) if (k.startsWith('marketing')) delete (rows as Record<string, unknown>)[k];   // Marketing was removed (2026-11-20)
const ROUTES = ['opportunities', 'opportunities/OPP-0001', 'customers', 'customers/CUS-0001', 'activities', 'analytics', 'reports', 'rules', 'rules/SRL-001', 'rules/SRL-001/edit', 'users', 'branding', 'scoring', 'audit', 'mylog', 'design'];
const allowed = (role: string, r: string) => { const c = gold[role]?.[r]; return !!c && !(c.result.startsWith('DENIED') || (c.result.startsWith('redirect') && c.pageAllowed === false)); };
const roleFor = (r: string) => Object.keys(gold).find((k) => allowed(k, r));

async function session(browser: Browser, role: string) {
  const ctx = await browser.newContext(), page = await ctx.newPage(), seen = new Set<string>();
  await page.addInitScript((x) => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'E2E User', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(x));
  }, role);
  return { ctx, page, seen };
}
const jsNow = (page: import('@playwright/test').Page) => page.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\.js(\?|$)/.test(e.name)).map((e) => [e.name, (e as PerformanceResourceTiming).decodedBodySize || 0] as [string, number]));

test('performance report', async ({ browser, page }) => {
  test.setTimeout(300_000);
  const out: { login: number; home: number; routes: Record<string, { role: string; addedJs: number; ms: number }> } = { login: 0, home: 0, routes: {} };
  await page.goto('/#/home'); await page.locator('#u').waitFor();
  out.login = (await jsNow(page)).reduce((n, [, b]) => n + b, 0);
  const loaded = new Map<string, number>();   // every script seen in any session
  const byRole: Record<string, Awaited<ReturnType<typeof session>>> = {};
  const home = await session(browser, 'adm'); byRole.adm = home;
  await home.page.goto('/#/home'); await expect(home.page.locator('.ph, .kpis .kpi').first()).toBeVisible({ timeout: 15000 }); await home.page.waitForLoadState('networkidle');
  for (const [n, b] of await jsNow(home.page)) loaded.set(n, b);
  out.home = [...loaded.values()].reduce((a, b) => a + b, 0);
  for (const r of ROUTES) {
    const role = roleFor(r); if (!role) continue;
    const s = (byRole[role] ??= await session(browser, role));
    if (!s.page.url().includes('#')) { await s.page.goto('/#/home'); await expect(s.page.locator('.ph, .kpis .kpi').first()).toBeVisible({ timeout: 15000 }); }
    const t0 = Date.now();
    await s.page.evaluate((h) => { location.hash = h; }, '#/' + r);
    await expect(s.page.getByTestId('route')).toContainText('route=' + r.split('/')[0]!);
    await s.page.locator('.ph, .al, .empty, .sbtree, .dshero').first().waitFor({ timeout: 10000 });
    await s.page.waitForLoadState('networkidle');
    const ms = Date.now() - t0; let added = 0;
    for (const [n, b] of await jsNow(s.page)) if (!loaded.has(n)) { loaded.set(n, b); added += b; }
    out.routes[r] = { role, addedJs: added, ms };
  }
  for (const s of Object.values(byRole)) await s.ctx.close();
  mkdirSync('baseline/perf', { recursive: true });
  writeFileSync('baseline/perf/perf-report.json', JSON.stringify(out, null, 1));
  const total = [...loaded.values()].reduce((a, b) => a + b, 0);
  console.log(`PERF js on login ${(out.login / 1024).toFixed(0)} kB, up to Home ${(out.home / 1024).toFixed(0)} kB, all routes ${(total / 1024).toFixed(0)} kB\n` +
    Object.entries(out.routes).map(([k, v]) => `  ${k.padEnd(24)} ${v.role.padEnd(4)} +${(v.addedJs / 1024).toFixed(0).padStart(5)} kB  ${String(v.ms).padStart(5)} ms`).join('\n'));
  if (process.env.PERF_STRICT === '1' && existsSync('baseline/perf/perf-budget.json')) {
    const b = JSON.parse(readFileSync('baseline/perf/perf-budget.json', 'utf8')) as { loginKb: number; homeKb: number };
    expect(out.login / 1024).toBeLessThanOrEqual(b.loginKb); expect(out.home / 1024).toBeLessThanOrEqual(b.homeKb);
  }
});

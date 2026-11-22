// M13.2 fuzz: a seeded random walk per role (clicks on visible buttons / links / tabs, typing into inputs, Escape, hash changes to any route).
// Fails on any console error / warning, uncaught page error, failed request or HTTP >= 400. The seed is printed so a failure can be replayed.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, unknown>>;
delete (gold as Record<string, unknown>).mkt; for (const rows of Object.values(gold)) for (const k of Object.keys(rows as Record<string, unknown>)) if (k.startsWith('marketing')) delete (rows as Record<string, unknown>)[k];   // Marketing was removed (2026-11-20)
const STEPS = Number(process.env.FUZZ_STEPS ?? 120), SEED = Number(process.env.FUZZ_SEED ?? 20261021);
const WORDS = ['', 'a', '0', '-1', '30', '9999999999', 'Test rule', '<b>x</b>', "'; drop", 'é😀', ' '.repeat(5), 'x'.repeat(300)];

// ApexCharts measures a container that React has just removed when the walk leaves a page a few milliseconds after entering it, and the browser reports the NaN
// attributes it then writes on its own SVG (OQ-M13-2). Counted, not failed; every other console message still fails.
const APEX_RACE = /^Error: <\w+> attribute \w+: Expected \w+, "[^"]*NaN/;
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

for (const [ri, role] of Object.keys(gold).entries()) {
  if (process.env.FUZZ_ROLE && process.env.FUZZ_ROLE !== role) continue;
  test(`fuzz: ${role} (seed ${SEED + ri}, ${STEPS} steps)`, async ({ page }) => {
    let raced = 0; const bad: string[] = [], log: string[] = [], rnd = rng(SEED + ri);
    page.on('pageerror', (e) => bad.push(`pageerror at ${page.url().split('#')[1] ?? ''} after [${log.slice(-3).join(' | ')}]: ${String(e)}\n${(e.stack ?? '').split('\n').slice(1, 7).join('\n')}`));
    page.on('console', (m) => { if (APEX_RACE.test(m.text())) { raced++; return; } if (m.type() === 'error' || m.type() === 'warning') bad.push(`console.${m.type()} after [${log.slice(-3).join(' | ')}]: ${m.text()}`); });
    page.on('requestfailed', (r) => bad.push('requestfailed: ' + r.url()));
    page.on('dialog', (d) => { void d.dismiss(); });
    await page.addInitScript((r) => {
      if (!sessionStorage.getItem('kora.react.sess')) {
        sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'E2E User', role: 'x', email: 'e2e@kora-demo.id' }));
        sessionStorage.setItem('kora.react.role', JSON.stringify(r));
      }
    }, role);
    await page.goto('/#/home');
    await expect(page.getByTestId('route')).toBeVisible();
    const routes = Object.keys(gold[role]!).filter((k) => k !== 'login');
    const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)]!;
    for (let i = 0; i < STEPS; i++) {
      const r = rnd();
      try {
        if (r < 0.12) { const h = pick(routes); log.push('hash ' + h); await page.evaluate((x) => { location.hash = '#/' + x; }, h); }
        else if (r < 0.2) { log.push('Escape'); await page.keyboard.press('Escape'); }
        else if (r < 0.4) {
          const el = page.locator('input:visible:not([type=file]):not([type=checkbox]):not([type=radio]):not([type=date]):not([type=time]):not([type=month]):not([type=week]):not([type=color]):not([type=range]), textarea:visible'), n = await el.count();
          if (n) { const k = Math.floor(rnd() * n), v = pick(WORDS); log.push(`type #${k} "${v.slice(0, 12)}"`); await el.nth(k).fill(v, { timeout: 1500 }); }
        } else {
          const el = page.locator('button:visible:not([disabled]), a[href]:visible, [role=tab]:visible, [data-act]:visible'), n = await el.count();
          if (n) {
            const k = Math.floor(rnd() * n), t = el.nth(k), txt = ((await t.textContent({ timeout: 1000 })) ?? '').trim().slice(0, 24), id = (await t.getAttribute('data-testid')) ?? '';
            if (/sign out|log ?out|keluar/i.test(txt) || /logout|signout/i.test(id)) continue;
            log.push(`click "${txt}"`); await t.click({ timeout: 1500, noWaitAfter: true });
          }
        }
      } catch { /* element vanished or covered: a normal outcome of random input */ }
      await page.waitForTimeout(60);
    }
    if (raced) console.log(`fuzz ${role}: ${raced} ApexCharts NaN-attribute messages ignored (OQ-M13-2)`);
    expect(bad, `seed ${SEED + ri}, last steps: ${log.slice(-6).join(' | ')}`).toEqual([]);
  });
}

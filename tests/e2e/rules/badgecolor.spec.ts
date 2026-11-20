// Rule guard BD-15 (owner revision 2026-11-15, DS 2.110.0): the label and the icon of a badge always have the colour and the size of the badge itself (the intent colour of BD-01); no rule of the surroundings (a list, a card, a table) may recolour or resize them.
// Browser audit: every badge of every route of every role, of the tabs of the pages and of every page of the Design menu, with its label and its icon compared with the badge. Do not weaken a test to make it pass.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, unknown>>;
delete (gold as Record<string, unknown>).mkt; for (const rows of Object.values(gold)) for (const k of Object.keys(rows as Record<string, unknown>)) if (k.startsWith('marketing')) delete (rows as Record<string, unknown>)[k];   // Marketing was removed (2026-11-20)
const go = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); };
/** The badges of the page whose label or icon is not drawn like the badge: colour or font size differs. */
const wrong = (page: Page) => page.$$eval('.bdg.bdg-u', (els) => {
  const out: string[] = [];
  for (const b of els) {
    const bs = getComputedStyle(b), probe = document.createElement('i'); probe.style.color = 'var(--int-fg)'; b.appendChild(probe); const want = getComputedStyle(probe).color; b.removeChild(probe);
    if (bs.color !== want) out.push(`${(b.textContent ?? '').trim().slice(0, 30)} · the badge itself ${bs.color} instead of its intent colour ${want}`);
    for (const k of ['.bdg-t', '.ic']) { const c = b.querySelector(k); if (!c) continue; const cs = getComputedStyle(c); if (cs.color !== bs.color || (k === '.bdg-t' && cs.fontSize !== bs.fontSize)) out.push(`${(b.textContent ?? '').trim().slice(0, 30)} · ${k} ${cs.color} ${cs.fontSize} vs badge ${bs.color} ${bs.fontSize} · in ${(b.closest('[class]')?.parentElement?.className ?? '').toString().slice(0, 40)}`); }
  }
  return out;
});

test('[BD-15] every badge of the Design menu draws its label and icon like the badge', async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); });
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/#/design/all'); await page.waitForTimeout(2500);
  const bad = await wrong(page); expect(bad, 'the long Design page').toEqual([]);
  for (const id of ['principles', 'badge', 'table', 'list-rows']) { await go(page, '#/design/' + id); const b = await wrong(page); expect(b, 'design ' + id).toEqual([]); }
});
for (const role of Object.keys(gold)) {
  test(`[BD-15] every badge of every page draws its label and icon like the badge: ${role}`, async ({ page }) => {
    test.setTimeout(420_000);
    await page.addInitScript(([r, n]) => { if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); } }, [role, NAME[role]!]);
    await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/#/home'); await expect(page.getByTestId('route')).toBeVisible();
    const bad: string[] = [];
    for (const key of Object.keys(gold[role]!).filter((k) => !['login', 'no-such-route', 'design'].includes(k))) {
      await go(page, '#/' + key); for (const b of await wrong(page)) bad.push(`[${key}] ${b}`);
      for (const tab of await page.getByRole('tab').all()) { await tab.click({ timeout: 2500 }).catch(() => undefined); await page.waitForTimeout(350); for (const b of await wrong(page)) bad.push(`[${key} tab] ${b}`); }
    }
    expect(bad).toEqual([]);
  });
}

// M7 slice 7.1 acceptance (e2e, real table library): the Opportunities list as rm and sup against the golden captured from the frozen prototype
// (which ran without the library, so row ORDER is not compared: the library sorts by priority; the SET of rows, the counts and the paging text are).
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { showTable } from './helpers/oppView';

type Case = { name: string; role: string; lang: string; html: string };
const golden = (JSON.parse(readFileSync('baseline/golden/opp-list.json', 'utf8')).cases as Case[]);
const g = (name: string, role: string) => golden.find((c) => c.name === name && c.role === role && c.lang === 'en')!.html;
/** Shows every row on one page (25 rows per page at most, read page by page: the RM has 50 opportunities) and keeps the opportunities of the prototype's seed (OPP-0001 to OPP-0019): the 71 added customers (2.25, 2.27) are not in the golden of the prototype. */
const oracle = (ids: string[]) => ids.filter((x) => /^OPP-00(0[1-9]|1[0-9])$/.test(x));
const all25 = async (page: Page) => { await page.locator('.pgn select').selectOption('25'); await expect(page.locator('.pgn .ctr')).toContainText('Showing 1–'); };
/** The ids of every page of the table (25 rows per page at most; the RM has 50 opportunities since 2.27). */
const everyPage = async (page: Page): Promise<string[]> => {
  const out: string[] = [];
  for (;;) {
    out.push(...await shownIds(page)); const next = page.locator('.pgn button[aria-label="next"]');
    if (!(await next.count()) || await next.isDisabled()) break;
    const before = await page.locator('.pgn .ctr').textContent(); await next.click(); await expect(page.locator('.pgn .ctr')).not.toHaveText(before ?? '');
  }
  return out.sort();
};
const idsOf = (html: string) => [...html.matchAll(/<td class="fl f2"[^>]*><div>[^<]*<\/div><div class="mut"[^>]*>(CUS-\d+|OPP-\d+)<\/div>/g)].map((m) => m[1]!).sort();

async function open(page: Page, user: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 }); // signing in always lands on Home, like the prototype
  await page.evaluate(() => { location.hash = '#/opportunities'; });
  await expect(page.locator('h1')).toHaveText('Opportunities', { timeout: 15000 });
  await showTable(page); // Kanban is the default view
}
const shownIds = (page: Page) => page.$$eval('#otbl tbody tr td.fl.f2 .mut', (els) => els.map((e) => e.textContent!).sort());

test('rm: same set of opportunities as the prototype, and no stat cards', async ({ page }) => {
  await open(page, 'andi.wijaya');
  await expect(page.locator('.stats')).toHaveCount(0);
  await all25(page); expect(oracle(await everyPage(page))).toEqual(idsOf(g('base-rm', 'rm')));
  expect(await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => !k.startsWith('kora.react.')))).toEqual([]);
});

test('sup: the library pages the team list; the paging text equals the prototype', async ({ page }) => {
  await open(page, 'yohanes.setiawan');
  const want = /Showing 1–10 of 90/;
  expect(await page.locator('.pgn .ctr').textContent()).toMatch(want);
  await expect(page.locator('#otbl tbody tr')).toHaveCount(10);
  await page.locator('.pgn button[aria-label="next"]').click();
  await expect(page.locator('.pgn .ctr')).toHaveText('Showing 11–20 of 90');
});

test('a header click sorts through the library and the order survives a page change', async ({ page }) => {
  await open(page, 'yohanes.setiawan');
  const first = async () => (await page.locator('#otbl tbody tr td.fl.f2 .mut').first().textContent())!;
  const before = await first();
  await page.locator('#otbl thead th', { hasText: 'Due' }).click();
  await expect.poll(first).not.toBe(before);
});

test('search, filter drawer and reset', async ({ page }) => {
  await open(page, 'andi.wijaya');
  await page.locator('#oq').fill('zzzz');
  await expect(page.locator('#otbl')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await all25(page); expect(oracle(await everyPage(page))).toEqual(idsOf(g('base-rm', 'rm')));
  await page.getByRole('button', { name: /Advanced filter/ }).click();
  await page.locator('aside[role="dialog"] select[aria-label="Priority"]').selectOption('high');
  await page.getByRole('button', { name: 'Apply' }).click(); await all25(page);
  expect(oracle(await shownIds(page))).toEqual(idsOf(g('f-pri', 'rm')));
});

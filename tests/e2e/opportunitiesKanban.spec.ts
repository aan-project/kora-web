// Opportunity Kanban (docs/design-system/kanban-spec.md section 8): board structure, parity with the table, filters, Dismiss, view switch and memory, all roles.
import { setDt } from './helpers/dt';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { showKanban, showTable } from './helpers/oppView';
import { pickIfAsked, takeConfirm, takeStep } from './helpers/take';

const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, { result: string; pageAllowed?: boolean }>>;
delete (gold as Record<string, unknown>).mkt; for (const rows of Object.values(gold)) for (const k of Object.keys(rows as Record<string, unknown>)) if (k.startsWith('marketing')) delete (rows as Record<string, unknown>)[k];   // Marketing was removed (2026-11-20)
const STAGES = ['New', 'In Progress', 'Completed', 'Dismissed', 'Expired'];   // no Assigned since 2026-12-01 (OS-01)
const KEYS = ['new', 'in_progress', 'completed', 'dismissed', 'expired'];

async function signIn(page: Page, user: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
}
async function openList(page: Page, user: string) {
  await signIn(page, user);
  await page.evaluate(() => { location.hash = '#/opportunities'; });
  await expect(page.locator('h1')).toHaveText('Opportunities', { timeout: 15000 });
  await expect(page.getByTestId('kanban')).toBeVisible({ timeout: 15000 });
}
const laneCounts = (page: Page) => page.$$eval('section.kbl', (els) => els.map((e) => Number(e.querySelector('.kbn')!.textContent)));
const cardIds = (page: Page) => page.$$eval('.kbk', (els) => els.map((e) => e.getAttribute('data-id')!).sort());
const tableIds = async (page: Page) => {   // every row, page by page (25 per page at most; the RM has 50 since 2.27)
  const sel = page.locator('.pgn select'); if (await sel.count()) { await sel.selectOption('25'); await expect(page.locator('.pgn .ctr')).toContainText('Showing 1–'); }
  const out: string[] = [];
  for (;;) {
    out.push(...await page.$$eval('#otbl tbody tr td.fl.f2 .mut', (els) => els.map((e) => e.textContent!)));
    const next = page.locator('.pgn button[aria-label="next"]'); if (!(await next.count()) || await next.isDisabled()) break;
    const before = await page.locator('.pgn .ctr').textContent(); await next.click(); await expect(page.locator('.pgn .ctr')).not.toHaveText(before ?? '');
  }
  return out.sort(); };

test('rm: five columns in order, default view, cards without score or checkboxes', async ({ page }) => {
  await openList(page, 'andi.wijaya');
  await expect(page.locator('#otbl')).toHaveCount(0);
  expect(await page.$$eval('section.kbl', (els) => els.map((e) => e.getAttribute('aria-label')))).toEqual(STAGES);
  expect(await page.$$eval('section.kbl', (els) => els.map((e) => e.getAttribute('data-col')))).toEqual(KEYS);
  await expect(page.locator('.kbk input')).toHaveCount(0);
  await expect(page.locator('.bulk, .pgn')).toHaveCount(0);
  await expect(page.locator('[draggable="true"]')).toHaveCount(0);
});

const filterHigh = async (page: Page) => {
  await page.getByRole('button', { name: /Advanced filter/ }).click();
  await page.locator('aside[role="dialog"] select[aria-label="Priority"]').selectOption('high');
  await page.getByRole('button', { name: 'Apply' }).click();
};

test('counts equal the table for the same filters (drawer filter, search); no stat cards in either view', async ({ page }) => {
  await openList(page, 'andi.wijaya');
  await expect(page.locator('.stats')).toHaveCount(0);
  const k0 = await cardIds(page);
  await showTable(page); expect(await tableIds(page)).toEqual(k0);
  await expect(page.locator('.stats')).toHaveCount(0);
  await showKanban(page);
  await filterHigh(page);
  const k1 = await cardIds(page); expect(k1.length).toBeLessThan(k0.length);
  await showTable(page); expect(await tableIds(page)).toEqual(k1);
  await showKanban(page);
  await page.locator('#oq').fill('zzzz');
  await expect(page.locator('.kbk')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  expect(await cardIds(page)).toEqual(k0);
});

test('a filter from the drawer changes the cards', async ({ page }) => {
  await openList(page, 'andi.wijaya');
  const all = await cardIds(page);
  await page.getByRole('button', { name: /Advanced filter/ }).click();
  await page.locator('aside[role="dialog"] select[aria-label="Priority"]').selectOption('high');
  await page.getByRole('button', { name: 'Apply' }).click();
  expect((await cardIds(page)).length).toBeLessThan(all.length);
});

test('Dismiss moves the card to the Dismissed column', async ({ page }) => {
  await openList(page, 'andi.wijaya');
  const before = await laneCounts(page);
  const card = page.locator('section[data-col="new"] .kbk, section[data-col="in_progress"] .kbk').first();
  const id = await card.getAttribute('data-id');
  await card.getByRole('button', { name: 'More actions' }).click();
  await expect(page.getByRole('menu').getByRole('button')).toHaveCount(2); // Export, Dismiss
  await page.getByRole('menu').getByRole('button', { name: 'Dismiss', exact: true }).click();
  const dw = page.locator('aside.drawer'); await expect(dw).toBeVisible();
  await dw.locator('select[aria-label="Reason"]').selectOption('declined'); await dw.getByRole('button', { name: 'Dismiss', exact: true }).click();
  await expect(page.locator('.toast')).toContainText('dismissed');
  await expect(page.locator(`section[data-col="dismissed"] .kbk[data-id="${id}"]`)).toHaveCount(1);
  expect((await laneCounts(page))[3]).toBe(before[3]! + 1);   // lanes: New, In Progress, Completed, Dismissed, Expired
});

test('Take Action on a card opens the Take drawer, and confirming moves the card on', async ({ page }) => {
  await openList(page, 'andi.wijaya');
  const card = page.locator('.kbk').filter({ has: page.locator('button:not([disabled])', { hasText: 'Take Action' }) }).first();
  const id = await card.getAttribute('data-id');
  const col0 = await card.locator('xpath=ancestor::section[@data-col]').getAttribute('data-col');
  await card.getByRole('button', { name: 'Take Action' }).click(); await pickIfAsked(page);   // OP-03: the pick drawer comes first (opening step only)
  const dw = page.locator('aside.drawer'); await expect(dw).toBeVisible();
  await takeStep(page, 1); await setDt(page, 'tk-dt', '2099-01-01T08:00');
  await takeConfirm(page);
  await expect(dw).toContainText('Action confirmed', { timeout: 10000 });
  await dw.getByRole('button', { name: /close/i }).first().click();
  await expect(page.locator(`.kbk[data-id="${id}"]`)).toHaveCount(1, { timeout: 10000 });
  await expect(page.locator(`.kbk[data-id="${id}"]`).locator('xpath=ancestor::section[@data-col]')).not.toHaveAttribute('data-col', col0!, { timeout: 10000 });
});

test('Take Action in the Table view opens the same drawer', async ({ page }) => {
  await openList(page, 'andi.wijaya');
  await showTable(page);
  await page.locator('#otbl tbody tr button:not([disabled])', { hasText: 'Take Action' }).first().click(); await pickIfAsked(page);   // OP-03
  await expect(page.locator('aside.drawer')).toBeVisible();
  await expect(page.locator('#tk-action')).toBeVisible();
});

test('switch to Table and back; a reload keeps the choice', async ({ page }) => {
  await openList(page, 'andi.wijaya');
  await showTable(page);
  await page.reload();
  await expect(page.locator('#otbl')).toBeVisible({ timeout: 15000 });
  await showKanban(page);
  await page.reload();
  await expect(page.getByTestId('kanban')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kora.react.oppview.')))).toHaveLength(1);
});

for (const [role, user] of Object.entries({ rm: 'andi.wijaya', sup: 'yohanes.setiawan', adm: 'fikri.ramadhan' })) {
  const c = gold[role]?.opportunities;
  if (!c || c.result.startsWith('DENIED') || (c.result.startsWith('redirect') && c.pageAllowed === false)) continue;
  test(`${role}: opens in both views without console errors`, async ({ page }) => {
    await openList(page, user); // sign-in and Home are covered by consoleCrawl; watch from the list on
    const bad: string[] = [];
    page.on('pageerror', (e) => bad.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') bad.push(m.text()); });
    await expect(page.locator('section.kbl')).toHaveCount(5);
    await showTable(page); await showKanban(page);
    expect(bad).toEqual([]);
  });
}

test('the whole card is the View action: no View button, click / Enter / Space open the detail, More and Take Action do not', async ({ page }) => {
  await openList(page, 'andi.wijaya');
  await expect(page.locator('.kbk').getByRole('link', { name: 'View' })).toHaveCount(0); await expect(page.locator('.kbk').getByRole('button', { name: 'View', exact: true })).toHaveCount(0);
  const card = page.locator('section[data-col="new"] .kbk, section[data-col="in_progress"] .kbk').first();
  const id = (await card.getAttribute('data-id'))!;
  expect(await card.evaluate((e) => getComputedStyle(e).cursor)).toBe('pointer');
  await card.getByRole('button', { name: 'More actions' }).click();                       // the More menu opens, the page stays on the list
  await expect(page.getByRole('menu')).toBeVisible(); expect(await page.evaluate(() => location.hash)).toBe('#/opportunities');
  await page.keyboard.press('Escape');
  await card.click({ position: { x: 12, y: 12 } });   // the card padding: the cover (title button ::after) takes the click
  await expect(page).toHaveURL(new RegExp('#/opportunities/' + id + '$'));
  for (const key of ['Enter', 'Space']) {
    await page.evaluate(() => { location.hash = '#/opportunities'; }); await expect(page.getByTestId('kanban')).toBeVisible();
    const c = page.locator(`.kbk[data-id="${id}"] .kbt-b`); await c.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');   // keyboard modality so :focus-visible applies
    await expect(c).toBeFocused();
    expect(await c.evaluate((e) => getComputedStyle(e, '::after').outlineStyle)).not.toBe('none');   // focus-visible ring on the card cover
    await page.keyboard.press(key); await expect(page).toHaveURL(new RegExp('#/opportunities/' + id + '$'));
  }
});

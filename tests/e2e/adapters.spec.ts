// M5 acceptance in a REAL browser with the real npm bundle (no CDN): ApexCharts 3.54.1, DataTables 2.1.8, jQuery 3.7.1.
//   - navigate between pages 50x: no leaked tables / charts / document+window listeners
//   - theme change recreates the charts
//   - sort / page are controlled; selection survives; export order comes from the applied order
//   - failure fallbacks and Retry
// Target: adapters-demo.html (a developer page, not part of the product). Evidence level: written in the sandbox, first run on the Mac.
import { expect, test, type Page } from '@playwright/test';
import { ROWS, sortRows } from '../../src/demo/adapters/demoData';

const URL = '/adapters-demo.html';
const ids = (key: 'name' | 'segment' | 'value', dir: 'asc' | 'desc', from = 0, n = 10) => sortRows(ROWS, key, dir).slice(from, from + n).map((x) => x.id);

async function open(page: Page, hash: string) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // Counts live listeners on document and window (the prototype added 29 once and never removed them).
  await page.addInitScript(() => {
    const live = new Map<string, number>();
    const key = (t: unknown, type: string) => (t === document ? 'document' : t === window ? 'window' : '') + ':' + type;
    const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
    const seen = new WeakMap<object, Set<string>>();
    EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, l: EventListenerOrEventListenerObject | null, o?: boolean | AddEventListenerOptions) {
      if ((this === document || this === window) && l) {
        const cap = typeof o === 'boolean' ? o : !!(o && o.capture); const k = key(this, type) + ':' + cap;
        const s = seen.get(l as object) ?? new Set<string>(); seen.set(l as object, s);
        if (!s.has(k)) { s.add(k); live.set(k, (live.get(k) ?? 0) + 1); }
      }
      return add.call(this, type, l as EventListener, o);
    } as unknown as typeof add;
    EventTarget.prototype.removeEventListener = function (this: EventTarget, type: string, l: EventListenerOrEventListenerObject | null, o?: boolean | EventListenerOptions) {
      if ((this === document || this === window) && l) {
        const cap = typeof o === 'boolean' ? o : !!(o && (o as EventListenerOptions).capture); const k = key(this, type) + ':' + cap;
        const s = seen.get(l as object);
        if (s && s.delete(k)) live.set(k, (live.get(k) ?? 1) - 1);
      }
      return rem.call(this, type, l as EventListener, o);
    } as unknown as typeof rem;
    (window as unknown as { __listeners: () => number }).__listeners = () => [...live.values()].reduce((a, b) => a + b, 0);
  });
  await page.goto(URL + hash);
  return errors;
}
const stats = (page: Page) => page.evaluate(() => (window as unknown as { __koraAdapterStats: { snapshot: Record<string, number> } }).__koraAdapterStats.snapshot);
const listeners = (page: Page) => page.evaluate(() => (window as unknown as { __listeners: () => number }).__listeners());
const shown = (page: Page) => page.$$eval('#demo-tbl tbody input[data-id]', (els) => els.map((e) => (e as HTMLInputElement).dataset.id));

test('50 round trips table → chart → blank → table leave no table, chart or listener behind', async ({ page }) => {
  const errors = await open(page, '#/table');
  const go = (name: string) => page.getByRole('link', { name, exact: true }).click();
  await expect(page.getByTestId('mode')).toHaveAttribute('data-mode', 'library');
  // warm-up cycle: lazy chunks, fonts and one-time listeners are allowed to appear here
  await go('Chart'); await expect(page.locator('.apexcharts-canvas')).toHaveCount(2); await go('Blank'); await go('Table');
  await go('Blank'); await expect(page.getByTestId('blank')).toBeVisible();
  const baseline = await listeners(page);
  for (let i = 0; i < 50; i++) {
    await go('Table'); await expect(page.locator('#demo-tbl')).toBeVisible();
    await go('Chart'); await expect(page.locator('.apexcharts-canvas')).toHaveCount(2);
    await go('Blank');
  }
  await expect(page.getByTestId('blank')).toBeVisible();
  const s = await stats(page);
  expect(s.tablesLive).toBe(0); expect(s.chartsLive).toBe(0);
  expect(s.tablesCreated).toBeGreaterThanOrEqual(51); expect(s.chartsCreated).toBeGreaterThanOrEqual(102);
  expect(await listeners(page)).toBe(baseline);
  expect(await page.locator('.apexcharts-canvas, .apexcharts-tooltip, .dt-container').count()).toBe(0);
  expect(errors).toEqual([]);
});

test('theme change recreates both real charts; data change updates them in place', async ({ page }) => {
  const errors = await open(page, '#/chart');
  await expect(page.locator('.apexcharts-canvas')).toHaveCount(2);
  const a = await stats(page);
  await page.getByTestId('chart-data').click();
  expect((await stats(page)).chartsCreated).toBe(a.chartsCreated);
  await page.getByTestId('mode-dark').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(async () => (await stats(page)).chartsCreated).toBe(a.chartsCreated + 2);
  const b = await stats(page);
  expect(b.chartsLive).toBe(2); expect(b.chartsDestroyed).toBe(a.chartsDestroyed + 2);
  await expect(page.locator('.apexcharts-canvas')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('chart failure shows the error state in both cards and Retry draws them again', async ({ page }) => {
  await open(page, '#/chart');
  await expect(page.locator('.apexcharts-canvas')).toHaveCount(2);
  await page.getByTestId('chart-fail').check();
  await page.getByTestId('chart-data').click();
  await expect(page.getByText('Chart unavailable')).toHaveCount(2);
  expect((await stats(page)).chartsLive).toBe(0);
  await page.getByRole('button', { name: /retry/i }).first().click();
  await expect(page.locator('.apexcharts-canvas')).toHaveCount(2);
});

test('table: sort and page are controlled, selection survives, export uses the applied order', async ({ page }) => {
  const errors = await open(page, '#/table');
  await expect(page.getByTestId('mode')).toHaveAttribute('data-mode', 'library');
  expect(await shown(page)).toEqual(ids('name', 'asc'));
  await page.locator('th[data-k="value"]').click();
  await expect(page.getByTestId('order-state')).toHaveText('value:asc');
  expect(await shown(page)).toEqual(ids('value', 'asc'));
  await page.locator('th[data-k="value"]').click();
  await expect(page.getByTestId('order-state')).toHaveText('value:desc');
  expect(await shown(page)).toEqual(ids('value', 'desc'));
  const first = (await shown(page))[0]!;
  await page.locator(`input[data-id="${first}"]`).check();
  await page.getByRole('button', { name: 'next' }).click();
  expect(await shown(page)).toEqual(ids('value', 'desc', 10));
  await page.locator('th[data-k="segment"]').click();
  await expect(page.getByTestId('order-state')).toHaveText('segment:asc');
  await expect(page.getByTestId('selected')).toHaveText('1 selected');
  await page.locator('th[data-k="value"]').click();
  await page.locator('th[data-k="value"]').click();
  await expect(page.getByTestId('order-state')).toHaveText('value:desc');
  await expect(page.locator(`input[data-id="${first}"]`)).toBeChecked();
  await page.getByTestId('export').click();
  await expect(page.getByTestId('export-out')).toHaveAttribute('data-source', 'library');
  await expect(page.getByTestId('export-out')).toHaveText(ids('value', 'desc', 0, 40).join(','));
  expect((await stats(page)).tablesLive).toBe(1);
  expect(errors).toEqual([]);
});

test('table: library failure falls back to a plain paged table and Retry restores it', async ({ page }) => {
  await open(page, '#/table');
  await expect(page.getByTestId('mode')).toHaveAttribute('data-mode', 'library');
  await page.getByTestId('force-fail').check();
  await expect(page.getByTestId('mode')).toHaveAttribute('data-mode', 'plain');
  expect(await shown(page)).toEqual(ids('name', 'asc'));
  expect((await stats(page)).tablesLive).toBe(0);
  await page.getByTestId('dt-retry').click();
  await expect(page.getByTestId('mode')).toHaveAttribute('data-mode', 'library');
  expect((await stats(page)).tablesLive).toBe(1);
});

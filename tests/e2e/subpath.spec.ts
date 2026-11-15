// M13.5 deploy check: the production build (dist/, built by the Playwright web server) served from a sub-path of a plain static host, as a bank would host it
// (no rewrite rules: the app uses hash routes). Sign in, open a deep link, reload it, and require that every request to the host succeeded.
import { showTable } from './helpers/oppView';
import { expect, test } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import type { AddressInfo } from 'node:net';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const PREFIX = '/apps/kora/';
let server: Server, base = '';

test.beforeAll(async () => {
  server = createServer((req, res) => {
    const url = decodeURIComponent((req.url ?? '/').split('?')[0]!);
    if (!url.startsWith(PREFIX)) { res.statusCode = 404; res.end('outside the sub-path'); return; }
    let f = normalize(join('dist', url.slice(PREFIX.length)));
    if (!f.startsWith('dist')) { res.statusCode = 403; res.end(); return; }
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { res.statusCode = 404; res.end('not found'); return; }
    res.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f));
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}${PREFIX}`;
});
test.afterAll(() => { server.close(); });

for (const [label, entry] of [['index.html', 'index.html'], ['directory URL', '']] as const) {
  test(`sub-path hosting (${label}): sign in, deep link, reload, no failed requests`, async ({ page }) => {
    const bad: string[] = [];
    page.on('pageerror', (e) => bad.push('pageerror: ' + String(e)));
    page.on('response', (r) => { if (r.url().startsWith(base) && r.status() >= 400) bad.push(`http ${r.status()}: ${r.url()}`); });
    page.on('requestfailed', (r) => { if (r.url().startsWith(base)) bad.push('requestfailed: ' + r.url()); });
    await page.goto(base + entry + '#/home');
    await page.locator('#u').fill('andi.wijaya'); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
    await expect(page.locator('.ph, .kpis .kpi').first()).toBeVisible({ timeout: 15000 });
    await page.evaluate(() => { location.hash = '#/rules/SRL-001'; });
    await expect(page.getByTestId('route')).toContainText('route=rules');
    await page.locator('.ph').first().waitFor({ timeout: 10000 });
    await page.reload();
    await expect(page.getByTestId('route')).toContainText('route=rules', { timeout: 15000 });
    await expect(page.locator('.ph').first()).toBeVisible({ timeout: 15000 });
    expect(page.url()).toBe(base + entry + '#/rules/SRL-001');
    await page.evaluate(() => { location.hash = '#/opportunities'; });   // first table page: loads the DataTables chunk from the sub-path
    await showTable(page);
    expect(bad).toEqual([]);
  });
}

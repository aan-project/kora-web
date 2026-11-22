// M6 acceptance (e2e): sign in as each of the four roles that have a Home and check the Home against the golden captured from the frozen prototype:
// greeting, the four KPI labels and numbers (English, default data), the chart containers, and that no prototype storage key is written.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const CASES: [file: string, user: string, name: string, charts: string[]][] = [
  ['home-rm', 'andi.wijaya', 'Andi Wijaya', ['dist', 'trend', 'hm-prio']],   // HM-04: the chart of the hero of the RM
  ['home-sup', 'yohanes.setiawan', 'Yohanes Setiawan', ['h-status', 'an-rm', 'hm-prio']],
  ['home-adm', 'fikri.ramadhan', 'Fikri Ramadhan', ['hm-prio']],   // HM-04 (2026-11-23): the hero of every role has the chart
];
const kpisOf = (html: string): string[][] => {
  const block = html.slice(html.indexOf('class="kpis'), html.indexOf('class="kpis') + 4000);
  return [...block.matchAll(/<span class="l">(.*?)<\/span><span class="n">(.*?)<\/span>/g)].slice(0, 4).map((m) => [m[1]!, m[2]!]);
};

for (const [file, user, name, charts] of CASES) {
  test(`Home as ${user}: greeting, KPIs equal the golden, chart containers`, async ({ page }) => {
    const golden = JSON.parse(readFileSync(`baseline/golden/${file}.json`, 'utf8')).cases.find((c: { name: string; lang: string }) => c.name === 'base' && c.lang === 'en').html as string;
    await page.goto('/#/home');
    await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
    await expect(page.locator('h1')).toContainText(`, ${name}`, { timeout: 15000 }); // 600 ms request + veil + 600 ms Home load
    await expect(page.locator('.kpis .kpi')).toHaveCount(4);
    const seen = await page.$$eval('.kpis .kpi', (els) => els.map((e) => [e.querySelector('.l')?.textContent ?? '', e.querySelector('.n')?.textContent ?? '']));
    // the Admin Home reads the source systems from Data & Integration since 2.29 (rule HM-03): 5 / 5 connected instead of the prototype's placeholder 0 / 6
    const want = kpisOf(golden).map(([l, n]) => (file === 'home-adm' && n === '0 / 6' ? [l, '5 / 5'] : file === 'home-adm' && l === 'Roles configured' ? [l, '3'] : file === 'home-adm' && l === 'Users' ? [l, '6'] : [l, n]));   // Marketing and its user were removed (2026-11-20): 3 roles, 6 people
    expect(seen).toEqual(want);
    for (const id of charts) await expect(page.locator(`[data-chart="${id}"]`)).toHaveCount(1);
    expect(await page.locator('[data-chart]').count()).toBe(charts.length);
    expect(await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => !k.startsWith('kora.react.')))).toEqual([]);
  });
}

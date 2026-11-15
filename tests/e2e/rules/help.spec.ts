// Rule guards (browser): the Help Center and the problem reports (ids HC-*, IR-*: docs/design-system/rules-register.md). A failing test here means a rule is broken: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
async function start(page: Page, role: string, hash: string, vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
  }, [role, NAME[role]!]);
  await page.goto('/' + hash);
  await page.locator('aside.sb, .bn').first().waitFor({ timeout: 20000 });
}

test('[HC-01] the RM opens Help Center from the menu, searches, and reads an article', async ({ page }) => {
  await start(page, 'rm', '#/home');
  await expect(page.locator('aside.sb').getByRole('link', { name: 'Help Center' })).toHaveCount(0);   // NV-13: Help Center is in the menu of the user
  await page.getByTestId('user').click(); await page.getByRole('menuitem', { name: 'Help Center' }).click();
  await expect(page).toHaveURL(/#\/help$/);
  const q = page.getByRole('searchbox', { name: 'Search the help articles' });
  await q.fill('opportunity');
  await page.getByRole('link', { name: /Opportunities: what they are/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Opportunities: what they are/ })).toBeVisible();
  await expect(page.getByText('Checked for version')).toBeVisible();
});

for (const hash of ['#/help', '#/help/rm-start', '#/help/topic-trouble', '#/help/report']) {
  test(`[HC-02] ${hash} does not scroll sideways on a phone`, async ({ page }) => {
    await start(page, 'rm', hash, { width: 390, height: 844 });
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('[IR-09] a report sent by the RM shows only its number, and the Administrator finds it in Problem reports; the RM cannot open that page [IR-10]', async ({ page, context }) => {
  await start(page, 'rm', '#/help/report');
  await page.getByLabel('What happened').fill('Tombol Simpan tidak muncul');
  await page.getByRole('button', { name: 'Send report' }).click();
  const sent = page.getByText(/Your report number is RPT-\d{4}/);
  await expect(sent).toBeVisible();
  const id = (await sent.textContent())!.match(/RPT-\d{4}/)![0];
  await page.goto('/#/issues');
  await expect(page.getByText(id)).toHaveCount(0);   // the RM is refused the page: no list of reports
  const adm = await context.newPage();
  await start(adm, 'adm', '#/issues');
  await expect(adm.getByRole('heading', { level: 1, name: 'Problem reports' })).toBeVisible();
  await expect(adm.getByText(id)).toBeVisible();
});

test('[IR-03] a report with an account number is refused', async ({ page }) => {
  await start(page, 'rm', '#/help/report');
  await page.getByLabel('What happened').fill('rekening 1234 5678 90 salah');
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('This text seems to contain an account or phone number.')).toBeVisible();
  await expect(page.getByText(/Your report number is/)).toHaveCount(0);
});

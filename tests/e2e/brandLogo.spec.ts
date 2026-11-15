// Uploaded logos show in the sidebar, on the login screen and as the favicon; the dark logo is used in the dark theme; they survive a reload; Reset puts the default back.
import { expect, test, type Page } from '@playwright/test';
import { openUserMenu } from './helpers/shell';

// two different valid 1x1 PNGs (light = red pixel, dark = blue pixel, favicon = green pixel)
const PNG = (b64: string) => ({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
const RED = PNG('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==');
const BLUE = PNG('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==');
const GREEN = PNG('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg==');

async function adminAt(page: Page, hash: string) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'fikri.ramadhan@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    }
  });
  await page.goto('/' + hash);
  await expect(page.getByTestId('route')).toBeVisible();
}
async function upload(page: Page, rowIndex: number, file: ReturnType<typeof PNG>) {
  await page.locator('.lrow').nth(rowIndex).getByRole('button').click();
  await page.locator('#lg-file').setInputFiles(file);
  await expect(page.getByRole('button', { name: 'Apply to draft' })).toBeEnabled({ timeout: 10000 });
  await page.getByRole('button', { name: 'Apply to draft' }).click();
  await expect(page.locator('aside.drawer')).toHaveCount(0);
}
const src = (page: Page, sel: string) => page.locator(sel).first().getAttribute('src');

test('upload light, dark and favicon -> save -> sidebar, login, favicon, dark theme, reload, reset', async ({ page }) => {
  test.setTimeout(180_000);
  await adminAt(page, '#/branding');
  expect(await src(page, '.brandrow .bl img.logo')).toContain('data:image/svg+xml'); await expect(page.locator('.brandrow .mono')).toHaveCount(0);   // default: the Kora logo (BR-09)
  await upload(page, 0, RED); await upload(page, 1, BLUE); await upload(page, 2, GREEN);
  await page.getByRole('button', { name: 'Save branding' }).click();
  await expect(page.locator('.toast')).toContainText('Branding saved');

  // sidebar: the full light logo, no monogram and no name; stored under kora.react.brand
  await expect(page.locator('.brandrow.full .bl img.logo.full')).toBeVisible();
  expect(await src(page, '.brandrow .bl img.logo')).toContain('data:image/png');
  await expect(page.locator('.brandrow .nm')).toHaveCount(0); await expect(page.locator('.brandrow .mono')).toHaveCount(0);
  const light = await src(page, '.brandrow .bl img.logo');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('kora.react.brand')!));
  expect(stored.logoLight).toBe(light); expect(stored.logoDark).not.toBe(stored.logoLight); expect(stored.favicon).toContain('data:image/png');
  // favicon
  expect(await page.evaluate(() => (document.getElementById('favl') as HTMLLinkElement).href)).toBe(stored.favicon);
  // dark theme -> the dark logo
  await page.getByTestId('theme').click();
  await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark');
  await expect.poll(() => src(page, '.brandrow .bl img.logo')).toBe(stored.logoDark);
  await page.getByTestId('theme').click();
  await expect.poll(() => src(page, '.brandrow .bl img.logo')).toBe(stored.logoLight);
  // collapsed sidebar shows the favicon mark
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByTestId('sb-edge').click(); await page.mouse.move(900, 500);
  await expect(page.locator('.brandrow .bm img.logo.mark')).toHaveAttribute('src', stored.favicon);

  // reload keeps it
  await page.reload(); await expect(page.getByTestId('route')).toBeVisible();
  await expect.poll(() => src(page, '.brandrow .bl img.logo')).toBe(stored.logoLight);

  // login screen after sign out: the logo on the brand surface (dark logo), no repeated name
  await page.setViewportSize({ width: 1440, height: 900 });
  await openUserMenu(page); await page.getByTestId('logout').click();
  await expect(page.getByTestId('login-title')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.lga-logo img.logo.ob')).toHaveAttribute('src', stored.logoDark);
  expect(((await page.locator('.lga-logo').textContent()) ?? '').trim()).toBe('');

});

test('Reset to default puts the Kora logo back and clears the stored brand', async ({ page }) => {
  test.setTimeout(120_000);
  await adminAt(page, '#/branding');
  await upload(page, 0, RED);
  await page.getByRole('button', { name: 'Save branding' }).click();
  await expect(page.locator('.brandrow .bl img.logo')).toBeVisible();   // .bl is the expanded logo, .bm the collapsed mark
  await page.getByRole('button', { name: 'Reset to default' }).click();
  await expect.poll(async () => await src(page, '.brandrow .bl img.logo')).toContain('data:image/svg+xml');   // the uploaded PNG is gone, the Kora logo shows
  await expect(page.locator('.brandrow .mono')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('kora.react.brand'))).toBeNull();
  await page.reload(); await expect(page.getByTestId('route')).toBeVisible();
  expect(await src(page, '.brandrow .bl img.logo')).toContain('data:image/svg+xml');
});

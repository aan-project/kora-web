// Tooltip (DS 1.63) on the Design page: opens on hover and keyboard focus, left-aligned, never clipped at the viewport edge (flip / clamp), the link inside stays reachable, Escape closes, tap on touch.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'fikri.ramadhan@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    }
  });
  await page.goto('/#/design/all');
  await expect(page.locator('#ds-tooltip')).toBeAttached({ timeout: 15000 });
  await page.locator('#ds-tooltip').scrollIntoViewIfNeeded();
}
const triggers = (page: Page) => page.locator('#ds-tooltip table .tt-trigger');
const openBubble = (page: Page) => page.locator('#ds-tooltip table [role="tooltip"][data-open]');   // the always-open previews below the table are not counted
const inView = async (page: Page, vp: { width: number; height: number }, bubble = openBubble(page)) => {
  const b = (await bubble.first().boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(-0.5); expect(b.y).toBeGreaterThanOrEqual(-0.5); expect(b.x + b.width).toBeLessThanOrEqual(vp.width + 0.5); expect(b.y + b.height).toBeLessThanOrEqual(vp.height + 0.5);
};

test('hover opens it, text is left-aligned, the bubble is dark, Escape closes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  const t = triggers(page).first(); await t.scrollIntoViewIfNeeded(); await t.hover();
  await expect(openBubble(page)).toHaveCount(1);
  const css = await openBubble(page).evaluate((e) => { const c = getComputedStyle(e); return { align: c.textAlign, bg: c.backgroundColor, fg: c.color, shadow: c.boxShadow, radius: c.borderRadius, w: e.getBoundingClientRect().width }; });
  expect(css.align).toBe('left'); expect(css.shadow).toBe('none'); expect(css.radius).toBe('8px'); expect(css.w).toBeLessThanOrEqual(280);
  expect(css.fg).toBe('rgb(255, 255, 255)'); expect(css.bg).not.toBe(css.fg);
  await page.keyboard.press('Escape'); await expect(openBubble(page)).toHaveCount(0);
});

for (const vp of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`every variant x placement stays inside the viewport (flip and clamp): ${vp.width}x${vp.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(vp);
    await open(page);
    const n = await triggers(page).count(); expect(n).toBe(12);
    for (let i = 0; i < n; i++) {
      const t = triggers(page).nth(i); await t.scrollIntoViewIfNeeded(); await t.focus();
      await expect(openBubble(page)).toHaveCount(1); await inView(page, vp);
      await page.keyboard.press('Escape'); await expect(openBubble(page)).toHaveCount(0);
    }
  });
}

test('flips to the opposite side next to the viewport edge', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  const top = triggers(page).first();                                                   // text / top
  await top.evaluate((e) => { const y = e.getBoundingClientRect().top; window.scrollBy(0, y - 10); });   // 10px below the top edge: no room above
  await top.focus(); await expect(openBubble(page)).toHaveCount(1);
  await expect(openBubble(page)).toHaveClass(/tt-bottom/); await inView(page, { width: 1280, height: 720 });
  await page.keyboard.press('Escape');
  const bottom = triggers(page).nth(1);                                                 // text / bottom
  await bottom.evaluate((e) => { const y = e.getBoundingClientRect().bottom; window.scrollBy(0, y - (window.innerHeight - 10)); });
  await bottom.focus(); await expect(openBubble(page)).toHaveCount(1);
  await expect(openBubble(page)).toHaveClass(/tt-top/); await inView(page, { width: 1280, height: 720 });
});

test('keyboard: Tab opens it, Tab again moves on and closes it, Escape closes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  await page.locator('#ds-tooltip').evaluate((e) => { e.setAttribute('tabindex', '-1'); (e as HTMLElement).focus(); });
  await page.keyboard.press('Tab');
  await expect(triggers(page).first()).toBeFocused(); await expect(openBubble(page)).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(triggers(page).nth(1)).toBeFocused(); await expect(openBubble(page)).toHaveCount(1);       // one at a time
  await page.keyboard.press('Escape'); await expect(openBubble(page)).toHaveCount(0);
});

test('the link in an action tooltip can be reached with the pointer and with Tab, and has the open_in_new icon', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  const actionRowTrigger = page.locator('#ds-tooltip table tbody tr').nth(2).locator('.tt-trigger').nth(1);   // action / bottom
  await actionRowTrigger.scrollIntoViewIfNeeded(); await actionRowTrigger.hover();
  const link = openBubble(page).locator('a.tt-link');
  await expect(link).toBeVisible(); await expect(link).toHaveAttribute('target', '_blank'); await expect(link).toHaveAttribute('rel', /noopener/);
  await expect(link.locator('.ic')).toHaveText('open_in_new');
  await link.hover(); await page.waitForTimeout(400); await expect(openBubble(page)).toHaveCount(1);      // moving onto the bubble keeps it open
  await page.mouse.move(5, 5); await expect(openBubble(page)).toHaveCount(0);
  await actionRowTrigger.focus(); await page.keyboard.press('Tab'); await expect(openBubble(page).locator('a.tt-link')).toBeFocused();
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('a tap opens the tooltip and a tap outside closes it', async ({ page }) => {
    await open(page);
    const t = triggers(page).nth(2); await t.scrollIntoViewIfNeeded(); await t.tap();
    await expect(openBubble(page)).toHaveCount(1); await inView(page, { width: 390, height: 844 });
    await page.locator('#ds-tooltip h2').tap(); await expect(openBubble(page)).toHaveCount(0);
    await t.tap(); await expect(openBubble(page)).toHaveCount(1); await t.tap(); await expect(openBubble(page)).toHaveCount(0);   // second tap on the trigger closes
  });
});

// DS 1.64: the existing tooltips (InfoTooltip, jump rail) are the same component, on real pages.
async function openAs(page: Page, role: string, name: string, hash: string) {
  await page.addInitScript(([r, n]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
  }, [role, name]);
  await page.goto('/' + hash);
  await expect(page.getByTestId('route')).toBeVisible();
}
const anyOpen = (page: Page) => page.locator('[role="tooltip"][data-open]');

test('a card-header InfoTooltip (Reports) opens the dark Tooltip on hover and keyboard focus, inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openAs(page, 'rm', 'Andi Wijaya', '#/reports');
  const t = page.locator('.card .ch .tt-trigger').first();
  await expect(t).toBeVisible({ timeout: 15000 });
  await t.hover(); await expect(anyOpen(page)).toHaveCount(1);
  expect(await anyOpen(page).evaluate((e) => getComputedStyle(e).textAlign)).toBe('left'); await inView(page, { width: 1280, height: 720 }, anyOpen(page));
  await page.mouse.move(5, 5); await expect(anyOpen(page)).toHaveCount(0);
  await t.focus(); await expect(anyOpen(page)).toHaveCount(1); await page.keyboard.press('Escape'); await expect(anyOpen(page)).toHaveCount(0);
  await expect(page.locator('.hint')).toHaveCount(0);
});

test('the jump rail shows the group name in a Tooltip to the right of the number (Data & Integration page)', async ({ page }) => {   // the Users page left the jump rail in 2.32 (TB-17) and Analytics in 2.176 (AN-01); Data & Integration keeps it
  await page.setViewportSize({ width: 1280, height: 720 });
  await openAs(page, 'adm', 'Fikri Ramadhan', '#/integration');
  const jb = page.locator('.anv-nav .anv-list .anv-b').first();
  await expect(jb).toBeVisible({ timeout: 15000 });
  const name = ((await jb.getAttribute('aria-label')) ?? '').replace(/^\d+\.\s*/, '');
  await jb.hover(); await expect(anyOpen(page)).toHaveCount(1);
  await expect(anyOpen(page)).toHaveClass(/tt-right/); await expect(anyOpen(page)).toContainText(name);
  const tb = (await anyOpen(page).boundingBox())!, jbb = (await jb.boundingBox())!;
  expect(tb.x).toBeGreaterThanOrEqual(jbb.x + jbb.width);                                // to the right of the button
  await page.keyboard.press('Escape'); await expect(anyOpen(page)).toHaveCount(0);
  await jb.click();                                                                      // the button still works (scrolls to its group)
});

test('the context tools of the rule editor show their name in a Tooltip', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openAs(page, 'adm', 'Fikri Ramadhan', '#/rules/SRL-001/edit');
  const tool = page.locator('.anv-tools .anv-b').first();
  await expect(tool).toBeVisible({ timeout: 15000 });
  const name = (await tool.getAttribute('aria-label')) ?? '';
  await tool.hover(); await expect(anyOpen(page)).toHaveCount(1); await expect(anyOpen(page)).toContainText(name);
  await expect(page.locator('.anv-b[data-tip]')).toHaveCount(0);
});

test('on a phone the jump rail shows its labels itself and the Tooltip stays hidden', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAs(page, 'adm', 'Fikri Ramadhan', '#/integration');
  const jb = page.locator('.anv-nav .anv-list .anv-b').first(); await expect(jb).toBeVisible({ timeout: 15000 });
  await expect(jb.locator('.anv-t')).toBeVisible();
  await jb.focus(); expect(await page.locator('.anv-nav [role="tooltip"]').first().evaluate((e) => getComputedStyle(e).display)).toBe('none');
});

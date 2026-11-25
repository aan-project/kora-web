// DS 1.58 shell: the sidebar is exactly one screen high for every role (the menu list scrolls by itself when it has to), and the user menu / footer actions work.
import { expect, test, type Page } from '@playwright/test';
import { openUserMenu, switchRole } from './helpers/shell';

const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
const ROLES = Object.keys(NAME);

async function start(page: Page, role: string, hash = '#/home') {
  await page.addInitScript(([r, n]) => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify(r));
    }
  }, [role, NAME[role]!]);
  await page.goto('/' + hash);
  await expect(page.getByTestId('route')).toBeVisible();
}

for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
  for (const role of ROLES) {
    test(`sidebar is one screen high, no topbar: ${role} ${vp.width}x${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await start(page, role);
      await expect(page.locator('header.hd')).toHaveCount(0);
      // open every collapsible group (admin has the longest menu)
      for (const b of await page.locator('.nav button.nvt').all()) if ((await b.getAttribute('aria-expanded')) === 'false') await b.click();
      const m = await page.evaluate(() => {
        const sb = document.querySelector('.sb') as HTMLElement, nav = document.querySelector('.sb .nav') as HTMLElement, foot = document.querySelector('.sb .foot') as HTMLElement;
        const r = sb.getBoundingClientRect(), f = foot.getBoundingClientRect(), main = document.querySelector('main.ct')!.getBoundingClientRect();
        return { h: r.height, top: r.top, vh: innerHeight, sbScroll: sb.scrollHeight - sb.clientHeight, navOverflow: getComputedStyle(nav).overflowY, navScroll: nav.scrollHeight - nav.clientHeight, footBottom: f.bottom, mainTop: main.top, w: r.width };
      });
      expect(m.h).toBe(m.vh); expect(m.top).toBe(0); expect(m.sbScroll).toBeLessThanOrEqual(0);   // the sidebar itself never scrolls or overflows
      expect(m.navOverflow).toBe('auto');                                                           // only the menu list may scroll
      expect(m.footBottom).toBeLessThanOrEqual(m.vh); expect(m.mainTop).toBe(0);                    // the footer is visible; content starts at the top of the page
      await page.evaluate(() => window.scrollTo(0, 400));
      expect((await page.locator('.sb').boundingBox())!.y).toBe(0);                                  // sticky: still at the top after the page scrolls
      expect(m.w).toBeGreaterThan(60);
    });
  }
}

test('expanded sidebar is 232px wide and collapsing makes it 68px; the edge button keeps the state', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page, 'rm');
  const edge = page.getByTestId('sb-edge');
  await expect(edge).toHaveAttribute('aria-expanded', 'true');
  expect((await page.locator('.sb').boundingBox())!.width).toBe(232);
  await edge.click();
  await expect(edge).toHaveAttribute('aria-expanded', 'false');
  await page.mouse.move(800, 500);   // a collapsed sidebar expands again while the pointer is over it (expand-on-hover): move away
  await expect.poll(async () => (await page.locator('.sb').boundingBox())!.width).toBe(68);
  await page.getByTestId('sb-edge').click({ force: true });
  await expect.poll(async () => (await page.locator('.sb').boundingBox())!.width).toBe(232);
});

test('every role can switch to every role from the user menu', async ({ page }) => {
  test.setTimeout(180_000);
  await start(page, 'rm');
  for (const k of ['sup', 'adm', 'rm']) {
    await switchRole(page, k);
    await openUserMenu(page);
    await expect(page.getByTestId('role-' + k)).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('.upop')).toHaveCount(0);
    expect(JSON.parse((await page.evaluate(() => sessionStorage.getItem('kora.react.role')))!)).toBe(k);
  }
});

test('theme, language, the stats header and My preferences work from the sidebar footer and the user menu', async ({ page }) => {
  await start(page, 'rm');
  const theme0 = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  await page.getByTestId('theme').click();
  await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).not.toBe(theme0);
  await page.locator('.lgt button[lang="id"]').click();
  await expect(page.locator('.lgt button[lang="id"]')).toHaveAttribute('aria-pressed', 'true');
  await openUserMenu(page);
  await expect(page.locator('.upop .pfs')).toHaveCount(3);                       // the three role stats under the account name
  await expect(page.getByTestId('profile-open')).toHaveCount(1);                  // AV-06 (owner 2026-11-26): My profile is a menu item above My preferences; the header stays static
  await expect(page.locator('.upop div.uhb .uh')).toHaveCount(1); await expect(page.locator('.upop div.uhb .pfst')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await openUserMenu(page);
  await page.getByTestId('prefs-open').click();
  await expect(page.getByRole('dialog')).toBeVisible(); await page.keyboard.press('Escape');
  await openUserMenu(page);
  await page.getByTestId('mylog').click();
  await expect(page.getByTestId('route')).toContainText('route=mylog');
});

for (const role of ['rm', 'sup', 'adm']) {
  test(`the user menu header is static: no Profile button/link, no drawer on click, Enter or Space: ${role}`, async ({ page }) => {
    await start(page, role);
    await openUserMenu(page);
    const head = page.getByTestId('user-head');
    await expect(head).toContainText(NAME[role]!); await expect(head.locator('.pfs')).toHaveCount(3);
    const um = page.locator('.upop');   // the rule is about the user menu: the name triggers of the page (UN-01, "Show profile of ...") are not part of it
    await expect(page.getByTestId('user-profile')).toHaveCount(0); await expect(um.getByRole('button', { name: 'Profile' })).toHaveCount(0); await expect(um.getByRole('link', { name: 'Profile' })).toHaveCount(0);
    await expect(head.locator('button, a, [role="button"], [tabindex], .ic')).toHaveCount(0);
    expect(await head.evaluate((e) => getComputedStyle(e).cursor)).not.toBe('pointer');
    await head.click(); await head.locator('.pfs').first().click();
    await page.keyboard.press('Enter'); await page.keyboard.press('Space');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.keyboard.press('Escape'); await expect(page.locator('.upop')).toHaveCount(0); await expect(page.getByRole('dialog')).toHaveCount(0);
  });
}

for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`user menu sizes: action buttons not smaller than a role option, compact stats, everything reachable: ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await start(page, 'rm');
    if (vp.width <= 640) await page.locator('nav.bn').getByRole('button', { name: 'More' }).click();
    await openUserMenu(page);
    const m = await page.evaluate(() => {
      const h = (e: Element) => e.getBoundingClientRect().height;
      const pop = document.querySelector('.upop') as HTMLElement, ropt = document.querySelector('.upop .ropt') as HTMLElement;
      return {
        ropt: h(ropt), btns: Array.from(document.querySelectorAll('.upop > button.btn')).map(h), pfst: h(document.querySelector('.upop .pfst')!),
        padL: getComputedStyle(document.querySelector('.upop > button.btn')!).paddingLeft, roptPad: getComputedStyle(ropt).paddingLeft,
        overflowY: getComputedStyle(pop).overflowY, over: pop.scrollHeight - pop.clientHeight, popTop: pop.getBoundingClientRect().top, popBottom: pop.getBoundingClientRect().bottom,
      };
    });
    expect(m.btns).toHaveLength(4);                                                    // My profile (AV-06), My preferences, Activity history, Sign out
    for (const b of m.btns) expect(b).toBeGreaterThanOrEqual(36);                     // v1.65: no min-height any more (owner), so a button is its own s-md height (36px) and never squeezed (it was 20px at 720)
    expect(m.padL).toBe(m.roptPad);                                                    // same left padding as .ropt
    expect(m.pfst).toBeLessThanOrEqual(68.5);                                          // before: 93.4px (drawer); compact was about 60-65% (<= 65.4px); grid 4px (owner 2026-10-23): padding 8, lines 16 / 16 / 16 give 68px
    expect(m.overflowY).toBe('auto'); expect(m.popTop).toBeGreaterThanOrEqual(0); expect(m.popBottom).toBeLessThanOrEqual(vp.height);
    // the role switcher is complete: scroll the last option and Sign out into view inside the menu
    const last = page.getByTestId('role-adm'); await last.scrollIntoViewIfNeeded();
    const r = (await last.boundingBox())!, pb = (await page.locator('.upop').boundingBox())!;
    expect(r.y).toBeGreaterThanOrEqual(pb.y - 1); expect(r.y + r.height).toBeLessThanOrEqual(pb.y + pb.height + 1);
    // v1.73 (rule AV-06): the options have a uniform minimum height (one option may still wrap to more lines with a wider font); the old check compared the last option with the FIRST one, whose height depends on how its text wraps (it failed when the web font was not loaded yet)
    const minH = await page.getByTestId('role-adm').evaluate((e) => parseFloat(getComputedStyle(e).minHeight)); expect(r.height).toBeGreaterThanOrEqual(minH - 0.5); expect(m.ropt).toBeGreaterThanOrEqual(minH - 0.5);
    await page.getByTestId('logout').scrollIntoViewIfNeeded();
    const lo = (await page.getByTestId('logout').boundingBox())!; expect(lo.y + lo.height).toBeLessThanOrEqual(pb.y + pb.height + 1);
  });
}

test('the stats in the user menu are compact with an 8px radius (token), and the menu order is stats, profile, prefs, history, sign out, role switcher', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page, 'rm');
  await openUserMenu(page);
  const st = await page.locator('.upop .pfs').first().evaluate((e) => ({ h: e.getBoundingClientRect().height, r: getComputedStyle(e).borderTopLeftRadius }));
  expect(st.h).toBeLessThan(80); expect(st.r).toBe('8px');
  const ids = await page.locator('.upop > *').evaluateAll((els) => els.map((e) => e.tagName === 'HR' ? 'hr' : e.classList.contains('uhb') ? 'head' : e.getAttribute('data-testid') ?? e.className));
  expect(ids.slice(0, 9)).toEqual(['head', 'profile-open', 'prefs-open', 'mylog', 'hr', 'user-help', 'hr', 'logout', 'hr']);   // NV-13
});

test('the user menu opens next to the sidebar and stays inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await start(page, 'adm');
  await openUserMenu(page);
  const pop = (await page.locator('.upop').boundingBox())!, sb = (await page.locator('.sb').boundingBox())!;
  expect(pop.x).toBeGreaterThanOrEqual(sb.x + sb.width); expect(pop.y).toBeGreaterThanOrEqual(0); expect(pop.y + pop.height).toBeLessThanOrEqual(720);
});

test('mobile: the footer and the user menu are reachable in the off-canvas sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await start(page, 'rm');
  await page.locator('nav.bn').getByRole('button', { name: 'More' }).click();
  await expect(page.locator('.shell.mnav')).toHaveCount(1);
  await expect(page.getByTestId('theme')).toBeVisible(); await expect(page.getByTestId('user')).toBeVisible();
  await openUserMenu(page);
  const pop = (await page.locator('.upop').boundingBox())!;
  expect(pop.x).toBeGreaterThanOrEqual(0); expect(pop.x + pop.width).toBeLessThanOrEqual(390); expect(pop.y).toBeGreaterThanOrEqual(0);
  await page.getByTestId('role-sup').click();
  await expect(page.locator('.upop')).toHaveCount(0);
});

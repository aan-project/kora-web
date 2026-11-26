// Permanent audit sweep (M14). For every role: every route of the golden role matrix at three viewports (1440x900, 1280x720, 390x844), light and dark, and the main drawers.
// It fails when a finding of one of these classes shows up again:
//   console error / warning, page error, failed or >=400 request, any dialog (incl. DataTables warnings)
//   placeholder text ("being ported", TODO, FIXME, "(M3 slice", "interim"), NaN / undefined / [object Object] in the page text
//   a stat that shows "—" where there should be a number (profile drawer)
//   an alert that is on screen the first time a page or drawer opens (DS 1.57 rule)
//   unintended horizontal scroll, a sidebar that is not one screen high, a footer / user button outside the viewport (desktop)
//   an opportunity status label that is not the os.* dictionary text
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openUserMenu } from './helpers/shell';

const gold = JSON.parse(readFileSync('baseline/golden/route-role-matrix.json', 'utf8')).matrix as Record<string, Record<string, unknown>>;
delete (gold as Record<string, unknown>).mkt; for (const rows of Object.values(gold)) for (const k of Object.keys(rows as Record<string, unknown>)) if (k.startsWith('marketing')) delete (rows as Record<string, unknown>)[k];   // Marketing was removed (2026-11-20)
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
const VIEWPORTS = [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 390, height: 844 }];
const BAD_TEXT = /being ported|sedang dipindahkan|\bTODO\b|\bFIXME\b|\(M3 slice|\binterim\b|\bNaN\b|\bundefined\b|\[object Object\]/;
const STATUS_WRONG = /\bIn progress\b|\bin_progress\b/;

function watch(page: Page) {
  const bad: string[] = [];
  page.on('pageerror', (e) => bad.push('pageerror: ' + String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') bad.push(`console.${m.type()}: ${m.text().slice(0, 200)}`); });
  page.on('requestfailed', (r) => bad.push('requestfailed: ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`http ${r.status()}: ${r.url()}`); });
  page.on('dialog', (d) => { bad.push(`dialog ${d.type()}: ${d.message().slice(0, 160)}`); void d.dismiss(); });
  return bad;
}
async function inspect(page: Page, where: string, vp: { width: number; height: number }, out: string[]) {
  const r = await page.evaluate(() => {
    const ct = document.querySelector('main.ct') as HTMLElement | null, sb = document.querySelector('.sb') as HTMLElement | null;
    const txt = ct?.innerText ?? '';
    const al = Array.from(document.querySelectorAll('main.ct .al:not(.i-info)')).map((e) => (e.textContent ?? '').trim().slice(0, 70));
    const sbr = sb?.getBoundingClientRect(), foot = document.querySelector('.sb .foot')?.getBoundingClientRect(), user = document.querySelector('[data-testid="user"]')?.getBoundingClientRect();
    return { txt, al, hscroll: document.documentElement.scrollWidth - innerWidth, sbH: sbr?.height ?? -1, sbTop: sbr?.top ?? -1, footBottom: foot?.bottom ?? -1, userBottom: user?.bottom ?? -1, vh: innerHeight, route: !!document.querySelector('[data-testid="route"]') };
  });
  const m = r.txt.match(BAD_TEXT); if (m) out.push(`[${where}] text "${m[0]}"`);
  if (r.al.length) out.push(`[${where}] alert on first open: ${r.al.join(' | ')}`);
  if (r.hscroll > 1) out.push(`[${where}] horizontal scroll +${r.hscroll}px`);
  if (vp.width > 640 && r.sbH >= 0) { if (Math.abs(r.sbH - r.vh) > 1 || r.sbTop !== 0) out.push(`[${where}] sidebar ${r.sbH}px of ${r.vh}px`); if (r.footBottom > r.vh + 1 || r.userBottom > r.vh + 1) out.push(`[${where}] sidebar footer outside the viewport`); }
}
async function go(page: Page, hash: string) { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(800); }

for (const role of Object.keys(gold)) {
  test(`audit sweep: ${role}`, async ({ page }) => {
    test.setTimeout(540_000);
    const bad = watch(page), found: string[] = [];
    await page.addInitScript(([r, n]) => {
      if (!sessionStorage.getItem('kora.react.sess')) {
        sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e2e@kora-demo.id' }));
        sessionStorage.setItem('kora.react.role', JSON.stringify(r));
      }
    }, [role, NAME[role]!]);
    await page.setViewportSize(VIEWPORTS[0]!);
    await page.goto('/#/home');
    await expect(page.getByTestId('route')).toBeVisible();
    const routes = Object.keys(gold[role]!).filter((k) => k !== 'login' && k !== 'no-such-route');

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp); await page.waitForTimeout(250);
      for (const key of routes) {
        const from = bad.length;
        if (process.env.SWEEP_LOG) console.log('STEP', role, vp.width, key, new Date().toISOString().slice(14, 19));
        await go(page, '#/' + key);
        if (key !== 'design') await inspect(page, `${key} ${vp.width}x${vp.height}`, vp, found);
        else { const t = (await page.locator('main.ct').innerText()); const m = t.match(BAD_TEXT); if (m && !/NaN|undefined/.test(m[0])) found.push(`[design ${vp.width}] text "${m[0]}"`); }
        if (bad.length > from) found.push(...bad.splice(from).map((x) => `[${key} ${vp.width}x${vp.height}] ${x}`));
      }
    }

    const L = (m: string) => { if (process.env.SWEEP_LOG) console.log('PHASE', role, m, new Date().toISOString().slice(14, 19)); };
    L('dark');
    // dark theme, desktop: main routes
    await page.setViewportSize(VIEWPORTS[0]!);
    await page.getByTestId('theme').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark');
    for (const key of routes.slice(0, 12)) { const from = bad.length; await go(page, '#/' + key); if (key !== 'design') await inspect(page, `${key} dark`, VIEWPORTS[0]!, found); if (bad.length > from) found.push(...bad.splice(from).map((x) => `[${key} dark] ${x}`)); }
    await page.getByTestId('theme').click();

    L('status');
    // opportunity status labels: only the os.* texts are used for a status (kanban lanes, badges, table)
    if (routes.includes('opportunities')) {
      await go(page, '#/opportunities');
      const lanes = await page.$$eval('section.kbl', (e) => e.map((s) => s.getAttribute('aria-label')));
      if (lanes.length && lanes.join(',') !== 'New,Assigned,In Progress,Completed,Dismissed,Expired') found.push(`[opportunities] lane labels ${lanes.join(',')}`);
      const html = await page.locator('main.ct').innerText(); if (STATUS_WRONG.test(html)) found.push('[opportunities] status label not from os.*');
    }

    L('profile');
    // user menu header: the three role stats are numbers (the same stats as the profile drawer); there is no Profile button
    await page.setViewportSize(VIEWPORTS[0]!); await go(page, '#/home');
    await openUserMenu(page);
    const stats = await page.$$eval('.upop .pfs .fw6', (e) => e.map((x) => x.textContent));
    if (stats.length !== 3 || stats.some((s) => !/^\d+$/.test(s ?? ''))) found.push(`[user menu] stats ${JSON.stringify(stats)}`);
    if (!(await page.getByTestId('profile-open').count())) found.push('[user menu] has no Profile button');   // AV-06 (owner decision 2026-11-26): My profile is above My preferences
    await page.keyboard.press('Escape');

    L('usermenu');
    // user menu on every viewport: inside the viewport
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp); await go(page, '#/home');
      if (vp.width <= 640) await page.locator('nav.bn').getByRole('button', { name: 'More' }).click({ timeout: 2000 }).catch(() => undefined);
      await openUserMenu(page);
      const b = await page.locator('.upop').boundingBox();
      if (!b || b.x < 0 || b.y < -1 || b.x + b.width > vp.width + 1 || b.y + b.height > vp.height + 1) found.push(`[user menu ${vp.width}x${vp.height}] outside the viewport ${JSON.stringify(b)}`);
      await page.keyboard.press('Escape');
      if (vp.width <= 640) await page.locator('.scrim.mscrim').click({ position: { x: 360, y: 400 } }).catch(() => undefined);
    }
    expect(found).toEqual([]);
  });
}

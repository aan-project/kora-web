// Rule guard (browser): the data-confidence label of a recommendation plan is the Badge, soft, mapped High = success, Medium = warning, Low = danger (BG-08; owner decision 2026-10-25).
// It has no class of its own (the old `.rxp-cf` is gone), its box and colours equal the same Badge on the Design page, and its text contrast is measured and reported (not asserted: a low value is reported to the owner, the tokens are not changed).
import { expect, test, type Page } from '@playwright/test';

const MAP: Record<string, string> = { High: 'i-success', Medium: 'i-warning', Low: 'i-danger' };
async function open(page: Page, role: string, name: string, hash: string, mode: string, vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([r, n, m]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: n, role: 'x', email: 'e@x.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(r)); localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); }, [role, name, mode]);
  await page.goto('/' + hash);
}
const style = (e: Element) => { const c = getComputedStyle(e); return { radius: c.borderTopLeftRadius, pad: c.padding, fs: c.fontSize, fw: c.fontWeight, h: Math.round(e.getBoundingClientRect().height), bg: c.backgroundColor, fg: c.color, bd: c.borderTopWidth }; };

for (const mode of ['light', 'dark']) test(`[BG-08] the confidence pill of a plan card is a soft Badge with the semantic intent, equal to the DS badge: ${mode}`, async ({ page }) => {
  const seen = new Map<string, Awaited<ReturnType<typeof page.evaluate<ReturnType<typeof style> & { cls: string; text: string; ratio: number }>>>>();
  for (const id of ['OPP-0001', 'OPP-0002', 'OPP-0003', 'OPP-0005', 'OPP-0006', 'OPP-0009', 'OPP-0012']) {
    await open(page, 'rm', 'Andi Wijaya', '#/opportunities/' + id, mode); await page.waitForTimeout(600);
    for (const el of await page.locator('.rxp-s .bdg').all()) {
      const r = await el.evaluate((e, src) => {
        const st = new Function('return ' + src)() as (x: Element) => Record<string, unknown>; const s = st(e) as { fg: string; bg: string };
        const n = (x: string) => (/rgba?\(([^)]+)\)/.exec(x)![1] as string).split(',').slice(0, 3).map((v) => parseFloat(v)); const lum = (a: number[]) => { const f = a.map((v) => { const q = v / 255; return q <= 0.03928 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0]! + 0.7152 * f[1]! + 0.0722 * f[2]!; };
        const x = lum(n(s.fg)), y = lum(n(s.bg)); return { ...s, cls: e.className, text: e.textContent ?? '', ratio: Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100 };
      }, style.toString());
      const level = /^(High|Medium|Low) confidence$/.exec(r.text)?.[1]; if (level) seen.set(level, r as never);
    }
  }
  expect([...seen.keys()].length, 'at least two confidence levels are on these opportunities').toBeGreaterThanOrEqual(2);
  expect(await page.locator('.rxp-cf').count(), 'the old pill class is gone').toBe(0);
  const p2 = await page.context().newPage(); await open(p2, 'adm', 'Fikri Ramadhan', '#/design/all', mode);
  for (const [level, r] of seen) {
    const intent = MAP[level]!; expect(r.cls, level).toContain('bdg'); expect(r.cls, level).toContain('t-soft'); expect(r.cls, level).toContain(intent); expect(r.cls, level).not.toContain('t-fill');
    const ref = p2.locator(`#ds-badges .bdg.bdg-u.${intent}`).first(); await expect(ref).toBeAttached({ timeout: 20000 });
    const q = await ref.evaluate((e, src) => (new Function('return ' + src)() as (x: Element) => unknown)(e), style.toString()) as ReturnType<typeof style>;
    for (const k of ['radius', 'pad', 'fs', 'fw', 'h', 'bg', 'fg', 'bd'] as const) expect(r[k], `${level} ${k} equals the DS badge`).toBe(q[k]);
    console.log(`CONTRAST ${mode} ${level} (${intent}) ${r.ratio}:1 ${r.fg} on ${r.bg}`);
    test.info().annotations.push({ type: `contrast ${mode}`, description: `${level} confidence (${intent}): ${r.ratio}:1 (${r.fg} on ${r.bg})` });
  }
  // the three semantic Badges as the Design page draws them (all levels, also the one no seeded opportunity shows): contrast reported
  for (const intent of Object.values(MAP)) {
    const c = await p2.locator(`#ds-badges .bdg.bdg-u.${intent}`).first().evaluate((e) => { const cs = getComputedStyle(e), n = (x: string) => (/rgba?\(([^)]+)\)/.exec(x)![1] as string).split(',').slice(0, 3).map((v) => parseFloat(v)); const lum = (a: number[]) => { const f = a.map((v) => { const q = v / 255; return q <= 0.03928 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0]! + 0.7152 * f[1]! + 0.0722 * f[2]!; }; const x = lum(n(cs.color)), y = lum(n(cs.backgroundColor)); return Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100; });
    console.log(`CONTRAST-DS ${mode} ${intent} ${c}:1`);
  }
});

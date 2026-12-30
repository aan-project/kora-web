// Owner revision of 2026-11-17 (DS 2.120.0): number card looks per place (WG-07) and the Number cards drawer of My Preferences (PP-05). Do not weaken a test to make it pass.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider, prefsKeyOf } from '../../../src/app/providers/PrefsProvider';
import { KPI, KpiTrend, StatCards } from '../../../src/design-system/components/Widgets';
import { chartIntentOfDelta, trendCls } from '../../../src/domain/widgets';
import { CARD_DEFAULTS, CARD_SLOTS, CARD_SLOT_IDS, CARD_VIEWS, effPrefs, resolveCards } from '../../../src/app/providers/prefsModel';
import { KPI_LOOKS, STAT_LOOKS } from '../../../src/design-system/tokens/cardLooks';
import { BDEF } from '../../../src/design-system/tokens/palette';

const withPrefs = (cards: object, el: JSX.Element) => { localStorage.setItem('kora.react.prefs', JSON.stringify({ cards })); const h = renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>); localStorage.clear(); return h; };

describe('Number card looks (2.120.0)', () => {
  it('[WG-07] every number card of the Design System is a look: the stat card Ring, Icon, Percent, Solid, Soft, Tile and the KPI card Card, Compact, Trend; the place reads its look from the preferences and keeps the filter and the colours', () => {
    expect(CARD_SLOTS.statList).toEqual(['ring', 'icon', 'percent', 'solid', 'soft', 'tile']); expect(CARD_SLOTS.kpiPage).toEqual(['card', 'compact', 'trend']);
    const it = [{ k: 'a', icon: 'bolt', intent: 'brand', n: 5, label: 'A', pct: 50 }, { k: 'b', icon: 'groups', intent: 'brand', n: 7, label: 'B', pct: 70 }];
    const ring = withPrefs({}, <StatCards items={it} />), icon = withPrefs({ statList: 'icon' }, <StatCards items={it} />), pct = withPrefs({ statList: 'percent' }, <StatCards items={it} />), solid = withPrefs({ statList: 'solid' }, <StatCards items={it} />);
    expect(ring).toContain('sring'); expect(icon).not.toContain('sring'); expect(icon).toContain('wg wg-row'); expect(pct).toContain('wg wg-row'); expect(pct).toContain('50%'); expect(solid).toContain('wg-solid');
    const flt = withPrefs({ statList: 'icon' }, <StatCards items={it} onStat={() => undefined} />); expect(flt).toContain('<button'); expect(flt).toContain('aria-pressed'); expect(flt).toContain('i-brand'); expect(flt).toContain('i-info');   // the filter and the colours (WG-06)
    expect(withPrefs({ statDetail: 'solid' }, <StatCards slot="statDetail" items={it} />)).toContain('wg-solid'); expect(withPrefs({ statDetail: 'solid' }, <StatCards items={it} />)).toContain('sring');   // another place is not changed
    expect(withPrefs({}, <KPI label="x" n={1} />)).toContain('class="kpi'); expect(withPrefs({ kpiPage: 'compact' }, <KPI label="x" n={1} note="n" spark={[1, 3, 2]} />)).not.toContain('wg-sml'); expect(withPrefs({ kpiCard: 'trend' }, <KPI slot="kpiCard" label="x" n={1} delta={5} spark={[1, 3, 2]} />)).toContain('wg-trend');
    expect(withPrefs({ kpiPage: 'trend' }, <KPI label="x" n={1} />)).toContain('class="kpi');   // a Trend with neither a sparkline nor a change is the Card
    expect(withPrefs({ statList: 'ring' }, <StatCards variant="solid" items={it} />)).toContain('wg-solid');   // the `variant` prop wins over the place
  });
  it('[PP-05] the choice of a place is saved in the preferences, a wrong stored value is the default and My Preferences has the Number cards drawer', () => {
    expect(CARD_SLOT_IDS).toEqual(['statList', 'statDetail', 'statOther', 'kpiPage', 'kpiCard', 'statGroup', 'kpiGroup']);
    expect(resolveCards({ statList: 'trend', kpiPage: 'trend', nope: 'x' })).toEqual({ ...CARD_DEFAULTS, kpiPage: 'trend' }); expect(resolveCards(null)).toEqual(CARD_DEFAULTS); expect(resolveCards([1])).toEqual(CARD_DEFAULTS);
    expect(effPrefs(BDEF, { cards: { statDetail: 'percent' } }).cards).toEqual({ ...CARD_DEFAULTS, statDetail: 'percent' }); expect(effPrefs(BDEF, {}).cards).toEqual(CARD_DEFAULTS);
    const d = readFileSync('src/features/profile/ProfileDrawers.tsx', 'utf8'); expect(d).toContain('CardViewDrawer'); expect(d).toContain('prefs-stat-open'); expect(d).toContain('prefs-kpi-open'); expect(d).toContain("setPref('cards'");
    expect(d).not.toContain('GroupTitle');   // the two drawers have no groups inside (owner 2026-11-17)
    expect(CARD_VIEWS.stat).toEqual(['statGroup', 'statList', 'statDetail', 'statOther']); expect(CARD_VIEWS.kpi).toEqual(['kpiGroup', 'kpiPage', 'kpiCard']);
  });
  it('[WG-08] a number that goes up is green and one that goes down is red wherever it is written (.tnd-up, .tnd-dn)', () => {
    expect(trendCls(5)).toBe('tnd-up'); expect(trendCls('-2.5')).toBe('tnd-dn'); expect(trendCls(0)).toBe(''); expect(trendCls(undefined)).toBe(''); expect(trendCls('x')).toBe('');
    const css = readFileSync('src/design-system/styles/42-widgets.css', 'utf8'); expect(css).toMatch(/\.tnd-up\{color:var\(--color-foreground-success-strong\)\}\.tnd-dn\{color:var\(--color-foreground-danger-strong\)\}/);
    for (const f of ['src/features/products/ProductsView.tsx', 'src/features/products/ProductDetailView.tsx', 'src/features/rules/RulesDrawers.tsx']) expect(readFileSync(f, 'utf8'), f).toContain('trendCls(');
  });
  it('[WG-09] the chart of a number that goes up is brand and the chart of a number that goes down is red', () => {
    expect(chartIntentOfDelta(5)).toBe('brand'); expect(chartIntentOfDelta(-3)).toBe('danger'); expect(chartIntentOfDelta(0)).toBe('neutral'); expect(chartIntentOfDelta(undefined, 'info')).toBe('info');
    expect(withPrefs({}, <KPI label="x" n={1} delta={-6} spark={[3, 2, 1]} />)).toContain('wg-spark i-danger'); expect(withPrefs({}, <KPI label="x" n={1} delta={6} spark={[1, 2, 3]} intent="success" />)).toContain('wg-spark i-brand');
    expect(withPrefs({}, <KpiTrend title="t" value="1" delta={-6} spark={[3, 2, 1]} />)).toContain('wg-spark i-danger'); expect(withPrefs({}, <KpiTrend title="t" value="1" delta={6} spark={[1, 2, 3]} />)).toContain('wg-spark i-success');   // KpiTrend follows its band (owner 2026-11-17)
    expect(readFileSync('src/features/products/charts.ts', 'utf8')).toContain("cv('--color-surface-danger-default') : cv('--color-surface-brand-default')");   // the price or NAV line of a product
  });
  it('[WG-10] the cards of a row can be one card: statGroup and kpiGroup in the preferences, data-sg and data-kg on the page, the dividers in the CSS', () => {
    expect(CARD_SLOTS.statGroup).toEqual(['separate', 'one']); expect(CARD_SLOTS.kpiGroup).toEqual(['separate', 'one']); expect(CARD_DEFAULTS.statGroup).toBe('separate');
    expect(readFileSync('src/app/providers/appearance.ts', 'utf8')).toContain('h.dataset.sg = prefs.cards.statGroup; h.dataset.kg = prefs.cards.kpiGroup');
    const css = readFileSync('src/design-system/styles/42-widgets.css', 'utf8'); expect(css).toContain('html[data-sg=one] .stats,html[data-kg=one] .kpis{gap:0;'); expect(css).toContain('html[data-sg=one] .stats>.stat');
  });
  it('[WG-11] KPI and stat cards do not use wg-sml and the stat card has the look Soft', () => {
    const w = readFileSync('src/design-system/components/Widgets.tsx', 'utf8'), k = w.slice(w.indexOf('export function KpiCompact'), w.indexOf('\n}\n', w.indexOf('export function KpiCompact')));
    expect(k).not.toContain('wg-sml'); expect(CARD_SLOTS.statList).toContain('soft');
    expect(withPrefs({ statList: 'soft' }, <StatCards items={[{ k: 'a', icon: 'bolt', intent: 'brand', n: 5, label: 'A', pct: 50 }]} />)).toContain('wg-soft');
  });
  it('[WG-13] the Total card of a row is never shown active, in every look; another card is', () => {
    const row = [{ k: 'c:all', on: true, icon: 'groups', intent: 'brand', n: 9, label: 'Total', pct: 100 }, { k: 'c:active', on: true, icon: 'bolt', intent: 'success', n: 5, label: 'Active', pct: 50 }];
    for (const look of ['ring', 'icon', 'percent', 'solid', 'soft']) { const h = withPrefs({ statList: look }, <StatCards items={row} onStat={() => undefined} />); expect([...h.matchAll(/aria-pressed="(true|false)"/g)].map((m) => m[1]), look).toEqual(['false', 'true']); }
    expect(withPrefs({}, <StatCards items={[{ k: 'all', on: true, intent: 'brand', n: 1, label: 'T', pct: 100 }]} onStat={() => undefined} />)).toContain('aria-pressed="false"');
  });
  it('[WG-14] a look of the registry is an option of My preferences by itself, is drawn by its component and is shown on the Design page', () => {
    expect(CARD_SLOTS.statList).toEqual(STAT_LOOKS.map((l) => l.id)); expect(CARD_SLOTS.statOther).toEqual(STAT_LOOKS.map((l) => l.id)); expect(CARD_SLOTS.kpiPage).toEqual(KPI_LOOKS.map((l) => l.id)); expect(CARD_SLOTS.kpiCard).toEqual(KPI_LOOKS.map((l) => l.id));
    for (const l of [...STAT_LOOKS, ...KPI_LOOKS]) { expect(l.en.length, l.id).toBeGreaterThan(1); expect(l.idn.length, l.id).toBeGreaterThan(1); expect(l.comp.length, l.id).toBeGreaterThan(2); }
    const it3 = [{ k: 'a', icon: 'bolt', intent: 'brand', n: 5, label: 'A', pct: 50 }], ring = withPrefs({}, <StatCards variant="ring" items={it3} />);
    for (const l of STAT_LOOKS.filter((x) => x.id !== 'ring')) expect(withPrefs({}, <StatCards variant={l.id} items={it3} />), l.id + ' has a branch in StatCards, not the ring').not.toBe(ring);
    const kc = withPrefs({}, <KPI variant="card" label="x" n={1} note="n" delta={5} spark={[1, 3, 2]} />);
    for (const l of KPI_LOOKS.filter((x) => x.id !== 'card')) expect(withPrefs({}, <KPI variant={l.id} label="x" n={1} note="n" delta={5} spark={[1, 3, 2]} />), l.id + ' has a branch in KPI, not the card').not.toBe(kc);
    const cs = readFileSync('src/features/design/ComponentSections.tsx', 'utf8'); for (const l of [...STAT_LOOKS, ...KPI_LOOKS]) expect(cs, l.comp + ' is on the Design page').toContain(l.comp + '(');
  });
  it('[PP-08] the drawer of the preferences is titled like the button that opens it', () => {
    for (const f of ['src/i18n/en.json']) { const g = JSON.parse(readFileSync(f, 'utf8')) as Record<string, string>; expect(g['prefs.title']).toBe(g['hdr.prefs']); expect(g['prefs.title']).toBe('My preferences'); }
    const id = JSON.parse(readFileSync('src/i18n/id.json', 'utf8')) as Record<string, string>; expect(id['prefs.title']).toBe(id['hdr.prefs']);
  });
  it('2.124.0: the pages Stat cards and KPI cards have no sub-heading that repeats the title of the page; the icons of the Preferences link rows are in the icon font', () => {
    const cs = readFileSync('src/features/design/ComponentSections.tsx', 'utf8'); expect(cs).not.toContain("<DsH>{B('KPI card'"); expect(cs).not.toContain("<DsH>{B('Stat card'");
    const d = readFileSync('src/features/profile/ProfileDrawers.tsx', 'utf8'); expect(d).not.toContain('icon="monitoring"');   // that ligature is not in the Material Icons Outlined font of the app: it drew a stray glyph
  });
  it('[WG-12] the active border of a number card is soft and follows its colour', () => {
    const it2 = [{ k: 'a', icon: 'bolt', intent: 'brand', n: 5, label: 'A', pct: 50 }, { k: 'b', icon: 'groups', intent: 'success', n: 7, label: 'B', pct: 70 }];
    for (const look of ['icon', 'percent', 'solid', 'soft']) { const h = withPrefs({ statList: look }, <StatCards items={it2} onStat={() => undefined} />); expect(h, look).toMatch(/<button[^>]*class="[^"]*\bi-brand\b[^"]*wg-act|<button[^>]*class="[^"]*wg-act[^"]*\bi-brand\b/); expect(h, look).toMatch(/\bi-success\b/); }   // every filter card carries its intent, so its colour variables exist
    const c1 = readFileSync('src/design-system/styles/09-profile-drawer.css', 'utf8'), c2 = readFileSync('src/design-system/styles/42-widgets.css', 'utf8');
    expect(c1).toContain('.stat[aria-pressed=true]{border-color:color-mix(in srgb,var(--int-def) 40%,var(--color-border-neutral-default))'); expect(c2).toContain('.wg.wg-act[aria-pressed=true]{border-color:color-mix(in srgb,var(--int-def) 40%,var(--color-border-neutral-default))'); expect(c2).toContain('box-shadow:0 0 0 3px color-mix(in srgb,var(--int-def) 25%,transparent)');
  });
  it('[PP-07] the preferences are the signed-in person own: Andi sets one, Yohanes does not see it, and Reset clears only the personal ones', () => {
    const sess = (email: string) => sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: email, role: 'x', email }));
    const wf = (el: JSX.Element) => renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>);
    localStorage.clear(); sess('andi@kora.id'); localStorage.setItem('kora.react.prefs.u.andi_kora_id', JSON.stringify({ cards: { statList: 'soft' } }));
    expect(wf(<StatCards items={[{ k: 'a', icon: 'bolt', intent: 'brand', n: 5, label: 'A', pct: 50 }]} />)).toContain('wg-soft');   // Andi has the Soft look
    sess('yohanes@kora.id'); expect(wf(<StatCards items={[{ k: 'a', icon: 'bolt', intent: 'brand', n: 5, label: 'A', pct: 50 }]} />)).toContain('sring');   // Yohanes keeps the default
    expect(prefsKeyOf()).toBe('prefs.u.yohanes_kora_id'); sessionStorage.clear(); expect(prefsKeyOf()).toBeNull(); localStorage.clear();
    const m = readFileSync('src/app/providers/PrefsProvider.tsx', 'utf8'); expect(m).toContain("setMine((o) => { const n = { ...o, [key]: value }; writeJSON(k, n); return n; })"); expect(m).toContain('SESSION_EVENT');
    expect(readFileSync('src/app/providers/SessionProvider.tsx', 'utf8')).toContain("window.dispatchEvent(new Event('kora-session'))");
  });
  it('[PP-06] the Preferences drawer keeps the fields apart from the links and the link rows have no gap', () => {
    const d = readFileSync('src/features/profile/ProfileDrawers.tsx', 'utf8'); expect(d).toContain('<div className="prefs-links">'); expect(d.indexOf('pf-fs')).toBeLessThan(d.indexOf('prefs-links'));
    expect(readFileSync('src/design-system/styles/09-profile-drawer.css', 'utf8')).toContain('.prefs-links{display:flex;flex-direction:column;gap:0}');
  });
  it('[WG-15] the green and the red of a number that goes up or down are the strong variant: .tnd-up, .tnd-dn, .c3chg.up, .c3chg.dn, .pmt.success, .pmt.danger', () => {
    const w = readFileSync('src/design-system/styles/42-widgets.css', 'utf8'), c = readFileSync('src/design-system/styles/10-customer-360-three-panels.css', 'utf8'), p = readFileSync('src/design-system/styles/50-performance-analysis-reports.css', 'utf8');
    expect(w).toContain('.tnd-up{color:var(--color-foreground-success-strong)}.tnd-dn{color:var(--color-foreground-danger-strong)}');
    expect(c).toContain('.c3chg.dn{color:var(--color-foreground-danger-strong)}'); expect(c).toContain('.c3chg.up{color:var(--color-foreground-success-strong)}');
    expect(p).toContain('.pmt.success{color:var(--color-foreground-success-strong)}.pmt.danger{color:var(--color-foreground-danger-strong)}');
    for (const css of [w, c, p]) { expect(css).not.toMatch(/\.tnd-(up|dn)\{color:var\(--color-foreground-(success|danger)-default/); expect(css).not.toMatch(/\.c3chg\.(up|dn)\{color:var\(--color-foreground-(success|danger)-default/); }
  });
});

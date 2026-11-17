// Owner revision of 2026-11-17 (DS 2.120.0): number card looks per place (WG-07) and the Number cards drawer of My Preferences (PP-05). Do not weaken a test to make it pass.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { KPI, StatCards } from '../../../src/design-system/components/Widgets';
import { CARD_DEFAULTS, CARD_SLOTS, CARD_SLOT_IDS, effPrefs, resolveCards } from '../../../src/app/providers/prefsModel';
import { BDEF } from '../../../src/design-system/tokens/palette';

const withPrefs = (cards: object, el: JSX.Element) => { localStorage.setItem('kora.react.prefs', JSON.stringify({ cards })); const h = renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>); localStorage.clear(); return h; };

describe('Number card looks (2.120.0)', () => {
  it('[WG-07] every number card of the Design System is a look: the stat card Ring, Icon, Percent, Solid and the KPI card Card, Compact, Trend; the place reads its look from the preferences and keeps the filter and the colours', () => {
    expect(CARD_SLOTS.statList).toEqual(['ring', 'icon', 'percent', 'solid']); expect(CARD_SLOTS.kpiPage).toEqual(['card', 'compact', 'trend']);
    const it = [{ k: 'a', icon: 'bolt', intent: 'brand', n: 5, label: 'A', pct: 50 }, { k: 'b', icon: 'groups', intent: 'brand', n: 7, label: 'B', pct: 70 }];
    const ring = withPrefs({}, <StatCards items={it} />), icon = withPrefs({ statList: 'icon' }, <StatCards items={it} />), pct = withPrefs({ statList: 'percent' }, <StatCards items={it} />), solid = withPrefs({ statList: 'solid' }, <StatCards items={it} />);
    expect(ring).toContain('sring'); expect(icon).not.toContain('sring'); expect(icon).toContain('wg wg-row'); expect(pct).toContain('wg wg-row'); expect(pct).toContain('50%'); expect(solid).toContain('wg-solid');
    const flt = withPrefs({ statList: 'icon' }, <StatCards items={it} onStat={() => undefined} />); expect(flt).toContain('<button'); expect(flt).toContain('aria-pressed'); expect(flt).toContain('i-brand'); expect(flt).toContain('i-info');   // the filter and the colours (WG-06)
    expect(withPrefs({ statDetail: 'solid' }, <StatCards slot="statDetail" items={it} />)).toContain('wg-solid'); expect(withPrefs({ statDetail: 'solid' }, <StatCards items={it} />)).toContain('sring');   // another place is not changed
    expect(withPrefs({}, <KPI label="x" n={1} />)).toContain('class="kpi'); expect(withPrefs({ kpiPage: 'compact' }, <KPI label="x" n={1} note="n" spark={[1, 3, 2]} />)).toContain('wg-sml'); expect(withPrefs({ kpiCard: 'trend' }, <KPI slot="kpiCard" label="x" n={1} delta={5} spark={[1, 3, 2]} />)).toContain('wg-trend');
    expect(withPrefs({ kpiPage: 'trend' }, <KPI label="x" n={1} />)).toContain('wg-trend');   // without a sparkline or a delta a look still shows the number
    expect(withPrefs({ statList: 'ring' }, <StatCards variant="solid" items={it} />)).toContain('wg-solid');   // the `variant` prop wins over the place
  });
  it('[PP-05] the choice of a place is saved in the preferences, a wrong stored value is the default and My Preferences has the Number cards drawer', () => {
    expect(CARD_SLOT_IDS).toEqual(['statList', 'statDetail', 'statOther', 'kpiPage', 'kpiCard']);
    expect(resolveCards({ statList: 'trend', kpiPage: 'trend', nope: 'x' })).toEqual({ ...CARD_DEFAULTS, kpiPage: 'trend' }); expect(resolveCards(null)).toEqual(CARD_DEFAULTS); expect(resolveCards([1])).toEqual(CARD_DEFAULTS);
    expect(effPrefs(BDEF, { cards: { statDetail: 'percent' } }).cards).toEqual({ ...CARD_DEFAULTS, statDetail: 'percent' }); expect(effPrefs(BDEF, {}).cards).toEqual(CARD_DEFAULTS);
    const d = readFileSync('src/features/profile/ProfileDrawers.tsx', 'utf8'); expect(d).toContain('CardLooksDrawer'); expect(d).toContain('prefs-cards-open'); expect(d).toContain("setPref('cards'");
    for (const k of CARD_SLOT_IDS) for (const v of CARD_SLOTS[k]) expect(readFileSync('src/i18n/en.json', 'utf8'), v).toContain('"prefs.cd.v.' + v + '"');
  });
});

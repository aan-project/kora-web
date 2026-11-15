// Rule guards: count-up of the numbers (MO-02), motion switched off (MO-03, unit part). Ids: docs/design-system/rules-register.md. A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { KPI, StatCards, WIconStat } from '../../../src/design-system/components/Widgets';
import { countText, motionOn } from '../../../src/lib/countUp';

describe('count-up of the numbers [MO-02]', () => {
  it('[MO-02] the last frame is exactly the text, every earlier frame keeps the decimals, the grouping and the currency of the language', () => {
    for (const [txt, lang] of [['1,250', 'en'], ['12.5%', 'en'], ['Rp 1,250,000', 'en'], ['1.250', 'id'], ['12,5%', 'id'], ['Rp1,5B', 'id'], ['No number', 'en'], ['7', 'en']] as const) expect(countText(txt, 1, lang)).toBe(txt);
    expect(countText('12.5%', 0, 'en')).toBe('0.0%'); expect(countText('Rp 1,250,000', 0, 'en')).toBe('Rp 0');
    expect(countText('1.250', 0.5, 'id')).toMatch(/^\d{1,3}(\.\d{3})?$/); expect(countText('12,5%', 0.5, 'id')).toMatch(/^\d+,\d%$/);
    expect(countText('No number', 0.3, 'en')).toBe('No number'); expect(countText('1,000', 0.2, 'en')).toMatch(/^\d{1,3}(,\d{3})?$/);
    let prev = -1; for (let p = 0; p <= 1; p += 0.1) { const v = Number(countText('480', p, 'en')); expect(v).toBeGreaterThanOrEqual(prev); prev = v; }   // it only goes up
  });
  it('[MO-02] stat cards, KPI and widgets take the prop animate (on by default) and draw the final value on the server and where motion is off', () => {
    localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: 'en' }));
    const h = renderToStaticMarkup(<PrefsProvider><StatCards items={[{ intent: 'brand', n: 1284, label: 'Events', pct: 100 }]} /><KPI label="Rate" n="12.5%" /><WIconStat icon="bolt" value="Rp 1,250,000" label="Value" /></PrefsProvider>);
    for (const t of ['1284', '12.5%', 'Rp 1,250,000']) expect(h).toContain(t);
    const src = readFileSync('src/design-system/components/Widgets.tsx', 'utf8'); expect(src).toContain('animate = true'); expect(src).toContain('useCountUp');
    expect(readFileSync('src/features/design/PatternSections.tsx', 'utf8')).toContain('Replay count-up');   // the live example on the Design page
  });
  it('[MO-03] motion is off without a matchMedia, in an automated browser and for reduced motion', () => {
    expect(motionOn()).toBe(false);   // jsdom
    const css = readFileSync('src/design-system/styles/26-page-transition-veil-sign-in-sign-out.css', 'utf8');
    expect(css).toContain(':root[data-motion="off"] .ct>*{animation:none}'); expect(css).toMatch(/prefers-reduced-motion:reduce\)\{\.ct>\*\{animation:none\}\}/);
    expect(readFileSync('src/main.tsx', 'utf8')).toContain('dataset.motion');
  });
});

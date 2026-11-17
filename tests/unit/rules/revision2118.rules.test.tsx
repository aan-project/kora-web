// Owner revisions of 2026-11-17 (DS 2.118.0): FM-21 radio group as chips, FM-22 checkbox lists as switches, FM-23 segmented control only in a small space.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { RadioGroup } from '../../../src/design-system/components/Controls';
import { StatCards, statIntents } from '../../../src/design-system/components/Widgets';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = d + '/' + f; return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []; });
const files = walk('src/features').filter((f) => !f.includes('/design/'));

import { DS_PAGES } from '../../../src/features/design/dsPages';
import { renderToStaticMarkup as rtsm } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DesignPage } from '../../../src/features/design/DesignPage';

describe('Revisions of 2026-11-17 (2.118.0)', () => {
  it('[FM-24] the exceptions of FM-22 stay checkboxes: the rows of a table, Remember me and the Include of the Compare table', () => {
    expect(readFileSync('src/features/auth/LoginView.tsx', 'utf8')).toContain('id="rem"'); { const r = readFileSync('src/features/rx/RxPanel.tsx', 'utf8'); expect(r).toContain('type="checkbox"'); expect(r).toContain("rx.cmp.include"); }
    expect(readFileSync('src/features/opportunities/OppListView.tsx', 'utf8')).toContain('type="checkbox" data-id={o.id}');
  });
  it('[WG-06] the stat cards of one row never share a colour: a repeated intent takes the next free colour of the palette; a unique intent is kept', () => {
    expect(statIntents(['brand'])).toEqual(['brand']);
    expect(statIntents(['brand', 'success', 'danger'])).toEqual(['brand', 'success', 'danger']);
    const x = statIntents(['brand', 'brand', 'info', 'info', 'success']); expect(new Set(x).size).toBe(5); expect(x[0]).toBe('brand'); expect(x[2]).toBe('info'); expect(x[4]).toBe('success');
    const h = renderToStaticMarkup(<PrefsProvider><StatCards items={[{ intent: 'brand', n: 1, label: 'a', pct: 10 }, { intent: 'brand', n: 2, label: 'b', pct: 20 }, { intent: 'brand', n: 3, label: 'c', pct: 30 }]} /></PrefsProvider>);
    expect([...h.matchAll(/class="stat i-(\w+)/g)].map((m) => m[1]).sort()).toEqual(['brand', 'info', 'success']);
  });
  it('[WG-05] the number cards are named by their family (Kpi*, Stat*), no number card starts with W, and the Design page has no group of highlighted or compact cards', () => {
    const w = readFileSync('src/design-system/components/Widgets.tsx', 'utf8'), names = [...w.matchAll(/export function (\w+)/g)].map((m) => m[1]!);
    for (const n of ['KPI', 'KpiCompact', 'KpiTrend', 'StatCards', 'StatIcon', 'StatRing', 'StatSolid']) expect(names, n).toContain(n);
    for (const n of ['WIconStat', 'WRingStat', 'WSolid', 'WCompact', 'WTrend']) expect(names, n).not.toContain(n);
    expect(readFileSync('src/features/design/ComponentSections.tsx', 'utf8')).not.toContain('Highlighted and compact cards');
  });
  it('[WG-04] Stat cards and KPI cards are two pages of the kind Data in Components, the Widgets page keeps the charts and the shares', () => {
    const st = DS_PAGES.find((p) => p.id === 'stat')!, kp = DS_PAGES.find((p) => p.id === 'kpi')!, wg = DS_PAGES.find((p) => p.id === 'widgets')!;
    expect(st.grp).toBe('comp'); expect(st.sub).toBe('data'); expect(kp.grp).toBe('comp'); expect(kp.sub).toBe('data'); expect(wg.grp).toBe('asm');
    const d = document.createElement('div'); d.innerHTML = rtsm(<PrefsProvider><DesignPage /></PrefsProvider>);
    const s = d.querySelector('#ds-stat')!.textContent ?? '', k = d.querySelector('#ds-kpi')!.textContent ?? '', w = d.querySelector('#ds-widgets')!.textContent ?? '';
    for (const x of ['StatCards(', 'StatIcon(', 'StatSolid(']) { expect(s, x).toContain(x); expect(k, x).not.toContain(x); expect(w, x).not.toContain(x); }
    for (const x of ['KPI(', 'KpiCompact(', 'KpiTrend(']) { expect(k, x).toContain(x); expect(s, x).not.toContain(x); expect(w, x).not.toContain(x); }
    for (const x of ['WLine(', 'WBars(', 'WGauge(', 'WDonut(']) { expect(w, x).toContain(x); expect(s, x).not.toContain(x); expect(k, x).not.toContain(x); }
  });
  it('[FM-21] RadioGroup draws chips: the selected one is checked with a check icon, there is no round radio input', () => {
    const h = renderToStaticMarkup(<RadioGroup name="x" label="L" opts={[['a', 'A'], ['b', 'B']]} val="b" />);
    expect(h).toContain('role="radiogroup"'); expect(h).not.toContain('type="radio"');
    expect(h).toMatch(/class="chp on"[^>]*role="radio"[^>]*aria-checked="true"[^>]*><span[^>]*>check<\/span>B/);
    expect(h).toMatch(/role="radio"[^>]*aria-checked="false"[^>]*>A/);
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toContain('type="radio"');
  });
  it('[FM-22] no list of checkboxes in the app: a checkbox only stays on a table row, the select-all of a table and the Remember me of the sign-in', () => {
    for (const f of files) {
      const rest = readFileSync(f, 'utf8').split('\n').filter((l) => l.includes('type="checkbox"') && !/className="ck"|selall|id="rem"|role="switch"|rx\.cmp\.include/.test(l));
      expect(rest, f).toEqual([]);
    }
  });
  it('[FM-23] a form page does not hold a SegmentedControl as the control of a field (FormShell owns the layout toggle in the page head)', () => {
    for (const f of ['marketing/AudFormPage', 'marketing/BriefFormPage', 'integration/ExecRouting', 'integration/ExternalBody', 'integration/IntegrationPage', 'reports/RepDrawers'])
      expect(readFileSync(`src/features/${f}.tsx`, 'utf8'), f).not.toContain('<SegmentedControl');
  });
});

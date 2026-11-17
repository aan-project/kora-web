import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/ui-kit.widgets.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { AlertAction, EmptyState, ErrorState, LoadingState, Meter, RetryButton } from '../../src/design-system/components/States';
import * as W from '../../src/design-system/components/Widgets';
import { canon } from './helpers/canon';

/* eslint-disable @typescript-eslint/no-explicit-any */
const raw = (html: unknown) => (html === undefined || html === '' ? undefined : createElement('x-raw', { dangerouslySetInnerHTML: { __html: String(html) } }));
/** HTML-string props of the prototype become elements; everything else is passed as is. */
const h = (o: any = {}): any => { const r = { ...o }; for (const k of ['actions', 'cta', 'inner']) if (k in r) r[k] = raw(r[k]); return r; };

const RENDER: Record<string, (a: any[]) => ReactElement> = {
  EmptyState: ([o]) => <EmptyState {...h(o)} />,
  ErrState: ([o]) => <ErrorState {...h(o)} />,   // the key is the name of the golden (prototype)
  LoadingState: ([o]) => <LoadingState {...h(o)} />,
  ErrorState: ([o]) => <ErrorState {...h(o)} />,
  RetryBtn: ([, , size]) => <RetryButton size={size ?? undefined} />,
  AlertBtn: ([k]) => <AlertAction k={k} />,
  Meter: ([v]) => <Meter v={v} />,
  Delta: ([v, o]) => <W.Delta v={v} {...h(o)} />,
  Spark: ([vals, o]) => <W.Spark vals={vals} {...h(o)} />,
  Ring: ([pct, o]) => <W.Ring pct={pct} {...h(o)} inner={raw(o?.inner)} />,
  DonutSegs: ([segs, o]) => <W.DonutSegs segs={segs} {...h(o)} inner={raw(o?.inner)} />,
  KPI: ([o]) => <W.KPI {...h(o)} />,
  StatCards: ([items, size]) => <W.StatCards items={items.map((x: any) => ({ ...x }))} size={size} />,
  WTrend: ([o]) => <W.KpiTrend {...h(o)} />, WIconStat: ([o]) => <W.StatIcon {...h(o)} />, WRingStat: ([o]) => <W.StatRing {...h(o)} />,
  WArea: ([o]) => <W.WArea {...h(o)} />, WDonut: ([o]) => <W.WDonut {...h(o)} />, WBars: ([o]) => <W.WBars {...h(o)} />, WLine: ([o]) => <W.WLine {...h(o)} />,
  WProgressList: ([o]) => <W.WProgressList {...h(o)} />, WGauge: ([o]) => <W.WGauge {...h(o)} />, WRingList: ([o]) => <W.WRingList {...h(o)} />,
  WSolid: ([o]) => <W.StatSolid {...h(o)} />, WSegments: ([o]) => <W.WSegments {...h(o)} />, WCompact: ([o]) => <W.KpiCompact {...h(o)} />,
};

beforeEach(() => { localStorage.clear(); });

describe('state and widget components equal the prototype helper output (golden)', () => {
  it('golden provenance and port coverage', () => {
    expect(golden.meta.sha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(golden.meta.pageErrors).toEqual([]);
    expect(golden.cases.length).toBe(97);
    expect([...new Set(golden.cases.map((c) => c.fn))].filter((f) => !(f in RENDER))).toEqual([]);
  });
  for (const c of golden.cases) {
    it(c.id, () => {
      const lang = (c as { lang?: string }).lang ?? 'en';
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
      const html = renderToStaticMarkup(<PrefsProvider>{RENDER[c.fn]!(c.args as any[])}</PrefsProvider>);
      expect(canon(html)).toBe(canon(c.html));
    });
  }
});

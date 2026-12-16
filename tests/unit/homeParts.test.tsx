// M6 slice 6.4b: the shared Home building blocks render the same markup as the prototype helpers (baseline/golden/home-parts.json, fixed clock 10:15).
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/home-parts.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { createSeed } from '../../src/domain/data';
import { minutesOf, reminders } from '../../src/domain/home';
import { Avatar } from '../../src/design-system/components/Avatar';
import { HAct, HLink, HomeLoading, HomeShell, HPartial, HStale, Mascot, MiniBtn, MiniC, MiniErr, MiniLink, PrioRow, RailCard, RailErr, RemA, RemB, RemD, RoleHeroRich, StateErr } from '../../src/features/home/HomeParts';
import { LinkButton } from '../../src/design-system/components/Button';
import { myActsOf } from './helpers/schedFixture';
import { canon, sameCanon } from './helpers/canon';

/* eslint-disable @typescript-eslint/no-explicit-any */
const raw = (html: string) => createElement('x-raw', { dangerouslySetInnerHTML: { __html: html } });
const render = (lang: string, el: ReactElement) => { localStorage.setItem('kora.react.prefs', JSON.stringify({ lang })); return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>); };
const S = createSeed();
const NOW = minutesOf(new Date(2026, 9, 3, 10, 15));

beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => {
  it('oracle, clock and no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.meta.clock).toEqual([10, 15]); });
});

describe.each(['en', 'id'] as const)('simple parts (%s)', (lang) => {
  const L = (golden.data as any)[lang];
  const CASES: Record<string, () => ReactElement> = {
    mascot: () => <Mascot />,
    minic: () => <MiniC icon="bolt" title="Title"><span className="mut">body</span></MiniC>,
    miniBtn: () => <><MiniBtn label="Go" /><MiniBtn label="Off" disabled /></>,
    miniLink: () => <MiniLink label="Open" href="#/x" />, hLink: () => <HLink label="Link" href="#/y" />, hAct: () => <HAct label="Act" />, miniErr: () => <MiniErr />,
    av: () => <><Avatar name="Andi Wijaya" /><Avatar name="maya" /><Avatar name="" /><Avatar name={null} /></>,
    remB: () => <RemB cls="i-info" ic="outbox" ti="Ti" sub="Sub" />, remA: () => <RemA cls="i-info" ic="outbox" ti="Ti" sub="Sub" href="#/x" />, remD: () => <RemD cls="i-info" ic="outbox" ti="Ti" sub="Sub" />,
    homeLoading: () => <HomeLoading />, railErr: () => <RailErr />,
    heroRich: () => <RoleHeroRich name="Andi Wijaya" hour={10} tag="Tag line" sum={raw('Summary <b>x</b>')} cta={<LinkButton label="Go" href="#/z" size="md" />} side={<MiniC icon="bolt" title="A"><span className="mut">a</span></MiniC>} />,
    shell: () => <HomeShell main={<p>main</p>} rail={<p>rail</p>} />,
    'stateErr/sm': () => <StateErr code="error" size="sm" />, 'stateErr/back': () => <StateErr code="forbidden" back={['#/home', 'Back home']} />,
    ...Object.fromEntries(['timeout', 'error', 'forbidden', 'session', 'unavailable', 'nope'].map((c) => ['stateErr/' + c, () => <StateErr code={c} />])),
  };
  it('covers every golden key', () => { expect(Object.keys(L).filter((k) => !(k in CASES) && !['sc/partial', 'sc/stale', 'sc/rail', 'sc/none', 'prio', 'rail'].includes(k))).toEqual([]); });
  // HM-06 (2.161.0): the loading Home follows the layout of the real Home (hero card with the chart), so it no longer equals the frozen prototype's brand skeleton; guarded by tests/unit/rules/homeloading.rules.test.tsx
  it.each(Object.keys(CASES).filter((k) => k !== 'homeLoading'))('%s', (k) => { sameCanon(render(lang, CASES[k]()), L[k]); });
  it.each([['partial', true, false, false], ['stale', false, true, false], ['rail', false, false, true]] as const)('scenario %s', (fx, p, s, r) => {
    const got = render(lang, <><HPartial on={p} /><HStale on={s} lang={lang} /><HomeShell main={<p>m</p>} rail={<p>r</p>} railError={r ? <RailErr /> : undefined} /></>);
    const want = L['sc/' + fx] as string[];
    sameCanon(got, want.join(''));
  });
  it('scenarios off', () => { sameCanon(render(lang, <><HPartial on={false} /><HStale on={false} lang={lang} /></>), (L['sc/none'] as string[]).join('')); });
});

describe.each(['en', 'id'] as const)('priority rows (%s)', (lang) => {
  const groups = (golden.data as any)[lang].prio as any[];
  groups.forEach((g, gi) => {
    it(`${g.role} ${JSON.stringify(g.opt)} (#${gi}) for all 19 opportunities`, () => {
      expect(g.rows).toHaveLength(19);
      for (const [id, html, noActHi] of g.rows as [string, string, boolean][]) {
        const o = S.OPPS.find((x) => x.id === id)!, c = S.CUS.find((x) => x.id === o.cid)!;
        const got = render(lang, <PrioRow o={o} lang={lang} customer={c.name} opt={g.opt} noActHi={noActHi} roleTake={g.roleTake} canTake={g.canTake} roleAssign={g.roleAssign} canAssign={g.canAssign} />);
        expect(canon(got), id).toBe(canon(html));
      }
    });
  });
});

describe.each(['en', 'id'] as const)('rail card (%s)', (lang) => {
  const rails = (golden.data as any)[lang].rail as { cal: { y: number; m: number; sel: string } | null; html: string }[];
  rails.forEach((r, i) => {
    it(`calendar state #${i}`, () => {
      const cal = r.cal ?? { y: 2026, m: 9, sel: '2026-10-03' }, acts = myActsOf('rm');
      const rem = reminders(acts, S.OPPS, S.CUS, NOW, lang);
      sameCanon(render(lang, <RailCard cal={cal} acts={acts} opps={S.OPPS} customers={S.CUS} now={NOW} lang={lang} rem={rem} />), r.html);
    });
  });
});

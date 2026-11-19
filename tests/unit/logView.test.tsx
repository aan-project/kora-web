// M11 slice 11.2: the Audit log, My activity history, user Log tab and entry detail drawer equal the prototype's
// (baseline/golden/log-view.json, tools/m11_capture_logview.py).
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/log-view.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { USER_NAMES } from '../../src/domain/admin/users.ts';
import { createHomeData } from '../../src/domain/home/data.ts';
import { auditList, homeLogList, lgAll, lgCanSee, lgFind, lgPrivate, lgSeed, mylogList, userLogList, type LogEntry, type LogViewer } from '../../src/domain/log';
import { can, inScope, roleHas, teamMembers } from '../../src/domain/roles/access.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';
import { RXW_DEF, type RxEnv } from '../../src/domain/rx';
import { AuditHead, AUDIT_RPP } from '../../src/features/log/AuditPage';
import { AuditView, LogDetailDrawer, MyLogView, UserLogTab } from '../../src/features/log/LogViews';
import { MyLogHead } from '../../src/features/log/MyLogPage';
import { HomeLogCardView } from '../../src/features/log/HomeLogCard';
import { canon } from './helpers/canon';

const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan', apr: 'Siti Nurhaliza', aud: 'Bambang Hartono' };
interface Case { view: 'audit' | 'mylog' | 'user' | 'detail' | 'home'; role: string; lang: 'en' | 'id'; table: string; G: Record<string, string | number>; tab: 'me' | 'team'; sc: string[]; name: string; id: string; under: boolean; res: { head?: string; html: string; id?: string } }
const g = golden as unknown as { meta: { pageErrors: string[] }; alog: LogEntry[]; cases: Case[] };
const HD = createHomeData(), D = HD.seed, written = g.alog.map((e) => Object.freeze({ ...e }));
const noop = () => undefined;
// yield a macrotask between cases: a long run of synchronous tests would otherwise starve the worker's RPC ("Timeout calling onTaskUpdate")
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });
beforeEach(() => { localStorage.clear(); });

const envOf = (lang: 'en' | 'id') => ({ lang, opps: D.OPPS, acts: D.ACTS, customers: D.CUS });
const seed = lgSeed({ ...envOf('en'), rx: { lang: 'en', flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS } as RxEnv, briefId: HD.mkt.briefs[0]?.id });
const all = lgAll(seed, written);
function viewer(role: string): LogViewer {
  const r = role as RoleKey, name = NAMES[role]!;
  return {
    name, has: (p) => p !== 'log.view.branch' && roleHas(r, p),   // the oracle has no branch log (rule RL-09, 2026-11-19): it is guarded by tests/unit/rules/approval.rules.test.tsx
    team: teamMembers({}),
    objIn: (o) => { if (!o) return false; if (o.t === 'opp') { const x = D.OPPS.find((z) => z.id === o.id); return !!x && inScope(r, x.rm, name); } if (o.t === 'cus') { const c = D.CUS.find((z) => z.id === o.id); return !!c && inScope(r, c.rm, name); } if (o.t === 'act') { const a = D.ACTS.find((z) => z.id === o.id); return !!a && inScope(r, a.rm, name); } return false; },
  };
}
const num = (v: unknown, d: number) => (v === undefined ? d : Number(v));
const str = (v: unknown, d = '') => (v === undefined ? d : String(v));

function render(c: Case): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table }));
  const env = envOf(c.lang), v = viewer(c.role), G = c.G;
  if (c.view === 'audit') {
    const st = { q: str(G.q), qf: 'all', u: str(G.u), cat: str(G.cat), res: str(G.res), per: str(G.per, '7'), pg: num(G.pg, 1), rpp: AUDIT_RPP };
    return renderToStaticMarkup(<PrefsProvider><AuditView state={st} L={auditList(all, st, env)} users={USER_NAMES} env={env} canExport={can(c.role as RoleKey, 'log.export')} failed={c.sc.includes('a-a-err')}
      onField={noop} onQuery={noop} onClearQuery={noop} onReset={noop} onPage={noop} onRpp={noop} onFilters={noop} onOpen={noop} onExport={noop} onRetry={noop} /></PrefsProvider>);
  }
  if (c.view === 'mylog') {
    const team = v.has('log.view.team') && c.tab === 'team', f = { mper: str(G.mper, '7'), mcat: str(G.mcat), mem: str(G.mem) }, r = mylogList(all, f, team, v);
    return renderToStaticMarkup(<PrefsProvider><MyLogView team={team} hasTeam={v.has('log.view.team')} L={r.L} lim={num(G.lim, 30)} cats={r.cats} members={v.team} mem={f.mem} mcat={f.mcat} mper={f.mper} env={env} failed={c.sc.includes('a-m-err')}
      onTab={noop} onField={noop} onMore={noop} onOpen={noop} onRetry={noop} /></PrefsProvider>);
  }
  if (c.view === 'user') {
    const f = { uper: str(G.uper, '7'), ucat: str(G.ucat), uobj: str(G.uobj) };
    return renderToStaticMarkup(<PrefsProvider><UserLogTab L={userLogList(all, c.name, f)} uper={f.uper} ucat={f.ucat} uobj={f.uobj} env={env} failed={c.sc.includes('a-u-err')} onField={noop} onOpen={noop} onRetry={noop} /></PrefsProvider>);
  }
  if (c.view === 'home') {
    if (!v.has('log.view.own') || v.has('log.view.all')) return '';
    const team = v.has('log.view.team');
    return renderToStaticMarkup(<PrefsProvider><HomeLogCardView team={team} L={homeLogList(all, team, v)} env={env} failed={c.sc.includes('a-h-err')} onViewAll={noop} onRetry={noop} onOpen={noop} /></PrefsProvider>);
  }
  const e = lgFind(c.res.id!, all, D.OPPS);
  if (!e || !lgCanSee(e, v)) return '';
  return renderToStaticMarkup(<PrefsProvider><LogDetailDrawer e={e} priv={lgPrivate(e, v)} env={env} layer={c.under ? 'l2' : ''} onClose={noop} /></PrefsProvider>);
}
function head(c: Case): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table }));
  return renderToStaticMarkup(<PrefsProvider>{c.view === 'audit' ? <AuditHead /> : <MyLogHead />}</PrefsProvider>);
}

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length).toBe(338); expect(g.alog.length).toBe(20); }); });
describe('log screens equal the oracle', () => {
  g.cases.forEach((c, i) => {
    const name = `${i} ${c.view} ${c.role} ${c.lang} ${c.table} ${c.tab} ${JSON.stringify(c.G)} ${c.name || c.res.id || ''} ${c.sc.join('+')}${c.under ? ' under' : ''}`;
    it(name, () => {
      if (c.view === 'audit' || c.view === 'mylog') expect(canon(head(c))).toBe(canon(c.res.head!));
      const got = canon(render(c)), want = canon(c.res.html);
      if (got !== want) { let k = 0; while (k < got.length && got[k] === want[k]) k++; throw new Error('differs at ' + k + '\n got: ' + got.slice(Math.max(0, k - 80), k + 160) + '\nwant: ' + want.slice(Math.max(0, k - 80), k + 160)); }
    });
  });
});

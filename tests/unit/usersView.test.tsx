// M11 slice 11.4: Users & roles (page head, role table, permission matrix, user table, user drawer incl. Log tab) and the save rules equal the prototype's
// (baseline/golden/users.json, tools/m11_capture_users.py).
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { itOracle } from './helpers/rl02';
import golden from '../../baseline/golden/users.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { demoUsers, type DemoUser } from '../../src/domain/admin/users.ts';
import { applyUserEdit, loadUsers, saveUsers, USERS_KEY } from '../../src/domain/admin/usersState.ts';
import { createHomeData } from '../../src/domain/home/data.ts';
import { lgAll, lgSeed, userLogList, type LogEntry } from '../../src/domain/log';
import { can } from '../../src/domain/roles/access.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';
import { RXW_DEF, type RxEnv } from '../../src/domain/rx';
import { DEFAULT_ROLE_MAP, DEMO_IDENTITIES } from '../../src/domain/auth/identity';
import { userRows } from '../../src/domain/org/build';
import { DEMO_ORG } from '../../src/domain/org/demo';
import { UserDrawer, UsersHead, UsersView, USERS_LIST0 } from '../../src/features/admin/UsersView';
import { UserLogTab } from '../../src/features/log/LogViews';
import { canon } from './helpers/canon';

interface Case { k: 'view' | 'drawer'; lang: 'en' | 'id'; table: string; role: RoleKey; sc?: string[]; mut?: boolean; i: number; tab: 'prof' | 'log'; U: { role: RoleKey; status: 'active' | 'inactive' } | null; err: string; log?: boolean; G?: Record<string, string>; res: { head?: string; html: string; viewed?: string; newlog?: LogEntry[] } }
interface Save { role: RoleKey; i: number; r: RoleKey; s: 'active' | 'inactive'; res: { err: string; open: boolean; toast: string | null; users: DemoUser[]; stored: Record<string, [string, string]>; log: { cat: string; a: string; o: unknown; m: unknown; d: unknown; ok: unknown; u: string; r: string }[] } }
const g = golden as unknown as { meta: { pageErrors: string[]; base: DemoUser[]; mut: Record<string, [RoleKey, 'active' | 'inactive']>; counts: number[] }; alog: LogEntry[]; cases: Case[]; saves: Save[] };
const HD = createHomeData(), D = HD.seed, noop = () => undefined;
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });
beforeEach(() => { localStorage.clear(); });

const envOf = (lang: 'en' | 'id') => ({ lang, opps: D.OPPS, acts: D.ACTS, customers: D.CUS });
const seed = lgSeed({ ...envOf('en'), rx: { lang: 'en', flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS } as RxEnv });
const written = g.alog.map((e) => Object.freeze({ ...e }));   // opening the Log tab writes a "log viewed" entry before the list is built (lgLogView), so it is part of the list
const directory = (mut: boolean): DemoUser[] => demoUsers().map((u, i) => { const m = mut ? g.meta.mut[String(i)] : undefined; return [u[0], m ? m[0] : u[1], u[2], m ? m[1] : 'active'] as DemoUser; });
const prefs = (c: { lang: string; table: string }) => localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table }));

function renderCase(c: Case): { head?: string; html: string } {
  prefs({ lang: c.lang, table: c.table });
  const sc = c.sc ?? [];
  if (c.k === 'view') {
    const cfg = sc.includes('r-u-cfg') || sc.includes('r-h-cfg'), noTeam = sc.includes('r-u-team');
    return {
      head: renderToStaticMarkup(<PrefsProvider><UsersHead /></PrefsProvider>),
      html: renderToStaticMarkup(<PrefsProvider><UsersView role={c.role} cfg={cfg} noTeam={noTeam} tsz={c.table} rows={userRows(DEMO_IDENTITIES, DEMO_ORG)} issues={0} map={DEFAULT_ROLE_MAP} sources={[...new Set(DEMO_IDENTITIES.map((i) => i.sourceRole))].map((src) => ({ src, n: DEMO_IDENTITIES.filter((i) => i.sourceRole === src).length }))} canMap onView={noop} onMap={noop} tab='users' ls={USERS_LIST0} onTab={noop} onField={noop} onQuery={noop} onClearQuery={noop} onFilters={noop} onPage={noop} onRpp={noop} onClear={noop} onRetry={noop} onRefresh={noop} /></PrefsProvider>),
    };
  }
  const dir = directory(!!c.mut), u = dir[c.i]!, G = c.G ?? {}, f = { uper: G.uper ?? '7', ucat: G.ucat ?? '', uobj: G.uobj ?? '' };
  const logBody = c.tab === 'log' ? <UserLogTab L={userLogList(lgAll(seed, [...written, ...(c.res.newlog ?? []).map((e) => Object.freeze({ ...e }))]), u[0], f)} uper={f.uper} ucat={f.ucat} uobj={f.uobj} env={envOf(c.lang)} failed={sc.includes('a-u-err')} onField={noop} onOpen={noop} onRetry={noop} /> : null;
  return { html: renderToStaticMarkup(<PrefsProvider><UserDrawer row={userRows(DEMO_IDENTITIES, DEMO_ORG).find((r) => r.name === u[0])!} role={c.role} tab={c.tab} logBody={logBody} canExport={can(c.role, 'log.export')} onTab={noop} onExport={noop} onClose={noop} /></PrefsProvider>) };
}

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length).toBe(g.meta.counts[0]! + g.meta.counts[1]!); expect(g.saves.length).toBe(g.meta.counts[2]); }); });
describe('users page and drawer equal the oracle', () => {
  g.cases.forEach((c, i) => {
    itOracle('usersView', `${i} ${c.k} ${c.role} ${c.lang} ${c.table} ${(c.sc ?? []).join('+')} ${c.k === 'drawer' ? c.i + ' ' + c.tab : ''} ${c.mut ? 'mut' : ''}`, () => {
      const r = renderCase(c);
      const same = (a: string, b: string) => { const got = canon(a), want = canon(b); if (got !== want) { let k = 0; while (k < got.length && got[k] === want[k]) k++; throw new Error('differs at ' + k + '\n got: ' + got.slice(Math.max(0, k - 80), k + 160) + '\nwant: ' + want.slice(Math.max(0, k - 80), k + 160)); } };
      if (c.k === 'view') same(r.head!, c.res.head!);
      same(r.html, c.res.html);
    });
  });
});
describe('saving a user equals the oracle (administrator rule, diff, persisted directory)', () => {
  g.saves.forEach((s, i) => {
    itOracle('usersView', `${i} ${s.role} #${s.i} -> ${s.r}/${s.s}`, () => {
      if (!can(s.role, 'adm.users')) { expect(s.res.open).toBe(true); expect(s.res.log.map((l) => l.a)).toEqual(['denied']); expect(s.res.stored).toEqual({}); return; }
      const before = demoUsers().map((u) => [u[0], u[1], u[2], 'active'] as DemoUser), r = applyUserEdit(before, s.i, s.r, s.s);
      expect(r.err).toBe(s.res.err);
      if (r.err) { expect(s.res.log.filter((l) => l.a === 'user')).toEqual([]); return; }
      expect(r.users).toEqual(s.res.users);
      const logged = s.res.log.filter((l) => l.a === 'user');
      expect(r.diff.length ? [r.diff] : []).toEqual(logged.map((l) => l.d));
      saveUsers(r.users);
      expect(JSON.parse(localStorage.getItem('kora.react.' + USERS_KEY)!)).toEqual(s.res.stored);
      expect(loadUsers()).toEqual(s.res.users);
    });
  });
  it('a stored directory with an unknown role or status is ignored per user', () => {
    localStorage.setItem('kora.react.' + USERS_KEY, JSON.stringify({ 0: ['superuser', 'active'], 1: ['sup', 'gone'], 2: ['adm', 'inactive'] }));
    const u = loadUsers();
    expect(u[0]![1]).toBe('rm'); expect(u[1]![1]).toBe('rm'); expect(u[1]![3]).toBe('active'); expect(u[2]![1]).toBe('adm'); expect(u[2]![3]).toBe('inactive');   // 'mkt' is no longer a role (2026-11-20): a stored 'mkt' is ignored like any unknown role
  });
});

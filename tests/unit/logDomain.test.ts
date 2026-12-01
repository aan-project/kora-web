// M11 slice 11.1: the activity-log write side and queries equal the frozen prototype (baseline/golden/log-domain.json, tools/m11_capture_log.py):
// logA entries (shape, ids, scr, cap 500), lgCanSee / lgPrivate per role, audit / my-log / user-log filters, CSV, lgFind.
import { normAs } from './helpers/canon';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/log-domain.json';
import { createHomeData } from '../../src/domain/home/data.ts';
import { RXW_DEF, type RxEnv } from '../../src/domain/rx';
import {
  ALOG_KEY, ALOG_MAX, appendEntry, auditList, lgAll, lgCanSee, lgCsv, lgDev, lgFind, lgNow, lgPer, lgPrivate, lgSeed, loadAlog, makeEntry, mylogList, saveAlog, userLogList, type LogEntry, type LogViewer,
} from '../../src/domain/log';
import { can, inScope, roleHas, teamMembers } from '../../src/domain/roles/access.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';

const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan', apr: 'Siti Nurhaliza', aud: 'Bambang Hartono', mkt: 'Ratih Anggraeni' };   // the legacy roles still write entries of the oracle (Marketing: removed on 2026-11-20)
interface W { args: [string, string, string, string, string, Record<string, unknown> | null, [string, string, string][] | null, boolean | null, string | null]; scr: string; e: LogEntry }
interface C { role: string; lang: 'en' | 'id'; all: string[]; see: string[]; priv: string[]; audit: { f: Record<string, string>; ids: string[] }[]; my: { team: boolean; f: Record<string, string>; ids: string[]; on: boolean }[]; user: { f: Record<string, string>; ids: string[] }[]; csv: string[][] | null; find: (string | null)[] }
const g = golden as unknown as { meta: { pageErrors: string[]; dev: string }; writes: W[]; alog: LogEntry[]; cases: C[]; caps: { before: number; after: number; first: string; last: string } };
const HD = createHomeData(), D = HD.seed;

function envOf(lang: 'en' | 'id') {
  const rx: RxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS };
  return { lang, opps: D.OPPS, acts: D.ACTS, customers: D.CUS, rx };
}
function viewer(role: string): LogViewer {
  const r = role as RoleKey, name = NAMES[role]!;
  return {
    name, has: (p) => p !== 'log.view.branch' && roleHas(r, p),   // the oracle has no branch log (rule RL-09, 2026-11-19): it is guarded by tests/unit/rules/approval.rules.test.tsx
    team: teamMembers({}),
    objIn: (o) => { if (!o) return false; if (o.t === 'opp') { const x = D.OPPS.find((z) => z.id === o.id); return !!x && inScope(r, x.rm, name); } if (o.t === 'cus') { const c = D.CUS.find((z) => z.id === o.id); return !!c && inScope(r, c.rm, name); } if (o.t === 'act') { const a = D.ACTS.find((z) => z.id === o.id); return !!a && inScope(r, a.rm, name); } return false; },
  };
}
const written = g.alog.map((e) => Object.freeze({ ...e }));
void can;
beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length).toBe(6); expect(g.writes.length).toBe(20); }); });

describe('makeEntry equals logA', () => {
  g.writes.forEach((w, i) => {
    it(`write ${i} ${w.args[0]} ${w.args[2]}.${w.args[3]}`, () => {
      const [role, , cat, a, , m, d, ok, who] = w.args, ob = w.e.o;
      const seq = Number(w.e.id.slice(-4)), name = NAMES[role]!;
      const e = makeEntry({ cat, a, o: ob, m, d, ok: ok as boolean, ...(who === null ? {} : { who }) }, { sess: { name, role }, screen: w.scr, ts: w.e.ts, dev: g.meta.dev, seq });
      expect(JSON.parse(JSON.stringify(e))).toEqual(w.e);
      expect(Object.isFrozen(e)).toBe(true);
    });
  });
  it('logout/login with no session is attributed to the login screen', () => {
    const e = makeEntry({ cat: 'auth', a: 'loginfail', m: { x: 'lg.m.badpw' }, ok: false, who: '—' }, { sess: null, screen: 'x', ts: '2026-10-03T10:15:00', dev: 'd', seq: 1 });
    expect(e.scr).toBe('login'); expect(e.u).toBe('—'); expect(e.r).toBe('');
  });
  it('a write with ok undefined is true; the persisted log keeps the newest 500', () => {
    expect(makeEntry({ cat: 'biz', a: 'take' }, { sess: { name: 'A', role: 'rm' }, screen: 's', ts: '2026-10-03T10:15:00', dev: 'd', seq: 3 }).ok).toBe(true);
    let L: readonly LogEntry[] = written.slice(0, g.caps.before);
    for (let i = 0; i < 510; i++) L = appendEntry(L, makeEntry({ cat: 'biz', a: 'take', m: { ch: 'phone' } }, { sess: { name: 'Andi Wijaya', role: 'rm' }, screen: 'opportunity-list', ts: '2026-10-03T10:15:00', dev: g.meta.dev, seq: L.length + (i + 1 + 20) }));
    expect(L.length).toBe(ALOG_MAX); expect(L.length).toBe(g.caps.after);
  });
  it('lgNow is TODAY at the wall clock; lgDev names browser and OS', () => {
    expect(lgNow(new Date(2026, 9, 3, 10, 15, 7))).toBe('2026-10-03T10:15:07');
    expect(lgDev('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36')).toBe('Chrome · macOS');
    expect(lgDev('Mozilla/5.0 (Windows NT 10.0) Gecko Firefox/120.0')).toBe('Firefox · Windows');
    expect(lgDev('')).toBe('Browser · —');
  });
  it('persists under the React key and filters malformed rows on load', () => {
    saveAlog(written.slice(0, 3)); expect(localStorage.getItem('kora.react.' + ALOG_KEY)).toBeTruthy();
    expect(loadAlog().map((e) => e.id)).toEqual(written.slice(0, 3).map((e) => e.id));
    localStorage.setItem('kora.react.' + ALOG_KEY, JSON.stringify([{ id: 'x' }, null, { ...written[0], cat: 'zzz' }, written[1]]));
    expect(loadAlog().map((e) => e.id)).toEqual([written[1]!.id]);
    localStorage.setItem('kora.react.' + ALOG_KEY, '{"a":1}'); expect(loadAlog()).toEqual([]);
    expect(localStorage.getItem('kora.' + ALOG_KEY)).toBeNull();
  });
});

describe('queries equal the oracle', () => {
  g.cases.forEach((c) => {
    // the prototype builds its seed once (LGSEED) in the language of the first call, here 'en'; the LogProvider does the same
    const env = envOf(c.lang), seed = lgSeed(envOf('en')), all = lgAll(seed, written), v = viewer(c.role);
    it(`${c.role} ${c.lang}: visibility`, () => {
      expect(all.map((e) => e.id)).toEqual(c.all);
      expect(all.filter((e) => lgCanSee(e, v)).map((e) => e.id)).toEqual(c.see);
      expect(all.filter((e) => lgCanSee(e, v) && lgPrivate(e, v)).map((e) => e.id)).toEqual(c.priv);
      expect(lgCanSee(null, v)).toBe(false); expect(lgCanSee(all[0]!, null)).toBe(false);
    });
    it(`${c.role} ${c.lang}: lgFind`, () => {
      const f = ['LOG-C-' + D.OPPS[0]!.id, 'LOG-C-NOPE', 'LOG-S0001', 'NOPE'].map((id) => lgFind(id, all, D.OPPS)?.id ?? null);
      expect(f).toEqual(c.find);
    });
    c.audit.forEach((a, i) => it(`${c.role} ${c.lang}: audit filter ${i} ${JSON.stringify(a.f)}`, () => { expect(auditList(lgAll(seed, written), { per: '7', ...a.f }, env).map((e) => e.id)).toEqual(a.ids); }));
    if (c.csv) it(`${c.role} ${c.lang}: csv`, () => { const got = lgCsv(auditList(all, { per: 'all' }, env), env); got.forEach((r, i) => { if (normAs(JSON.stringify(r)) !== normAs(JSON.stringify(c.csv![i]))) throw new Error('row ' + i + ' ' + JSON.stringify(r) + ' vs ' + JSON.stringify(c.csv![i])); }); expect(got.length).toBe(c.csv!.length); });
    c.user.forEach((a, i) => it(`${c.role} ${c.lang}: user log ${i}`, () => { expect(userLogList(all, 'Andi Wijaya', { uper: '7', ...a.f }).map((e) => e.id)).toEqual(a.ids); }));
    c.my.forEach((a, i) => it(`${c.role} ${c.lang}: my log ${i} ${a.team ? 'team' : 'me'} ${JSON.stringify(a.f)}`, () => {
      const team = a.team && v.has('log.view.team');
      expect(team).toBe(a.on);
      expect(mylogList(all, { mper: '7', ...a.f }, team, v).L.map((e) => e.id)).toEqual(a.ids);
    }));
  });
  it('lgPer', () => { expect(lgPer(written, 'all').length).toBe(written.length); });
});

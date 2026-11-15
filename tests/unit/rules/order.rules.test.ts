// Rule guards: lists of events come newest first (OR-01; owner decision 2026-11-02): the Activity log of a rule, the Activity log of the application and the notifications. Ids: docs/design-system/rules-register.md.
// A failing test here means a rule is broken: do not weaken it.
import { beforeEach, describe, expect, it } from 'vitest';
import { loadHomeData } from '../../../src/domain/home/data';
import { intDefault, intFail } from '../../../src/domain/integration/status';
import { lgSort } from '../../../src/domain/log/seed';
import { ntBuild, type NtCtx } from '../../../src/domain/notifications/notify';
import { srSeed, srSeedMemoReset } from '../../../src/domain/rules';
import { srLogEntries, srSortEvents } from '../../../src/domain/rules/activityLog';
import { TODAY } from '../../../src/domain/time';

const NAME = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni' } as const;
let D: ReturnType<typeof loadHomeData>;
beforeEach(() => { localStorage.clear(); srSeedMemoReset(); D = loadHomeData(); });

describe('newest first [OR-01]', () => {
  it('[OR-01] the Activity log of every seed rule is newest first (day, then the reverse of the order the events were written in)', () => {
    for (const r of srSeed()) { const { entries } = srLogEntries(r as never); for (let i = 1; i < entries.length; i++) expect(entries[i - 1]!.ts >= entries[i]!.ts, `${r.id} ${i}`).toBe(true); }
    const ev = (at: string, act: string) => ({ at, by: 'x', role: 'adm', act, v: 1, note: '', k: 'audit' }), r = { ev: [ev('2026-10-01', 'created'), ev('2026-10-03', 'saved'), ev('2026-10-03', 'published')], rev: null };
    expect(srSortEvents(r as never).map((e) => e.act)).toEqual(['published', 'saved', 'created']);   // the last written event of a day comes first
  });
  it('[OR-01] the Activity log of the application is newest first by time, then by id', () => {
    const e = (id: string, ts: string) => ({ id, ts, u: 'x', r: 'adm', cat: 'biz', a: 'x', o: null, m: null, d: null, ok: true, scr: '', dev: '', ip: '' }) as never;
    expect(lgSort([e('LG-1', '2026-10-01T09:00:00'), e('LG-3', '2026-10-02T08:00:00'), e('LG-2', '2026-10-02T08:00:00'), e('LG-4', '2026-10-02T17:30:00')]).map((x) => x.id)).toEqual(['LG-4', 'LG-3', 'LG-2', 'LG-1']);
  });
  it('[OR-01] the notifications of every role are newest first (the date, then a stable order inside a day)', () => {
    const base = (role: keyof typeof NAME): NtCtx => ({ role, name: NAME[role], actor: NAME[role], today: TODAY, rules: D.rules, run: D.run, int: intFail(intDefault(), 'WMS', true).state, opps: D.seed.OPPS, acts: D.seed.ACTS, log: [], pack: false } as NtCtx);
    for (const role of ['adm', 'rm', 'sup', 'mkt'] as const) { const L = ntBuild(base(role)); for (let i = 1; i < L.length; i++) expect(L[i - 1]!.at >= L[i]!.at, `${role} ${i}`).toBe(true); }
  });
});

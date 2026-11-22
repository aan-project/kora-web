// Rule guards: the notifications of the signed-in account (ids: docs/design-system/rules-register.md, NT-03 to NT-07, owner decision 2026-11-02). Built on the real seed, never copied data.
// A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHomeData } from '../../../src/domain/home/data';
import { intDefault, intFail } from '../../../src/domain/integration/status';
import { NT_CAT, NT_CATS, NT_KINDS, NT_POP_MAX, ntAge, ntSince, ntBadge, ntBuild, type NtCtx } from '../../../src/domain/notifications/notify';
import { NT_READ_KEY, NT_READ_MAX, ntLoadRead, ntSaveRead, ntUser } from '../../../src/domain/notifications/readStore';
import { translate } from '../../../src/i18n';
import { TODAY } from '../../../src/domain/time';

const NAME = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan' } as const;
type R = keyof typeof NAME;
let D: ReturnType<typeof loadHomeData>;
beforeEach(() => { localStorage.clear(); D = loadHomeData(); });
const ctx = (role: R, o: Partial<NtCtx> = {}): NtCtx => ({ role, name: NAME[role], actor: NAME[role], today: TODAY, rules: D.rules, run: D.run, int: intDefault(), opps: D.seed.OPPS, acts: D.seed.ACTS, log: [], pack: false, ...o });
/** SRL-008 was proposed by Ratih Anggraeni (Marketing, removed on 2026-11-20): to keep the case of a rejected proposal an RM owns it here. */
const own8 = (rules: typeof D.rules, over: object = {}) => rules.map((r) => (r.id === 'SRL-008' ? { ...r, owner: NAME.rm, ownerRole: 'rm', ...over } : r)) as never;
const kinds = (role: R, o: Partial<NtCtx> = {}) => ntBuild(ctx(role, o)).map((n) => n.kind);
const run = (held: string[]) => ({ ...D.run, runs: [{ id: 'RUN-9', date: TODAY, by: 'x', rules: [], held, deferred: [], notEvaluable: [], totals: { rules: 10, evaluated: 100, hits: 9, created: 4, opportunities: 4, skippedActive: 0, skippedCooldown: 0, deferred: 0, notEvaluable: 0, held: held.length } }] as never[] });

describe('which notifications an account gets', () => {
  it('[NT-05] the Administrator: approved rules waiting to be published (one per rule, also an open revision of a live rule), held rules and the summary of the last run, a source that is not connected or not fresh, a rule that went into review', () => {
    expect(kinds('adm')).toEqual([]);   // nothing is approved in the seed: a proposal waits for a Branch Manager, not for the Administrator
    const appr = D.rules.map((r) => (r.id === 'SRL-006' ? { ...r, status: 'approved', dec: { kind: 'approved', by: 'Yohanes Setiawan', at: TODAY, reason: '' } } : r.id === 'SRL-004' ? { ...r, rev: { ...r.rev, status: 'approved', dec: { kind: 'approved', by: 'Yohanes Setiawan', at: TODAY, reason: '' } } } : r)) as never;
    expect(kinds('adm', { rules: appr })).toEqual(['approved', 'approved']);   // SRL-004 (revision) and SRL-006
    const st = intFail(intDefault(), 'WMS', true).state, k = kinds('adm', { rules: appr, run: run(['SRL-001']), int: st });
    expect(k).toContain('held'); expect(k).toContain('run'); expect(k).toContain('source'); expect(k.filter((x) => x === 'approved').length).toBe(2); expect(k).not.toContain('proposal');
    const rev = D.rules.map((r) => (r.id === 'SRL-002' ? { ...r, ev: [{ at: TODAY, by: '', role: 'sys', act: 'flagged', v: r.ver, note: '', k: 'audit' }] } : r)) as never;
    expect(kinds('adm', { rules: rev, run: { ...D.run, seen: { ['SRL-002|' + D.rules.find((r) => r.id === 'SRL-002')!.ver]: 'review' } } })).toContain('review');
    expect(kinds('adm', { rules: rev })).not.toContain('review');   // flagged once but not in review now
  });
  it('[NT-05] a proposer (RM, Branch Manager): a rejected proposal with its reason, a published rule, a paused rule, a rule of theirs that was deleted; nothing about the rules of others', () => {
    const r8 = ntBuild(ctx('rm', { rules: own8(D.rules) })).find((n) => n.kind === 'rejected')!; expect(r8.dest).toBe('#/rules/SRL-008'); expect(String(r8.a.why).length).toBeGreaterThan(0);
    const own = (id: string, ev: object) => D.rules.map((r) => (r.id === id ? { ...r, owner: NAME.rm, ev: [ev] } : r)) as never;
    expect(kinds('rm', { rules: own('SRL-003', { at: TODAY, by: 'x', role: 'adm', act: 'activated', v: 1, note: '', k: 'x' }) })).toContain('published');
    expect(kinds('rm', { rules: own('SRL-003', { at: TODAY, by: 'x', role: 'adm', act: 'paused', v: 1, note: '', k: 'x' }) })).toContain('paused');
    const del = { id: 'LG-1', ts: TODAY + 'T09:00:00', u: NAME.rm, r: 'rm', cat: 'biz', a: 'srdelete', o: { t: 'sr', id: 'SRL-020' }, m: { name: 'Idle cash', st: 'draft' }, d: null, ok: true, scr: '', dev: '', ip: '' };
    expect(kinds('rm', { log: [del as never] })).toContain('deleted'); expect(kinds('sup', { log: [del as never] })).not.toContain('deleted'); expect(kinds('rm', { log: [{ ...del, u: 'Someone Else' } as never] })).not.toContain('deleted');
    expect(kinds('rm')).not.toContain('published');   // nothing of the Administrator's work comes to a proposer
  });
  it('[NT-05] the RM: new opportunity assigned, activities due today and overdue, an opportunity about to expire; only their own records', () => {
    const k = kinds('rm'); expect(k).toEqual(expect.arrayContaining(['assigned', 'overdue', 'dueToday']));
    const soon = D.seed.OPPS.map((o) => (o.rm === NAME.rm && o.status === 'assigned' ? { ...o, expiry: TODAY } : o));
    const ex = ntBuild(ctx('rm', { opps: soon })).filter((n) => n.kind === 'expiring'); expect(ex.length).toBeGreaterThan(0); expect(ex.length).toBeLessThanOrEqual(5);
    for (const n of ntBuild(ctx('rm'))) if (n.kind === 'assigned') expect(D.seed.OPPS.find((o) => o.id === String(n.a.id))!.rm).toBe(NAME.rm);
    expect(kinds('adm')).not.toEqual(expect.arrayContaining(['overdue', 'assigned']));
  });
  it('[NT-05] the Branch Manager: a proposal of someone else waiting for a decision (not their own) and one line for the activities of the team that are overdue; nothing of the RM or the Administrator', () => {
    const n = ntBuild(ctx('sup')); expect(n.map((x) => x.kind).sort()).toEqual(['proposal', 'teamLate']); expect(Number(n.find((x) => x.kind === 'teamLate')!.a.n)).toBeGreaterThan(0);   // the seed: the revision of SRL-004 proposed by Maya Putri; SRL-006 and SRL-009 are their own
    expect(n.find((x) => x.kind === 'proposal')!.dest).toBe('#/rules/SRL-004'); expect(kinds('sup')).not.toEqual(expect.arrayContaining(['assigned', 'overdue']));
  });
  it('[NT-05] a role that is not concerned gets nothing: the RM has no proposal to decide, nothing approved or held in the seed, and no rejected proposal while it is not the owner', () => {
    expect(kinds('rm')).not.toContain('rejected'); expect(kinds('rm', { rules: own8(D.rules) })).toContain('rejected');
    for (const r of ['rm'] as R[]) for (const x of ntBuild(ctx(r))) expect(['proposal', 'approved', 'held', 'source', 'run', 'review']).not.toContain(x.kind);
    for (const x of ntBuild(ctx('sup'))) expect(['approved', 'held', 'source', 'run', 'review']).not.toContain(x.kind);
  });
  it('[NT-05] the list is newest first, ties by id, and the same input gives the same list; an id is stable (the read state depends on it)', () => {
    const a = ntBuild(ctx('adm', { run: run(['SRL-001']) })), b = ntBuild(ctx('adm', { run: run(['SRL-001']) }));
    expect(a).toEqual(b); for (let i = 1; i < a.length; i++) expect(a[i - 1]!.at >= a[i]!.at).toBe(true);
    expect(new Set(a.map((n) => n.id)).size).toBe(a.length); expect(a.every((n) => (NT_KINDS as readonly string[]).includes(n.kind))).toBe(true);
  });
});

describe('what a notification is made of', () => {
  it('[NT-03] it is derived: the records are not changed, nothing is written to the browser and no seed record is added', () => {
    const before = JSON.stringify([D.rules, D.run, D.seed.OPPS, D.seed.ACTS]); ntBuild(ctx('adm')); ntBuild(ctx('rm')); ntBuild(ctx('sup'));
    expect(JSON.stringify([D.rules, D.run, D.seed.OPPS, D.seed.ACTS])).toBe(before); expect(localStorage.length).toBe(0);
  });
  it('[NT-06] the age comes from the demo clock passed in, never from the system clock: the sources do not read Date.now or new Date(), and a hostile system clock changes nothing', () => {
    for (const f of ['src/domain/notifications/notify.ts', 'src/features/notifications/useNotifications.ts']) expect(readFileSync(f, 'utf8')).not.toMatch(/Date\.now|new Date\(\)/);
    const spy = vi.spyOn(Date, 'now').mockImplementation(() => { throw new Error('system clock read'); });
    expect(() => ntBuild(ctx('adm'))).not.toThrow(); spy.mockRestore();
    expect(ntAge('2026-10-01', '2026-10-03')).toBe(2); expect(ntAge('2026-10-03', '2026-10-03')).toBe(0); expect(ntAge('2026-10-05', '2026-10-03')).toBe(0);
  });
  it('[NT-07] the texts carry only business values: the name of a rule, an opportunity id, a product, a count, the name of the proposer; never a customer name, id, contact or any personal or medical detail', () => {
    const all = (['adm', 'rm', 'sup', 'mkt'] as R[]).flatMap((r) => ntBuild(ctx(r, { run: run(['SRL-001']) })));
    const cust = D.seed.CUS.flatMap((c) => [c.name, c.id]).filter((x) => x && x.length > 3);
    for (const n of all) { const txt = JSON.stringify(n.a); for (const c of cust) expect(txt, n.id).not.toContain(c); expect(Object.keys(n.a).filter((k) => /cid|cust|phone|email|address|medical|health/i.test(k))).toEqual([]); }
  });
  it('[NT-06] every kind has a title and a summary in English and Indonesian, and the bell and the panel have their texts', () => {
    for (const l of ['en', 'id'] as const) {
      for (const k of NT_KINDS) for (const s of ['t', 'd']) expect(translate(l, `nt.${k}.${s}`), `${l} nt.${k}.${s}`).not.toBe(`nt.${k}.${s}`);
      for (const k of ['bell', 'bell.n', 'live', 'live0', 't', 'markAll', 'empty.t', 'empty.d', 'unread', 'ago.0', 'ago.1', 'ago.n', 'expiring.d0']) expect(translate(l, 'nt.' + k), `${l} nt.${k}`).not.toBe('nt.' + k);
    }
    expect(translate('en', 'nt.markAll')).not.toBe(translate('id', 'nt.markAll'));
  });
});

describe('the badge and the read state', () => {
  it('[NT-01] the badge: nothing at 0, the number from 1 to 9, "9+" above', () => { expect([0, -1, 1, 5, 9, 10, 99].map(ntBadge)).toEqual(['', '', '1', '5', '9', '9+', '9+']); });
  it('[NT-04] the read state is kept per account under one key of the browser, read back identically, and an account never sees the marks of another', () => {
    const a = ntUser('rm', 'a@x.id', 'A'), b = ntUser('adm', 'a@x.id', 'A'); expect(a).not.toBe(b);
    expect(ntLoadRead(a)).toEqual([]); expect(ntSaveRead(a, ['x', 'y', 'x'])).toBe(true); expect(ntLoadRead(a)).toEqual(['x', 'y']); expect(ntLoadRead(b)).toEqual([]);
    expect(localStorage.getItem('kora.react.' + NT_READ_KEY)).toContain('"x"'); expect(Object.keys(localStorage).filter((k) => k.includes('notif'))).toEqual(['kora.react.' + NT_READ_KEY]);
  });
  it('[NT-04] ids no longer in the list are dropped, the list is capped, and a value that is not valid is ignored', () => {
    ntSaveRead('u', ['a', 'b', 'c'], ['b', 'c']); expect(ntLoadRead('u')).toEqual(['b', 'c']);
    ntSaveRead('u', Array.from({ length: NT_READ_MAX + 20 }, (_, i) => 'i' + i)); expect(ntLoadRead('u').length).toBe(NT_READ_MAX);
    for (const bad of ['[]', '"x"', '{"u":"str"}', '{"u":[1,2]}', 'not json']) { localStorage.setItem('kora.react.' + NT_READ_KEY, bad); expect(ntLoadRead('u')).toEqual([]); }
  });
});

describe('the categories and the dropdown', () => {
  it('[NT-10] every kind has one category (Rules, Data or Work), each category is used, the labels exist in both languages, and the dropdown shows five rows at most', () => {
    expect(Object.keys(NT_CAT).sort()).toEqual([...NT_KINDS].sort()); for (const k of NT_KINDS) expect(NT_CATS).toContain(NT_CAT[k]);
    for (const c of NT_CATS) expect(NT_KINDS.some((k) => NT_CAT[k] === c), c).toBe(true);
    expect(NT_CATS).toEqual(['rules', 'data', 'work']); expect(NT_POP_MAX).toBe(5);
    for (const l of ['en', 'id'] as const) for (const k of ['all', 'rules', 'data', 'work']) expect(translate(l, 'nt.cat.' + k), `${l} ${k}`).not.toBe('nt.cat.' + k);
    for (const l of ['en', 'id'] as const) expect(translate(l, 'nt.viewAll')).not.toBe('nt.viewAll');
    expect(NT_CAT.proposal).toBe('rules'); expect(NT_CAT.source).toBe('data'); expect(NT_CAT.overdue).toBe('work'); expect(NT_CAT.teamLate).toBe('work'); expect(NT_CAT.run).toBe('data');
  });
});

describe('the window of three months and the layout', () => {
  it('[NT-11] only the last 3 months are listed: an older fact is dropped, one inside the window stays; the label exists in both languages', () => {
    expect(ntSince('2026-10-03')).toBe('2026-07-03');
    const old = D.rules.map((r) => (r.id === 'SRL-008' ? { ...r, updated: '2026-06-01' } : r)) as never, fresh = D.rules.map((r) => (r.id === 'SRL-008' ? { ...r, updated: '2026-07-04' } : r)) as never;
    expect(kinds('rm', { rules: own8(old as never) })).not.toContain('rejected'); expect(kinds('rm', { rules: own8(fresh as never) })).toContain('rejected');
    for (const l of ['en', 'id'] as const) expect(translate(l, 'nt.window')).not.toBe('nt.window');
  });
  it('[NT-12] the layout: the body of a drawer has a 16px gap, a notification row has no radius, the drawer header group has no margin, and a menu button sets no colour', () => {
    const css = (f: string) => readFileSync('src/design-system/styles/' + f, 'utf8');
    expect(css('08-drawer.css')).toMatch(/\.db\{[^}]*gap:16px\}/); expect(css('07-layout.css')).toMatch(/\.pop \.btn\{width:100%;justify-content:flex-start\}/);
    const n = css('63-notifications.css'), row = /\.nti\{[^}]*\}/.exec(n)![0]; expect(row).not.toMatch(/border-radius/); expect(n).not.toMatch(/\.nph-d\{[^}]*margin/);
    expect(n).not.toMatch(/\.npop \.nph \.btn\{[^}]*color/);
  });
});

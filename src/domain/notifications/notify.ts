// Notifications of the signed-in account (rules NT-01 to NT-10, owner decision 2026-11-02, Phase C). Pure: every notification is DERIVED from the records the app already keeps
// (rules and their events, the daily run, the state of the source systems, opportunities, activities, the activity log); nothing is stored here and no seed record is added.
// "Now" is the demo clock passed in by the caller (`TODAY`, rule RN-12), never the system clock. In production these would come from a notification service (docs/notifications.md).
import type { LeaveState } from '../handover/leave.ts';
import type { Activity, Opportunity } from '../data/types.ts';
import type { ExecutionRequest } from '../execution/request.ts';
import { intOptRows, intRows, type IntState } from '../integration/status.ts';
import type { LogEntry } from '../log/catalog.ts';
import type { SrRule } from '../rules/model.ts';
import type { RunState } from '../rules/runStore.ts';
import { inScope } from '../roles/access.ts';
import type { RoleKey } from '../roles/roles.ts';

export const NT_KINDS = ['proposal', 'approved', 'held', 'source', 'run', 'review', 'published', 'rejected', 'paused', 'deleted', 'assigned', 'overdue', 'dueToday', 'expiring', 'teamLate', 'execOverdue', 'execFailed', 'execFailedAdm', 'execConfirmed', 'handover', 'handoverNone', 'handoverReject', 'handoverDecided'] as const;
export type NtKind = (typeof NT_KINDS)[number];
/** The icon (Material Icons outlined) and the intent of the tile for each kind. */
export const NT_ICON: Readonly<Record<NtKind, readonly [string, string]>> = {
  proposal: ['rule', 'brand'], approved: ['task_alt', 'success'], held: ['pause_circle', 'warning'], source: ['link_off', 'warning'], run: ['sync', 'brand'], review: ['flag', 'warning'], published: ['check_circle', 'success'],
  rejected: ['cancel', 'danger'], paused: ['pause_circle', 'warning'], deleted: ['delete', 'neutral'], assigned: ['lightbulb', 'brand'], overdue: ['alarm', 'danger'], dueToday: ['today', 'warning'],
  expiring: ['hourglass_bottom', 'warning'], teamLate: ['groups', 'danger'],
  execOverdue: ['alarm', 'danger'], execFailed: ['forward_to_inbox', 'danger'], execFailedAdm: ['forward_to_inbox', 'danger'], execConfirmed: ['verified', 'success'],   // rules XR-08
  handover: ['swap_horiz', 'brand'], handoverNone: ['person_off', 'warning'],   // rule HO-06
  handoverReject: ['front_hand', 'warning'], handoverDecided: ['how_to_reg', 'brand'],   // rule HO-08
};
/** The category of each kind: the tabs of the panel (Rules: what happens to a rule; Data: the source systems and the daily run; Work: opportunities and activities). */
export const NT_CATS = ['rules', 'data', 'work'] as const;
export type NtCat = (typeof NT_CATS)[number];
export const NT_CAT: Readonly<Record<NtKind, NtCat>> = {
  proposal: 'rules', approved: 'rules', held: 'rules', review: 'rules', published: 'rules', rejected: 'rules', paused: 'rules', deleted: 'rules', source: 'data', run: 'data',
  assigned: 'work', overdue: 'work', dueToday: 'work', expiring: 'work', teamLate: 'work', execOverdue: 'work', execFailed: 'work', execConfirmed: 'work', execFailedAdm: 'data', handover: 'work', handoverNone: 'work', handoverReject: 'work', handoverDecided: 'work',
};
/** The popover of the bell shows at most this many notifications: the newest that are unread. */
export const NT_POP_MAX = 5;
/** Only the last 3 months are listed (rule NT-11): the date three calendar months before `today`. */
export const ntSince = (today: string): string => { const d = new Date(today + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 3); return d.toISOString().slice(0, 10); };
/** `at`: the date (YYYY-MM-DD) the thing happened or was found; `dest`: the hash it opens; `a`: the values of the text (names and numbers of the business, never a customer name or a personal or medical detail). */
export interface Notif { id: string; kind: NtKind; at: string; dest: string; a: Readonly<Record<string, string | number>> }

export interface NtCtx {
  role: RoleKey; /** name of the signed-in person (records of a relationship manager carry it) */ name: string; /** the demo person of the role (the owner of the rules, the actor of the events) */ actor: string;
  today: string; rules: readonly SrRule[]; run: RunState; int: IntState; opps: readonly Opportunity[]; acts: readonly Activity[]; log: readonly LogEntry[]; /** the pack of entities is on: the sixth source counts */ pack: boolean;
  /** the execution requests (rule XR-08): who is reminded of what */ exec?: readonly ExecutionRequest[];
  /** the handovers of absent people (rule HO-06) */ leave?: LeaveState;
}
const CAP = 5, DAY = 864e5;
const days = (a: string, b: string): number => Math.round((Date.parse(a) - Date.parse(b)) / DAY);

/** Every notification the account is concerned with, newest first (ties by id, so the order never moves). */
export function ntBuild(c: NtCtx): Notif[] {
  const out: Notif[] = [], add = (n: Notif) => { out.push(n); };
  const adm = c.role === 'adm', recent = (d: string) => days(c.today, d) >= 0 && days(c.today, d) <= 14;
  if (adm) {
    for (const r of c.rules) {
      const p = r.status === 'approved' ? r : r.rev && r.rev.status === 'approved' ? r.rev : null;   // rule RL-02: the Administrator publishes what a Branch Manager approved
      if (p) { const by = String((p as { dec?: { by?: string } }).dec?.by ?? ''), at = String((p as { dec?: { at?: string } }).dec?.at ?? p.updated ?? c.today); add({ id: `approved:${r.id}:${at}`, kind: 'approved', at, dest: '#/rules/' + r.id, a: { name: r.name, by } }); }
    }
    const last = c.run.runs[c.run.runs.length - 1];
    if (last) {
      for (const id of last.held ?? []) { const r = c.rules.find((x) => x.id === id); if (r) add({ id: `held:${id}:${last.id}`, kind: 'held', at: last.date, dest: '#/rules/' + id, a: { name: r.name } }); }
      add({ id: `run:${last.id}`, kind: 'run', at: last.date, dest: '#/rules', a: { n: last.totals.created, o: last.totals.opportunities, h: last.totals.held, r: last.totals.rules } });
    }
    for (const row of [...intRows(c.int, c.today), ...(c.pack ? intOptRows(c.int, c.today) : [])]) {
      if (row.conn === 'connected' && row.data === 'fresh') continue;
      add({ id: `source:${row.name}:${row.conn}:${row.last ?? ''}`, kind: 'source', at: c.today, dest: '#/integration/sources', a: { name: row.name, conn: row.conn, data: row.data, age: row.age } });
    }
    for (const r of c.rules) {   // a rule version that went into review (performance flag, rule PM-12): the event the app already writes
      const f = [...(r.ev ?? [])].reverse().find((e) => e.act === 'flagged');
      if (f && c.run.seen[`${r.id}|${f.v}`] === 'review') add({ id: `review:${r.id}:${f.v}`, kind: 'review', at: f.at, dest: '#/rules/' + r.id, a: { name: r.name, v: f.v } });
    }
  } else {
    for (const r of c.rules) {
      if (r.owner !== c.actor && r.rev?.owner !== c.actor) continue;
      if (r.status === 'rejected') add({ id: `rejected:${r.id}:${r.ver}:${r.updated}`, kind: 'rejected', at: r.updated, dest: '#/rules/' + r.id, a: { name: r.name, why: r.rej || '' } });   // while it stays rejected (rule RL-03: the reason is the decision)
      for (const e of r.ev ?? []) {
        if (!recent(e.at)) continue;
        if (e.act === 'activated' || e.act === 'published') add({ id: `published:${r.id}:${e.v}:${e.at}`, kind: 'published', at: e.at, dest: '#/rules/' + r.id, a: { name: r.name, id: r.id } });
        else if (e.act === 'paused') add({ id: `paused:${r.id}:${e.at}`, kind: 'paused', at: e.at, dest: '#/rules/' + r.id, a: { name: r.name, id: r.id } });
      }
    }
    for (const e of c.log) {   // a rule of this person that was deleted is gone from the list: only the activity log still knows it
      if (e.a !== 'srdelete' || e.u !== c.name || e.r !== c.role) continue;
      const at = String(e.ts).slice(0, 10); if (!recent(at)) continue;
      add({ id: `deleted:${e.id}`, kind: 'deleted', at, dest: '#/rules', a: { name: String(e.m?.name ?? e.o?.id ?? ''), st: String(e.m?.st ?? '') } });
    }
  }
  if (c.role === 'rm') {
    const mine = c.opps.filter((o) => o.rm === c.name);
    for (const o of mine.filter((x) => x.status === 'new' && recent(x.created)).sort((a, b) => (a.created < b.created ? 1 : -1)).slice(0, CAP)) add({ id: `assigned:${o.id}`, kind: 'assigned', at: o.created, dest: '#/opportunities/' + o.id, a: { id: o.id, product: o.product } });
    for (const o of mine.filter((x) => ['new', 'in_progress'].includes(x.status) && days(x.expiry, c.today) >= 0 && days(x.expiry, c.today) <= 3).sort((a, b) => (a.expiry < b.expiry ? -1 : 1)).slice(0, CAP)) add({ id: `expiring:${o.id}:${o.expiry}`, kind: 'expiring', at: c.today, dest: '#/opportunities/' + o.id, a: { id: o.id, product: o.product, d: days(o.expiry, c.today) } });
    const open = c.acts.filter((a) => a.rm === c.name && a.state !== 'done');
    const late = open.filter((a) => days(a.due, c.today) < 0), now = open.filter((a) => days(a.due, c.today) === 0);
    if (late.length) add({ id: `overdue:${c.today}:${late.length}`, kind: 'overdue', at: c.today, dest: '#/activities', a: { n: late.length } });
    if (now.length) add({ id: `dueToday:${c.today}:${now.length}`, kind: 'dueToday', at: c.today, dest: '#/activities', a: { n: now.length } });
  }
  if (c.role === 'sup') {
    for (const r of c.rules) {   // rule RL-02: a proposal waits for the Branch Manager, never the one they made themselves
      const p = r.status === 'proposed' ? r : r.rev && r.rev.status === 'proposed' ? r.rev : null;
      if (!p) continue;
      const by = String((p as { submitted?: { by?: string } }).submitted?.by ?? p.owner ?? ''), at = String((p as { submitted?: { at?: string } }).submitted?.at ?? p.updated ?? c.today);
      if (by !== c.actor) add({ id: `proposal:${r.id}:${at}`, kind: 'proposal', at, dest: '#/rules/' + r.id, a: { name: r.name, by } });
    }
    const team = c.acts.filter((a) => a.state !== 'done' && days(a.due, c.today) < 0 && inScope(c.role, a.rm, c.name));
    if (team.length) add({ id: `teamLate:${c.today}:${team.length}`, kind: 'teamLate', at: c.today, dest: '#/activities', a: { n: team.length, rms: new Set(team.map((a) => a.rm)).size } });
  }
  const ho = c.leave?.items ?? [];   // rule HO-06: the substitute is told of the task; the Branch Manager of a task nobody could take
  if (c.role === 'rm') for (const h of ho.filter((x) => x.status === 'active' && x.to === c.name).slice(0, CAP)) add({ id: `handover:${h.act}:${h.to}:${h.made}`, kind: 'handover', at: h.made, dest: '#/activities', a: { id: h.act, from: h.from } });
  if (c.role === 'sup') for (const h of ho.filter((x) => x.status === 'none' && inScope(c.role, x.from, c.name)).slice(0, CAP)) add({ id: `handoverNone:${h.act}:${h.made}`, kind: 'handoverNone', at: h.made, dest: '#/activities', a: { id: h.act, from: h.from } });
  if (c.role === 'sup') for (const h of ho.filter((x) => x.status === 'rejected' && x.rej && inScope(c.role, x.from, c.name)).slice(0, CAP)) add({ id: `handoverReject:${h.act}:${h.rej!.by}:${h.rej!.at}`, kind: 'handoverReject', at: h.rej!.at, dest: '#/activities', a: { id: h.act, from: h.rej!.by } });   // HO-08
  if (c.role === 'rm') for (const h of ho.filter((x) => x.status !== 'rejected' && x.dec && x.rej?.by === c.name).slice(0, CAP)) add({ id: `handoverDecided:${h.act}:${h.dec!.at}:${h.rej!.by}`, kind: 'handoverDecided', at: h.dec!.at, dest: '#/activities', a: { id: h.act, to: h.dec!.to ?? '', why: h.dec!.why ?? '' } });
  const ex = c.exec ?? [];   // rule XR-08: overdue -> the RM and the Branch Manager, email failed -> the RM (resend) and the Administrator (a count), confirmed -> the RM
  if (c.role === 'rm' || c.role === 'sup') {
    const mine = ex.filter((r) => (c.role === 'rm' ? r.rm === c.name : inScope(c.role, r.rm, c.name)));
    for (const r of mine.filter((x) => x.status === 'sent' && c.today > x.dueAt).slice(0, CAP)) add({ id: `execOverdue:${r.id}:${r.dueAt}`, kind: 'execOverdue', at: c.today, dest: '#/opportunities/' + r.oppId, a: { id: r.id } });
    if (c.role === 'rm') {
      for (const r of mine.filter((x) => x.status === 'failed').slice(0, CAP)) add({ id: `execFailed:${r.id}`, kind: 'execFailed', at: r.events[r.events.length - 1]?.at ?? r.agreedAt, dest: '#/opportunities/' + r.oppId, a: { id: r.id } });
      for (const r of mine.filter((x) => x.status === 'confirmed' && x.confirmedAt && recent(x.confirmedAt)).slice(0, CAP)) add({ id: `execConfirmed:${r.id}`, kind: 'execConfirmed', at: r.confirmedAt!, dest: '#/opportunities/' + r.oppId, a: { id: r.id } });
    }
  }
  if (adm) { const f = ex.filter((x) => x.status === 'failed').length; if (f) add({ id: `execFailedAdm:${c.today}:${f}`, kind: 'execFailedAdm', at: c.today, dest: '#/integration/routing', a: { n: f } }); }
  const since = ntSince(c.today);
  return out.filter((n) => n.at >= since).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? -1 : 1));
}

/** Days from `at` to `today` (never negative): 0 today, 1 yesterday. */
export const ntAge = (at: string, today: string): number => Math.max(0, days(today, at));
/** The badge of the bell: nothing at 0, the number up to 9, "9+" above. */
export const ntBadge = (n: number): string => (n <= 0 ? '' : n > 9 ? '9+' : String(n));

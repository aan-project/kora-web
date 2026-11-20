// Signal rules, workflow (prototype actors and permissions, the row menu, srSaveForm / srPublish / srReject (RL-03; the prototype's srDecide and srAssign are gone with the maker-checker, RL-02) / srToggle / srActivate / srArchive / srDiscard / srWithdraw / srRestore / srDup / srReset,
// and the execution monitor). Commands change the rules in place, like the prototype, and return what the page must do next (toast, activity-log entries, error key, navigation).
// Asynchronous steps (the fake API) stay in the page: a command is split into a synchronous `check` and an `apply` that the page runs when the fake call succeeds.
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import { TODAY, dAdd } from '../data/dates.ts';
import { fill } from '../../i18n/fill.ts';
import type { DemoUser } from '../admin/users.ts';
import { statusOf } from '../admin/usersState.ts';
import { nextId } from '../marketing/seed.ts';
import { areaName, inAreas, ruleAreas, userArea } from '../areas/areas.ts';
import { roleHas } from '../roles/access.ts';
import type { RoleKey } from '../roles/roles.ts';
import type { Product } from '../rx/catalog.ts';
import { rcEqual } from './recommendation.ts';
import { srEval, SR_NOFX, type SrData, type SrEval, type SrFx } from './eval.ts';
import { SR_LV, SR_WF, srApply, srClone, srContent, srContentDiff, srDerive, srRekey, type SrRule } from './model.ts';
import { srSeed } from './seed.ts';
import { srSubEligible } from './sub.ts';
import { srEv, srErr, srFindings, srForm, srJumpErr, srReady, type SrFormState } from './validate.ts';

export interface SrLogReq { cat: string; a: string; o: { t: 'sr'; id: string }; m: Record<string, unknown> | null; d: [string, string, string][] | null; ok: boolean; who: string }
export interface SrToast { key: string; vars?: Record<string, string | number>; danger?: boolean }
export interface SrOut { ok: boolean; denied?: string; toast?: SrToast; logs: SrLogReq[]; err?: string; nav?: string; ask?: { k: string; id: string }; render?: boolean; [k: string]: any }
export interface SrCtx { /** product catalogue for the Recommendation candidates check; null = it could not be loaded (rule RC-05) */ cat?: readonly Product[] | null; rules: SrRule[]; role: RoleKey; actor: string; lang: Lang; d: SrData; fx: SrFx; users?: readonly DemoUser[]; /** HH:MM of the device clock, stamped on the events this command writes (rule AL-04); absent in tests */ tm?: string }

/* ---------------- actors and permissions ---------------- */
/** The demo user of the current role (the role switcher changes the role, not the signed-in name). */
export const srActor = (users: readonly DemoUser[], role: RoleKey, sessName: string): string => { const u = users.find((x) => x[1] === role && statusOf(x) === 'active'); return u ? u[0] : sessName; };
export const srWork = (r: SrRule): SrRule | NonNullable<SrRule['rev']> | null => r.rev || (SR_WF.includes(r.status) ? r : null);
export const srIsAdm = (role: RoleKey): boolean => roleHas(role, 'adm.signals');
export const srSeeAll = (role: RoleKey): boolean => roleHas(role, 'adm.signals');
/** Rule RL-02: a role that approves (`sig.approve`, the Branch Manager) also sees every proposal, approved and rejected rule (never the drafts of others). */
const srSeenByApprover = (r: SrRule, role: RoleKey): boolean => { const w = srWork(r); return roleHas(role, 'sig.approve') && !!w && ['proposed', 'approved', 'rejected'].includes(w.status); };
/** Rule AR-04: the areas of a rule or of its open work item (a revision may change them). */
export const srAreasOf = (r: SrRule): readonly string[] => ruleAreas((r.rev as { areas?: string[] } | null)?.areas ? (r.rev as { areas?: string[] }) : r);
/** Rule AR-04: does the person work in an area of the rule? The Administrator, who is in no area, is in all of them. */
export const srAreaOk = (r: SrRule, role: RoleKey, actor: string): boolean => srSeeAll(role) || inAreas(srAreasOf(r), userArea(actor)) || inAreas(ruleAreas(r), userArea(actor));
export const srVisible = (r: SrRule, role: RoleKey, actor: string): boolean => srAreaOk(r, role, actor) && (srSeeAll(role) || ['active', 'paused', 'scheduled'].includes(r.status) || r.owner === actor || !!(r.rev && r.rev.owner === actor) || srSeenByApprover(r, role));
/** Rule AR-05: a Branch Manager decides on a proposal of someone else for his area, never on a rule made by the Administrator (the Administrator publishes it directly). */
export const srCanDecide = (r: SrRule, role: RoleKey, actor: string): boolean => { const w = srWork(r); if (!w || w.status !== 'proposed' || srProposer(w) === actor) return false; if (r.parent) return roleHas(role, 'sig.publish'); return roleHas(role, 'sig.approve') && w.ownerRole !== 'adm' && srAreaOk(r, role, actor); };   // rule SB-02: a sub rule is decided by the Administrator, never by a Branch Manager
/** The permission that decides a proposal: the Administrator for a sub rule (rule SB-02), the Branch Manager for every other rule (rule RL-02). */
const srDecidePerm = (r: SrRule | undefined): string => (r && r.parent ? 'sig.publish' : 'sig.approve');
/** Rule AR-05: what the Administrator can publish: an approved rule, or a rule the Administrator made (no approval). */
export const srPublishable = (r: SrRule): boolean => { const w = srWork(r); return !!w && (w.status === 'approved' || (w.ownerRole === 'adm' && ['draft', 'proposed'].includes(w.status))); };
/** Rule RL-02: the person who proposed the work item (the one who sent it for approval; the owner when that is not stored). Nobody approves or rejects what they proposed themselves. */
export const srProposer = (w: { owner?: string; submitted?: { by?: string } | null; [k: string]: unknown } | null): string => (w && ((w.submitted && w.submitted.by) || w.owner)) || '';
export function srCanEdit(r: SrRule | null, role: RoleKey, actor: string): boolean {
  if (!roleHas(role, 'sig.propose')) return false;
  if (!r) return true;
  const w = srWork(r);
  if (w) return w.owner === actor && ['draft', 'rejected'].includes(w.status);
  return ['active', 'paused'].includes(r.status);
}
export const srEditPerm = (): string => 'sig.propose';
export const srQLabel = (r: SrRule): string => { const w = srWork(r); return w ? w.status : r.status; };

/** Rule RL-08: who may delete a rule. Only a draft, a proposal or a rejected rule (never one that is published, scheduled, paused or archived), never a rule of the demo seed or of the pack R01-R20 (the pack has its own command), by the person who made it or by an Administrator. */
let seedIds: ReadonlySet<string> | null = null;
const isSeedRule = (id: string): boolean => (seedIds ??= new Set(srSeed().map((x) => x.id))).has(id);
export const SR_DELETABLE: readonly string[] = ['draft', 'proposed', 'approved', 'rejected'];
export function srCanDelete(r: SrRule, role: RoleKey, actor: string): boolean {
  if (!roleHas(role, 'sig.propose') || !SR_DELETABLE.includes(r.status) || isSeedRule(r.id) || (r as { pack?: unknown }).pack) return false;
  return roleHas(role, 'sig.publish') || r.owner === actor;
}

/** Row menu items: [action, icon]. */
export function srMenuItems(r: SrRule | undefined, role: RoleKey, actor: string, rulesOf: readonly SrRule[] = []): [string, string][] {
  if (!r) return [];
  const L: [string, string][] = [], w = srWork(r), st = w ? w.status : '';
  if (srCanEdit(r, role, actor)) L.push([w ? 'srEdit' : (['active', 'paused'].includes(r.status) ? 'srPropose' : 'srEdit'), 'edit']);
  if (srCanDecide(r, role, actor)) { L.push(['srApprove', 'check_circle']); L.push(['srReject', 'block']); }   // rules RL-02, RL-03: the Branch Manager decides, never on their own proposal
  if (roleHas(role, 'sig.publish') && srPublishable(r)) L.push(['srPublish', 'publish']);   // rule RL-02: the Administrator publishes what was approved
  if (w && w.owner === actor && st === 'proposed' && roleHas(role, 'sig.propose')) L.push(['srWithdraw', 'undo']);
  if (r.rev && (r.rev.owner === actor || roleHas(role, 'sig.publish')) && ['draft', 'rejected'].includes(r.rev.status)) L.push(['srDiscard', 'delete_outline']);
  if (srCanDelete(r, role, actor)) L.push(['srDelete', 'delete']);   // rule RL-08
  if (roleHas(role, 'sig.approve') && r.status === 'active' && srSubEligible(r as never, rulesOf, userArea(actor))) L.push(['srSub', 'call_split']);   // rule SB-01
  if (roleHas(role, 'sig.propose') && r.status !== 'archived') L.push(['srDup', 'content_copy']);
  if (roleHas(role, 'sig.publish') && ['active', 'paused'].includes(r.status)) L.push([r.status === 'active' ? 'srPause' : 'srResume', r.status === 'active' ? 'pause_circle' : 'play_circle']);
  if (roleHas(role, 'sig.publish') && r.status === 'scheduled') L.push(['srActivate', 'play_circle']);
  if (roleHas(role, 'sig.publish') && ['active', 'paused', 'scheduled'].includes(r.status) && !r.rev) L.push(['srArchive', 'inventory_2']);
  return L;
}
/** The primary action of the detail header: [label key, icon, action] or null (prototype srPrimary). */
export function srPrimary(x: SrRule, role: RoleKey, actor: string): { label: string; icon: string; act: string; perm: string } | null {
  const w = srWork(x), st = w ? w.status : '';
  if (srCanDecide(x, role, actor)) return { label: 'sr.approve', icon: 'check_circle', act: 'srapprove', perm: 'sig.approve' };
  if (roleHas(role, 'sig.publish') && srPublishable(x)) return { label: 'sr.pub', icon: 'publish', act: 'srpublish', perm: 'sig.publish' };
  if (srCanEdit(x, role, actor)) return { label: w ? (st === 'draft' ? 'sr.edit' : 'sr.revise') : 'sr.propChange', icon: 'edit', act: 'sredit', perm: srEditPerm() };
  return null;
}

/* ---------------- helpers ---------------- */
const log = (c: SrCtx, cat: string, a: string, id: string, m: Record<string, unknown> | null, d: [string, string, string][] | null, ok: boolean): SrLogReq => ({ cat, a, o: { t: 'sr', id }, m, d, ok, who: c.actor });
const T = (c: SrCtx, k: string): string => translate(c.lang, k);
export const srGone = (): SrOut => ({ ok: false, toast: { key: 'sr.goneT', danger: true }, logs: [], render: true });
const ev = (c: SrCtx, r: SrRule, act: string, o: { v?: number; note?: string }): void => srEv(r, act, { by: c.actor, role: c.role, ...(c.tm ? { tm: c.tm } : {}), ...o });
const perm = (c: SrCtx, p: string): SrOut | null => (roleHas(c.role, p) ? null : { ok: false, denied: p, toast: { key: 'perm.action' }, logs: [] });
const byId = (c: SrCtx, id: string): SrRule | undefined => c.rules.find((x) => x.id === id);

/* ---------------- publish ---------------- */
/** The work item becomes the live version (immutable once published). */
export function srPublishInto(r: SrRule, c: SrCtx): SrLogReq {
  const w = srWork(r) as any, wasPaused = r.status === 'paused', old = r.ver ? srContent(r) : null, au = w.owner, note = w.note || '';
  if (w !== r) { srApply(r, srContent(w)); r.rev = null; }
  r.ver = (r.ver || 0) + 1;
  const first = r.ver === 1 && r.from && r.from > TODAY;
  r.status = first ? 'scheduled' : (wasPaused ? 'paused' : 'active');
  const cur = srContent(r);
  r.hist = (r.hist || []).concat([{ v: r.ver, date: TODAY, by: c.actor, au, act: 'publish', snap: cur as any, ap: null }]);
  r.rej = ''; r.dec = null; r.submitted = null; r.sim = null; r.note = note;
  srDerive(r); r.updated = TODAY;
  ev(c, r, first ? 'scheduled' : 'published', { v: r.ver });
  const ch = old ? srContentDiff(old as any, cur as any, c.lang) : [];
  return log(c, 'cfg', 'srpublish', r.id, null, ch.length ? ch : null, true);
}
/** Detail-page publish, synchronous checks. Returns null when the page may go on to the fake API call. */
export function srPublishCheck(id: string, confirmed: boolean, c: SrCtx): SrOut | null {
  const d = perm(c, 'sig.publish'); if (d) return d;
  const r = byId(c, id);
  if (!r || !srVisible(r, c.role, c.actor)) return { ok: false, toast: { key: 'sr.goneT', danger: true }, logs: [] };
  const w = srWork(r);
  if (!w) return { ok: false, err: 'nothing', toast: { key: 'sr.e.nothing', danger: true }, logs: [], render: true };
  if (!srPublishable(r)) return { ok: false, err: 'preapp', toast: { key: 'sr.e.preapp', danger: true }, logs: [log(c, 'deny', 'srpublish', id, { why: 'not publishable' }, null, false)], render: true };   // a rejected proposal is revised by its owner first (rule RL-03)
  const content = (w === r ? r : Object.assign({}, w, { id: r.id })) as any, E = srErr(content, true, r.id, c.rules, c.fx, c.cat);
  if (E.cond || E.grp || E.conds || E.src || E.map || srReady(content, c.d, c.fx, c.lang).st === 'blocked') return { ok: false, err: 'pubblock', toast: { key: 'sr.rv.pubBlocked', danger: true }, logs: [], render: true };
  if (!confirmed) { const e = srEval(content, c.d, {}, c.fx); if (e.flood) return { ok: false, ask: { k: 'publishflood', id }, logs: [] }; }
  return null;
}
export function srPublishApply(id: string, c: SrCtx): SrOut {
  const r = byId(c, id) as SrRule;
  const l = srPublishInto(r, c);
  return { ok: true, logs: [l], toast: { key: 'sr.toast.publish', vars: { n: r.name } } };
}

/* ---------------- approval of a proposal (rule RL-02) ---------------- */
/** A Branch Manager approves a proposal; the Administrator publishes it afterwards. Nobody approves their own proposal (rule RL-06). Synchronous checks; null when the page may go on to the fake API call. */
export function srApproveCheck(id: string, c: SrCtx): SrOut | null {
  const r = byId(c, id), w = r && srWork(r), d = perm(c, srDecidePerm(r)); if (d) return d;
  if (!r || !srVisible(r, c.role, c.actor)) return { ok: false, toast: { key: 'sr.goneT', danger: true }, logs: [] };
  if (!w || w.status !== 'proposed') return { ok: false, err: 'trans', logs: [], render: true };
  if (srProposer(w) === c.actor) return { ok: false, err: 'self', toast: { key: 'sr.e.self', danger: true }, logs: [log(c, 'deny', 'srapprove', id, { why: 'own proposal' }, null, false)], render: true };
  if (!srCanDecide(r, c.role, c.actor)) return { ok: false, toast: { key: 'perm.action' }, logs: [log(c, 'deny', 'srapprove', id, { why: w.ownerRole === 'adm' ? 'rule of the Administrator' : 'not your area' }, null, false)], render: true };
  return null;
}
export function srApproveApply(id: string, c: SrCtx): SrOut {
  const r = byId(c, id) as SrRule, w = srWork(r) as any, vn = w.n || 0;
  w.status = 'approved'; w.dec = { kind: 'approved', by: c.actor, at: TODAY, reason: '' }; w.rej = ''; r.updated = TODAY;
  ev(c, r, 'approved', { v: vn });
  return { ok: true, logs: [log(c, 'biz', 'srapprove', r.id, null, null, true)], toast: { key: 'sr.toast.approve', vars: { n: r.name } }, render: true };
}

/* ---------------- rejection of a proposal (rule RL-03) ---------------- */
/** A Branch Manager rejects a proposal with a reason (required; rule RL-03). The proposer sees the reason, revises the rule and sends it again. Nobody rejects their own proposal (rule RL-06). */
export function srRejectCheck(id: string, reason: string, c: SrCtx): SrOut | null {
  const r = byId(c, id), w = r && srWork(r), d = perm(c, srDecidePerm(r)); if (d) return d;
  if (!r || !srVisible(r, c.role, c.actor)) return { ok: false, toast: { key: 'sr.goneT', danger: true }, logs: [] };
  if (!w || w.status !== 'proposed') return { ok: false, err: 'trans', logs: [], render: true };
  if (srProposer(w) === c.actor) return { ok: false, err: 'self', toast: { key: 'sr.e.self', danger: true }, logs: [log(c, 'deny', 'srreject', id, { why: 'own proposal' }, null, false)], render: true };
  if (!srCanDecide(r, c.role, c.actor)) return { ok: false, toast: { key: 'perm.action' }, logs: [log(c, 'deny', 'srreject', id, { why: w.ownerRole === 'adm' ? 'rule of the Administrator' : 'not your area' }, null, false)], render: true };
  if (!String(reason || '').trim()) return { ok: false, touched: true, logs: [], render: true };
  return null;
}
export function srRejectApply(id: string, reason0: string, c: SrCtx): SrOut {
  const r = byId(c, id) as SrRule, w = srWork(r) as any, reason = String(reason0 || '').trim(), vn = w.n || 0;
  const csig = JSON.stringify([srContent(w === r ? r : w), w.note]);
  w.status = 'rejected'; w.dec = { kind: 'rejected', by: c.actor, at: TODAY, reason, csig }; w.rej = reason;
  ev(c, r, 'rejected', { v: vn, note: reason }); r.updated = TODAY;
  return { ok: true, logs: [log(c, 'biz', 'srreject', r.id, { r: reason }, null, true)], toast: { key: 'sr.toast.reject' } };
}

/* ---------------- single-step commands ---------------- */
export function srToggle(id: string, c: SrCtx): SrOut {
  const d = perm(c, 'sig.publish'); if (d) return d;
  const r = byId(c, id); if (!r || !['active', 'paused'].includes(r.status)) return srGone();
  const on = r.status === 'paused'; r.status = on ? 'active' : 'paused'; r.updated = TODAY;
  r.hist = (r.hist || []).concat([{ v: r.ver, date: TODAY, by: c.actor, au: c.actor, act: on ? 'resume' : 'pause', snap: null as any, ap: null }]);
  ev(c, r, on ? 'resumed' : 'paused', { v: r.ver });
  return { ok: true, logs: [log(c, 'cfg', on ? 'srresume' : 'srpause', r.id, null, null, true)], toast: { key: on ? 'sr.toast.resume' : 'sr.toast.pause', vars: { n: r.name } }, render: true };
}
export function srActivate(id: string, c: SrCtx): SrOut {
  const d = perm(c, 'sig.publish'); if (d) return d;
  const r = byId(c, id); if (!r || r.status !== 'scheduled') return srGone();
  r.status = 'active'; r.updated = TODAY; ev(c, r, 'activated', { v: r.ver });
  return { ok: true, logs: [log(c, 'cfg', 'srresume', r.id, null, null, true)], toast: { key: 'sr.toast.resume', vars: { n: r.name } }, render: true };
}
export function srArchive(id: string, c: SrCtx): SrOut {
  const d = perm(c, 'sig.publish'); if (d) return d;
  const r = byId(c, id); if (!r || !['active', 'paused', 'scheduled'].includes(r.status) || r.rev) return srGone();
  r.status = 'archived'; r.updated = TODAY; ev(c, r, 'archived', { v: r.ver });
  return { ok: true, logs: [log(c, 'cfg', 'srarchive', r.id, null, null, true)], toast: { key: 'sr.toast.archive', vars: { n: r.name } }, render: true };
}
export function srDiscard(id: string, c: SrCtx): SrOut {
  const r = byId(c, id); if (!r || !r.rev) return srGone();
  if (!(r.rev.owner === c.actor && roleHas(c.role, 'sig.propose')) && !roleHas(c.role, 'sig.publish')) return { ok: false, toast: { key: 'perm.action' }, logs: [] };
  const n = r.rev.n; r.rev = null; r.updated = TODAY; ev(c, r, 'discarded', { v: n });
  return { ok: true, logs: [log(c, 'biz', 'srdiscard', r.id, null, null, true)], toast: { key: 'sr.toast.discard' }, render: true };
}
/** Rule RL-08: deletes a rule that is a draft, a proposal or rejected (a hard delete, like the pack command: the rule leaves the library, the Proposal tab, the counts and the address; the activity log keeps who, when, which rule and its status). */
export function srDelete(id: string, c: SrCtx): SrOut {
  const d = perm(c, 'sig.propose'); if (d) return d;
  const r = byId(c, id); if (!r || !srVisible(r, c.role, c.actor)) return srGone();
  if (!srCanDelete(r, c.role, c.actor)) {
    const mine = r.owner === c.actor || roleHas(c.role, 'sig.publish');
    return { ok: false, toast: { key: mine ? 'sr.e.nodelete' : 'perm.action', danger: true }, logs: [log(c, 'deny', 'srdelete', id, { why: mine ? 'not deletable' : 'not the maker' }, null, false)], render: true };
  }
  c.rules.splice(c.rules.indexOf(r), 1);
  return { ok: true, logs: [log(c, 'biz', 'srdelete', id, { name: r.name, st: r.status }, null, true)], toast: { key: 'sr.toast.delete', vars: { n: r.name } }, nav: '#/rules', render: true };
}
/** Rule SB-01: a Branch Manager makes a draft sub rule of a live rule of the Administrator, for his own area (a copy of the parent with the area locked to his; the editor opens on it). */
export function srSub(id: string, c: SrCtx): SrOut {
  const d = perm(c, 'sig.approve'); if (d) return d;
  const r = byId(c, id); if (!r || !srVisible(r, c.role, c.actor)) return srGone();
  const area = userArea(c.actor);
  if (!area || !srSubEligible(r as never, c.rules, area)) return { ok: false, toast: { key: 'sr.e.nosub', danger: true }, logs: [log(c, 'deny', 'srsub', id, { why: 'not eligible' }, null, false)], render: true };
  const C = srContent(r) as any, an = areaName(area); let nm = fill(T(c, 'sr.sub.name'), { n: r.name, a: an }), i = 1;
  while (c.rules.some((x) => x.name.toLowerCase() === nm.toLowerCase())) nm = fill(T(c, 'sr.sub.name'), { n: r.name, a: an }) + ' ' + (++i);
  const tree = srRekey(srClone(C.tree));
  const n: SrRule = Object.assign(C, { id: nextId('SRL', c.rules), name: nm, tree, kind: 'signal', status: 'draft', ver: 0, owner: c.actor, ownerRole: c.role, created: TODAY, updated: TODAY, note: '', rej: '', hist: [], ev: [], rev: null, parent: r.id, areas: [area] });
  n.ev = [{ at: TODAY, by: c.actor, role: c.role, act: 'created', v: 0, note: fill(T(c, 'sr.sub.note'), { id: r.id, a: an }), k: 'draft', ...(c.tm ? { tm: c.tm } : {}) }]; srDerive(n);
  c.rules.push(n);
  return { ok: true, logs: [log(c, 'biz', 'srsub', n.id, { parent: r.id, area }, null, true)], toast: { key: 'sr.toast.sub', vars: { id: n.id } }, nav: '#/rules/' + n.id + '/edit' };
}
export function srWithdraw(id: string, c: SrCtx): SrOut {
  const d = perm(c, 'sig.propose'); if (d) return d;
  const r = byId(c, id), w = r && (srWork(r) as any);
  if (!r || !w || w.status !== 'proposed' || w.owner !== c.actor) return { ok: false, toast: { key: 'perm.action' }, logs: [] };
  w.status = 'draft'; w.submitted = null; r.updated = TODAY; ev(c, r, 'withdrawn', { v: w.n || 0 });
  return { ok: true, logs: [log(c, 'biz', 'srwithdraw', r.id, null, null, true)], toast: { key: 'sr.toast.withdraw' }, render: true };
}
export function srRestore(id: string, v: number, c: SrCtx): SrOut {
  const d = perm(c, 'sig.publish'); if (d) return d;
  const r = byId(c, id), h = r && (r.hist || []).find((z) => z.v === Number(v) && z.snap);
  if (!r || !h) return srGone();
  if (!['active', 'paused'].includes(r.status) || r.rev) return { ok: false, toast: { key: 'sr.e.rbBlock', danger: true }, logs: [] };
  if (c.fx('srrbfail')) return { ok: false, toast: { key: 'sr.e.rbfail', danger: true }, logs: [log(c, 'cfg', 'srrestore', r.id, { v: Number(v) }, null, false)] };
  const old = srContent(r); Object.assign(r, srClone(h.snap)); if (!h.snap.rc) delete r.rc; if (!h.snap.scope) delete r.scope; if (!h.snap.relationBlocks) delete r.relationBlocks; if (!h.snap.anyOf) delete r.anyOf; srDerive(r); r.ver = (r.ver || 0) + 1; r.updated = TODAY;   // rule PE-11: a scope or relation blocks the version does not have is removed
  const ch = srContentDiff(old as any, h.snap as any, c.lang);
  r.hist = (r.hist || []).concat([{ v: r.ver, date: TODAY, by: c.actor, au: c.actor, act: 'restore', snap: srContent(r) as any, from: Number(v), ap: null } as any]);
  ev(c, r, 'rolledback', { v: r.ver, note: fill(T(c, 'sr.ev.rbN'), { a: Number(v), b: r.ver }) });
  return { ok: true, logs: [log(c, 'cfg', 'srrestore', r.id, { v: Number(v) }, ch.length ? ch : null, true)], toast: { key: 'sr.toast.restore', vars: { v: Number(v), n: r.ver } }, render: true };
}
export function srDup(id: string, c: SrCtx): SrOut {
  const d = perm(c, 'sig.propose'); if (d) return d;
  const r = byId(c, id); if (!r || !srVisible(r, c.role, c.actor)) return srGone();
  const C = srContent(r) as any; let nm = fill(T(c, 'sr.dup.name'), { n: r.name }), i = 1;
  while (c.rules.some((x) => x.name.toLowerCase() === nm.toLowerCase())) nm = fill(T(c, 'sr.dup.name'), { n: r.name }) + ' ' + (++i);
  const tree = srRekey(srClone(C.tree));
  const n: SrRule = Object.assign(C, { id: nextId('SRL', c.rules), name: nm, tree, kind: 'signal', status: 'draft', ver: 0, owner: c.actor, ownerRole: c.role, created: TODAY, updated: TODAY, note: '', rej: '', hist: [], ev: [], rev: null });
  n.ev = [{ at: TODAY, by: c.actor, role: c.role, act: 'duplicated', v: 0, note: fill(T(c, 'sr.dup.note'), { id: r.id }), k: 'draft', ...(c.tm ? { tm: c.tm } : {}) }]; srDerive(n);
  c.rules.push(n);
  return { ok: true, logs: [log(c, 'biz', 'srsave', n.id, null, null, true)], toast: { key: 'sr.toast.dup', vars: { id: n.id } }, nav: '#/rules/' + n.id + '/edit' };
}

/* ---------------- save / submit / publish from the editor ---------------- */
/** Rule AR-05: a rule is saved or sent for approval; only the Administrator publishes from the editor, and only a rule the Administrator made (every other rule is published after a Branch Manager approved it, RL-02). */
export type SrSaveKind = 'save' | 'submit' | 'publish';
/** Rule AR-02: an RM, a Branch Manager or Marketing makes a rule for the own area only (never several, never all); null when the areas are right. */
const srAreaOwn = (role: RoleKey, actor: string, areas?: readonly string[], was?: readonly string[]): SrOut | null => {
  if (role === 'adm' || !areas) return null; const own = userArea(actor), same = !!was && was.length === areas.length && was.every((a, i) => a === areas[i]), ok = same || (!!own && areas.length === 1 && areas[0] === own);   // an unchanged list is left alone (a rule that was made for every area stays so)
  return ok ? null : { ok: false, err: 'area', toast: { key: 'sr.e.area', danger: true }, logs: [{ cat: 'deny', a: 'srsave', o: { t: 'sr', id: '' }, m: { why: 'not the own area' }, d: null, ok: false, who: actor }] };
};
export interface SrSaveCheck { stop: boolean; out?: SrOut; touched: true; full: boolean; err: string; jump: number | null; flood: boolean }
/** Synchronous part of the editor's Save / Propose / Publish. `stop` means the page must not call the fake API. */
export function srSaveCheck(kind: SrSaveKind, S: SrFormState, confirmed: boolean, c: SrCtx): SrSaveCheck {
  const base = { touched: true as const, full: kind !== 'save', err: '', jump: null as number | null, flood: false };
  const ex = S.id ? byId(c, S.id) ?? null : null;
  const d = perm(c, kind === 'publish' ? 'sig.publish' : 'sig.propose'); if (d) return { ...base, stop: true, out: d, touched: true };
  if (kind === 'publish' && ex && srWork(ex) && (srWork(ex) as { ownerRole?: string }).ownerRole !== 'adm') return { ...base, stop: true, out: { ok: false, denied: 'sig.publish', toast: { key: 'perm.action' }, logs: [] } };   // rule AR-05
  { const own = srAreaOwn(c.role, c.actor, (S as { areas?: string[] }).areas, ex ? srAreasOf(ex) : undefined); if (own) return { ...base, stop: true, out: own, touched: true }; }   // rule AR-02
  if (ex && !srCanEdit(ex, c.role, c.actor)) return { ...base, stop: true, out: { ok: false, toast: { key: 'perm.action' }, logs: [] } };
  const R = srForm(S), E = srErr(R, base.full, S.id || undefined, c.rules, c.fx, c.cat), w: any = ex ? srWork(ex) : null;
  if (kind === 'save') ['cond', 'conds', 'src', 'map', 'recs', 'rc', 'w', 'grp', 'obj'].forEach((k) => { delete E[k]; });
  if (kind !== 'save' && w && w.status === 'rejected' && w.dec && (c.fx('srresub') || JSON.stringify([srContent(R as any), R.note]) === w.dec.csig)) return { ...base, stop: true, err: 'resub' };
  if (Object.keys(E).length) return { ...base, stop: true, err: E.src && Object.keys(E).length === 1 ? 'src' : '', jump: srJumpErr(E) };
  if (kind === 'publish' && !confirmed) { const e = srEval(R as any, c.d, {}, c.fx); if (e.flood) return { ...base, stop: true, flood: true }; }
  if (kind !== 'save') { const F = srFindings(R, S.id || undefined, null, { rules: c.rules, d: c.d, fx: c.fx, lang: c.lang, cat: c.cat }); if (F.nErr) return { ...base, stop: true, jump: srJumpErr(E) }; }
  return { ...base, stop: false };
}
export interface SrSaveApply { out: SrOut; id: string; status: string; ver: number; hist: SrRule['hist']; fresh: boolean; kind: SrSaveKind }
/** Applies a save after the fake API succeeded. */
export function srSaveApply(kind: SrSaveKind, S: SrFormState & { dupOf?: string }, c: SrCtx): SrSaveApply {
  const R = srForm(S) as any, ex = S.id ? byId(c, S.id) ?? null : null, logs: SrLogReq[] = [];
  let r = ex, fresh = false;
  if (!r) {
    r = { id: nextId('SRL', c.rules), name: R.name, type: R.type, kind: 'signal', status: 'draft', ver: 0, owner: c.actor, ownerRole: c.role, created: TODAY, updated: TODAY, hist: [], ev: [], rev: null, rej: '', note: '', tree: srClone(R.tree), sev: R.sev, why: '', from: '', to: '', g: R.g, w: null, recs: null, miss: 'ne', obj: '', tags: [], review: '' } as unknown as SrRule;
    c.rules.push(r); ev(c, r, S.dupOf ? 'duplicated' : 'created', { note: S.dupOf ? S.dupOf : '' }); fresh = true;
  }
  let wk: any = srWork(r);
  if (!wk) { wk = r.rev = { n: r.ver + 1, status: 'draft', owner: c.actor, ownerRole: c.role, created: TODAY, updated: TODAY, note: '', rej: '', ev: [] } as any; ev(c, r, 'rev_started', { v: wk.n }); }
  const C = srContent(R), rcWas = (wk as { rc?: unknown }).rc as never, scWas = JSON.stringify([(wk as { scope?: unknown }).scope ?? null, (wk as { relationBlocks?: unknown }).relationBlocks ?? null, (wk as { anyOf?: unknown }).anyOf ?? null]); srApply(wk, C); wk.note = R.note; wk.updated = TODAY; r.updated = TODAY;
  if (wk === r) srDerive(r);
  const vn = wk.n || 0, was = wk.status;
  if (!fresh && !rcEqual(rcWas, C.rc)) ev(c, r, 'rcchanged', { v: vn });
  if (!fresh && scWas !== JSON.stringify([C.scope ?? null, C.relationBlocks ?? null, C.anyOf ?? null])) ev(c, r, 'scopechanged', { v: vn });   // rule PE-11
  if (kind === 'save') {
    ev(c, r, 'saved', { v: vn });   // a rejected proposal stays rejected until its owner sends it again: the reason stays in view (rule RL-03)
 logs.push(log(c, 'biz', 'srsave', r.id, null, null, true));
  } else if (kind === 'submit') {
    const e: SrEval = srEval(R, c.d, {}, c.fx); wk.status = 'proposed'; wk.rej = ''; wk.submitted = { by: c.actor, at: TODAY }; wk.sim = { at: TODAY, m: e.matched, e: e.evald, ne: e.ne };
    ev(c, r, was === 'rejected' ? 'resubmitted' : 'submitted', { v: vn }); logs.push(log(c, 'biz', 'srpropose', r.id, null, null, true));
  } else {
    logs.push(srPublishInto(r, c));
  }
  const cur = srWork(r) || r;
  return { out: { ok: true, logs, toast: { key: kind === 'save' ? 'sr.toast.save' : 'sr.toast.' + kind, ...(kind === 'publish' ? { vars: { n: r.name } } : {}) }, nav: kind === 'save' && fresh ? '#/rules/' + r.id + '/edit' : undefined }, id: r.id, status: cur.status, ver: r.ver, hist: r.hist, fresh, kind };
}

/* ---------------- reset (Admin) ---------------- */
export const srResetCheck = (c: SrCtx): SrOut | null => perm(c, 'adm.signals');
export const srResetLog = (c: SrCtx): SrLogReq => log(c, 'cfg', 'srreset', '', null, null, true);

/* ---------------- execution monitor (simulated history derived from the demo data) ---------------- */
export const srHash = (s: string): number => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
export interface SrExecDay { d: string; ev: number; m: number; ne: number; err: number }
export interface SrExec { days: SrExecDay[]; last: SrExecDay; ev: SrEval; chg: SrRule['hist'][number] | undefined; safe: number; ver: number }
export function srExec(r: SrRule, d: SrData, fx: SrFx = SR_NOFX): SrExec {
  const e = srEval(r, d, {}, fx), ps = (r.hist || []).map((h) => h.date).sort(), first = ps[0] || dAdd(-1), days: SrExecDay[] = [];
  for (let i = 13; i >= 0; i--) {
    const dt = dAdd(-1 - i); if (dt < first) continue;
    const k = (srHash(r.id + dt) % 100) / 100;
    if (i === 0) days.push({ d: dt, ev: e.evald, m: e.matched, ne: e.ne, err: fx('srrun') ? 1 : 0 });
    else { const m = Math.max(0, Math.round(e.matched * (0.8 + 0.4 * k))), ne = Math.round(k * 3); days.push({ d: dt, ev: d.CUS.length - ne, m, ne, err: 0 }); }
  }
  const last = days[days.length - 1] || { d: dAdd(-1), ev: e.evald, m: e.matched, ne: e.ne, err: 0 };
  const chg = (r.hist || []).filter((h) => h.date >= dAdd(-14)).slice(-1)[0];
  return { days, last, ev: e, chg, safe: e.nCool + e.nDef + e.nEx + (e.flood ? 1 : 0), ver: r.ver };
}
export { SR_LV };

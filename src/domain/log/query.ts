// Who may see an entry and the audit / my-log lists (prototype lgCanSee / lgPrivate / lgPer / auditList / mylogList / lgRole / lgCsv). Pure.
import { translate, type Lang } from '../../i18n';
import { addDays } from '../../lib/text.ts';
import { TODAY } from '../data/dates.ts';
import { LEGACY_ROLE_KEYS, ROLES } from '../roles/roles.ts';
import { LG_CATS, LG_OBJ, LG_OWN, LG_TEAM, type LogEntry, type LogObj } from './catalog.ts';
import { lgMeta, lgObj, lgTitle, lgWho, type LogLabelEnv } from './seed.ts';

export interface LogViewer {
  name: string; has(perm: string): boolean; team: readonly string[];
  /** can this viewer see the record an entry points at (opportunity / customer / activity in scope)? */
  objIn(o: LogObj | null): boolean;
}
export function lgCanSee(e: LogEntry | null, v: LogViewer | null): boolean {
  if (!v || !e) return false;
  if (v.has('log.view.all')) return true;
  if (e.u === v.name && v.has('log.view.own') && LG_OWN.includes(e.cat)) return true;
  if (v.has('log.view.branch') && v.team.includes(e.u)) return true;   // rule RL-09: the Branch Manager reads every category of the people of the branch (the old Auditor right, handed over 2026-11-19)
  if (v.has('log.view.team') && v.team.includes(e.u) && LG_TEAM.includes(e.cat)) return true;
  return LG_OBJ.includes(e.cat) && v.objIn(e.o);
}
export const lgPrivate = (e: LogEntry, v: LogViewer | null): boolean => !!v && (v.has('log.view.all') || e.u === v.name);
/** Period filter: '7' / '30' days back from TODAY, or 'all'. */
export const lgPer = (L: readonly LogEntry[], p: string): readonly LogEntry[] => (p === 'all' ? L : L.filter((e) => e.ts.slice(0, 10) >= addDays(TODAY, -(Number(p) - 1))));

/** `qf` narrows the search to one field (rule TB-17): `user`, `act` (action and its detail) or `obj`; anything else, or nothing, searches all of them as before. */
export interface AuditFilter { q?: string; qf?: string; per?: string; u?: string; cat?: string; res?: string }
export function auditList(all: readonly LogEntry[], G: AuditFilter, env: LogLabelEnv): readonly LogEntry[] {
  const q = (G.q || '').trim().toLowerCase(), lang = env.lang;
  let L = lgPer(all, G.per || '7');
  if (G.u) L = L.filter((e) => (G.u === '__sys' ? !e.u || e.r === 'sys' : e.u === G.u));
  if (G.cat) L = L.filter((e) => e.cat === G.cat);
  if (G.res) L = L.filter((e) => (G.res === 'ok' ? e.ok === true : e.ok === false));
  if (q) {
    const hay = (e: LogEntry): string[] => (G.qf === 'user' ? [lgWho(e, lang)] : G.qf === 'act' ? [lgTitle(e, lang), lgMeta(e, lang)] : G.qf === 'obj' ? [lgObj(e, env)] : [lgWho(e, lang), lgTitle(e, lang), lgObj(e, env), lgMeta(e, lang), e.id]);
    L = L.filter((e) => hay(e).join(' ').toLowerCase().includes(q));
  }
  return L;
}
export interface MyLogFilter { mper?: string; mcat?: string; mem?: string }
/** My activity history: `team` = the Branch Manager's team tab. Returns the list and the categories offered in the filter. */
export function mylogList(all: readonly LogEntry[], G: MyLogFilter, team: boolean, v: LogViewer): { L: readonly LogEntry[]; cats: readonly string[] } {
  let L: readonly LogEntry[] = all.filter((e) => (team ? v.team.includes(e.u) && (v.has('log.view.branch') || LG_TEAM.includes(e.cat)) : e.u === v.name && (v.has('log.view.all') || LG_OWN.includes(e.cat))));
  L = lgPer(L, G.mper || '7');
  if (G.mcat) L = L.filter((e) => e.cat === G.mcat);
  if (team && G.mem) L = L.filter((e) => e.u === G.mem);
  return { L, cats: team ? (v.has('log.view.branch') ? LG_CATS : LG_TEAM) : v.has('log.view.all') ? LG_CATS : LG_OWN };
}
/** Activity history of one user (the Log tab of the user drawer). */
export function userLogList(all: readonly LogEntry[], name: string, G: { uper?: string; ucat?: string; uobj?: string }): readonly LogEntry[] {
  let L = lgPer(all.filter((e) => e.u === name), G.uper || '7');
  if (G.ucat) L = L.filter((e) => e.cat === G.ucat);
  if (G.uobj) L = L.filter((e) => e.o && e.o.t === G.uobj);
  return L;
}
export const lgRole = (e: LogEntry, lang: Lang): string => (e.r === 'sys' ? translate(lang, 'lg.auto') : (ROLES as Record<string, unknown>)[e.r] || LEGACY_ROLE_KEYS.includes(e.r) ? translate(lang, 'role.' + e.r + '.name') : translate(lang, 'lg.unknown'));
export function lgCsv(L: readonly LogEntry[], env: LogLabelEnv): string[][] {
  const lang = env.lang, t = (k: string) => translate(lang, k);
  return [[t('lg.th.time'), t('lg.th.user'), t('lg.th.role'), t('lg.th.cat'), t('lg.th.act'), t('lg.th.obj'), t('lg.th.detail'), t('lg.th.res'), 'ID']].concat(
    L.map((e) => [e.ts.replace('T', ' '), lgWho(e, lang), lgRole(e, lang), t('lg.c.' + e.cat), lgTitle(e, lang), lgObj(e, env), lgMeta(e, lang), e.ok === null ? '' : t(e.ok ? 'lg.ok' : 'lg.fail'), e.id]));
}
/** CSV text of the log export (prototype downloadCSV): BOM, comma separated, quoted when needed, LF lines. File: `kora-activity-log-<TODAY>.csv`. */
export function lgCsvFile(rows: readonly (readonly string[])[]): { csv: string; file: string } {
  const q = (v: string) => (/[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
  return { csv: '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\n'), file: 'kora-activity-log-' + TODAY + '.csv' };
}
/** Home "latest activity": the user's own business entries (RM, Marketing) or the team's (Branch Manager), newest five. */
export const homeLogList = (all: readonly LogEntry[], team: boolean, v: LogViewer): LogEntry[] => all.filter((e) => LG_TEAM.includes(e.cat) && (team ? v.team.includes(e.u) : e.u === v.name)).slice(0, 5);

// Read side of the activity log (prototype lgSeed / lgCreated / lgSort / lgHistFor / lgMeta / lgObj / lgDay). Pure: records, language and the recommendation environment are explicit.
// Writing entries (logA) and the persisted log belong to M11 (domain/log + audit); until then the history of a record is the seeded demo history plus its "created" entry.
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { dfmt, rpv } from '../data/format.ts';
import { TODAY } from '../data/dates.ts';
import type { Activity, Customer, Opportunity } from '../data/types.ts';
import { rxFor, rxTitle, type RxEnv } from '../rx';
import { addDays } from '../../lib/text.ts';
import { LG_IP, LG_OBJ, type LogEntry, type LogObj } from './catalog.ts';

export interface LogEnv { lang: Lang; opps: readonly Opportunity[]; acts: readonly Activity[]; customers: readonly Customer[]; rx: RxEnv }

export function lgSeed(env: LogEnv): readonly LogEntry[] {
  const L: LogEntry[] = [], day = (n: number) => addDays(TODAY, -n), { opps: OPPS, acts: ACTS, lang } = env;
  const add = (n: number, tm: string, u: string, r: string, cat: string, a: string, o?: LogObj | null, m?: Record<string, unknown> | null, d?: [string, string, string][] | null, ok: boolean | null = true) => {
    L.push(Object.freeze({ id: 'LOG-S' + String(L.length + 1).padStart(4, '0'), ts: day(n) + 'T' + tm + ':00', u, r, cat, a, o: o || null, m: m || null, d: d || null, ok, scr: '', dev: 'Chrome · Windows', ip: LG_IP, seed: true }));
  };
  const op = (rm: string, i = 0) => { const x = OPPS.filter((o) => o.rm === rm); return x.length ? x[i % x.length]! : OPPS[0]!; };
  const ac = (rm: string, i = 0) => { const x = ACTS.filter((a) => a.rm === rm); return x.length ? x[i % x.length]! : ACTS[0]!; };
  const A0 = op('Andi Wijaya'), A1 = op('Andi Wijaya', 1), R0 = op('Rizky Pratama'), D0 = op('Dewi Lestari'), M0 = op('Maya Putri');
  const o_ = (o: Opportunity): LogObj => ({ t: 'opp', id: o.id }), R = rxFor(A0, env.rx), top = R.ranked[0];
  const title = (r: Parameters<typeof rxTitle>[0]) => rxTitle(r, env.rx.opps, env.rx.catalog, lang);
  const F = ['needs', 'signal'];
  add(0, '08:41', 'a.wijaya', '', 'auth', 'loginfail', null, { x: 'lg.m.locked' }, null, false);
  add(0, '08:58', 'Andi Wijaya', 'rm', 'auth', 'login', null, { dev: 'Chrome · Windows' });
  add(0, '09:02', 'Yohanes Setiawan', 'sup', 'biz', 'assign', o_(R0), { to: 'Rizky Pratama' });
  add(0, '09:15', 'Andi Wijaya', 'rm', 'deny', 'denied', o_(R0), { p: 'opp.assign' }, null, false);
  add(0, '10:02', 'Andi Wijaya', 'rm', 'exp', 'export', { t: 'file', id: 'kora-opportunities-' + TODAY + '.csv' }, { n: 24 });
  add(0, '10:31', 'Maya Putri', 'rm', 'deny', 'denrec', { t: 'cus', id: A0.cid }, null, null, false);
  add(0, '11:20', 'Andi Wijaya', 'rm', 'chg', 'resched', { t: 'act', id: ac('Andi Wijaya').id }, null, [['lg.f.due', dfmt(day(0), lang) + ' · 10:00', dfmt(day(-1), lang) + ' · 14:00']]);
  add(0, '11:58', 'Fikri Ramadhan', 'adm', 'cfg', 'weights', { t: 'cfg', id: 'rules' }, null, [['rx.f.' + F[0], '25%', '30%'], ['rx.f.' + F[1], '30%', '25%']]);
  add(0, '13:10', 'Rizky Pratama', 'rm', 'biz', 'take', o_(R0), { ch: 'phone' });
  // the two entries of Ratih Anggraeni (Marketing, removed on 2026-11-20) stay: the activity log keeps its history
  add(0, '13:47', 'Ratih Anggraeni', 'mkt', 'exp', 'export', { t: 'file', id: 'kora-audience-' + TODAY + '.csv' }, { n: 120 });
  add(0, '14:05', 'Andi Wijaya', 'rm', 'read', 'c360', { t: 'cus', id: A0.cid });
  add(0, '14:32', 'Andi Wijaya', 'rm', 'biz', 'outcome', { t: 'act', id: ac('Andi Wijaya', 1).id }, { out: 'follow_up' });
  add(1, '08:50', 'Andi Wijaya', 'rm', 'auth', 'loginfail', null, { x: 'lg.m.badpw' }, null, false);
  add(1, '08:51', 'Andi Wijaya', 'rm', 'auth', 'login', null, { dev: 'Chrome · Windows' });
  add(1, '09:12', 'Andi Wijaya', 'rm', 'biz', 'take', o_(A0), { ch: 'whatsapp' });
  add(1, '09:40', 'Maya Putri', 'rm', 'chg', 'resched', { t: 'act', id: ac('Maya Putri').id }, null, [['lg.f.due', dfmt(day(-1), lang) + ' · 10:00', dfmt(day(-3), lang) + ' · 14:00']]);
  add(1, '15:05', 'Dewi Lestari', 'rm', 'biz', 'dismiss', o_(D0), { r: 'declined' });
  if (top) { add(1, '16:38', '', 'sys', 'sys', 'rxshow', o_(A0), { n: R.ranked.length, s: top.score }, null, null); add(1, '16:40', 'Andi Wijaya', 'rm', 'biz', 'rxsel', o_(A0), { t: title(top) }); }
  add(2, '10:05', 'Yohanes Setiawan', 'sup', 'biz', 'assign', o_(A0), { to: 'Andi Wijaya' });
  add(2, '11:00', 'Fikri Ramadhan', 'adm', 'cfg', 'user', { t: 'user', id: 'Maya Putri' }, null, [['users.status', 'users.inactive', 'users.active']]);
  add(2, '14:20', 'Ratih Anggraeni', 'mkt', 'biz', 'briefsub', { t: 'brf', id: 'BRF-001' });
  add(3, '09:30', 'Yohanes Setiawan', 'sup', 'exp', 'export', { t: 'file', id: 'kora-activities-' + day(3) + '.csv' }, { n: 42 });
  add(3, '16:00', 'Fikri Ramadhan', 'adm', 'cfg', 'brand', { t: 'cfg', id: 'branding' }, null, [['lg.f.primary', '#0062cc', '#007bff']]);
  add(4, '10:10', 'Rizky Pratama', 'rm', 'biz', 'outcome', { t: 'act', id: ac('Rizky Pratama').id }, { out: 'interested' });
  add(4, '13:25', 'Maya Putri', 'rm', 'biz', 'take', o_(M0), { ch: 'email' });
  add(5, '08:55', 'Yohanes Setiawan', 'sup', 'auth', 'login', null, { dev: 'Edge · Windows' });
  add(5, '15:40', 'Dewi Lestari', 'rm', 'biz', 'rxno', o_(A1 === A0 ? D0 : D0), { r: 'later' });
  return L;
}
/** Every opportunity has a creation entry derived from its record. */
export const lgCreated = (o: Opportunity): LogEntry => Object.freeze({ id: 'LOG-C-' + o.id, ts: (o.created || TODAY) + 'T07:00:00', u: '', r: 'sys', cat: 'sys', a: 'created', o: { t: 'opp', id: o.id }, m: { sig: o.type }, d: null, ok: null, scr: '', dev: '', ip: '', seed: true });
export const lgSort = (L: readonly LogEntry[]): LogEntry[] => L.slice().sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : a.id < b.id ? 1 : -1));
/** History of one opportunity (kind 'opp') or of a customer with all their opportunities and activities (kind 'cus'). `written` = entries recorded in this session (M11). */
export function lgHistFor(kind: 'opp' | 'cus', id: string, seed: readonly LogEntry[], opps: readonly Opportunity[], acts: readonly Activity[], written: readonly LogEntry[] = []): LogEntry[] {
  let ids = [id];
  if (kind === 'cus') { const os = opps.filter((o) => o.cid === id); ids = ids.concat(os.map((o) => o.id)).concat(acts.filter((a) => os.some((o) => opps.indexOf(o) === a.oi)).map((a) => a.id)); }
  const L = lgSort(seed.concat(written)).filter((e) => LG_OBJ.includes(e.cat) && e.o && ids.includes(e.o.id));
  const cr = (kind === 'opp' ? opps.filter((o) => o.id === id) : opps.filter((o) => o.cid === id)).map(lgCreated);
  return lgSort(L.concat(cr));
}

export interface LogLabelEnv { lang: Lang; opps: readonly Opportunity[]; acts: readonly Activity[]; customers: readonly Customer[]; srName?: (id: string) => string | undefined }
const tr = (lang: Lang, k: string): string => translate(lang, k);
export function lgMeta(e: LogEntry, lang: Lang): string {
  const m = (e.m || {}) as Record<string, never>, t = (k: string) => tr(lang, k);
  switch (e.a) {
    case 'login': return String(m.dev || e.dev || '');
    case 'loginfail': return t(String(m.x || 'lg.m.badpw'));
    case 'logout': return '';
    case 'denied': return m.p ? t('lg.m.perm') + ': ' + t('pl.' + m.p) : '';
    case 'page': return '';
    case 'denrec': return t('lg.m.scope');
    case 'take': return m.ch ? t('ch.' + m.ch) : '';
    case 'takechg': return dfmt(String(m.fd), lang) + ' · ' + t('ch.' + m.fc) + ' → ' + dfmt(String(m.td), lang) + ' · ' + t('ch.' + m.tc);   // OS-02
    case 'assign': return fill(t('lg.m.to'), { n: m.to });
    case 'handover': return fill(t('lg.m.ho'), { f: m.from, n: m.to });   // HO-06
    case 'absence': case 'absencedel': return t('ab.t.' + m.type) + ' · ' + dfmt(String(m.from), lang) + ' – ' + dfmt(String(m.to), lang);
    case 'horeject': return t('ho.k.' + m.kind) + ' · ' + m.why;   // HO-09
    case 'hodecide': return m.to ? fill(t('lg.m.ho'), { f: m.from, n: m.to }) : String(m.why);
    case 'dismiss': return t('lg.m.reason') + ': ' + t('dis.r.' + m.r);
    case 'rxno': return t('lg.m.reason') + ': ' + t('rx.nr.' + m.r);
    case 'outcome': return t('out.' + m.out) + (m.amt ? ' · ' + rpv(m.amt as number, lang) : '');
    case 'rxsel': return String(m.t || '');
    case 'rxshow': return fill(t('lg.m.rx'), { n: m.n, s: m.s == null ? '—' : m.s });
    case 'created': return t('lg.m.sig') + ': ' + t('sig.' + m.sig);
    case 'docdl': return String(m.d ?? '');
    case 'export': case 'exportmail': case 'logexport': return fill(t('lg.m.rows'), { n: m.n });
    default: return e.d && e.d.length ? fill(t('lg.m.fields'), { n: e.d.length }) : '';
  }
}
/** The customer an opportunity, customer or activity object points at (for the label "ID · customer" and for the customer name trigger, rule UN-02). */
export function lgObjCust(e: LogEntry, env: Pick<LogLabelEnv, 'opps' | 'acts' | 'customers'>): Customer | undefined {
  const o = e.o; if (!o) return undefined;
  const cus = (id: string) => env.customers.find((c) => c.id === id);
  if (o.t === 'opp') { const x = env.opps.find((z) => z.id === o.id); return x && cus(x.cid); }
  if (o.t === 'cus') return cus(o.id);
  if (o.t === 'act') { const a = env.acts.find((z) => z.id === o.id), x = a && env.opps[a.oi]; return x && cus(x.cid); }
  return undefined;
}
export function lgObj(e: LogEntry, env: LogLabelEnv): string {
  const o = e.o; if (!o) return '';
  if (o.t === 'opp' || o.t === 'cus' || o.t === 'act') { const c = lgObjCust(e, env); return o.id + (c ? ' · ' + c.name : ''); }
  if (o.t === 'sr') { const n = env.srName?.(o.id); return o.id + (n ? ' · ' + n : ''); }
  if (o.t === 'cfg') return tr(env.lang, 'lg.cfg.' + o.id);
  if (o.t === 'page') return tr(env.lang, 'nav.' + o.id);
  return o.id;
}
export function lgDay(d: string, lang: Lang, locale: string): string {
  const l = new Date(d + 'T00:00:00Z').toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return d === TODAY ? tr(lang, 'lg.today') + ' · ' + l : d === addDays(TODAY, -1) ? tr(lang, 'lg.yday') + ' · ' + l : l;
}
export const lgCap = (x: string): string => (x ? x.charAt(0).toLowerCase() + x.slice(1) : x);
export const lgWho = (e: LogEntry, lang: Lang): string => (e.u ? e.u : tr(lang, 'lg.system'));
export const lgTitle = (e: LogEntry, lang: Lang): string => tr(lang, 'lg.a.' + e.a);

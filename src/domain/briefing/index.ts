// The briefing of an RM (rule SH-01): files, password, email and the log of the emails. See model.ts for the content and pdf.ts for the PDF.
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { DEMO_IDENTITIES } from '../auth/identity.ts';
import { dfmt } from '../data/format.ts';
import type { Activity, Opportunity } from '../data/types.ts';
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import type { SheetLogo } from '../sheet/logo.ts';
import { opportunityDoc, plannedOf, statementDoc, statementOf, type BriefCtx, type PlannedAction, type Row } from './model.ts';
import { briefPdf } from './pdf.ts';

export * from './model.ts';
export type BriefWhat = 'stmt' | 'opp' | 'all';
const T = (l: Lang, k: string, v?: Record<string, string | number>): string => { const s = translate(l, k); return v ? fill(s, v) : s; };

/* ---------------- password ---------------- */
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no 0 O 1 I l: it is read from an email and typed
const secure = (): number => { try { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0]! / 4294967296; } catch { return Math.random(); } };
/** A new password of the files of one email (8 characters). `rand` is for tests. */
export const newPassword = (rand: () => number = secure, len = 8): string => Array.from({ length: len }, () => ALPHA[Math.floor(rand() * ALPHA.length)]).join('');

/* ---------------- files ---------------- */
export interface BriefFile { name: string; blob: Blob }
export interface FileOpts { password: string; logo?: SheetLogo | null; brand?: string; planned?: PlannedAction | null }
/** The PDF files of a briefing, all protected with the same password. `all` is the statement and the opportunity. */
export async function makeBriefFiles(what: BriefWhat, c: BriefCtx, cid: string, oid: string | null, o: FileOpts): Promise<BriefFile[]> {
  const l = c.lang, base = { password: o.password, logo: o.logo, brand: o.brand, conf: T(l, 'bf.p.conf'), page: (a: number, b: number) => T(l, 'bf.p.page', { a, b }), generated: T(l, 'bf.p.gen', { d: dfmt(c.today, l) }) }, out: BriefFile[] = [];
  if (what !== 'opp') { const d = statementDoc(cid, c); out.push({ name: d.file + '.pdf', blob: await briefPdf(d, base) }); }
  if (what !== 'stmt' && oid) { const d = opportunityDoc(oid, c, o.planned ?? null); if (d) out.push({ name: d.file + '.pdf', blob: await briefPdf(d, base) }); }
  return out;
}

/** The names of the files a briefing makes (no PDF is built): used for the hint of the drawer and the list of the email. */
export function briefFileNames(what: BriefWhat, c: BriefCtx, cid: string, oid: string | null): string[] {
  const l = c.lang, out: string[] = [];
  if (what !== 'opp') out.push(T(l, 'bf.s.file', { id: cid }) + '.pdf');
  if (what !== 'stmt' && oid) out.push(T(l, 'bf.p.file', { id: oid }) + '.pdf');
  return out;
}

/* ---------------- email ---------------- */
export interface MailLine { h?: string; t?: string; rows?: readonly Row[] }
export interface BriefMail { id: string; kind: 'confirm' | 'reminder' | 'export'; at: string; to: string[]; cc: string[]; subject: string; lines: MailLine[]; files: string[]; password: string; cid: string; oid: string | null; actId: string; what: BriefWhat; planned?: PlannedAction | null }
const mailOf = (name: string): { email: string; managerId?: string } | null => { const i = DEMO_IDENTITIES.find((x) => x.name === name); return i ? { email: i.email, managerId: i.managerId } : null; };
/** The addresses of a briefing: the RM, and the Branch Manager of the RM in copy (owner decision 2026-11-23: nobody else). */
export function briefRecipients(rm: string): { to: string[]; cc: string[]; names: string[] } {
  const r = mailOf(rm), bm = r?.managerId ? DEMO_IDENTITIES.find((x) => x.id === r.managerId) : undefined;
  return { to: r ? [r.email] : [], cc: bm ? [bm.email] : [], names: [rm, ...(bm ? [bm.name] : [])] };
}
export function buildBriefMail(kind: BriefMail['kind'], c: BriefCtx, a: { cid: string; oid: string | null; what: BriefWhat; password: string; files: string[]; to: string[]; cc?: string[]; subject?: string; body?: string; planned?: PlannedAction | null; id?: string }): BriefMail {
  const l = c.lang, cu = c.seed.CUS.find((x) => x.id === a.cid), o: Opportunity | undefined = a.oid ? c.seed.OPPS.find((x) => x.id === a.oid) : undefined, pa = a.planned ?? (o ? plannedOf(o, c) : null), st = statementOf(a.cid, c), name = cu?.name ?? a.cid;
  const lines: MailLine[] = [{ t: T(l, 'bf.e.conf') }, { h: T(l, 'bf.e.pwH'), t: T(l, 'bf.e.pw', { p: a.password }) }];
  if (kind !== 'export') lines.push({ t: T(l, kind === 'reminder' ? 'bf.e.intro.reminder' : 'bf.e.intro.confirm', { c: name, t: pa?.at || '', ch: pa ? T(l, 'ch.' + pa.ch) : '' }) });
  else if (a.body) lines.push({ t: a.body });
  if (pa && kind !== 'export') lines.push({ h: T(l, 'bf.e.form'), rows: [[T(l, 'bf.f.cust'), name + ' (' + a.cid + ')'], ...(o ? [[T(l, 'bf.f.opp'), o.id + ' · ' + o.product] as Row] : []), [T(l, 'bf.f.act'), pa.title], [T(l, 'bf.f.ch'), T(l, 'ch.' + pa.ch)], [T(l, 'bf.f.when'), dfmt(pa.due, l) + (pa.at ? ' · ' + pa.at : '')], [T(l, 'bf.f.rm'), pa.rm], [T(l, 'bf.f.notes'), pa.notes || '—']] });
  if (a.what !== 'opp') lines.push({ t: st ? T(l, 'bf.e.asof', { d: dfmt(st.asOf, l) }) : T(l, 'bf.e.nostmt') });
  lines.push({ h: T(l, 'bf.e.files'), t: a.files.join(', ') }, { t: T(l, 'bf.e.foot') });
  const when = pa ? dfmt(pa.due, l) : dfmt(c.today, l);
  return { id: a.id ?? 'BM-' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), kind, at: c.today, to: a.to, cc: a.cc ?? [], subject: a.subject ?? T(l, 'bf.e.subj.' + kind, { c: name, d: when }), lines, files: a.files, password: a.password, cid: a.cid, oid: a.oid, actId: pa?.id ?? '', what: a.what, planned: pa };
}

/* ---------------- the log of the emails (simulation: nothing leaves the device) ---------------- */
const KEY = 'briefmail', MAX = 200;
export const loadBriefMail = (): BriefMail[] => { const v = readJSON<unknown>(KEY, []); return Array.isArray(v) ? (v as BriefMail[]).filter((m) => m && typeof m.id === 'string' && Array.isArray(m.lines)) : []; };
export function addBriefMail(m: BriefMail): void { writeJSON(KEY, [m, ...loadBriefMail().filter((x) => x.id !== m.id)].slice(0, MAX)); }
export const briefMailOf = (id: string): BriefMail | undefined => loadBriefMail().find((m) => m.id === id);
/** The activities that wait for a reminder today: planned through Take Action (a confirmation was mailed), due today, not done, and not reminded yet. */
export function dueBriefings(acts: readonly Activity[], mails: readonly BriefMail[], today: string): Activity[] {
  const confirmed = new Set(mails.filter((m) => m.kind === 'confirm' && m.actId).map((m) => m.actId)), reminded = new Set(mails.filter((m) => m.kind === 'reminder' && m.actId && m.at === today).map((m) => m.actId));
  return acts.filter((a) => a.state !== 'done' && a.due === today && confirmed.has(a.id) && !reminded.has(a.id));
}

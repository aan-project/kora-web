// Activity-log host (prototype ALOG / logA / lgLogView / lgFind / the 'logd' and 'logdx' handlers). Pages and providers call `useLogOptional()?.write(...)`;
// the entry detail drawer lives here, above the routes. The seed (lgSeed) is built once, in the language of the first use, exactly like the prototype's LGSEED.
import { rxPerf } from '../../domain/home/data.ts';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { createHomeData } from '../../domain/home/data.ts';
import {
  appendEntry, lgAll, lgCanSee, lgDev, lgFind, lgHistFor, lgNow, lgPrivate, lgSeed, loadAlog, makeEntry, saveAlog,
  type LogArgs, type LogEntry, type LogLabelEnv, type LogObj, type LogViewer,
} from '../../domain/log';
import { inScope, roleHas, teamPeople } from '../../domain/roles/access.ts';
import { type RxEnv } from '../../domain/rx';
import { scOn } from '../../scenarios/model';
import { screenIdOf } from '../../scenarios/screenId';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { LogDetailDrawer } from './LogViews';

export interface LogApi {
  /** prototype logA: records one frozen entry as the signed-in user (or `who`); returns it. */
  write(x: LogArgs, as?: { name: string; role: string }): LogEntry;
  /** prototype lgLogView: records "log viewed" once per key. */
  logView(key: string, o: LogObj): void;
  resetView(): void;
  /** prototype restrictedView: records one page-denial per hash. */
  pageDeny(route: string): void;
  /** prototype guard(): records a denied action (permission `p`). */
  denied(p: string): void;
  /** prototype ui.rxLog: the recommendation list of an opportunity was shown (system entry, once per opportunity). */
  rxShow(oid: string, n: number, score: number | null): void;
  /** prototype ui.lastRead: Customer 360 was opened (once per hash). */
  c360Read(cid: string): void;
  /** seed + written entries, newest first. */
  all: readonly LogEntry[];
  written: readonly LogEntry[];
  seed: readonly LogEntry[];
  rev: number;
  viewer: LogViewer | null;
  env: LogLabelEnv;
  find(id: string): LogEntry | null;
  hist(kind: 'opp' | 'cus', id: string): LogEntry[];
  openDetail(id: string): void;
  /** prototype ui.tabs.lgsc: the My activity history tab survives navigation. */
  getMyTab(): 'me' | 'team';
  setMyTab(v: 'me' | 'team'): void;
}
const Ctx = createContext<LogApi | null>(null);
export const useLogOptional = (): LogApi | null => useContext(Ctx);

const NONE: readonly LogEntry[] = [];
const dec = (s: string): string => { try { return decodeURIComponent(s); } catch { return s; } };
function hashScreen(signedIn: boolean, drawerId: string | null): string {
  const seg = window.location.hash.replace(/^#\/?/, '').split('/');
  return screenIdOf({ signedIn, route: seg[0] || '', arg: dec(seg[1] || ''), sub: dec(seg[2] || ''), drawerId }) ?? '';
}

export function LogProvider({ children }: { children: ReactNode }) {
  const { prefs, t } = usePrefs(), lang = prefs.lang, { sess, role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), app = useAppDataOptional();
  const fallback = useMemo(() => (app ? null : createHomeData()), [app]);
  const HD = app?.data ?? (fallback as ReturnType<typeof createHomeData>), D = HD.seed;
  const writtenRef = useRef<readonly LogEntry[] | null>(null);
  if (writtenRef.current === null) writtenRef.current = loadAlog();
  const seqRef = useRef(0), viewedRef = useRef<string | null>(null), seedRef = useRef<readonly LogEntry[] | null>(null);
  const [rev, setRev] = useState(0), [det, setDet] = useState<{ id: string; layer: string } | null>(null);
  const active = sc?.active, drawerId = sc?.drawerId ?? null;

  const signedIn = !!sess;
  const seed = useMemo(() => {
    if (!signedIn) return NONE;   // nothing to read before sign-in: the seed (a recommendation run) is built on first use
    if (!seedRef.current) {
      const rx: RxEnv = { lang, flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, perf: rxPerf(HD) };
      seedRef.current = lgSeed({ lang, opps: D.OPPS, acts: D.ACTS, customers: D.CUS, rx, briefId: HD.mkt.briefs[0]?.id });
    }
    return seedRef.current;
  }, [signedIn, lang, HD, D]);
  const env = useMemo<LogLabelEnv>(() => ({ lang, opps: D.OPPS, acts: D.ACTS, customers: D.CUS, srName: undefined }), [lang, D]);
  const written = writtenRef.current;
  const all = useMemo(() => lgAll(seed, written), [seed, written]);

  const screen = useCallback(() => hashScreen(!!sess, drawerId), [sess, drawerId]);
  const write = useCallback((x: LogArgs, as?: { name: string; role: string }): LogEntry => {
    const ts = lgNow(), L = writtenRef.current ?? [];
    const e = makeEntry(x, { sess: as ?? (sess ? { name: sess.name, role } : null), screen: as ? hashScreen(true, drawerId) : screen(), ts, dev: lgDev(), seq: L.length + (++seqRef.current) });
    writtenRef.current = appendEntry(L, e); saveAlog(writtenRef.current); setRev((n) => n + 1);
    return e;
  }, [sess, role, screen, drawerId]);
  const logView = useCallback((key: string, o: LogObj) => { if (viewedRef.current !== key) { viewedRef.current = key; write({ cat: 'logv', a: 'logview', o }); } }, [write]);
  const resetView = useCallback(() => { viewedRef.current = null; }, []);
  const denied = useCallback((p: string) => { write({ cat: 'deny', a: 'denied', m: { p }, ok: false }); }, [write]);
  const rxShownRef = useRef<Set<string>>(new Set()), readRef = useRef<string | null>(null);
  const rxShow = useCallback((oid: string, n: number, s: number | null) => { if (!rxShownRef.current.has(oid)) { rxShownRef.current.add(oid); write({ cat: 'sys', a: 'rxshow', o: { t: 'opp', id: oid }, m: { n, s }, ok: null, who: '' }); } }, [write]);
  const c360Read = useCallback((cid: string) => { const h = window.location.hash; if (readRef.current !== h) { readRef.current = h; write({ cat: 'read', a: 'c360', o: { t: 'cus', id: cid } }); } }, [write]);
  const tabRef = useRef<'me' | 'team'>('me');
  const setMyTab = useCallback((v: 'me' | 'team') => { tabRef.current = v; }, []);
  const denyRef = useRef<string | null>(null);
  const pageDeny = useCallback((route: string) => { const h = window.location.hash; if (denyRef.current !== h) { denyRef.current = h; write({ cat: 'deny', a: 'page', o: { t: 'page', id: route }, ok: false }); } }, [write]);

  const viewer = useMemo<LogViewer | null>(() => {
    if (!sess) return null;
    const name = sess.name, noteam = scOn(active ?? new Set<string>(), screen(), 'noteam');
    return {
      name, has: (p) => roleHas(role, p), team: teamPeople({ noteam }, name),
      objIn: (o) => {
        if (!o) return false;
        if (o.t === 'opp') { const x = D.OPPS.find((z) => z.id === o.id); return !!x && inScope(role, x.rm, name, { noteam }); }
        if (o.t === 'cus') { const c = D.CUS.find((z) => z.id === o.id); return !!c && inScope(role, c.rm, name, { noteam }); }
        if (o.t === 'act') { const a = D.ACTS.find((z) => z.id === o.id); return !!a && inScope(role, a.rm, name, { noteam }); }
        return false;
      },
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sess, role, active, D, rev, screen]);

  const find = useCallback((id: string) => lgFind(id, all, D.OPPS), [all, D]);
  const hist = useCallback((kind: 'opp' | 'cus', id: string) => lgHistFor(kind, id, seed, D.OPPS, D.ACTS, writtenRef.current ?? []), [seed, D, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const openDetail = useCallback((id: string) => {
    const e = find(id);
    if (!e || !lgCanSee(e, viewer)) { toast(t('perm.action')); return; }
    setDet({ id: e.id, layer: document.querySelector('.drawer') ? 'l2' : '' });
  }, [find, viewer, toast, t]);
  useEffect(() => { const close = () => setDet(null); window.addEventListener('hashchange', close); return () => window.removeEventListener('hashchange', close); }, []);
  useEffect(() => { if (!sess) setDet(null); }, [sess]);

  const api = useMemo<LogApi>(() => ({ write, logView, resetView, pageDeny, denied, rxShow, c360Read, all, written, seed, rev, viewer, env, find, hist, openDetail, getMyTab: () => tabRef.current, setMyTab }), [write, logView, resetView, pageDeny, denied, rxShow, c360Read, all, written, seed, rev, viewer, env, find, hist, openDetail]);
  const e = det ? find(det.id) : null;
  return (
    <Ctx.Provider value={api}>
      {children}
      {e && det && lgCanSee(e, viewer) ? <LogDetailDrawer e={e} priv={lgPrivate(e, viewer)} env={env} layer={det.layer} onClose={() => setDet(null)} /> : null}
    </Ctx.Provider>);
}

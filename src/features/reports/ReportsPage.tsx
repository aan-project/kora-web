// The `reports` route (prototype reportsView + the rp* click / change handlers + repGenerate / repRecord). Saved configurations and the history live in this browser (domain/reports/store.ts).
// Generating goes through the scenario API like the prototype (api('reports')); Export opens the shared Export drawer for the preview.
import { rxPerf } from '../../domain/home/data.ts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { periodOf } from '../../domain/analytics/period.ts';
import { nowStamp, perText, type FLink, type PerfEnv } from '../../domain/analytics/perf.ts';
import { emptyActFilters, type ActListState } from '../../domain/activities/list.ts';
import { emptyCustFilters } from '../../domain/custList.ts';
import { createHomeData } from '../../domain/home/data.ts';
import { queueActSeed, queueAnSeed, queueCustSeed } from '../../domain/listSeeds.ts';
import { emptyFilters, queueOppSeed } from '../../domain/opportunities';
import { CHS4, REP_SECS, SEGS3, repCfgs, repFilt, repIssues, repModel, repNew, repRuns, repScopes, scopeLbl, simCfg, type RepCfg, type RepPreview, type RepRun, type RepStore } from '../../domain/reports/model.ts';
import { loadRep, saveRep } from '../../domain/reports/store.ts';
import { TYPES } from '../../domain/home/rmHome.ts';
import { can, teamMembers } from '../../domain/roles/access.ts';
import { type RxEnv } from '../../domain/rx';
import { TODAY } from '../../domain/time.ts';
import { nextId } from '../../domain/marketing/seed.ts';
import { SCEN } from '../../scenarios/registry';
import { scOn } from '../../scenarios/model';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useExportOptional } from '../export/ExportProvider';
import { RepCfgPage, RepCfgsDrawer, RepRunsDrawer } from './RepDrawers';
import { goBack } from '../../app/routing/navHistory';
import { ReportsHead, ReportsView } from './ReportsView';
import { useLogOptional } from '../log/LogProvider';

type Drawer = null | 'cfgs' | 'runs';
export interface ReportsPageProps { /** `configure`: the page Configure a report is shown (route `#/reports/configure`, rule DK-01). */ id?: string; now?: Date; /** Export hook (default: the shared Export drawer). */ onExport?: (R: RepPreview) => void }

export function ReportsPage({ id, now, onExport }: ReportsPageProps) {
  const cfgPage = id === 'configure';
  const { prefs, t } = usePrefs(), { sess, role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional(), ex = useExportOptional(), app = useAppDataOptional();
  const fallback = useMemo(() => (app ? null : createHomeData()), [app]);
  const HD = app?.data ?? (fallback as ReturnType<typeof createHomeData>), D = HD.seed, rev = app?.rev ?? 0;
  const activeSet = sc?.active, api = sc?.api;
  const active = useMemo<ReadonlySet<string>>(() => activeSet ?? new Set<string>(), [activeSet]);
  const [store, setStore] = useState<RepStore>(loadRep), [cfg, setCfg] = useState<RepCfg | null>(null), [preview, setPreview] = useState<RepPreview | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [touched, setTouched] = useState(false), [drawer, setDrawer] = useState<Drawer>(null);
  const ver = useRef(0), alive = useRef(true), cfgInit = useRef('');
  useEffect(() => { alive.current = true; return () => { alive.current = false; ver.current++; }; }, []);

  const env = useMemo<PerfEnv>(() => {
    const rxEnv: RxEnv = { lang: prefs.lang, flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, perf: rxPerf(HD) };
    return { lang: prefs.lang, role, sessName: sess?.name ?? '', flags: {}, active, seed: D, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: now ?? new Date() };
  }, [prefs.lang, role, sess?.name, active, HD, D, rev, now]);

  // rp-saved: one simulated saved configuration (never stored) that references data that no longer exists
  const sim = useMemo(() => (sc?.isOn('reports', 'rpsaved') ? simCfg(env, sess?.name ?? '') : null), [sc, active, env, sess?.name]);  // eslint-disable-line react-hooks/exhaustive-deps
  const all = useMemo<RepStore>(() => ({ cfgs: sim ? [...store.cfgs, sim] : store.cfgs, runs: store.runs }), [store, sim]);
  const cfgs = repCfgs(all, role), runs = repRuns(all, role);

  const guard = () => { if (!can(role, 'rep.view', env.flags)) { log?.denied('rep.view'); toast(t('perm.action')); return false; } return true; };
  const commit = (n: RepStore) => { setStore(n); saveRep(n); };
  const openCfg = (c: RepCfg | null) => {
    if (!guard()) return;
    const n = { ...repNew(env), ...(c ? JSON.parse(JSON.stringify(c)) : {}) } as RepCfg;
    setCfg(n); cfgInit.current = JSON.stringify(n); setTouched(false); setErr(''); setDrawer(null);
    if (!cfgPage) go('#/reports/configure');   // a page (rule DK-01); the state stays here, the route only shows it
  };
  useEffect(() => { if (cfgPage && !cfg) { if (!can(role, 'rep.view', env.flags)) { goBack('#/reports'); return; } openCfg(null); } }, [cfgPage]);   // eslint-disable-line react-hooks/exhaustive-deps -- an address reached by a link or a refresh opens an empty form
  const leaveCfg = () => { setCfg(null); goBack('#/reports'); };
  const upd = (p: Partial<RepCfg>) => setCfg((c) => (c ? { ...c, ...p } : c));
  const field = (k: string, v: string) => setCfg((c) => {
    if (!c) return c;
    const n = { ...c, [k]: v } as RepCfg;
    if (k === 'scope') n.sv = '';
    if (k === 'preset' && v === 'custom') { const P = periodOf('last30'); if (!n.from) n.from = P.from; if (!n.to) n.to = P.to; }
    return n;
  });
  const generate = () => {
    if (!cfg || busy || !guard()) return;
    setTouched(true); setErr('');
    if (repIssues(env, cfg).block) return;
    const c = cfg, v = ++ver.current; setBusy(true);
    const run = api ? api('reports', (fx) => { if (fx('rpfail')) throw 'gen'; return true; }) : Promise.resolve(true);
    run.then(() => {
      if (v !== ver.current || !alive.current) return;
      setBusy(false);
      const F = repFilt(c); if (scOn(env.active, 'reports', 'rpempty')) F.seg = '__none__';
      const snap: RepCfg = JSON.parse(JSON.stringify(c));
      if (c.save && !c.sim) {
        const cur = store;
        const next = c.id && cur.cfgs.some((z) => z.id === c.id) ? { ...cur, cfgs: cur.cfgs.map((z) => (z.id === c.id ? { ...z, ...snap, updated: TODAY } : z)) }
          : { ...cur, cfgs: [...cur.cfgs, { ...snap, id: nextId('RCF', cur.cfgs), by: sess?.name ?? '', role, created: TODAY }] };
        commit(next);
      }
      setPreview({ cfg: snap, F, scopeLabel: scopeLbl(env, snap), gen: nowStamp(env) }); setCfg(null); setDrawer(null); if (cfgPage) goBack('#/reports'); toast(t('rp.ready'));
    }, () => { if (v === ver.current && alive.current) { setBusy(false); setErr('gen'); } });
  };
  const record = useCallback((R: RepPreview, done: { file: string; bytes: number }, fmt: string) => {
    setStore((s) => {
      const run: RepRun = { id: nextId('RPT', s.runs), type: 'periodic', period: perText(env, repModel(env, R).P), scope: R.scopeLabel, by: sess?.name ?? '', role, created: nowStamp(env), status: 'generated', file: done.file, fmt, bytes: done.bytes };
      const n = { ...s, runs: [run, ...s.runs].slice(0, 25) }; saveRep(n); return n;
    });
  }, [env, sess?.name, role]);
  const heal = (x: string) => {   // prototype expheal / pmheal: undo every scenario that shares the effect; a healed rp-empty also restores the preview's filters
    const fx = (SCEN.find((s) => s[0] === x) ?? [])[2];
    if (!fx) return;
    sc?.drop(...SCEN.filter((s) => s[2] === fx).map((s) => s[0]));
    if (fx === 'rpempty') setPreview((p) => (p ? { ...p, F: repFilt(p.cfg) } : p));
  };
  const go = (h: string) => { if (typeof location !== 'undefined') location.hash = h; };
  const nav = (l: FLink) => {
    setDrawer(null);
    if (l.to === 'opps') { queueOppSeed({ f: { ...emptyFilters(), type: l.type || '', seg: l.seg || '' }, sf: l.sf || '', q: '', page: 1 }); go('#/opportunities'); }
    else if (l.to === 'acts') { const tab = (l.tab || 'tasks') as ActListState['tab']; queueActSeed({ tab, f: { ...emptyActFilters(), ch: l.ch || '' }, page: 1 }); go('#/activities'); }
    else if (l.to === 'cust') { queueCustSeed({ sf: '', q: '', f: { ...emptyCustFilters(), seg: l.seg || '' }, page: 1 }); go('#/customers'); }
    else { if (l.ch) queueAnSeed(l.ch); go('#/analytics'); }
  };
  const doExport = () => { if (!preview) return; if (onExport) onExport(preview); else ex?.open('rep', {}, { R: preview, onDone: (d, fmt) => record(preview, d, fmt) }); };

  const A = { onNav: nav, onHeal: heal, onCrit: () => undefined, onOpen: () => openCfg(null), onEdit: () => { if (preview) openCfg(preview.cfg); }, onCfgs: () => { if (guard()) setDrawer('cfgs'); }, onRuns: () => { if (guard()) setDrawer('runs'); }, onExport: doExport };
  const cfgActions = {
    onField: field, onSec: (k: string, on: boolean) => setCfg((c) => (c ? { ...c, sections: on ? REP_SECS.filter((x) => x === k || c.sections.includes(x)) : c.sections.filter((x) => x !== k) } : c)),
    onFmt: (f: string) => upd({ fmt: f as RepCfg['fmt'] }), onSave: () => setCfg((c) => (c ? { ...c, save: !c.save } : c)), onFile: (v: string) => upd({ file: v }), onName: (v: string) => upd({ name: v }), onFrom: (v: string) => upd({ from: v }), onTo: (v: string) => upd({ to: v }),
    onScopeFix: () => { sc?.drop('rp-scope'); upd({ scope: repScopes(env)[0] as string, sv: '' }); },
    onRefFix: () => setCfg((c) => {
      if (!c) return c;
      const n = { ...c };
      if (n.scope === 'rm' && !teamMembers(env.flags, env.sessName).includes(n.sv)) { n.scope = repScopes(env)[0] as string; n.sv = ''; }
      ([['seg', SEGS3], ['type', TYPES], ['ch', CHS4]] as const).forEach(([k, L]) => { const l = L as readonly string[]; if (n.scope === k && n.sv && !l.includes(n.sv)) n.sv = ''; if (n[k] && !l.includes(n[k])) n[k] = ''; });
      return n;
    }),
    onGen: generate, onClose: leaveCfg,
  };
  const listActions = {
    onUse: (id: string) => { const c = cfgs.find((z) => z.id === id); if (c) openCfg(c); },
    onDel: (id: string) => { commit({ ...store, cfgs: store.cfgs.filter((z) => z.id !== id) }); toast(t('rp.del')); },
    onOpen: () => openCfg(null), onClose: () => setDrawer(null),
  };
  if (cfgPage) return cfg ? <RepCfgPage env={env} c={cfg} touched={touched} busy={busy} err={err} dirty={JSON.stringify(cfg) !== cfgInit.current} actions={cfgActions} /> : null;
  return (
    <>
      <ReportsHead />
      <ReportsView env={env} R={preview} nCfgs={cfgs.length} nRuns={runs.length} A={A} />
      {drawer === 'cfgs' ? <RepCfgsDrawer env={env} cfgs={cfgs} actions={listActions} /> : null}
      {drawer === 'runs' ? <RepRunsDrawer runs={runs} onClose={() => setDrawer(null)} /> : null}
    </>);
}
export const ReportsRoute = ({ id }: { id?: string }) => <ReportsPage id={id} />;

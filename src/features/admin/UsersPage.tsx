// The `users` route: Users & Roles. Kora manages no account (rules ID-01, OG-06): the Users tab lists what the identity source sends (read only), the Role mapping tab is where the Administrator says which Kora
// role each source role stands for (ID-02); the Log tab of the person drawer reads the activity log (M11 11.2). The identity source of the prototype is the demo one (DEMO_IDENTITIES).
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { TODAY } from '../../domain/data/dates.ts';
import { removeAbsence, saveAbsence, type Absence, type Handover, type LeaveState } from '../../domain/handover/leave.ts';
import { hoRestore, hoRun } from '../../domain/handover/plan.ts';
import type { HomeData } from '../../domain/home/data.ts';
import { AbsenceTab } from './AbsenceTab';
import { type StatItem } from '../../design-system/components/Widgets';
import { loadCols, saveCols } from '../../lib/colPrefs';
import { ColumnsDrawer } from '../shared/ColumnsDrawer';
import { useRemembered, useRememberedValue } from '../../lib/listMemory';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { DEMO_IDENTITIES } from '../../domain/auth/identity.ts';
import { lgCsv, lgCsvFile, userLogList } from '../../domain/log';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { userRows } from '../../domain/org/build.ts';
import { orgState, loadRoleMap, saveRoleMap } from '../../domain/org/store.ts';
import { pageOf } from '../../domain/opportunities';
import { can, roleHas } from '../../domain/roles/access.ts';
import { isRoleKey } from '../../domain/roles/roles.ts';
import { fill } from '../../i18n/fill.ts';
import { saveBlob } from '../../lib/download.ts';
import { SCEN } from '../../scenarios/registry';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useLogOptional } from '../log/LogProvider';
import { logErrIds, UserLogTab } from '../log/LogViews';
import { filterUsers, UserDrawer, UsersFilterDrawer, UsersHead, UsersView, USERS_LIST0, type UsersListState, type UsersTab } from './UsersView';

const ROLE_FX = SCEN.filter((x) => x[2] === 'rolecfg' || x[2] === 'roleswitch').map((x) => x[0]);
const COLS0 = { role: true, position: true, manager: true, status: true, login: true };

export function UsersPage() {
  const { prefs, t } = usePrefs(), { role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional();
  const [rev, setRev] = useState(0), [cols, setCols] = useState(() => loadCols('users', COLS0)), [colsOpen, setColsOpen] = useState(false), [filtOpen, setFiltOpen] = useState(false), [uTab, setUTab] = useRememberedValue<UsersTab>('users-tab', 'users'), [ls, setLs] = useRemembered<UsersListState>('users', () => USERS_LIST0);   // LS-01
  const [openId, setOpenId] = useState<string | null>(null), [tab, setTab] = useState<'prof' | 'log' | 'away'>('prof'), [F, setF] = useState({ uper: '7', ucat: '', uobj: '' }), [, bump] = useState(0);
  const cfg = !!sc?.isAny('rolecfg'), noTeam = !!sc?.isOn('users', 'noteam'), logFail = !!sc?.isOn('users', 'logerr');
  useEffect(() => { const close = () => setOpenId(null); window.addEventListener('hashchange', close); return () => window.removeEventListener('hashchange', close); }, []);
  useEffect(() => { saveCols('users', cols); }, [cols]);

  const map = useMemo(() => loadRoleMap(), [rev]);   // eslint-disable-line react-hooks/exhaustive-deps
  const org = useMemo(() => orgState(), [rev]);   // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => userRows(DEMO_IDENTITIES, org.users), [org]);
  const sources = useMemo(() => [...new Set(DEMO_IDENTITIES.map((i) => i.sourceRole))].map((src) => ({ src, n: DEMO_IDENTITIES.filter((i) => i.sourceRole === src).length })), []);
  const nAct = rows.filter((u) => u.status !== 'inactive').length, nTot = rows.length, pc = (n: number) => (nTot ? Math.round((n / nTot) * 100) : 0);
  const stats: StatItem[] = [{ k: 'all', on: false, intent: 'brand', n: nTot, label: t('users.st.total'), pct: 100 }, { k: 'active', on: ls.f.status === 'active', intent: 'success', n: nAct, label: t('users.active'), pct: pc(nAct) }, { k: 'inactive', on: ls.f.status === 'inactive', intent: 'neutral', n: nTot - nAct, label: t('users.inactive'), pct: pc(nTot - nAct) }];   // TB-31: a stat card above the table is a filter: it sets the status filter of the table
  const row = openId ? rows.find((r) => r.id === openId) : undefined, showLog = !!row && roleHas(role, 'log.view.all') && tab === 'log';
  useEffect(() => { if (showLog && !logFail && row) log?.logView('user:' + row.name, { t: 'user', id: row.name }); }, [showLog, logFail, row, log]);
  // rule HO-06: the absences of an RM; saving one hands the high priority tasks of those days over at once
  const app = useAppDataOptional();
  const changeLeave = (next: (d: HomeData) => { state: LeaveState; back: Handover[] }, rec: Pick<Absence, 'rm' | 'type' | 'from' | 'to'>, removed: boolean) => {
    if (!guard('adm.users') || !app) return;
    let made: Handover[] = [], returned = 0;
    app.mutate((d) => { const r = next(d); d.leave = r.state; returned = r.back.length; d.seed = { ...d.seed, ACTS: hoRestore(d.seed.ACTS, r.back) }; made = hoRun(d, org.users, TODAY); });
    log?.write({ cat: 'cfg', a: removed ? 'absencedel' : 'absence', o: { t: 'user', id: rec.rm }, m: { type: rec.type, from: rec.from, to: rec.to } });
    made.filter((h) => h.status === 'active').forEach((h) => log?.write({ cat: 'biz', a: 'handover', o: { t: 'act', id: h.act }, m: { from: h.from, to: h.to } }));
    toast(removed ? fill(t('ab.removed'), { n: returned }) : fill(t('ab.done'), { n: made.filter((h) => h.status === 'active').length, m: made.filter((h) => h.status === 'none').length }));
  };
  const awayBody = row && row.role === 'rm' && app ? <AbsenceTab rm={row.name} leave={app.data.leave}
    onSave={(a) => changeLeave((d) => saveAbsence(d.leave, a, TODAY), a, false)}
    onRemove={(id) => { const a = app.data.leave.absences.find((x) => x.id === id); if (a) changeLeave((d) => removeAbsence(d.leave, id, TODAY), a, true); }} /> : undefined;
  const list = useMemo(() => (showLog && row && log ? userLogList(log.all, row.name, F) : []), [showLog, row, log, F]);

  const guard = useCallback((perm: string) => { if (!can(role, perm)) { log?.denied(perm); toast(t('perm.action')); return false; } return true; }, [role, log, toast, t]);
  const view = (id: string) => { if (!guard('adm.users')) return; log?.resetView(); setTab('prof'); setOpenId(id); };
  const setMap = (src: string, v: string) => {
    if (!guard('adm.users')) return;
    const before = map[src], next = { ...map }; if (isRoleKey(v)) next[src] = v; else delete next[src];
    if (before === next[src]) return;
    saveRoleMap(next); setRev((n) => n + 1);
    log?.write({ cat: 'cfg', a: 'rolemap', o: { t: 'cfg', id: 'rolemap' }, d: [[src, before ? 'role.' + before + '.name' : 'um.map.none', next[src] ? 'role.' + next[src] + '.name' : 'um.map.none']] });
    toast(fill(t('um.map.done'), { s: src }));
  };
  const exportLog = () => {
    if (!guard('log.export') || !row || !log) return;
    if (!list.length) { toast(t('lg.noneT')); return; }
    const out = lgCsv(list, log.env), { csv, file } = lgCsvFile(out);
    saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), file);
    toast(fill(t('exp.done'), { n: out.length - 1, f: file }));
    log.write({ cat: 'exp', a: 'logexport', o: { t: 'file', id: file }, m: { n: out.length - 1 } });
  };
  const logBody = showLog && log && row
    ? <UserLogTab L={list} uper={F.uper} ucat={F.ucat} uobj={F.uobj} env={log.env} failed={logFail} onField={(k, v) => setF((f) => ({ ...f, [k]: v }))} onOpen={log.openDetail} onRetry={() => { sc?.drop(...logErrIds()); bump((n) => n + 1); }} />
    : null;
  return (
    <>
      <UsersHead />
      <UsersView role={role} rows={rows} issues={org.issues.length} cfg={cfg} noTeam={noTeam} tsz={prefs.table} cols={cols} onCols={() => setColsOpen(true)} stats={stats} onStat={(k) => setLs((s) => ({ ...s, f: { ...s.f, status: k === 'all' || s.f.status === k ? '' : k }, page: 1 }))}
        tab={uTab} ls={ls} map={map} sources={sources} canMap={roleHas(role, 'adm.users') && can(role, 'adm.users')} onTab={setUTab} onView={view} onMap={setMap}
        onField={(v) => setLs((s) => ({ ...s, qf: v, page: 1 }))} onQuery={(v) => setLs((s) => ({ ...s, q: v, page: 1 }))} onClearQuery={() => setLs((s) => ({ ...s, q: '', page: 1 }))}
        onFilters={() => setFiltOpen(true)} onPage={(v: PgTarget) => setLs((s) => ({ ...s, page: pgTarget(v, s.page, pageOf(filterUsers(rows, s, t), s.page, s.rpp).pages) }))} onRpp={(n) => setLs((s) => ({ ...s, rpp: n, page: 1 }))} onClear={() => setLs(USERS_LIST0)}
        onRetry={() => { sc?.drop(...ROLE_FX); bump((n) => n + 1); }} onRefresh={() => sc?.heal('users')} />
      {colsOpen ? <ColumnsDrawer first={t('users.user')} last={t('tbl.action')} cols={[{ k: 'role', label: t('users.role') }, { k: 'position', label: t('um.col.pos') }, { k: 'manager', label: t('um.col.mgr') }, { k: 'status', label: t('users.status') }, { k: 'login', label: t('um.col.login') }]} state={cols} onToggle={(k, on) => setCols((c) => ({ ...c, [k]: on }))} onReset={() => setCols(COLS0)} onClose={() => setColsOpen(false)} /> : null}
      {filtOpen ? <UsersFilterDrawer state={ls} rows={rows} onFilter={(k, v) => setLs((s) => ({ ...s, f: { ...s.f, [k]: v }, page: 1 }))} onReset={() => setLs((s) => ({ ...s, f: USERS_LIST0.f, page: 1 }))} onClose={() => setFiltOpen(false)} /> : null}
      {row ? <UserDrawer row={row} role={role} tab={tab} logBody={logBody} awayBody={awayBody} canExport={can(role, 'log.export')} onTab={setTab} onExport={exportLog} onClose={() => setOpenId(null)} /> : null}
    </>);
}
export const UsersRoute = UsersPage;

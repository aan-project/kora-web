// The `audit` route (prototype pageHead('audit') + auditView + the lgf / lgq / lgpg / lgreset / lgexp handlers). Read-only; viewing and exporting are themselves logged.
import { type StatItem } from '../../design-system/components/Widgets';
import { TODAY } from '../../domain/data/dates.ts';
import { loadCols, saveCols } from '../../lib/colPrefs';
import { ColumnsDrawer } from '../shared/ColumnsDrawer';
import { useRemembered, useRememberedValue } from '../../lib/listMemory';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { USER_NAMES } from '../../domain/admin/users.ts';
import { auditList, lgCsv, lgCsvFile } from '../../domain/log';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { can } from '../../domain/roles/access.ts';
import { fill } from '../../i18n/fill.ts';
import { saveBlob } from '../../lib/download.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { AuditFilterDrawer, AuditView, logErrIds, type AuditState } from './LogViews';
import { useLogOptional } from './LogProvider';

export const AUDIT_RPP = 10;
export function AuditHead() { const { t } = usePrefs(); return <PageHeader crumbs={[['#/home', t('nav.home')], ['#/users', t('nav.users')], ['#/audit', t('nav.audit')]]} title={t('nav.audit')} sub={t('sub.audit')} />; }
const DEF_COLS = { user: true, cat: true, obj: true, res: true };
const init = (): AuditState => ({ q: '', qf: 'all', u: '', cat: '', res: '', per: '7', pg: 1, rpp: AUDIT_RPP });
export function AuditPage() {
  const { t } = usePrefs(), { role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional();
  const [G, setG] = useRemembered<AuditState>('audit', init), [sf, setSf] = useRememberedValue<'today' | 'fail' | ''>('audit-sf', ''), [, bump] = useState(0), [cols, setCols] = useState(() => loadCols('audit', DEF_COLS)), [colsOpen, setColsOpen] = useState(false), [filtOpen, setFiltOpen] = useState(false);
  useEffect(() => { saveCols('audit', cols); }, [cols]);
  const failed = !!sc?.isOn('audit', 'logerr');
  const all = log?.all ?? [], env = log?.env;
  const L = useMemo(() => (env ? auditList(all, G, env) : []), [all, G, env]);
  const nL = L.length, nToday = L.filter((e) => e.ts.slice(0, 10) === TODAY).length, nFail = L.filter((e) => e.ok === false).length, pc = (n: number) => (nL ? Math.round((n / nL) * 100) : 0);
  const stats: StatItem[] = [{ k: 'all', on: false, intent: 'brand', n: nL, label: t('lg.st.total'), pct: 100 }, { k: 'today', on: sf === 'today', intent: 'info', n: nToday, label: t('lg.st.today'), pct: pc(nToday) }, { k: 'fail', on: sf === 'fail', intent: 'danger', n: nFail, label: t('lg.st.fail'), pct: pc(nFail) }];   // TB-31: a stat card above the table is a filter
  const Lv = useMemo(() => (sf === 'today' ? L.filter((e) => e.ts.slice(0, 10) === TODAY) : sf === 'fail' ? L.filter((e) => e.ok === false) : L), [L, sf]);
  useEffect(() => { if (!failed) log?.logView('audit:' + window.location.hash, { t: 'page', id: 'audit' }); }, [failed, log]);
  const exportCsv = useCallback(() => {
    if (!can(role, 'log.export')) { toast(t('perm.action')); return; }
    if (!L.length || !env || !log) { toast(t('lg.noneT')); return; }
    const rows = lgCsv(L, env), { csv, file } = lgCsvFile(rows);
    saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), file);
    toast(fill(t('exp.done'), { n: rows.length - 1, f: file }));
    log.write({ cat: 'exp', a: 'logexport', o: { t: 'file', id: file }, m: { n: rows.length - 1 } });
  }, [role, L, env, log, toast, t]);
  if (!log || !env) return null;
  return (
    <>
      <AuditHead />
      <AuditView state={G} L={Lv} users={USER_NAMES} env={env} canExport={can(role, 'log.export')} failed={failed}
        onField={(k, v) => setG((g) => ({ ...g, [k]: v, pg: 1 }))} onQuery={(v) => setG((g) => ({ ...g, q: v, pg: 1 }))} onClearQuery={() => setG((g) => ({ ...g, q: '', pg: 1 }))} onReset={() => setG(init())}
        onPage={(v: PgTarget) => setG((g) => ({ ...g, pg: pgTarget(v, g.pg, pageOf(Lv, g.pg, g.rpp).pages) }))} onRpp={(n) => setG((g) => ({ ...g, rpp: n, pg: 1 }))}
        onFilters={() => setFiltOpen(true)} onOpen={log.openDetail} onExport={exportCsv} cols={cols} onCols={() => setColsOpen(true)} stats={stats} onStat={(k) => { setSf((s) => (k === 'all' || s === k ? '' : (k as 'today' | 'fail'))); setG((g) => ({ ...g, pg: 1 })); }} onRetry={() => { sc?.drop(...logErrIds()); bump((n) => n + 1); }} />
      {filtOpen ? <AuditFilterDrawer state={G} users={USER_NAMES} onField={(k, v) => setG((g) => ({ ...g, [k]: v, pg: 1 }))} onReset={() => setG((g) => ({ ...g, u: '', cat: '', res: '', per: '7', pg: 1 }))} onClose={() => setFiltOpen(false)} /> : null}
      {colsOpen ? <ColumnsDrawer first={t('lg.th.time')} last={t('lg.th.act')} cols={[{ k: 'user', label: t('lg.th.user') }, { k: 'cat', label: t('lg.th.cat') }, { k: 'obj', label: t('lg.th.obj') }, { k: 'res', label: t('lg.th.res') }]} state={cols} onToggle={(k, on) => setCols((c) => ({ ...c, [k]: on }))} onReset={() => setCols(DEF_COLS)} onClose={() => setColsOpen(false)} /> : null}
    </>);
}
export const AuditRoute = AuditPage;

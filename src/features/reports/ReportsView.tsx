// Reports (prototype reportsView / repPreview / pageHead('reports')). Presentational: the saved configurations, the history, the preview and the actions come in as props.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card, DetailRow } from '../../design-system/components/Card';
import { InfoTooltip } from '../../design-system/components/Hints';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction, EmptyState } from '../../design-system/components/States';
import { perfSec } from '../../domain/analytics/content.ts';
import { filtText, perText, type PerfEnv } from '../../domain/analytics/perf.ts';
import { REP_SECS, repModel, repScopes, repSecOk, type RepPreview } from '../../domain/reports/model.ts';
import { can, roleHas } from '../../domain/roles/access.ts';
import { scOn } from '../../scenarios/model';
import { fill } from '../../i18n/fill.ts';
import { ActList, FindList, PartView, PerfAlerts, ScoreTable, type PerfActions } from '../analytics/AnParts';
import { RestrictedBox } from '../opportunities/OppDetailPage';
import { badgeProps } from '../../domain/badgeIcons';

export const ReportsHead = () => { const { t } = usePrefs(); return <PageHeader crumbs={[['#/home', t('nav.home')], ['#/reports', t('nav.reports')]]} title={t('nav.reports')} sub={t('sub.reports')} />; };

export interface ReportsActions extends PerfActions { onOpen(): void; onEdit(): void; onCfgs(): void; onRuns(): void; onExport(): void }

function RepPreviewCard({ R, env, A }: { R: RepPreview; env: PerfEnv; A: ReportsActions }) {
  const { t } = usePrefs(), M = repModel(env, R), c = R.cfg, secs = REP_SECS.filter((k) => c.sections.includes(k) && repSecOk(env, k));
  return (
    <Card title={t('rp.prevT')} body={
      <>
        <div className="rph"><div><span className="mut">{t('rp.prevLbl')}</span><h2>{t('rp.title')}</h2></div>
          <div className="rw"><Button label={t('rp.edit')} icon="tune" type="outlined" intent="neutral" onClick={A.onEdit} /><Button label={t('rp.export')} icon="file_download" disabled={M.empty || !can(env.role, 'export', env.flags)} onClick={A.onExport} /></div></div>
        <div className="pv box"><DetailRow label={t('pm.period')}>{perText(env, M.P)}</DetailRow><DetailRow label={t('pm.scope')}>{R.scopeLabel}</DetailRow><DetailRow label={t('pm.filters')}>{filtText(env, M.F)}</DetailRow><DetailRow label={t('pm.gen')}>{R.gen + ' · ' + env.sessName}</DetailRow><DetailRow label={t('pm.asof')}>{M.asof}</DetailRow><DetailRow label={t('pm.basis')}>{t('pm.basisV')}</DetailRow></div>
        {M.empty ? <Alert intent="warning" text={t('rp.empty')} extra={scOn(env.active, 'reports', 'rpempty') ? <AlertAction k="det.refresh" onClick={(() => A.onHeal('rp-empty')) as never} /> : undefined} /> : null}
        {scOn(env.active, 'reports', 'rppartial') ? <Alert intent="warning" text={fill(t('rp.partial'), { d: M.asof })} extra={<AlertAction k="det.refresh" onClick={(() => A.onHeal('rp-partial')) as never} />} /> : null}
        <PerfAlerts M={M} env={env} A={A} />
        {M.empty ? null : secs.map((k, i) => {
          const s = perfSec(env, k, M);
          return (
            <section className="rps" key={k}><h3>{i + 1}. {s.title}</h3>
              {k === 'exec' ? <div><Badge label={t('pm.st.' + M.st.st)} {...badgeProps('perfStatus', M.st.st)} /></div> : null}
              {k === 'kpi' ? <ScoreTable M={M} env={env} /> : k === 'act' ? <div className="pv"><ActList M={M} env={env} A={A} /></div> : k === 'find' ? <div className="pv"><FindList M={M} env={env} A={A} /></div>
                : s.parts.filter((p) => !(k === 'exec' && p.t === 'p' && p.b && p.text === t('pm.st.' + M.st.st))).map((p, j) => <PartView key={j} p={p} />)}
            </section>);
        })}
      </>} />);
}

const Side = ({ title, icon, desc, n, label, count, onClick, role }: { title: string; icon: string; desc: string; n: number; label: string; count: number; onClick(): void; role: PerfEnv['role'] }) => (
  <Card title={title} body={<><div className="rpsum"><span className="rpic"><Icon name={icon} /></span><span className="fw6">{n}</span></div><p className="mut">{desc}</p><Button label={label} count={count} zero icon="open_in_new" type="outlined" intent="neutral" full disabled={!can(role, 'rep.view')} onClick={onClick} /></>} />);

export function ReportsView({ env, R, nCfgs, nRuns, A }: { env: PerfEnv; R: RepPreview | null; nCfgs: number; nRuns: number; A: ReportsActions }) {
  const { t } = usePrefs(), role = env.role;
  if (!roleHas(role, 'rep.view')) return <RestrictedBox role={role} />;
  const tip = t('rp.tplD') + ' ' + fill(t('rp.tplScope'), { s: repScopes(env).map((s) => t('rp.sc.' + s)).join(', ') }) + ' ' + t('rp.noSched');
  const cfgBtn = <Button label={t('rp.configure')} icon="tune" disabled={!can(role, 'rep.view')} onClick={A.onOpen} />;
  return (
    <div className="rpg">
      <aside className="rpl">
        <Card title={t('rp.tplT')} actions={<InfoTooltip text={tip} icon="lightbulb" />} body={<><p className="mut">{t('rp.tplShort')}</p><Button label={t('rp.configure')} icon="tune" full disabled={!can(role, 'rep.view')} onClick={A.onOpen} /></>} />
        <Side title={t('rp.cfgsT')} icon="bookmarks" desc={t('rp.cfgsD')} n={nCfgs} label={t('rp.viewCfgsL')} count={nCfgs} onClick={A.onCfgs} role={role} />
        <Side title={t('rp.runsT')} icon="description" desc={t('rp.runsD')} n={nRuns} label={t('rp.viewRunsL')} count={nRuns} onClick={A.onRuns} role={role} />
      </aside>
      <section className="rpr">{R ? <RepPreviewCard R={R} env={env} A={A} /> : <Card title={t('rp.prevT')} body={<><EmptyState size="lg" icon="summarize" title={t('rp.prevNoneT')} desc={t('rp.prevNoneD')} /><div style={{ textAlign: 'center' }}>{cfgBtn}</div></>} />}</section>
    </div>);
}

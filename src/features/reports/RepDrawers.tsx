// Reports: the page Configure a report (prototype repCfgDrawer; a page since DS 2.66, rule DK-01) at #/reports/configure, and the drawers of the saved configurations and the generated-files history (repCfgsDrawer, repRunsDrawer: read-only lists, DK-10).
import { DotText } from '../../design-system/components/DotText';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { DetailRow } from '../../design-system/components/Card';
import { Select, RadioGroup, Switch } from '../../design-system/components/Controls';
import { DateField } from '../../design-system/components/Pickers';
import { Drawer } from '../../design-system/components/Drawer';
import { Input } from '../../design-system/components/Field';
import { IconTile } from '../../design-system/components/Hints';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction, EmptyState } from '../../design-system/components/States';
import { PRESETS, periodOf } from '../../domain/analytics/period.ts';
import { pdOf, srcStart, type PerfEnv } from '../../domain/analytics/perf.ts';
import { TYPES } from '../../domain/home/rmHome.ts';
import { CHS4, REP_SECS, SEGS3, repIssues, repScopes, repSecOk, scopeLbl, type RepCfg, type RepRun } from '../../domain/reports/model.ts';
import { can, teamMembers } from '../../domain/roles/access.ts';
import { dfmt } from '../../lib/dateFormat.ts';
import { TODAY } from '../../domain/time.ts';
import { fill } from '../../i18n/fill.ts';
import { Fld } from '../shared/Fld';
import { FormShell, ftTips } from '../shared/FormShell';
import { badgeProps } from '../../domain/badgeIcons';

export interface RepCfgActions {
  onField(k: string, v: string): void; onSec(k: string, on: boolean): void; onFmt(f: string): void; onSave(): void; onFile(v: string): void; onName(v: string): void; onFrom(v: string): void; onTo(v: string): void;
  onScopeFix(): void; onRefFix(): void; onGen(): void; onClose(): void;
}
export interface RepCfgPageProps { env: PerfEnv; c: RepCfg; touched: boolean; busy: boolean; err: string; dirty: boolean; actions: RepCfgActions }

export function RepCfgPage({ env, c, touched, busy, err, dirty, actions: A }: RepCfgPageProps) {
  const { t } = usePrefs(), I = repIssues(env, c), sh = touched, P = periodOf(c.preset, c.from, c.to), pd = pdOf(env), role = env.role;
  const sel = (k: 'seg' | 'type' | 'ch' | 'scope', label: string, opts: readonly (readonly [string, string])[], val: string, req?: boolean) => (
    <Fld label={label} req={!!req} opt={!req}><Select opts={[['', req ? t('brf.sel') : t('tbl.all')], ...opts]} val={val} size="md" aria={label} onChange={(v) => A.onField(k, v)} /></Fld>);
  const svOpts: readonly (readonly [string, string])[] | undefined = ({
    rm: teamMembers(env.flags, env.sessName).map((r) => [r, r] as const), seg: SEGS3.map((s) => [s, s] as const), type: TYPES.map((k) => [k, t('type.' + k)] as const), ch: CHS4.map((k) => [k, t('ch.' + k)] as const),
  } as Record<string, readonly (readonly [string, string])[]>)[c.scope];
  const perErr = sh && I.per ? t('pm.p.err.' + I.per) : '';
  const groups = [
        { title: t('fs.g.rpPeriod'), err: !!perErr, body: <>
      <Fld label={t('rp.period')}><Select opts={PRESETS.filter((p) => p !== 'all').map((p) => [p, t('pm.pre.' + p)] as const)} val={c.preset} size="md" aria={t('rp.period')} onChange={(v) => A.onField('preset', v)} /></Fld>
      {c.preset === 'custom' ? <div className="g2">
        <DateField id="rp-from" req label={t('an.from')} from={c.from} max={TODAY} err={perErr} onChange={(f) => A.onFrom(f)} />
        <DateField id="rp-to" req label={t('an.to')} from={c.to} max={TODAY} err={perErr} onChange={(f) => A.onTo(f)} /></div> : null}
      <div className="pv box">
        <DetailRow label={t('pm.cur')}>{P.err ? t('pm.p.err.' + P.err) : pd(P.from) + ' – ' + pd(P.to) + ' (' + P.days + ' ' + t('pm.days') + ')'}</DetailRow>
        <DetailRow label={t('pm.cmp')}>{P.err ? '—' : pd(P.cfrom) + ' – ' + pd(P.cto)}</DetailRow><DetailRow label={t('pm.rule')}>{t('pm.p.rule.' + c.preset)}</DetailRow>
        <p className="mut">{fill(t('pm.yoy'), { d: pd(srcStart(env, 'eng')) })}</p></div></> },
        { title: t('fs.g.rpScope'), err: !!(I.scope || I.ref || (sh && I.sv)), body: <>
      {I.scope ? <Alert intent="danger" text={I.scope} extra={<Button label={t('rp.useAllowed')} type="transparent" intent="neutral" size="sm" onClick={A.onScopeFix} />} /> : null}
      {I.ref ? <Alert intent="warning" text={fill(t('rp.e.ref'), { r: I.ref.join('; ') })} extra={<Button label={t('rp.fixRef')} type="transparent" intent="neutral" size="sm" onClick={A.onRefFix} />} /> : null}
      {sel('scope', t('rp.scope'), repScopes(env).map((s) => [s, t('rp.sc.' + s)] as const), c.scope, true)}
      {svOpts ? <Fld label={t('rp.sc.' + c.scope)} err={sh && I.sv ? 'v.req' : ''}><Select opts={[['', t('brf.sel')], ...svOpts]} val={c.sv} size="md" aria={t('rp.sc.' + c.scope)} onChange={(v) => A.onField('sv', v)} /></Fld> : null}
      <div className="sec"><span className="fw6">{t('rp.opt')}</span><div className="g2">
        {c.scope !== 'seg' ? sel('seg', t('flt.seg'), SEGS3.map((s) => [s, s] as const), c.seg) : null}
        {c.scope !== 'type' ? sel('type', t('flt.type'), TYPES.map((k) => [k, t('type.' + k)] as const), c.type) : null}
        {c.scope !== 'ch' ? sel('ch', t('col.ch'), CHS4.map((k) => [k, t('ch.' + k)] as const), c.ch) : null}</div></div></> },
        { title: t('fs.g.rpOut'), err: !!(sh && I.secs), body: <>
      <div className="sec"><span className="fw6">{t('rp.secs')}</span>
        {REP_SECS.map((k, i) => {
          const ok = repSecOk(env, k);
          return <div className="chk" key={k}><Switch id={'rpsec-' + k} label={`${i + 1}. ${t('rp.s.' + k)}`} checked={c.sections.includes(k) && ok} dis={!ok} onChange={(v) => A.onSec(k, v)} />{ok ? null : <span className="mut"><Icon name="lock" /> {t('rp.s.na')}</span>}</div>;
        })}
        {sh && I.secs ? <span className="hlp">{t('ex.v.secs')}</span> : null}</div>
      <div className="sec"><span className="fw6">{t('rp.fmt')}</span><RadioGroup name="rpfmt" label={t('rp.fmt')} hideLabel val={c.fmt} opts={(['pdf', 'xlsx', 'json'] as const).map((f) => [f, t('ex.fmt.' + f)] as const)} onChange={(v) => A.onFmt(v as 'pdf' | 'xlsx' | 'json')} /></div></> },
        { title: t('fs.g.rpSave'), err: !!(sh && (I.file || I.name)), body: <>
      <Input id="rp-file" opt label={t('ex.file')} val={c.file} hint={t('rp.fileH')} err={sh && I.file ? t('ex.v.file') : ''} inputProps={{ maxLength: 100 }} onChange={A.onFile} />
      <div className="sec"><Switch id="rp-save" label={t('rp.saveCfg')} checked={c.save} onChange={() => A.onSave()} />
        {c.save ? <Input id="rp-name" req label={t('rp.cfgName')} val={c.name} err={sh && I.name ? t('v.req') : ''} inputProps={{ maxLength: 60 }} onChange={A.onName} /> : null}
        <span className="mut">{t('rp.saveNote')}</span></div></> }
  ];
  return (
    <FormShell title={t('rp.cfgT')} sub={t('rp.cfgD')} parents={[['#/reports', t('nav.reports')]]} crumb={t('rp.cfgT')} dirty={dirty && !busy} onLeave={A.onClose} layoutKey="report" groups={groups} tips={ftTips(t, 'rp', 3)} readiness={{ dot: 'success', body: <><p className="mut">{t('rp.rd.d')}</p>{(['Customer Master', 'Transaction System', 'Core Banking', 'CRM'] as const).map((sys) => <DetailRow key={sys} label={sys}>{t('aud.rd.ok')}</DetailRow>)}</> }}
      footer={() => <><Button label={busy ? t('rp.genBusy') : t('rp.gen')} icon="preview" disabled={busy || !can(role, 'rep.view', env.flags)} onClick={A.onGen} /></>} aside={err ? <Alert intent="danger" text={t('rp.e.gen')} extra={<AlertAction k="state.retry" onClick={A.onGen as never} />} /> : null} />);
}

export interface RepListActions { onUse(id: string): void; onDel(id: string): void; onOpen(): void; onClose(): void }
function CfgRow({ env, c, A }: { env: PerfEnv; c: RepCfg; A: RepListActions }) {
  const { t } = usePrefs(), I = repIssues(env, c);
  const st = I.ref ? <Badge label={t('rp.cfgBad')} {...badgeProps('fixed', 'rp.cfgBad')} /> : I.scope ? <Badge label={t('rp.cfgScope')} {...badgeProps('fixed', 'rp.cfgScope')} /> : <Badge label={t('rp.cfgOk')} {...badgeProps('fixed', 'rp.cfgOk')} />;
  return (
    <div className="li rpli"><IconTile icon="bookmark_border" />
      <div className="m"><span className="t">{c.name || c.id} {st}</span><span className="mut"><DotText>{c.id} · {t('pm.pre.' + c.preset)} · {scopeLbl(env, c)} · {c.created ? dfmt(c.created, env.lang) : '—'}</DotText></span>
        {I.ref ? <span className="mut" style={{ whiteSpace: 'normal' }}>{I.ref.join('; ')}</span> : null}</div>
      <div className="x"><Button label={t('rp.use')} type="transparent" size="sm" onClick={() => A.onUse(c.id)} />{c.sim ? null : <Button label={t('rp.del')} type="transparent" intent="danger" size="sm" onClick={() => A.onDel(c.id)} />}</div>
    </div>);
}
function RunRow({ r }: { r: RepRun }) {
  const { t } = usePrefs();
  return (
    <div className="li rpli"><IconTile icon={r.fmt === 'xlsx' ? 'grid_on' : r.fmt === 'json' ? 'data_object' : 'picture_as_pdf'} />
      <div className="m"><span className="t">{r.file} <Badge label={t('rp.st.' + r.status)} {...badgeProps('fixed', 'rp.st.' + r.status)} /></span><span className="mut"><DotText>{r.id} · {r.period} · {r.scope}</DotText></span><span className="mut"><DotText>{r.by} · {r.created} · {t('rp.notStored')}</DotText></span></div>
    </div>);
}
export function RepCfgsDrawer({ env, cfgs, actions: A }: { env: PerfEnv; cfgs: readonly RepCfg[]; actions: RepListActions }) {
  const { t } = usePrefs();
  return (
    <Drawer title={t('rp.cfgsT')} size="md" closeLabel="Close" onClose={A.onClose}
      footer={<><Button label={t('take.close')} type="transparent" intent="neutral" onClick={A.onClose} /><Button label={t('rp.configure')} icon="tune" disabled={!can(env.role, 'rep.view', env.flags)} onClick={A.onOpen} /></>}>
      <Alert intent="info" role="status" text={t('rp.cfgsD')} />
      {cfgs.length ? <div className="rplist">{cfgs.map((c) => <CfgRow key={c.id} env={env} c={c} A={A} />)}</div> : <EmptyState size="md" icon="bookmark_border" title={t('rp.noCfgT')} desc={t('rp.noCfgD')} />}
    </Drawer>);
}
export function RepRunsDrawer({ runs, onClose }: { runs: readonly RepRun[]; onClose(): void }) {
  const { t } = usePrefs();
  return (
    <Drawer title={t('rp.runsT')} size="md" closeLabel="Close" onClose={onClose} footer={<Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} />}>
      <Alert intent="info" role="status" text={t('rp.runsD')} />
      {runs.length ? <div className="rplist">{runs.map((r) => <RunRow key={r.id} r={r} />)}</div> : <EmptyState size="md" icon="history" title={t('rp.noRunT')} desc={t('rp.noRunD')} />}
    </Drawer>);
}

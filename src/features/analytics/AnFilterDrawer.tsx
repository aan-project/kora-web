// The Analytics filter drawer (prototype anFilterDrawer): period, custom range, and the six record filters.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { Select } from '../../design-system/components/Controls';
import { DateField } from '../../design-system/components/Pickers';
import { Drawer } from '../../design-system/components/Drawer';
import { CHS4, PRODUCTS5, SEGS3, anBad, anPeriod, type AnState } from '../../domain/analytics/anState.ts';
import { PRESETS } from '../../domain/analytics/period.ts';
import { perText, srcStart, pdOf, type PerfEnv } from '../../domain/analytics/perf.ts';
import { SORD } from '../../domain/data/derive.ts';
import { TYPES } from '../../domain/home/rmHome.ts';
import { RMS } from '../../domain/data/seed.ts';
import { inScope } from '../../domain/roles/access.ts';
import { ROLES } from '../../domain/roles/roles.ts';
import { TODAY } from '../../domain/time.ts';
import { fill } from '../../i18n/fill.ts';

export interface AnFilterActions { onPeriod(v: string): void; onFilter(k: string, v: string): void; onDate(k: 'from' | 'to', v: string): void; onReset(): void; onClose(): void }
export function AnFilterDrawer({ A, env, actions }: { A: AnState; env: PerfEnv; actions: AnFilterActions }) {
  const { t } = usePrefs(), F = A.f, bad = anBad(A), P = anPeriod(A), pd = pdOf(env);
  const fs = (k: string, label: string, opts: readonly (readonly [string, string])[]) => (
    <div className="sec" key={k}><span className="fw6">{label}</span><Select opts={[['', t('tbl.all')], ...opts]} val={(F as unknown as Record<string, string>)[k] || ''} size="md" aria={label} onChange={(v) => actions.onFilter(k, v)} /></div>);
  const err = bad ? (P.err ? t('pm.p.err.' + P.err) : t('an.rangeErr')) : '';
  return (
    <Drawer title={t('tbl.adv')} size="sm" closeLabel="Close" onClose={actions.onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={actions.onReset} /><Button label={t('tbl.done')} onClick={actions.onClose} /></>}>
      <div className="sec"><span className="fw6">{t('an.range')}</span><Select opts={PRESETS.map((p) => [p, t('pm.pre.' + p)] as const)} val={A.per} size="md" aria={t('an.range')} onChange={actions.onPeriod} /><span className="mut">{t('pm.p.rule.' + (A.per || 'last30'))}</span></div>
      {A.per === 'custom' ? <>
        <DateField id="an-from" label={t('an.from')} from={F.from} max={TODAY} err={err} onChange={(f) => actions.onDate('from', f)} />
        <DateField id="an-to" label={t('an.to')} from={F.to} max={TODAY} err={err} onChange={(f) => actions.onDate('to', f)} /></> : null}
      <p className="mut">{perText(env, P)}</p><p className="mut">{fill(t('pm.yoy'), { d: pd(srcStart(env, 'eng')) })}</p>
      {ROLES[env.role].an === 'own' ? null : fs('rm', t('flt.rm'), RMS.filter((k) => inScope(env.role, k, env.sessName, env.flags, ROLES[env.role].an)).map((k) => [k, k] as const))}
      {fs('seg', t('flt.seg'), SEGS3.map((k) => [k, k] as const))}
      {fs('type', t('flt.type'), TYPES.map((k) => [k, t('type.' + k)] as const))}
      {fs('product', t('flt.product'), PRODUCTS5.map((k) => [k, k] as const))}
      {fs('status', t('tbl.status'), Object.keys(SORD).map((k) => [k, t('os.' + k)] as const))}
      {fs('ch', t('col.ch'), CHS4.map((k) => [k, t('ch.' + k)] as const))}
    </Drawer>);
}

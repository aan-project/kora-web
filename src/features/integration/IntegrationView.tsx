// Data & Integration (rules DI-06, DI-07, owner decision 2026-10-27, P4): the five source systems with their status, last load, data age and freshness threshold, the controls of an Administrator,
// and the read-only field mapping. Presentational: the state, the permission and the commands come from the page. Built from the design-system Card, Badge, Button and the simple table.
import { useMemo } from 'react';
import { Alert } from '../../design-system/components/Alert';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card, Disclaimers } from '../../design-system/components/Card';
import { AnchorNav } from '../../design-system/components/AnchorNav';
import { Select } from '../../design-system/components/Controls';
import { Icon } from '../../design-system/components/Icon';
import { badgeProps } from '../../domain/badgeIcons';
import type { IntMapRow } from '../../domain/integration/mapping.ts';
import { levelsWithoutCode, type RiskMapRow } from '../../domain/risk/mapping.ts';
import { RISK_SCALE, riskKeyOf } from '../../domain/risk/scale.ts';
import type { IntData, IntRow } from '../../domain/integration/status.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { Table } from '../home/HomeCards';
import { useTableSort, type SortKeys } from '../shared/tableSort';

export const INT_BADGE: Readonly<Record<IntData, 'ok' | 'warn' | 'err'>> = { fresh: 'ok', stale: 'warn', missing: 'err' };
export interface IntActions { onLoad(name: string): void; onFail(name: string): void; onRestore(name: string): void; onThr(name: string): void }

export function IntStatus({ data }: { data: IntData }) {
  const { t } = usePrefs();
  return <Badge label={t('di.d.' + data)} {...badgeProps('dataSource', INT_BADGE[data])} />;
}

/** The mapping of the risk profile (rule RK-02): the Administrator chooses the level of each code of the source; the others read it. */
export interface RiskMapProps { rows: readonly RiskMapRow[]; canAct: boolean; onChange(code: string, level: number): void; onReset(): void }
export function IntegrationView({ rows, map, canAct, A, risk }: { rows: readonly IntRow[]; map: readonly IntMapRow[]; canAct: boolean; A: IntActions; risk?: RiskMapProps }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const age = (n: number) => (n === 1 ? t('di.age.1') : fill(t('di.age.n'), { n }));
  const sortKeys = useMemo<SortKeys<IntRow>>(() => ({ src: (r) => (r.name === 'Insurance System' ? t('di.src.ins') : r.name), data: (r) => String(r.data), conn: (r) => r.conn, last: (r) => r.last || '', age: (r) => (r.last ? r.age : -1), thr: (r) => r.thr }), [t]);
  const { rows: srows, head: sh } = useTableSort(rows, sortKeys);   // the sources sort by their headers (rule TB-25)
  const body = srows.map((r) => (
    <tr key={r.name} data-int-src={r.name}>
      <td><span className="fw6">{r.name === 'Insurance System' ? t('di.src.ins') : r.name}</span></td>
      <td><IntStatus data={r.data} /></td>
      <td><span className="rw" style={{ flexWrap: 'nowrap' }}><Icon name={r.conn === 'connected' ? 'link' : 'link_off'} /><span>{t('di.c.' + r.conn)}</span></span></td>
      <td>{r.last ? dfmt(r.last, lang) : t('di.never')}</td>
      <td className="num">{r.last ? age(r.age) : '—'}</td>
      <td className="num">{age(r.thr)}</td>
      {canAct ? <td><span className="rw" style={{ flexWrap: 'nowrap' }}>
        <Button label={t('di.a.load')} icon="sync" type="outlined" intent="neutral" size="sm" testid={'di-load-' + r.name} disabled={r.conn === 'disconnected'} onClick={() => A.onLoad(r.name)} />
        {r.conn === 'disconnected'
          ? <Button label={t('di.a.restore')} icon="link" type="outlined" intent="neutral" size="sm" testid={'di-restore-' + r.name} onClick={() => A.onRestore(r.name)} />
          : <Button label={t('di.a.fail')} icon="link_off" type="outlined" intent="neutral" size="sm" testid={'di-fail-' + r.name} onClick={() => A.onFail(r.name)} />}
        <Button label={t('di.a.thr')} icon="tune" type="transparent" intent="neutral" size="sm" testid={'di-thr-' + r.name} onClick={() => A.onThr(r.name)} /></span></td> : null}
    </tr>));
  const head = <>{sh('src', t('di.src'))}{sh('data', t('di.data'))}{sh('conn', t('di.conn'))}{sh('last', t('di.last'))}{sh('age', t('di.age'), 'num')}{sh('thr', t('di.thr'), 'num')}{canAct ? <th>{t('di.act')}</th> : null}</>;
  const mrows = map.map((m) => (
    <tr key={m.field} data-int-map={m.field}>
      <td><span className="fw6">{t('sr.fld.' + m.field)}</span></td>
      <td>{m.unmapped ? <span className="mut">—</span> : <IntStatus data={m.data} />}</td>
      <td>{m.unmapped ? <Badge label={t('di.map.unm')} {...badgeProps('dataSource', 'err')} /> : <span className="mut">{m.sf}</span>}</td>
      <td>{m.source}</td>
    </tr>));
  return (
    <>
      <AnchorNav k="di" groups={[
      [t('di.t'), <Card key="di" title={t('di.t')} flush body={<Table minW={canAct ? 1040 : 640} head={head} rows={<>{body}</>} />} />],
      [t('di.map.t'), <Card key="map" title={t('di.map.t')} body={<><Alert intent="info" role="status" text={t('di.map.d')} /><Table minW={640} head={<><th>{t('di.map.field')}</th><th>{t('di.data')}</th><th>{t('di.map.sf')}</th><th>{t('di.map.sys')}</th></>} rows={<>{mrows}</>} /></>} />],
      ...(risk ? [[t('di.rk.t'), <Card key="rk" title={t('di.rk.t')} body={<>
        <Alert intent="info" role="status" text={t('di.rk.d')} />
        <Table minW={480} head={<><th>{t('di.rk.code')}</th><th>{t('di.rk.sys')}</th><th>{t('di.rk.level')}</th></>} rows={<>{risk.rows.map((r) => (
          <tr key={r.code} data-int-risk={r.code}>
            <td><span className="fw6">{r.code}</span></td>
            <td>{t('di.rk.src')}</td>
            <td>{risk.canAct
              ? <Select opts={RISK_SCALE.map((x) => [String(x.level), x.level + ' · ' + t('risk.' + x.key)] as const)} val={String(r.level)} size="sm" aria={t('di.rk.level') + ' ' + r.code} onChange={(v) => risk.onChange(r.code, Number(v))} />
              : <Badge label={t('risk.' + riskKeyOf(r.level))} {...badgeProps('risk', riskKeyOf(r.level))} />}</td>
          </tr>))}</>} />
        {levelsWithoutCode(risk.rows).length ? <p className="mut">{fill(t('di.rk.none'), { l: levelsWithoutCode(risk.rows).map((l) => t('risk.' + riskKeyOf(l))).join(', ') })}</p> : null}
        {risk.canAct ? <div><Button label={t('di.rk.reset')} icon="restart_alt" type="outlined" intent="neutral" size="sm" onClick={risk.onReset} /></div> : null}
      </>} />] as const] : []),
      ]} />
      <Disclaimers items={[t('di.note'), rows.some((r) => r.name === 'Insurance System') ? t('di.ins.note') : null, !canAct ? t('di.ro') : null]} />   {/* rule DC-01 */}
    </>);
}

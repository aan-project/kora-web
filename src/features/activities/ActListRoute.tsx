// The `activities` route: page head, the "simulated permission restriction" banner of the shell, and the list.
import { navKey } from '../../domain/roles/nav';
import { useState, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { ActListPage, type ActListPageProps } from './ActListPage';

/** Head + banner (prototype pageHead('activities') and the shell's actdeny alert). */
export function ActListHead({ role, actdeny, actions }: { role: string; actdeny: boolean; actions?: ReactNode }) {
  const { t } = usePrefs();
  return (
    <>
      <PageHeader crumbs={[['#/home', t('nav.home')], ['#/activities', t(navKey('activities', role))]]} title={t(navKey('activities', role))} sub={t('act.sub.' + role)} actions={actions} />
      {actdeny ? <Alert intent="warning" text={t('perm.denied')} /> : null}
    </>);
}
export function ActListRoute(props: ActListPageProps) {
  const { role } = useSession(), sc = useScenarioOptional(), { t } = usePrefs(), [view, setView] = useState<'table' | 'week'>('table');
  const toggle = <SegmentedControl id="aview" aria={t('act.view.table') + ' / ' + t('act.view.week')} val={view} onChange={(v) => setView(v as 'table' | 'week')} items={[['table', t('act.view.table'), 'table_rows'], ['week', t('act.view.week'), 'calendar_view_week']]} />;   // rule SM-06: the switch is on the right of the title, as on Opportunities
  return <><ActListHead role={role} actdeny={!!sc?.isOn('activities', 'actdeny')} actions={toggle} /><ActListPage {...props} view={view} /></>;
}

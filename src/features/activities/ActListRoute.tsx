// The `activities` route: page head, the "simulated permission restriction" banner of the shell, and the list.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { ActListPage, type ActListPageProps } from './ActListPage';

/** Head + banner (prototype pageHead('activities') and the shell's actdeny alert). */
export function ActListHead({ role, actdeny }: { role: string; actdeny: boolean }) {
  const { t } = usePrefs();
  return (
    <>
      <PageHeader crumbs={[['#/home', t('nav.home')], ['#/activities', t('nav.activities')]]} title={t('nav.activities')} sub={t('act.sub.' + role)} />
      {actdeny ? <Alert intent="warning" text={t('perm.denied')} /> : null}
    </>);
}
export function ActListRoute(props: ActListPageProps) {
  const { role } = useSession(), sc = useScenarioOptional();
  return <><ActListHead role={role} actdeny={!!sc?.isOn('activities', 'actdeny')} /><ActListPage {...props} /></>;
}

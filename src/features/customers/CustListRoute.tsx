// The `customers` route without an id: page head (prototype pageHead('customers')) and the list.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import type { RoleKey } from '../../domain/roles/roles.ts';
import { CustListPage, type CustListPageProps } from './CustListPage';

/** Head (prototype pageHead('customers')). */
export function CustListHead({ role }: { role: RoleKey }) {
  const { t } = usePrefs();
  return <PageHeader crumbs={[['#/home', t('nav.home')], ['#/customers', t('nav.customers')]]} title={t('nav.customers')} sub={t('cu.sub.' + role)} />;
}
export function CustListRoute(props: CustListPageProps) {
  const { role } = useSession();
  return <><CustListHead role={role} /><CustListPage {...props} /></>;
}

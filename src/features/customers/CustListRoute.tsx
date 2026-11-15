// The `customers` route without an id: page head (prototype pageHead('customers')) and the list.
import { useMarketingOptional } from '../marketing/MarketingProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Button } from '../../design-system/components/Button';
import { can, roleHas } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles.ts';
import { CustListPage, type CustListPageProps } from './CustListPage';

/** Head (prototype pageHead('customers')): the "Build audience" action belongs to roles that can create segments (the flow arrives with Marketing). */
export function CustListHead({ role, onBuildAudience }: { role: RoleKey; onBuildAudience?: () => void }) {
  const { t } = usePrefs();
  const acts = roleHas(role, 'segment.create') ? <Button label={t('aud.build')} icon="group_add" type="outlined" intent="neutral" disabled={!can(role, 'segment.create')} onClick={onBuildAudience} /> : null;
  return <PageHeader crumbs={[['#/home', t('nav.home')], ['#/customers', t('nav.customers')]]} title={t('nav.customers')} sub={t('cu.sub.' + role)} actions={acts} />;
}
export function CustListRoute(props: CustListPageProps & { onBuildAudience?: () => void }) {
  const { role } = useSession(), mkt = useMarketingOptional();
  return <><CustListHead role={role} onBuildAudience={props.onBuildAudience ?? (() => mkt?.openAud())} /><CustListPage {...props} /></>;
}

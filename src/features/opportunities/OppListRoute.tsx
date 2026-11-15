// The `opportunities` route without an id: page head, the "simulated permission restriction" banner of the shell, and the list.
import { useState, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { loadOppView, saveOppView, type OppView } from '../../domain/opportunities';
import { OppListPage, type OppListPageProps } from './OppListPage';

/** Head + banner (prototype pageHead('opportunities') and the shell's actdeny alert). `role` picks the subtitle. */
export function OppListHead({ role, actdeny, actions }: { role: string; actdeny: boolean; actions?: ReactNode }) {
  const { t } = usePrefs();
  return (
    <>
      <PageHeader crumbs={[['#/home', t('nav.home')], ['#/opportunities', t('nav.opportunities')]]} title={t('nav.opportunities')} sub={t('opp.sub.' + role)} actions={actions} />
      {actdeny ? <Alert intent="warning" text={t('perm.denied')} /> : null}
    </>);
}
/** Kanban | Table switch on the right of the title; the choice is remembered per user. */
export function OppViewToggle({ view, onChange }: { view: OppView; onChange: (v: OppView) => void }) {
  const { t } = usePrefs();
  return <SegmentedControl id="oppview" aria={t('view.kanban') + ' / ' + t('view.table')} val={view} onChange={(v) => onChange(v as OppView)} items={[['kanban', t('view.kanban'), 'view_kanban'], ['table', t('view.table'), 'table_rows']]} />;
}
export function OppListRoute(props: OppListPageProps) {
  const { role, sess } = useSession(), sc = useScenarioOptional();
  const [view, setView] = useState<OppView>(() => props.initialView ?? loadOppView(sess?.name));
  const pick = (v: OppView) => { setView(v); saveOppView(sess?.name, v); };
  return <><OppListHead role={role} actdeny={!!sc?.isOn('opportunity-list', 'actdeny')} actions={<OppViewToggle view={view} onChange={pick} />} /><OppListPage {...props} view={view} /></>;
}

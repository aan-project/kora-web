// Builds the element of a golden case's drawer (test helper).
import type { ReactElement } from 'react';
import { OutcomeDrawer, RescheduleDrawer } from '../../../src/features/activities/ActFlowDrawers';
import { AssignDrawer, DismissDrawer } from '../../../src/features/opportunities/BulkDrawers';
import type { HomeData } from '../../../src/domain/home/data';
import type { OutForm, RscForm } from '../../../src/domain/activities';
import type { AsgForm, DisForm } from '../../../src/domain/opportunities';

const noop = () => undefined;
export function ActFlowDrawers_({ kind, form, HD, canDo, team, D }: { kind: 'asg' | 'dis' | 'rsc' | 'out'; form: AsgForm | DisForm | RscForm | OutForm; HD: HomeData; canDo: boolean; team: readonly string[]; D: HomeData['seed'] }): ReactElement {
  if (kind === 'asg') return <AssignDrawer G={form as AsgForm} opps={D.OPPS} customers={D.CUS} team={team} canAssign={canDo} onChange={noop} onClose={noop} onSave={noop} />;
  if (kind === 'dis') return <DismissDrawer D={form as DisForm} opps={D.OPPS} customers={D.CUS} canDismiss={canDo} onChange={noop} onClose={noop} onSave={noop} />;
  if (kind === 'rsc') return <RescheduleDrawer R={form as RscForm} acts={D.ACTS} opps={D.OPPS} customers={D.CUS} canManage={canDo} onChange={noop} onClose={noop} onSave={noop} />;
  const O = form as OutForm, A = D.ACTS.find((x) => x.id === O.aid)!, o = D.OPPS[A.oi]!;
  return <OutcomeDrawer O={O} A={A} o={o} customer={D.CUS.find((c) => c.id === o.cid)!} opps={D.OPPS} acts={D.ACTS} outs={D.OUTS} catalog={HD.catalog} onChange={noop} onPick={noop} onClose={noop} onConfirm={noop} onRetry={noop} />;
}

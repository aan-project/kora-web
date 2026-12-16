// Assign and Dismiss drawers (prototype asgDrawer / disDrawer). Markup equals the prototype (golden: baseline/golden/dialogs.json); state and effects come in as props.
import { DotText } from '../../design-system/components/DotText';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { Select } from '../../design-system/components/Controls';
import { StBadge } from '../../design-system/components/DomainBadges';
import { Drawer } from '../../design-system/components/Drawer';
import { oTitle } from '../../domain/data/format.ts';
import type { Customer, Opportunity } from '../../domain/data/types.ts';
import { DIS_REASONS, type AsgForm, type DisForm } from '../../domain/opportunities';
import { fill } from '../../i18n/fill.ts';
import { Fld } from '../shared/Fld';
import { DrawerSummary } from '../../design-system/components/DrawerSummary';
import { CustomerName } from '../shared/UserName';

const nameOf = (cus: readonly Customer[], cid: string) => cus.find((c) => c.id === cid)?.name ?? '';

export interface AssignDrawerProps { G: AsgForm; opps: readonly Opportunity[]; customers: readonly Customer[]; team: readonly string[]; canAssign: boolean; onChange: (p: Partial<AsgForm>) => void; onClose: () => void; onSave: () => void }
export function AssignDrawer({ G, opps, customers, team, canAssign, onChange, onClose, onSave }: AssignDrawerProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const os = G.ids.map((id) => opps.find((o) => o.id === id)).filter((o): o is Opportunity => !!o);
  return (
    <Drawer title={t('asg.title')} size="sm" onClose={onClose} footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('asg.save')} icon="person_add" disabled={!canAssign} onClick={onSave} /></>}>
      <Alert intent="info" text={t('asg.hint')} />
      {G.skip ? <Alert intent="warning" text={fill(t('asg.skip'), { n: G.skip })} /> : null}
      {G.err ? <Alert intent="danger" text={fill(t(G.err), { rm: G.rm })} /> : null}
      <div className="pv">{os.map((o) => (
        <div className="li" key={o.id}><div className="m"><span className="t">{nameOf(customers, o.cid)} <span className="mut"><DotText>· {o.id}</DotText></span></span><span className="mut">{oTitle(o, lang)}</span></div><div className="x"><span className="mut">{t('asg.cur')}</span><span>{o.rm}</span></div></div>))}</div>
      <Fld label={t('asg.rm')} err={G.touched && !G.rm ? 'asg.v' : undefined}><Select opts={[['', t('brf.sel')], ...team.map((r) => [r, r] as const)]} val={G.rm} size="md" aria={t('asg.rm')} onChange={(v) => onChange({ rm: v, err: '' })} /></Fld>
    </Drawer>);
}

export interface DismissDrawerProps { D: DisForm; opps: readonly Opportunity[]; customers: readonly Customer[]; canDismiss: boolean; onChange: (p: Partial<DisForm>) => void; onClose: () => void; onSave: () => void }
export function DismissDrawer({ D, opps, customers, canDismiss, onChange, onClose, onSave }: DismissDrawerProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const os = D.ids.map((id) => opps.find((o) => o.id === id)).filter((o): o is Opportunity => !!o);
  return (
    <Drawer title={t('dis.title')} size="sm" onClose={onClose} footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('dis.save')} icon="block" intent="danger" disabled={!canDismiss} onClick={onSave} /></>}>
      <Alert intent="info" text={t('dis.hint')} />
      {os.map((o) => <DrawerSummary key={o.id} icon="lightbulb" title={<CustomerName name={nameOf(customers, o.cid)} id={o.cid} />} sub={oTitle(o, lang)} meta={o.id} badge={<StBadge st={o.status} size="sm" />} />)}
      <Fld label={t('dis.reason')} err={D.touched && !D.reason ? 'v.req' : undefined}><Select opts={[['', t('brf.sel')], ...DIS_REASONS.map((k) => [k, t('dis.r.' + k)] as const)]} val={D.reason} size="md" aria={t('dis.reason')} onChange={(v) => onChange({ reason: v })} /></Fld>
    </Drawer>);
}

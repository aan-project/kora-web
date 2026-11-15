// Add-to-audience drawer (prototype toaDrawer): choose a saved segment (or start a new one) for the selected customers.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { Select } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import type { Customer } from '../../domain/data/types.ts';
import type { MktStore } from '../../domain/marketing';
import { Fld } from '../shared/Fld';
import { CustomerName } from '../shared/UserName';

export interface ToaForm { cids: string[]; seg: string; err: string }
export interface ToaDrawerProps { T: ToaForm; mk: MktStore; customers: readonly Customer[]; segCreate: boolean; canUpdate: boolean; onSeg(v: string): void; onSave(): void; onClose(): void }
export function ToaDrawer({ T, mk, customers, segCreate, canUpdate, onSeg, onSave, onClose }: ToaDrawerProps) {
  const { t } = usePrefs(), segs = mk.segs.filter((x) => x.status === 'active');
  return (
    <Drawer title={t('toa.title')} size="sm" onClose={onClose}
      footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('toa.add')} icon="group_add" disabled={!canUpdate} onClick={onSave} /></>}>
      <Alert intent="info" text={t('toa.hint')} />
      <div className="pv">{T.cids.map((id) => { const c = customers.find((x) => x.id === id); return c ? <div className="li" key={id}><div className="m"><span className="t"><CustomerName name={c.name} id={c.id} /></span><span className="mut">{c.id} · {c.seg}</span></div></div> : null; })}</div>
      {T.err ? <Alert intent={T.err === 'toa.already' ? 'info' : 'danger'} text={t(T.err)} /> : null}
      <Fld label={t('toa.seg')}><Select opts={[['', t('brf.sel')], ...segs.map((x) => [x.id, x.name + ' · ' + x.id] as const), ...(segCreate ? [['__new', t('toa.new')] as const] : [])]} val={T.seg} size="md" aria={t('toa.seg')} onChange={onSeg} /></Fld>
    </Drawer>);
}

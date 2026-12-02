// Drawers and the row menu of the activities list (prototype drawer ids `afilter`, `acols`, and rowMenuItems for activity ids).
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { Select, Switch } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { ACH, ACOLS, OUT_PICK, type ActFilters, type ActListState } from '../../domain/activities';
import { TYPES } from '../../domain/home/rmHome.ts';
import { Fld } from '../shared/Fld';

export function ActFilterDrawer({ f, onChange, onReset, onClose }: { f: ActFilters; onChange: (k: keyof ActFilters, v: string) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs();
  const fs = (k: keyof ActFilters, label: string, opts: readonly (readonly [string, string])[]) => (
    <Fld key={k} label={label} req={false}><Select opts={[['', t('tbl.all')], ...opts]} val={f[k]} size="md" aria={label} onChange={(v) => onChange(k, v)} /></Fld>);
  return (
    <Drawer title={t('tbl.adv')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      {fs('ch', t('flt.chan'), ['phone', 'whatsapp', 'email', 'meeting'].map((k) => [k, t('ch.' + k)] as const))}
      {fs('type', t('flt.type'), TYPES.map((k) => [k, t('type.' + k)] as const))}
      {fs('out', t('out.outcome'), [...OUT_PICK, 'converted'].map((k) => [k, t('out.' + k)] as const))}
      {fs('due', t('flt.due'), [['today', t('flt.dToday')], ['week', t('flt.dWeek')]])}
    </Drawer>);
}
export function ActColsDrawer({ cols, onToggle, onReset, onClose }: { cols: ActListState['cols']; onToggle: (k: (typeof ACOLS)[number], on: boolean) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs();
  return (
    <Drawer title={t('tbl.colsT')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      <Switch id="colfix-1" label={t('col.act')} checked dis />
      {ACOLS.map((k) => <Switch key={k} id={'col-' + k} label={t(ACH[k])} checked={!!cols[k]} onChange={(v) => onToggle(k, v)} />)}
      <Switch id="colfix-2" label={t('tbl.action')} checked dis />
    </Drawer>);
}
export const ACT_MENU_ITEMS: readonly (readonly [string, string])[] = [['reschedule', 'event'], ['export', 'file_download']];

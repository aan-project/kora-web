// Show / hide columns drawer for tables that have no column picker of their own (Users, Audit log). Same drawer and markup as the Customers one: the first and the action
// column are fixed (checked, disabled), every other column has a checkbox, Reset restores the defaults, Done closes. The choice is stored by lib/colPrefs (rule TB-11).
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { Drawer } from '../../design-system/components/Drawer';
import type { ColState } from '../../lib/colPrefs';

export interface ColumnsDrawerProps { first?: string; last?: string; cols: readonly { k: string; label: string }[]; state: ColState; onToggle: (k: string, on: boolean) => void; onReset: () => void; onClose: () => void; layer?: string }
export function ColumnsDrawer({ first, last, cols, state, onToggle, onReset, onClose, layer = '' }: ColumnsDrawerProps) {
  const { t } = usePrefs();
  return (
    <Drawer title={t('tbl.colsT')} size="sm" layer={layer} closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      {first ? <label className="chk"><input type="checkbox" checked disabled readOnly />{first}</label> : null}
      {cols.map((c) => <label className="chk" key={c.k}><input type="checkbox" checked={!!state[c.k]} onChange={(e) => onToggle(c.k, e.target.checked)} />{c.label}</label>)}
      {last ? <label className="chk"><input type="checkbox" checked disabled readOnly />{last}</label> : null}
    </Drawer>);
}

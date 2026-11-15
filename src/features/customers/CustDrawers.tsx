// Drawers of the customer list (prototype kitDrawer for `kfilter-c` and `kcols-c`). The row menu is shared with the Opportunities list.
import { RISK_KEYS } from '../../domain/risk/scale.ts';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { Select } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { CCOLS, type CustFilters, type CustListState } from '../../domain/custList.ts';
import { RMS } from '../../domain/data/seed.ts';
import { inScope } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles.ts';

const HEAD: Record<string, string> = { seg: 'tbl.segment', aum: 'det.aum', risk: 'tbl.risk', opps: 'cu.opps', rm: 'f.rm', status: 'tbl.status' };

export function CustFilterDrawer({ f, role, sessName, onChange, onReset, onClose }: { f: CustFilters; role: RoleKey; sessName: string | null; onChange: (k: keyof CustFilters, v: string) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs();
  const fs = (k: keyof CustFilters, label: string, opts: readonly (readonly [string, string])[]) => (
    <div className="sec" key={k}><span className="fw6">{label}</span><Select opts={[['', t('tbl.all')], ...opts]} val={f[k]} size="md" aria={label} onChange={(v) => onChange(k, v)} /></div>);
  return (
    <Drawer title={t('tbl.adv')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      {fs('seg', t('f.segment'), ['Priority', 'Affluent', 'Mass'].map((k) => [k, k] as const))}
      {fs('risk', t('tbl.risk'), RISK_KEYS.map((k) => [k, t('risk.' + k)] as const))}
      {fs('rm', t('f.rm'), RMS.filter((k) => inScope(role, k, sessName)).map((k) => [k, k] as const))}
      {fs('status', t('tbl.status'), ['active', 'inactive'].map((k) => [k, t('cst.' + k)] as const))}
    </Drawer>);
}

export function CustColsDrawer({ cols, onToggle, onReset, onClose }: { cols: CustListState['cols']; onToggle: (k: (typeof CCOLS)[number], on: boolean) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs();
  return (
    <Drawer title={t('tbl.colsT')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      <label className="chk"><input type="checkbox" checked disabled readOnly />{t('tbl.customer')}</label>
      {CCOLS.map((k) => <label className="chk" key={k}><input type="checkbox" checked={!!cols[k]} onChange={(e) => onToggle(k, e.target.checked)} />{t(HEAD[k]!)}</label>)}
      <label className="chk"><input type="checkbox" checked disabled readOnly />{t('tbl.action')}</label>
    </Drawer>);
}

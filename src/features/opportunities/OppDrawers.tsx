// Drawers and the row menu of the opportunity list (prototype drawer ids `ofilter`, `ocols`, and menuView / rowMenuItems for opportunity ids).
import { useRef } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { Select } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { toOverlay } from '../../design-system/components/overlayHost';
import { useActionMenu } from '../../design-system/components/popoverHost';
import { RMS } from '../../domain/data/seed.ts';
import { SORD } from '../../domain/data/derive.ts';
import { OCOLS, type OppFilters, type OppListState } from '../../domain/opportunities';
import { TYPES } from '../../domain/home/rmHome.ts';
import { inScope } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles.ts';

const PRODUCTS = ['Fixed Income', 'Mutual Fund', 'Time Deposit', 'Equity Fund', 'Insurance'], SEGS = ['Priority', 'Affluent', 'Mass'];

export function FilterDrawer({ f, role, sessName, onChange, onReset, onClose }: { f: OppFilters; role: RoleKey; sessName: string | null; onChange: (k: keyof OppFilters, v: string) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs();
  const fs = (k: keyof OppFilters, label: string, opts: readonly (readonly [string, string])[]) => (
    <div className="sec" key={k}><span className="fw6">{label}</span><Select opts={[['', t('tbl.all')], ...opts]} val={f[k]} size="md" aria={label} onChange={(v) => onChange(k, v)} /></div>);
  return (
    <Drawer title={t('tbl.adv')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      {fs('type', t('flt.type'), TYPES.map((k) => [k, t('type.' + k)] as const))}
      {fs('pri', t('flt.pri'), ['high', 'medium', 'low'].map((k) => [k, t('pri.' + k)] as const))}
      {fs('status', t('tbl.status'), Object.keys(SORD).map((k) => [k, t('os.' + k)] as const))}
      {fs('rm', t('flt.rm'), RMS.filter((k) => inScope(role, k, sessName)).map((k) => [k, k] as const))}
      {fs('date', t('flt.date'), [['7', t('flt.d7')], ['30', t('flt.d30')], ['90', t('flt.d90')]])}
      {fs('product', t('flt.product'), PRODUCTS.map((k) => [k, k] as const))}
      {fs('seg', t('flt.seg'), SEGS.map((k) => [k, k] as const))}
    </Drawer>);
}

export function ColsDrawer({ cols, onToggle, onReset, onClose }: { cols: OppListState['cols']; onToggle: (k: (typeof OCOLS)[number], on: boolean) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs();
  return (
    <Drawer title={t('tbl.colsT')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      <label className="chk"><input type="checkbox" checked disabled readOnly />{t('tbl.customer')}</label>
      {OCOLS.map((k) => <label className="chk" key={k}><input type="checkbox" checked={!!cols[k]} onChange={(e) => onToggle(k, e.target.checked)} />{t(k === 'status' ? 'tbl.status' : 'col.' + k)}</label>)}
      <label className="chk"><input type="checkbox" checked disabled readOnly />{t('tbl.action')}</label>
    </Drawer>);
}

export interface RowMenuPos { id: string; top: number; right: number }
export const MENU_ITEMS: readonly (readonly [string, string])[] = [['assign', 'person_add'], ['export', 'file_download'], ['dismiss', 'block']];
/** Vertical position of the menu below (or above, when it would overflow) the trigger. `n` visible items. */
export function menuTop(r: { top: number; bottom: number; right: number }, n: number, vh: number, vw: number): { top: number; right: number } {
  const H = (n || 1) * 44 + 16;
  return { top: r.bottom + 4 + H > vh ? Math.max(8, r.top - H - 4) : r.bottom + 4, right: vw - r.right };
}
type RowMenuProps = { pos: RowMenuPos; items: readonly (readonly [string, string])[]; perm: (a: string) => boolean; onPick: (a: string, id: string) => void; onClose: () => void; danger?: readonly string[] };
/** The ⋮ menu of a table row (shared by every table). Another row opens a new menu (`key`), so the trigger and the focus follow the row. */
export function ActionMenu(p: RowMenuProps) { return <RowMenuBox key={p.pos.id} {...p} />; }
function RowMenuBox({ pos, items, perm, onPick, onClose, danger = ['dismiss'] }: RowMenuProps) {
  const { t } = usePrefs(), ref = useRef<HTMLDivElement>(null);
  useActionMenu(ref, onClose);
  return toOverlay(
    <div className="pop" role="menu" ref={ref} style={{ position: 'fixed', top: pos.top, right: pos.right }}>
      {items.length
        ? items.map(([a, ic]) => <Button key={a} disabled={!perm(a)} label={t('tbl.' + a)} icon={ic} type="transparent" intent={danger.includes(a) ? 'danger' : 'neutral'} onClick={() => onPick(a, pos.id)} />)
        : <p className="mut" style={{ padding: 8 }}>{t('perm.none')}</p>}
    </div>);
}

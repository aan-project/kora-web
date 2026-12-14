// The page Rest period (rules FZ-02, FZ-09 to FZ-14): the master default of the days after each outcome, each row in days, months or years. A Signal rule can have its own days (step Guardrails of the rule);
// a rule that has none follows this page. The page is made of DS parts only: DetailLayout, Card, Table, SegmentedControl, Badge, DetailList and the action bar (.odbar).
import { useState } from 'react';
import { useFreezeOptional } from '../../app/providers/FreezeProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { DetailLayout } from '../../design-system/components/DetailLayout';
import { DetailItem, DetailList } from '../../design-system/components/DetailList';
import { Icon } from '../../design-system/components/Icon';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { FREEZE_DECIDE, FREEZE_DEFAULT, FREEZE_KEYS, FREEZE_MAX, FREEZE_UNITS, freezeAmount, okDays, unitDays, type FreezeDays, type FreezeKey, type FreezeUnit, type FreezeUnits } from '../../domain/freeze/freeze.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { fill } from '../../i18n/fill.ts';
import { Table } from '../home/HomeCards';

type Row = { n: string; u: FreezeUnit };
const rowDays = (r: Row): number | null => (/^\d+$/.test(r.n) && okDays(unitDays(Number(r.n), r.u)) ? unitDays(Number(r.n), r.u) : null);
const ONE: Record<FreezeUnit, [string, string]> = { d: ['fz.oneDay', 'fz.nDays'], m: ['fz.oneMonth', 'fz.nMonths'], y: ['fz.oneYear', 'fz.nYears'] };

export function QuietView() {
  const { t } = usePrefs(), { role } = useSession(), { toast } = useToast(), frz = useFreezeOptional();
  const [draft, setDraft] = useState<Partial<Record<FreezeKey, Row>>>({}), [touched, setTouched] = useState(false);
  if (!frz) return null;
  const S = frz.state, ed = roleHas(role, FREEZE_DECIDE);
  const saved = (k: FreezeKey): Row => { const a = freezeAmount(S, k); return { n: String(a.n), u: a.unit }; };
  const val = (k: FreezeKey): Row => draft[k] ?? saved(k);
  const isChanged = (k: FreezeKey) => { const a = saved(k), b = val(k); return a.n !== b.n || a.u !== b.u; };
  const changed = FREEZE_KEYS.filter(isChanged), valid = FREEZE_KEYS.every((k) => rowDays(val(k)) !== null);
  const amount = (n: number, u: FreezeUnit) => (n === 1 ? t(ONE[u][0]) : fill(t(ONE[u][1]), { n }));
  const set = (k: FreezeKey, r: Partial<Row>) => setDraft((d) => ({ ...d, [k]: { ...(d[k] ?? saved(k)), ...r } }));
  const reset = () => { setDraft({}); setTouched(false); };
  const save = () => {
    setTouched(true); if (!valid) return;
    const days: FreezeDays = {}, units: FreezeUnits = {}; FREEZE_KEYS.forEach((k) => { days[k] = rowDays(val(k))!; units[k] = val(k).u; });
    const c = frz.setDefaults(days, units);
    if (c.kind === 'nothing') { toast(t('fz.noChange')); reset(); return; }
    if (c.ok) { toast(t('fz.defSaved')); reset(); } else toast(t('perm.action'));
  };
  const side = (
    <div className="odside">
      <Card title={t('fz.conv')} body={<DetailList layout="rows">
        <DetailItem label={amount(1, 'm')}><span className="fw6">{amount(unitDays(1, 'm'), 'd')}</span></DetailItem>
        <DetailItem label={amount(1, 'y')}><span className="fw6">{amount(unitDays(1, 'y'), 'd')}</span></DetailItem>
        <DetailItem label={t('fz.longest')}><span className="fw6">{amount(FREEZE_MAX, 'd')}</span></DetailItem>
      </DetailList>} />
      <Card title={t('fz.how')} body={<>{[1, 2, 3, 4].map((i) => <p key={i}><span className="fw6">{t('fz.how.q' + i)}</span><br /><span className="mut">{t('fz.how.a' + i)}</span></p>)}</>} />
    </div>);
  return (
    <>
      <DetailLayout side="right" sideLast panel={side}>
        <Card title={t('fz.defT')} body={<>
          <div className="frz">
            <Table minW={280} head={<><th>{t('out.outcome')}</th><th>{t('fz.dur')}</th><th className="num">{t('fz.inDays')}</th></>}
              rows={<>{FREEZE_KEYS.map((k) => {
                const v = val(k), days = rowDays(v), was = saved(k);
                return (
                  <tr key={k}>
                    <td><span className="fw6">{t('out.' + k)}</span>{isChanged(k) ? <> <Badge label={t('fz.changed')} tip={fill(t('fz.was'), { v: amount(Number(was.n), was.u) })} /></> : null}
                      <div className="mut">{t('fz.factory')}: {amount(FREEZE_DEFAULT[k], 'd')}</div></td>
                    <td>{ed ? <div className="frz-in">
                      <div className={`inp s-sm${touched && days === null ? ' err' : ''}`}><input type="number" min={0} step={1} data-fzdef={k} value={v.n} aria-label={t('out.' + k)} onChange={(e) => set(k, { n: e.target.value })} /></div>
                      <SegmentedControl id={'fzu-' + k} size="sm" aria={t('out.' + k)} val={v.u} items={FREEZE_UNITS.map((u) => [u, t('fz.u.' + u)] as const)} onChange={(u) => set(k, { u: u as FreezeUnit })} />
                    </div> : amount(Number(v.n), v.u)}</td>
                    <td className="num fw6" data-fzdays="">{days === null ? '—' : amount(days, 'd')}</td>
                  </tr>);
              })}</>} />
          </div>
          {touched && !valid ? <p className="mut" role="alert">{fill(t('fz.range'), { max: FREEZE_MAX })}</p> : null}
        </>} />
      </DetailLayout>
      {ed && changed.length ? (
        <div className="odbar" role="region" aria-label={t('fz.unsaved')}><div className="odbar-r"><span className="odbar-ic"><Icon name="edit_note" /></span>
          <div className="m"><span className="odbar-l"><span className="fw6">{t('fz.unsaved')}</span><span className="mut" role="status">{changed.length === 1 ? t('fz.oneRow') : fill(t('fz.nRows'), { n: changed.length })}</span></span></div>
          <div className="odbar-a"><Button label={t('fz.reset')} type="transparent" intent="neutral" onClick={reset} /><Button label={t('fz.defSave')} disabled={touched && !valid} onClick={save} /></div></div></div>) : null}
    </>);
}

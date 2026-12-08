// The tab Absence of an RM in the drawer of Users & Roles (rule HO-06): the absences of the person and the form to add or correct one. Made of existing parts only.
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { Select } from '../../design-system/components/Controls';
import { DateField } from '../../design-system/components/Pickers';
import { absenceErr, AWAY_TYPES, type Absence, type AwayType, type LeaveState } from '../../domain/handover/leave.ts';
import { dfmt } from '../../lib/dateFormat';
import { ListTable, type LtCol } from '../shared/ListTable';

export interface AbsenceTabProps { rm: string; leave: LeaveState; onSave(a: Omit<Absence, 'id'> & { id?: string }): void; onRemove(id: string): void }
const BLANK = { id: '', type: 'leave' as AwayType, from: '', to: '', touched: false };

export function AbsenceTab({ rm, leave, onSave, onRemove }: AbsenceTabProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, [F, setF] = useState(BLANK);
  const rows = leave.absences.filter((a) => a.rm === rm).sort((a, b) => b.from.localeCompare(a.from));
  const err = F.touched ? absenceErr({ rm, type: F.type, from: F.from, to: F.to }, leave, F.id || undefined) : '';
  const save = () => {
    if (absenceErr({ rm, type: F.type, from: F.from, to: F.to }, leave, F.id || undefined)) { setF({ ...F, touched: true }); return; }
    onSave({ ...(F.id ? { id: F.id } : {}), rm, type: F.type, from: F.from, to: F.to }); setF(BLANK);
  };
  const first: LtCol<Absence> = { k: 'type', h: t('ab.type'), cell: (a) => <span className="fw6">{t('ab.t.' + a.type)}</span>, text: (a) => t('ab.t.' + a.type) };
  const cols: LtCol<Absence>[] = [
    { k: 'from', h: t('ab.from'), cell: (a) => dfmt(a.from, lang), text: (a) => dfmt(a.from, lang), sort: (a) => a.from },
    { k: 'to', h: t('ab.to'), cell: (a) => dfmt(a.to, lang), text: (a) => dfmt(a.to, lang), sort: (a) => a.to },
  ];
  return (
    <>
      <p className="mut">{t('ab.note')}</p>
      {rows.length ? <ListTable id="absence" rows={rows} rowKey={(a) => a.id} first={first} cols={cols} minW={320} layer="l2" action={(a) => (<>
        <Button icon="edit" type="transparent" intent="neutral" size="sm" aria={t('ab.edit')} onClick={() => setF({ id: a.id, type: a.type, from: a.from, to: a.to, touched: false })} />
        <Button icon="delete" type="transparent" intent="neutral" size="sm" aria={t('ab.del')} onClick={() => { onRemove(a.id); if (F.id === a.id) setF(BLANK); }} />
      </>)} /> : <p className="mut">{t('ab.none')}</p>}
      <Select id="ab-type" req label={t('ab.type')} size="md" opts={AWAY_TYPES.map((k) => [k, t('ab.t.' + k)] as const)} val={F.type} onChange={(v) => setF({ ...F, type: v as AwayType })} />
      <DateField id="ab-from" req label={t('ab.from')} from={F.from} err={err && !F.from ? t(err) : ''} onChange={(v) => setF({ ...F, from: v })} />
      <DateField id="ab-to" req label={t('ab.to')} from={F.to} min={F.from || undefined} err={err && (err !== 'ab.err.req' || !F.to) ? t(err) : ''} onChange={(v) => setF({ ...F, to: v })} />
      <div className="rw">
        <Button label={t('ab.add')} icon="event_busy" onClick={save} />
        {F.id ? <Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={() => setF(BLANK)} /> : null}
      </div>
    </>
  );
}

// The handover refusal of the substitute and the decision of the Branch Manager (rules HO-07 to HO-09). Made of existing parts only.
import { DotText } from '../../design-system/components/DotText';
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { Select } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { Textarea } from '../../design-system/components/Field';
import { RadioCard } from '../../design-system/components/RadioCard';
import { dfmt } from '../../lib/dateFormat';
import { fill } from '../../i18n/fill.ts';
import type { Handover, RejectKind } from '../../domain/handover/leave.ts';
import { HO_WHY_MAX, type HoErr } from '../../domain/handover/reject.ts';
import { DetailRow } from '../../design-system/components/Card';
import { ListTable, type LtCol } from '../shared/ListTable';
import { UserName } from '../shared/UserName';

export interface HoTask { id: string; title: string }
const KINDS = ['move', 'explain'] as const;

export function RejectDrawer({ task, from, onSend, onClose }: { task: HoTask; from: string; /** returns the error, or '' when it was sent */ onSend(kind: RejectKind | '', why: string): HoErr | ''; onClose(): void }) {
  const { t } = usePrefs(), [kind, setKind] = useState<RejectKind | ''>(''), [why, setWhy] = useState(''), [err, setErr] = useState<HoErr | ''>('');
  return (
    <Drawer title={t('ho.reject')} size="sm" onClose={onClose} footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('ho.send')} icon="send" onClick={() => setErr(onSend(kind, why))} /></>}>
      {err === 'ho.err.state' ? <Alert intent="danger" text={t(err)} /> : null}
      <DetailRow label={t('col.act')}>{task.title}<div className="mut"><DotText>{task.id} · {t('ho.fromL')} <UserName name={from} /></DotText></div></DetailRow>
      <div className="sbtg">{KINDS.map((k) => <RadioCard key={k} title={t('ho.k.' + k)} desc={t('ho.k.' + k + '.d')} selected={kind === k} onSelect={() => { setKind(k); setErr(''); }} />)}</div>
      {err === 'ho.err.kind' ? <p className="mut" role="alert">{t(err)}</p> : null}
      <Textarea id="ho-why" req label={t('ho.why')} val={why} max={HO_WHY_MAX} err={err === 'ho.err.why' ? err : ''} onChange={(v) => { setWhy(v); setErr(''); }} />
    </Drawer>);
}

export function DecideDrawer({ task, h, places, onSave, onClose }: { task: HoTask; h: Handover; places: readonly { to: string; due: string; at: string }[]; onSave(d: { to?: string; why?: string }): HoErr | ''; onClose(): void }) {
  const { t, prefs } = usePrefs(), move = h.rej?.kind === 'move';
  const [to, setTo] = useState(places[0]?.to ?? ''), [why, setWhy] = useState(''), [err, setErr] = useState<HoErr | ''>('');
  const place = places.find((p) => p.to === to);
  return (
    <Drawer title={t('ho.dec.title')} size="sm" onClose={onClose} footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('ho.save')} icon="check" disabled={move && !places.length} onClick={() => setErr(onSave(move ? { to } : { why }))} /></>}>
      {err === 'ho.err.state' || err === 'ho.err.rm' ? <Alert intent="danger" text={t(err)} /> : null}
      <DetailRow label={t('col.act')}>{task.title}<div className="mut"><DotText>{task.id} · {t('ho.fromL')} <UserName name={h.from} /></DotText></div></DetailRow>
      <DetailRow label={t('ho.by')}><UserName name={h.rej!.by} /><div className="mut">{t('ho.k.' + h.rej!.kind)}</div></DetailRow>
      <DetailRow label={t('ho.why')}>{h.rej!.why}</DetailRow>
      {move && places.length ? <Select id="ho-to" req label={t('ho.to')} size="md" opts={places.map((p) => [p.to, p.to] as const)} val={to} onChange={setTo} /> : null}
      {move && place ? <p className="mut"><DotText>{fill(t('ho.when'), { w: dfmt(place.due, prefs.lang) + ' · ' + place.at })}</DotText></p> : null}
      {move && !places.length ? <Alert intent="warning" text={t('ho.noCand')} /> : null}
      {move ? null : <Textarea id="ho-bmwhy" req label={t('ho.bmWhy')} val={why} max={HO_WHY_MAX} err={err === 'ho.err.why' ? err : ''} onChange={(v) => { setWhy(v); setErr(''); }} />}
    </Drawer>);
}

export interface HoRow { h: Handover; task: HoTask }
/** The card on Team Tasks of the Branch Manager: only while a refusal waits. */
export function HoRefusals({ rows, onDecide }: { rows: readonly HoRow[]; onDecide(actId: string): void }) {
  const { t } = usePrefs();
  if (!rows.length) return null;
  const first: LtCol<HoRow> = { k: 'task', h: t('col.act'), cell: (r) => <><div className="fw6">{r.task.title}</div><div className="mut">{r.task.id}</div></>, text: (r) => r.task.title + ' ' + r.task.id };
  const cols: LtCol<HoRow>[] = [
    { k: 'by', h: t('ho.by'), cell: (r) => <UserName name={r.h.rej!.by} />, text: (r) => r.h.rej!.by },
    { k: 'asked', h: t('ho.asked'), cell: (r) => t('ho.k.' + r.h.rej!.kind), text: (r) => t('ho.k.' + r.h.rej!.kind) },
    { k: 'why', h: t('ho.why'), cell: (r) => r.h.rej!.why, text: (r) => r.h.rej!.why },
  ];
  return <Card title={t('ho.card')} body={<ListTable id="horef" rows={rows} rowKey={(r) => r.task.id} first={first} cols={cols} minW={720} action={(r) => <Button label={t('ho.decide')} type="transparent" size="sm" onClick={() => onDecide(r.task.id)} />} />} />;
}

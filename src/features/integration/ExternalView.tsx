// Data & Integration, external signals (rules XS-01 to XS-15, owner decision 2026-10-28, P5): the events from the source systems, the signal mapping, the queue "Unmapped", the order of the sources,
// the freshness and the outbound log. Presentational: the state, the permission and the commands come from the page. Built from the design-system Card, Badge, Button, EmptyState, DR and the simple table.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card, DetailRow } from '../../design-system/components/Card';
import { AnchorNav } from '../../design-system/components/AnchorNav';
import { PriBadge } from '../../design-system/components/DomainBadges';
import { EmptyState } from '../../design-system/components/States';
import { badgeFor } from '../../domain/badgeIcons';
import type { ExtEvent, ExtMapping, ExtState, XsQueueRow } from '../../domain/integration/external.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { Table } from '../home/HomeCards';
import { XsOutBadge } from './XsBadges';

export interface XsActions {
  onDemo(): void; onProcess(): void; onAdd(): void; onEdit(m: ExtMapping): void; onPause(m: ExtMapping): void; onMapQueue(ev: ExtEvent): void;
  onPrio(i: number, d: -1 | 1): void; onStale(): void; onRetry(id: string): void;
}
export function ExternalView({ part, st, queue, done, canAct, canProcess, A }: { /** the page of Data & Integration (rule DI-10) */ part: 'signals' | 'outbox'; st: ExtState; queue: readonly XsQueueRow[]; /** the events earlier runs consumed */ done: ReadonlySet<string>; canAct: boolean; canProcess: boolean; A: XsActions }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const n = st.events.length, c = st.events.filter((e) => done.has(e.id)).length, w = n - c;
  const actions = canAct ? <>
    <Button label={t('xs.btn.demo')} icon="download" type="outlined" intent="neutral" size="md" testid="xs-demo" onClick={A.onDemo} />
    <Button label={t('xs.btn.proc')} icon="play_arrow" type="outlined" intent="neutral" size="md" testid="xs-proc" disabled={!canProcess} onClick={A.onProcess} /></> : undefined;
  const mrows = st.maps.map((m) => {
    const b = badgeFor('availability', m.active ? 'on' : 'off');
    return <tr key={m.key} data-xs-map={m.key}>
      <td style={{ whiteSpace: 'normal', minWidth: 192 }}><span className="fw6">{m.code}</span><div className="mut">{m.source} · v{m.ver}</div></td>
      <td><Badge label={t(m.active ? 'xs.map.on' : 'xs.map.off')} intent={b.intent} icon={b.icon} what={t('bdg.w.mapSt')} /></td>
      <td>{t('type.' + m.sigType)}</td><td>{t('type.' + m.oppType)}</td><td><PriBadge pri={m.sev} /></td>
      {canAct ? <td><span className="rw" style={{ flexWrap: 'nowrap' }}>
        <Button label={t('xs.map.edit')} icon="edit" type="outlined" intent="neutral" size="sm" testid={'xs-edit-' + m.key} onClick={() => A.onEdit(m)} />
        <Button label={t(m.active ? 'xs.map.pause' : 'xs.map.resume')} icon={m.active ? 'pause' : 'play_arrow'} type="transparent" intent="neutral" size="sm" testid={'xs-pause-' + m.key} onClick={() => A.onPause(m)} /></span></td> : null}
    </tr>;
  });
  const qrows = queue.map((q) => <tr key={q.ev.id} data-xs-q={q.ev.id}>
    <td style={{ whiteSpace: 'normal', minWidth: 160 }}><span className="fw6">{q.ev.id}</span><div className="mut" style={{ maxWidth: 160 }}>{q.ev.summary}</div></td><td style={{ whiteSpace: 'normal' }}>{t('xs.q.w.' + q.why)}</td>
    <td style={{ whiteSpace: 'normal', minWidth: 160 }}>{q.ev.code}<div className="mut">{q.ev.source}</div></td><td>{q.ev.cid}</td><td>{dfmt(q.ev.recv, lang)}</td>
    {canAct ? <td>{q.why === 'down' ? null : <Button label={t('xs.q.map')} icon="account_tree" type="outlined" intent="neutral" size="sm" testid={'xs-qmap-' + q.ev.id} onClick={() => A.onMapQueue(q.ev)} />}</td> : null}
  </tr>);
  const side = [t('xs.p.rule'), t('xs.p.ext')], label = (o: string) => (o === 'rule' ? side[0] : side[1]) as string;
  const orows = st.out.map((m) => <tr key={m.id} data-xs-out={m.id}>
    <td style={{ whiteSpace: 'normal', minWidth: 160 }}><span className="fw6">{m.id}</span><div className="mut">{m.source} · {m.ref}</div></td><td><XsOutBadge status={m.status} /></td>
    <td><a className="srlk" href={'#/opportunities/' + m.opp}>{m.opp}</a></td><td>{t('xs.o.kind.' + m.kind)}</td><td>{dfmt(m.at, lang)}</td><td className="num">{m.tries}</td>
    {canAct ? <td>{m.status === 'failed' ? <Button label={t('xs.o.retry')} icon="replay" type="outlined" intent="neutral" size="sm" testid={'xs-retry-' + m.id} onClick={() => A.onRetry(m.id)} /> : null}</td> : null}
  </tr>);
  return (
    <>
      {part === 'signals' ? <AnchorNav k="xs" groups={[
      [t('xs.t'), <Card key="xs.t" title={t('xs.t')} actions={actions} body={<>
        <p className="mut">{t('xs.d')}</p>
        <p data-testid="xs-sum" className={n ? undefined : 'mut'}>{n ? fill(t('xs.sum'), { n, w, c }) : t('xs.none')}</p>
        {canAct ? <p className="mut">{t('xs.procH')}</p> : <p className="mut">{t('xs.ro')}</p>}</>} />],
      [t('xs.map.t'), <Card key="xs.map.t" title={t('xs.map.t')} actions={canAct ? <Button label={t('xs.map.add')} icon="add" type="outlined" intent="neutral" size="md" testid="xs-add" onClick={A.onAdd} /> : undefined} body={<>
        <p className="mut">{t('xs.map.d')}</p>
        {st.maps.length
          ? <Table minW={canAct ? 880 : 640} head={<><th>{t('xs.map.src')} / {t('xs.map.code')}</th><th>{t('xs.map.st')}</th><th>{t('xs.map.sig')}</th><th>{t('xs.map.opp')}</th><th>{t('xs.map.sev')}</th>{canAct ? <th>{t('xs.map.act')}</th> : null}</>} rows={<>{mrows}</>} />
          : <p className="mut">{t('xs.map.none')}</p>}</>} />],
      [t('xs.q.t'), <Card key="xs.q.t" title={t('xs.q.t')} body={<>
        <p className="mut">{t('xs.q.d')}</p>
        {queue.length
          ? <Table minW={canAct ? 840 : 740} head={<><th>{t('xs.q.ev')}</th><th>{t('xs.q.why')}</th><th>{t('xs.map.src')} / {t('xs.map.code')}</th><th>{t('xs.q.cus')}</th><th>{t('xs.q.rec')}</th>{canAct ? <th><span className="sr-only">{t('xs.map.act')}</span></th> : null}</>} rows={<>{qrows}</>} />
          : <EmptyState size="sm" icon="inbox" title={t('xs.q.none.t')} desc={t('xs.q.none.d')} />}</>} />],
      [t('xs.p.t'), <Card key="xs.p.t" title={t('xs.p.t')} body={<>
        <p className="mut">{t('xs.p.d')}</p>
        <DetailRow label={t('xs.p.ord')}><div data-testid="xs-prio">{st.prio.map((o, i) => <div className="rw" key={o} data-xs-prio={o}>
          <span className="fw6" style={{ minWidth: 168 }}>{i + 1}. {label(o)}</span>
          {canAct ? <>
            <Button icon="arrow_upward" type="transparent" intent="neutral" size="sm" aria={fill(t('xs.p.up'), { s: label(o) })} title={fill(t('xs.p.up'), { s: label(o) })} disabled={i === 0} testid={'xs-up-' + o} onClick={() => A.onPrio(i, -1)} />
            <Button icon="arrow_downward" type="transparent" intent="neutral" size="sm" aria={fill(t('xs.p.dn'), { s: label(o) })} title={fill(t('xs.p.dn'), { s: label(o) })} disabled={i === st.prio.length - 1} testid={'xs-dn-' + o} onClick={() => A.onPrio(i, 1)} /></> : null}</div>)}</div></DetailRow>
        <DetailRow label={t('xs.p.stale')}><span className="rw"><span className="fw6" data-testid="xs-stale">{fill(t('xs.p.staleV'), { n: st.stale })}</span>
          {canAct ? <Button label={t('xs.p.staleB')} icon="tune" type="outlined" intent="neutral" size="sm" testid="xs-stale-btn" onClick={A.onStale} /> : null}</span></DetailRow></>} />],
      ]} /> : null}
      {part === 'outbox' ? <Card title={t('xs.o.t')} body={<>
        <p className="mut">{t('xs.o.d')}</p>
        {st.out.length
          ? <Table minW={canAct ? 800 : 700} head={<><th>{t('xs.o.msg')}</th><th>{t('xs.o.st')}</th><th>{t('xs.o.opp')}</th><th>{t('xs.o.kind')}</th><th>{t('xs.o.at')}</th><th className="num">{t('xs.o.tries')}</th>{canAct ? <th><span className="sr-only">{t('xs.map.act')}</span></th> : null}</>} rows={<>{orows}</>} />
          : <EmptyState size="sm" icon="outbox" title={t('xs.o.none.t')} desc={t('xs.o.none.d')} />}</>} /> : null}
    </>);
}

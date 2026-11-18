// The `mylog` route (prototype pageHead('mylog') + mylogView + the lgf / lgmore / lgsc handlers): the signed-in user's own activity; supervisors also see the team.
import { useRemembered } from '../../lib/listMemory';
import { useEffect, useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { mylogList } from '../../domain/log';
import { roleHas } from '../../domain/roles/access.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { MyLogView, logErrIds } from './LogViews';
import { useLogOptional } from './LogProvider';

export function MyLogHead() { const { t } = usePrefs(); return <PageHeader crumbs={[['#/home', t('nav.home')], ['#/mylog', t('nav.mylog')]]} title={t('nav.mylog')} sub={t('sub.mylog')} />; }
interface Sel { mper: string; mcat: string; mem: string; lim: number }
export function MyLogPage({ initialTab }: { initialTab?: 'me' | 'team' }) {
  const { role } = useSession(), sc = useScenarioOptional(), log = useLogOptional();
  const [tab, setTab] = useState<'me' | 'team'>(initialTab ?? log?.getMyTab() ?? 'me'), [G, setG] = useRemembered<Sel>('mylog', () => ({ mper: '7', mcat: '', mem: '', lim: 30 })), [, bump] = useState(0);
  const failed = !!sc?.isOn('mylog', 'logerr'), hasTeam = roleHas(role, 'log.view.team'), team = hasTeam && tab === 'team';
  const v = log?.viewer ?? null;
  const res = useMemo(() => (log && v ? mylogList(log.all, G, team, v) : null), [log, v, G, team]);
  useEffect(() => { if (!failed) log?.logView('mylog:' + window.location.hash + (team ? 'team' : 'me'), { t: 'page', id: 'mylog' }); }, [failed, log, team]);
  if (!log || !v || !res) return null;
  return (
    <>
      <MyLogHead />
      <MyLogView team={team} hasTeam={hasTeam} L={res.L} lim={G.lim} cats={res.cats} members={v.team} mem={G.mem} mcat={G.mcat} mper={G.mper} env={log.env} failed={failed}
        onTab={(v) => { setTab(v); log.setMyTab(v); }} onField={(k, val) => setG((g) => ({ ...g, [k]: val, lim: 30 }))} onMore={() => setG((g) => ({ ...g, lim: g.lim + 30 }))} onOpen={log.openDetail} onRetry={() => { sc?.drop(...logErrIds()); bump((n) => n + 1); }} />
    </>);
}
export const MyLogRoute = MyLogPage;

// The `mylog` route (prototype pageHead('mylog') + mylogView + the lgf / lgmore / lgsc handlers): the signed-in user's own activity; Branch Managers also see the team.
import { useRemembered } from '../../lib/listMemory';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { lgCsv, lgCsvFile, mylogList } from '../../domain/log';
import { roleHas } from '../../domain/roles/access.ts';
import { fill } from '../../i18n/fill.ts';
import { saveBlob } from '../../lib/download.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { MyLogView, logErrIds } from './LogViews';
import { useLogOptional } from './LogProvider';

export function MyLogHead() { const { t } = usePrefs(); return <PageHeader crumbs={[['#/home', t('nav.home')], ['#/mylog', t('nav.mylog')]]} title={t('nav.mylog')} sub={t('sub.mylog')} />; }
interface Sel { mper: string; mcat: string; mem: string; lim: number }
export function MyLogPage({ initialTab }: { initialTab?: 'me' | 'team' }) {
  const { role } = useSession(), sc = useScenarioOptional(), log = useLogOptional(), { t } = usePrefs(), { toast } = useToast();
  const [tab, setTab] = useState<'me' | 'team'>(initialTab ?? log?.getMyTab() ?? 'me'), [G, setG] = useRemembered<Sel>('mylog', () => ({ mper: '7', mcat: '', mem: '', lim: 30 })), [, bump] = useState(0);
  const failed = !!sc?.isOn('mylog', 'logerr'), hasTeam = roleHas(role, 'log.view.team'), team = hasTeam && tab === 'team';
  const v = log?.viewer ?? null;
  const res = useMemo(() => (log && v ? mylogList(log.all, G, team, v) : null), [log, v, G, team]);
  const branch = roleHas(role, 'log.view.branch');   // rule RL-09: the Branch Manager exports the log of the branch
  const exportCsv = useCallback(() => {
    if (!branch || !log || !res) return;
    if (!res.L.length) { toast(t('lg.noneT')); return; }
    const rows = lgCsv(res.L, log.env), { csv, file } = lgCsvFile(rows);
    saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), file);
    toast(fill(t('exp.done'), { n: rows.length - 1, f: file }));
    log.write({ cat: 'exp', a: 'logexport', o: { t: 'file', id: file }, m: { n: rows.length - 1 } });
  }, [branch, log, res, toast, t]);
  useEffect(() => { if (!failed) log?.logView('mylog:' + window.location.hash + (team ? 'team' : 'me'), { t: 'page', id: 'mylog' }); }, [failed, log, team]);
  if (!log || !v || !res) return null;
  return (
    <>
      <MyLogHead />
      <MyLogView team={team} hasTeam={hasTeam} L={res.L} lim={G.lim} cats={res.cats} members={v.team} mem={G.mem} mcat={G.mcat} mper={G.mper} env={log.env} failed={failed}
        onTab={(v) => { setTab(v); log.setMyTab(v); }} onField={(k, val) => setG((g) => ({ ...g, [k]: val, lim: 30 }))} onMore={() => setG((g) => ({ ...g, lim: g.lim + 30 }))} onOpen={log.openDetail} onRetry={() => { sc?.drop(...logErrIds()); bump((n) => n + 1); }} onExport={branch ? exportCsv : undefined} />
    </>);
}
export const MyLogRoute = MyLogPage;

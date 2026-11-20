// Home "latest activity" card (prototype homeLogCard): RM and Marketing see their own work, a Branch Manager the team's. Admin has the Audit log instead.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { Card } from '../../design-system/components/Card';
import { LinkButton } from '../../design-system/components/Button';
import { EmptyState } from '../../design-system/components/States';
import { homeLogList, type LogEntry, type LogLabelEnv } from '../../domain/log';
import { roleHas } from '../../domain/roles/access.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { LogList } from './LogList';
import { LgErr, logErrIds } from './LogViews';
import { useLogOptional } from './LogProvider';

export interface HomeLogCardViewProps { team: boolean; L: readonly LogEntry[]; env: LogLabelEnv; failed: boolean; onViewAll(): void; onRetry(): void; onOpen(id: string): void }
export function HomeLogCardView({ team, L, env, failed, onViewAll, onRetry, onOpen }: HomeLogCardViewProps) {
  const { t } = usePrefs();
  const title = t(team ? 'lg.homeT' : 'lg.homeMe');
  if (failed) return <Card title={title} body={<LgErr size="sm" onRetry={onRetry} />} />;
  const link = <LinkButton label={t('home.viewAll')} href="#/mylog" type="link" size="sm" iconRight="arrow_forward" onClick={onViewAll} />;
  return <Card title={title} flush actions={link} body={L.length ? <LogList entries={L} who={team} env={env} onOpen={onOpen} /> : <EmptyState size="sm" icon="history" title={t('lg.noneT')} desc={t(team ? 'lg.noneTeam' : 'lg.noneMe')} />} />;
}
export function HomeLogCard() {
  const { role, sess } = useSession(), sc = useScenarioOptional(), log = useLogOptional();
  if (!log || !log.viewer || !sess || !roleHas(role, 'log.view.own') || roleHas(role, 'log.view.all')) return null;
  const team = roleHas(role, 'log.view.team'), v = log.viewer;
  const L = homeLogList(log.all, team, v);
  return <HomeLogCardView team={team} L={L} env={log.env} failed={!!sc?.isOn('home', 'logerr')} onViewAll={() => log.setMyTab(team ? 'team' : 'me')} onRetry={() => sc?.drop(...logErrIds())} onOpen={log.openDetail} />;
}

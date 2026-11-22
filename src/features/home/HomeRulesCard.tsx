// The Signal rules & data card of every Home (rule HM-03, owner decision 2026-11-03): the live rules that match the person's customers today, the person's own drafts and
// proposals, and for an Administrator the proposals to decide, the daily run and the source systems. Rows are the reminder rows of the Home (RemA / RemD), in a Card.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { dfmt } from '../../lib/dateFormat';
import { homeRules } from '../../domain/home/rulesHome.ts';
import type { HomeData } from '../../domain/home/data.ts';
import { ROLES } from '../../domain/roles/roles.ts';
import { TODAY } from '../../domain/time';
import { fill } from '../../i18n/fill.ts';
import { useIntegration } from '../integration/useIntegration';
import { RemA, RemD } from './HomeParts';

export function HomeRulesCard({ data }: { data: HomeData }) {
  const { t, prefs } = usePrefs(), { sess, role } = useSession(), int = useIntegration(), lang = prefs.lang;
  const V = homeRules(role, sess?.name ?? null, data.rules, data.seed, data.run, int, TODAY);
  const scope = ROLES[role].scope === 'own' ? 'own' : ROLES[role].scope === 'team' ? 'team' : 'all';
  const rows = [
    ...V.live.map((r) => <RemA key={'l' + r.id} cls="i-info" ic="rule" ti={r.name} sub={fill(t('hm.sr.live.' + scope), { n: r.n, o: r.open })} href={'#/rules/' + r.id} />),
    ...(V.live.length ? [] : [<RemD key="l0" cls="i-info" ic="rule" ti={t('hm.sr.noneT')} sub={fill(t('hm.sr.noneD'), { n: V.liveN })} />]),
    ...V.own.map((r) => <RemA key={'o' + r.id + r.st} cls={r.st === 'rejected' ? 'i-danger' : 'i-info'} ic={r.st === 'rejected' ? 'undo' : r.st === 'draft' ? 'edit_note' : r.st === 'approved' ? 'task_alt' : 'hourglass_top'} ti={r.name} sub={t('hm.sr.own.' + r.st)} href={'#/rules/' + r.id} />),
    ...(V.decide ? [V.decide.ids.length
      ? <RemA key="d" cls="i-warning" ic="gavel" ti={t('hm.sr.dec.t.' + V.decide.kind)} sub={fill(t('hm.sr.dec.n'), { n: V.decide.ids.length, x: V.decide.ids.join(', ') })} href="#/rules" />
      : <RemD key="d" cls="i-success" ic="gavel" ti={t('hm.sr.dec.t.' + V.decide.kind)} sub={t('hm.sr.dec.none')} />] : []),
    ...(V.run ? [<RemA key="r" cls={V.run.st === 'held' ? 'i-warning' : V.run.st === 'done' ? 'i-success' : 'i-info'} ic="sync" ti={t('hm.sr.run.t')}
      sub={fill(t('hm.sr.run.' + V.run.st), { d: dfmt(V.run.date, lang), n: V.run.created, x: V.run.held.join(', ') })} href="#/rules" />] : []),
    ...(V.src ? [<RemA key="s" cls={V.src.conn === V.src.total && !V.src.notFresh ? 'i-success' : 'i-warning'} ic="hub" ti={t('hm.sr.src.t')}
      sub={fill(t(V.src.conn === V.src.total && !V.src.notFresh ? 'hm.sr.src.ok' : 'hm.sr.src.bad'), { c: V.src.conn, t: V.src.total, a: V.src.age, s: V.src.notFresh })} href="#/integration/sources" />] : []),
  ];
  return <Card title={t('hm.sr.t')} actions={<LinkButton label={t('hm.sr.open')} href="#/rules" type="link" size="sm" iconRight="arrow_forward" />} body={<div data-testid="home-rules">{rows}</div>} />;
}

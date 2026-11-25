// The Monitoring tab's "Data sources impact" card (rule DI-07, owner decision 2026-10-27, P4): the live rules that cannot be evaluated because a source they read is not available or too old, with the
// source, the cause and the number of customers, and a link to Data & Integration. Shown only while at least one source is not healthy: with all sources healthy the tab is exactly as it was.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Card } from '../../design-system/components/Card';
import { Button } from '../../design-system/components/Button';
import { TODAY } from '../../domain/data/dates.ts';
import { intHealthy, intRows } from '../../domain/integration/status.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { runImpact } from '../../domain/rules';
import { Table } from '../home/HomeCards';
import { IntStatus } from '../integration/IntegrationView';
import { useIntegration } from '../integration/useIntegration';
import { xsRunIn } from '../../domain/integration/external.ts';
import { useExternal } from '../integration/useExternal';
import { fill } from '../../i18n/fill.ts';
import { useRulesOptional } from './RulesProvider';
import { Alert } from '../../design-system/components/Alert';

export function DataImpactCard() {
  const { t } = usePrefs(), R = useRulesOptional(), INT = useIntegration(), XS = useExternal();
  if (!R || intHealthy(INT, TODAY)) return null;
  const c = R.ctx(), bad = intRows(INT, TODAY).filter((r) => r.conn !== 'connected' || r.data !== 'fresh'), imp = runImpact(R.rules, c.d, R.run.today, c.fx, xsRunIn(XS, R.run.state.runs));
  const link = roleHas(c.role, 'sig.publish');   // the page is the Administrator's; other roles read the numbers only
  const rows = imp.map((i) => <tr key={i.rule + i.source + i.cause} data-int-imp={i.rule}>
    <td style={{ whiteSpace: 'normal', minWidth: 140 }}>{i.ext ? <span className="fw6">{t('xs.mon.ev')}</span> : <a className="srlk" href={'#/rules/' + i.rule}>{i.name}</a>}{i.ext ? null : <div className="mut">{i.rule}</div>}</td>
    <td className="num">{i.ext ? fill(t('xs.mon.n'), { n: i.customers }) : i.customers}</td><td style={{ whiteSpace: 'normal' }}>{i.source}</td><td style={{ whiteSpace: 'normal' }}>{t('di.mon.cd.' + i.cause)}</td></tr>);
  const body = <>
    <Alert intent="info" role="status" text={t('di.mon.d')} />
    <div className="rw">{bad.map((r) => <span key={r.name} className="rw"><span className="fw6">{r.name}</span><IntStatus data={r.data} /></span>)}</div>
    {imp.length ? <Table minW={320} head={<><th>{t('sr.th.rule')}</th><th className="num">{t('di.mon.cust')}</th><th>{t('di.mon.src')}</th><th>{t('di.mon.cause')}</th></>} rows={<>{rows}</>} />
      : <p className="mut">{t('di.mon.none')}</p>}
  </>;
  return <Card title={t('di.mon.t')} body={body} actions={link ? <Button label={t('di.mon.link')} icon="hub" type="outlined" intent="neutral" size="md" testid="di-mon-link" onClick={() => { window.location.hash = '#/integration'; }} /> : undefined} />;
}

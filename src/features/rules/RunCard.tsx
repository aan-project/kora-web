// The Monitoring tab's "Daily run" card (rules RN-11, RN-14, owner decision 2026-10-27): the demo date, the last run in five numbers, the rules it held, the customers it could not evaluate and the
// opportunities it deferred, and, for an administrator, the buttons Run today, Advance 1 day and Reset demo data. Built from the design-system Card, KPI, Alert, Badge, Button and the simple table.
import { Fragment } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { EmptyState } from '../../design-system/components/States';
import { KPI } from '../../design-system/components/Widgets';
import { rcFindings } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { Table } from '../home/HomeCards';
import { useRulesOptional } from './RulesProvider';

export function RunCard() {
  const { t, prefs } = usePrefs(), R = useRulesOptional();
  if (!R) return null;
  const { state, last, canRun, today, exec } = R.run, lang = prefs.lang, ran = last && last.date === today, held = ran ? last.held : [];
  const rcFind = rcFindings(R.rules, R.ctx().cat ?? []);   // live rules whose candidate product is gone (rule RC-06); none for rules without the block
  const tot = last?.totals, nameOf = (id: string) => last?.rules.find((r) => r.rule === id)?.name ?? id;
  const status = !ran ? <Badge label={t('rn.st.none')} intent="neutral" what={t('bdg.w.runSt')} /> : held.length ? <Badge label={t('rn.st.held')} intent="warning" what={t('bdg.w.runSt')} /> : <Badge label={t('rn.st.done')} intent="success" what={t('bdg.w.runSt')} />;
  const actions = canRun ? <div className="rw">
    <Button label={t('rn.btn.run')} icon="play_arrow" size="md" testid="rn-run" onClick={() => exec('run')} />
    <Button label={t('rn.btn.adv')} icon="skip_next" type="outlined" intent="neutral" size="md" testid="rn-adv" onClick={() => exec('advance')} />
    <Button label={t('rn.btn.reset')} icon="restart_alt" type="transparent" intent="neutral" size="md" testid="rn-reset" onClick={() => R.ask('reset', '')} /></div> : undefined;
  const kp = tot ? <div className="kpis k5">
    <KPI icon="check_circle" slot="kpiCard" label={t('rn.k.hit')} n={tot.hits} note={fill(t('rn.k.hitN'), { r: tot.rules, e: tot.evaluated })} intent="brand" />
    <KPI icon="lightbulb" slot="kpiCard" label={t('rn.k.new')} n={tot.opportunities} note={fill(t('rn.k.newN'), { n: tot.created })} intent="success" />
    <KPI icon="skip_next" slot="kpiCard" label={t('rn.k.skip')} n={tot.skippedActive + tot.skippedCooldown} note={fill(t('rn.k.skipN'), { a: tot.skippedActive, c: tot.skippedCooldown })} intent="neutral" />
    <KPI icon="schedule" slot="kpiCard" label={t('rn.k.def')} n={tot.deferred} note={t('rn.k.defN')} intent={tot.deferred ? 'warning' : 'neutral'} />
    <KPI icon="help_outline" slot="kpiCard" label={t('rn.k.ne')} n={tot.notEvaluable} note={t('rn.k.neN')} intent={tot.notEvaluable ? 'warning' : 'neutral'} /></div> : null;
  const rows = last ? last.rules.map((r) => <tr key={r.rule}>
    <td style={{ whiteSpace: 'normal', minWidth: 200 }}><a className="srlk" href={'#/rules/' + r.rule}>{r.name}</a><div className="mut">{r.rule}</div></td><td>v{r.ver}</td>
    <td className="num">{r.hits}</td><td className="num">{r.created}</td><td className="num">{r.skippedActive + r.skippedCooldown}</td><td className="num">{r.deferred}</td><td className="num">{r.stale + r.missing + (r.badOp ?? 0)}</td>
    <td>{r.held ? <Badge label={t('rn.st.held')} intent="warning" what={t('bdg.w.runSt')} /> : null}</td></tr>) : [];
  const body = <>
    <Alert intent="info" role="status" text={t('rn.desc')} />
    <div className="rw"><span className="mut">{t('rn.date')}</span><span className="fw6" data-testid="rn-date">{dfmt(today, lang)}</span>{status}{last && !ran ? <span className="mut">{fill(t('rn.last'), { d: dfmt(last.date, lang) })}</span> : null}</div>
    {rcFind.map((f) => <Alert key={f.rule + f.item} intent="warning" text={fill(t('rc.mon.' + f.kind), { rule: f.rule, code: f.code })} />)}
    {last?.rcSkipped?.length ? <Alert intent="info" text={fill(t('rc.mon.skipped'), { n: last.rcSkipped.length })} /> : null}
    {!last ? <EmptyState size="sm" icon="play_circle" title={t('rn.none.t')} desc={t('rn.none.d')} /> : <>
      {kp}
      {held.map((id) => { const h = last.rules.find((r) => r.rule === id)!; return <Alert key={id} intent="warning" text={fill(t('rn.held.t'), { r: nameOf(id), n: h.hits, e: h.evaluated, p: h.evaluated ? Math.round(h.hits / h.evaluated * 100) : 0 })}
        extra={canRun ? <Button label={t('rn.btn.conf')} size="sm" type="outlined" intent="neutral" testid={'rn-conf-' + id} onClick={() => exec('confirm', [id])} /> : undefined} />; })}
      {last.notEvaluable.map((n) => <Fragment key={n.rule}>
        {n.stale + n.missing ? <Alert intent="warning" text={fill(t('rn.ne.t'), { r: nameOf(n.rule), n: n.stale + n.missing, s: n.stale, m: n.missing })} /> : null}
        {n.badOp ? <Alert intent="warning" text={fill(t('rn.ne.op'), { r: nameOf(n.rule), n: n.badOp })} /> : null}</Fragment>)}
      {(last.int?.impact ?? []).map((i) => <Alert key={i.rule + i.source} intent="warning" text={i.ext ? fill(t('xs.int.t'), { n: i.customers, s: i.source }) : fill(t('rn.int.t'), { r: nameOf(i.rule), n: i.customers, s: i.source, c: t('di.mon.cd.' + i.cause) })} />)}
      {last.deferred.length ? <Alert intent="info" text={fill(t('rn.def.t'), { n: last.deferred.length })} /> : null}
      {last.ext ? <p className="mut" data-testid="xs-run-sum">{fill(t('xs.rn.sum'), { p: last.ext.processed, m: last.ext.merged, d: last.ext.dedupe, s: last.ext.stale, u: last.ext.unknown, k: last.ext.skipped, w: last.ext.unmapped + last.ext.down + last.ext.deferred })}</p> : null}
      <Table minW={760}
        head={<><th>{t('sr.th.rule')}</th><th>{t('sr.th.ver')}</th><th className="num">{t('rn.k.hit')}</th><th className="num">{t('rn.k.new')}</th><th className="num">{t('rn.k.skip')}</th><th className="num">{t('rn.k.def')}</th><th className="num">{t('rn.k.ne')}</th><th><span className="sr-only">{t('rn.st.t')}</span></th></>}
        rows={<>{rows}</>} /></>}
    {!canRun ? <p className="mut">{t('rn.ro')}</p> : null}
  </>;
  void state;
  return <Card title={t('rn.title')} body={body} actions={actions} />;
}

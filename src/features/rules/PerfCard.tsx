// Performance of the rules from outcomes (rules PM-01 to PM-14, owner decision 2026-10-27): the Monitoring card "Performance (from outcomes)", the flag Badge of the Library and of the rule detail, the
// summary of the Overview of the rule detail, and the Ignore drawer. Built from the design-system Card, KPI, Badge, Button, Drawer, Textarea, Alert, the empty and error states and the simple table.
// Every part renders nothing where the Rules host is absent (the unit tests of the presentational views) and nothing until a run made an opportunity (PM-12).
import { DotText } from '../../design-system/components/DotText';
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card, DetailRow, GroupTitle } from '../../design-system/components/Card';
import { Drawer } from '../../design-system/components/Drawer';
import { Input, Textarea } from '../../design-system/components/Field';
import { EmptyState, ErrorState, RetryButton } from '../../design-system/components/States';
import { KPI } from '../../design-system/components/Widgets';
import { PERF_CFG, PERF_DEFAULTS, PERF_TH_KEYS, perfThEqual, perfThErrors, perfThParse, type PerfThKey, type PerfView } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { Table } from '../home/HomeCards';
import { useExternal } from '../integration/useExternal';
import { useRulesOptional } from './RulesProvider';

const pct = (x: number): string => Math.round(x * 100) + '%';
const INTENT: Record<string, string> = { insufficient: 'neutral', ok: 'success', review: 'warning', ignored: 'neutral' };
/** The state of one rule version as a status Badge (PM-03): Not enough data, Healthy, Needs review, Flag ignored. */
export function PerfBadge({ state }: { state: PerfView['state'] }) {
  const { t } = usePrefs();
  return <Badge label={t('pf.st.' + state)} intent={INTENT[state]} what={t('bdg.w.pf')} />;
}
/** The failing criteria of a view in words, with the values. */
function crits(v: PerfView, t: (k: string) => string): string[] {
  return v.failing.map((c) => fill(t('pf.crit.' + c), { v: Math.round((c === 'engaged' ? v.ratio.engaged : c === 'converted' ? v.ratio.converted : v.ratio.dismissed) * 100), t: Math.round((c === 'engaged' ? PERF_CFG.engagedMin : c === 'converted' ? PERF_CFG.convertedMin : PERF_CFG.dismissedMax) * 100) }));
}

/** The Ignore drawer (PM-05): a note is required (the error shows only after the user pressed Ignore), the metrics seen when it opened are checked against the current ones. */
function IgnoreDrawer({ v, onClose }: { v: PerfView; onClose: () => void }) {
  const { t } = usePrefs(), R = useRulesOptional(), [note, setNote] = useState(''), [touched, setTouched] = useState(false), [sig, setSig] = useState(v.sig), [conflict, setConflict] = useState(false);
  if (!R) return null;
  const go = () => {
    setTouched(true); if (!note.trim()) return;
    const r = R.perf.ignore(v.rule, v.ver, sig, note);
    if (r === 'conflict') setConflict(true); else onClose();
  };
  return (
    <Drawer title={t('pf.ig.t')} size="md" id="pfignore" layer="l2" onClose={onClose}
      footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('pf.ig.btn')} icon="visibility_off" testid="pf-ignore-go" onClick={go} /></>}>
      <p className="mut">{fill(t('pf.ig.d'), { v: v.ver, r: v.rule })}</p>
      <DetailRow label={t('pf.c.st')}><PerfBadge state={v.state} /></DetailRow>
      <DetailRow label={t('pf.ig.why')}><ul className="cl">{crits(v, t).map((x) => <li key={x}>{x}</li>)}</ul></DetailRow>
      {conflict ? <Alert intent="warning" text={t('pf.ig.conf')} extra={<Button label={t('pf.ig.refresh')} size="sm" type="outlined" intent="neutral" onClick={() => { setSig(v.sig); setConflict(false); }} />} /> : null}
      <Textarea id="pf-note" label={t('pf.ig.note')} req val={note} max={300} err={touched && !note.trim() ? 'pf.ig.err' : ''} hint={t('pf.ig.noteH')} onChange={setNote} />
    </Drawer>);
}
/** The Ignore button with its drawer; only for a role that may (`sig.publish`) and only while there is a flag. */
export function PerfIgnoreButton({ v, size = 'sm' }: { v: PerfView; size?: string }) {
  const { t } = usePrefs(), R = useRulesOptional(), [open, setOpen] = useState(false);
  if (!R || !R.perf.canIgnore || v.state !== 'review') return null;
  return <><Button label={t('pf.a.ignore')} icon="visibility_off" type="outlined" intent="neutral" size={size} testid={'pf-ignore-' + v.rule + '-' + v.ver} onClick={() => setOpen(true)} />{open ? <IgnoreDrawer v={v} onClose={() => setOpen(false)} /> : null}</>;
}

/** The thresholds drawer (PM-15 to PM-18, PM-21; only an Administrator opens it): six whole numbers, an error under each field that is wrong, the effect on the flags before Apply, Reset to defaults (it fills the defaults: nothing changes until Apply). */
function ThDrawer({ onClose }: { onClose: () => void }) {
  const { t } = usePrefs(), R = useRulesOptional(), str = (th: Record<PerfThKey, number>): Record<PerfThKey, string> => Object.fromEntries(PERF_TH_KEYS.map((k) => [k, String(th[k])])) as Record<PerfThKey, string>;
  const [raw, setRaw] = useState<Record<PerfThKey, string>>(() => str(R ? R.perf.th : PERF_DEFAULTS)), [seen, setSeen] = useState<ReadonlySet<PerfThKey>>(() => new Set()), [sig, setSig] = useState(() => R?.perf.thSig ?? ''), [conflict, setConflict] = useState(false);
  if (!R) return null;
  const errs = perfThErrors(raw), th = perfThParse(raw), changed = !!th && !perfThEqual(th, R.perf.th), impact = th && changed ? R.perf.preview(th) : null;
  const name = (k: string) => { const [rule, v] = k.split('|') as [string, string]; return (R.rules.find((x) => x.id === rule)?.name ?? rule) + ' v' + v; };
  const edit = (k: PerfThKey, v: string) => { setRaw((x) => ({ ...x, [k]: v })); setSeen((x) => new Set([...x, k])); };
  const go = () => { if (!th || !changed) return; const r = R.perf.applyTh(th, sig); if (r === 'conflict') setConflict(true); else if (r === 'ok' || r === 'denied') onClose(); };
  const refresh = () => { setRaw(str(R.perf.th)); setSeen(new Set()); setSig(R.perf.thSig); setConflict(false); };
  return (
    <Drawer title={t('pt.t')} size="md" id="pfthresholds" layer="l2" onClose={onClose}
      footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('pt.reset')} icon="restart_alt" type="outlined" intent="neutral" testid="pt-reset" onClick={() => { setRaw(str(PERF_DEFAULTS)); setSeen(new Set(PERF_TH_KEYS)); }} /><Button label={t('pt.apply')} testid="pt-apply" disabled={!th || !changed} onClick={go} /></>}>
      <Alert intent="info" role="status" text={t('pt.d')} />
      {conflict ? <Alert intent="warning" text={t('pt.conf')} extra={<Button label={t('pf.ig.refresh')} size="sm" type="outlined" intent="neutral" testid="pt-refresh" onClick={refresh} />} /> : null}
      {PERF_TH_KEYS.map((k) => <Input key={k} id={'pt-' + k} label={t('pt.f.' + k)} req val={raw[k]} err={seen.has(k) && errs[k] ? t(errs[k] as string) : ''} hint={fill(t('pt.h'), { v: PERF_DEFAULTS[k] })} onChange={(v) => edit(k, v)} inputProps={{ inputMode: 'numeric' }} />)}
      <div className="sec"><GroupTitle text={t('pt.pv.t')} />
        <div data-testid="pt-preview">
          {!impact || (!impact.flagged.length && !impact.cleared.length) ? <p className="mut">{t('pt.pv.none')}</p> : <>
            <p className="fw6">{fill(t('pt.pv.n'), { a: impact.flagged.length, b: impact.cleared.length })}</p>
            {impact.flagged.length ? <p>{fill(t('pt.pv.fl'), { l: impact.flagged.map(name).join(', ') })}</p> : null}
            {impact.cleared.length ? <p>{fill(t('pt.pv.cl'), { l: impact.cleared.map(name).join(', ') })}</p> : null}</>}
          <p className="mut">{t('pt.pv.ig')}</p></div></div>
    </Drawer>);
}
/** The button of the Administrator (PM-16): "Performance thresholds". */
function ThButton() {
  const { t } = usePrefs(), R = useRulesOptional(), [open, setOpen] = useState(false);
  if (!R || !R.perf.canIgnore) return null;
  return <><Button label={t('pt.btn')} icon="tune" type="outlined" intent="neutral" size="md" testid="pf-th" onClick={() => setOpen(true)} />{open ? <ThDrawer onClose={() => setOpen(false)} /> : null}</>;
}

/** The flag Badge of a rule in the Library and in the header of the detail: only when the live version needs review (PM-04). */
export function PerfFlagBadge({ rule, ver, block }: { rule: string; ver: number; /** under the status in a table cell (own line) instead of inline in a row of badges */ block?: boolean }) {
  const R = useRulesOptional(); if (!R) return null;
  const v = R.perf.views.find((x) => x.rule === rule && x.ver === ver);
  if (!v || v.state !== 'review') return null;   // nothing at all without a flag: no space either (PM-12)
  return block ? <div style={{ marginTop: 4 }} data-testid={'pf-flag-' + rule}><PerfBadge state="review" /></div> : <span data-testid={'pf-flag-' + rule}><PerfBadge state="review" /></span>;
}

const cell = (n: number, of: number, show: boolean): string => (show && of > 0 ? n + ' · ' + pct(n / of) : String(n));

/** The Performance card of the Monitoring tab: a row for every rule version with an opportunity in the window. */
export function PerfCard() {
  const { t, prefs } = usePrefs(), R = useRulesOptional();
  if (!R) return null;
  const P = R.perf, lang = prefs.lang;
  const head = <><th>{t('sr.th.rule')}</th><th>{t('sr.th.ver')}</th><th className="num">{t('pf.c.hit')}</th><th className="num">{t('pf.c.n')}</th><th className="num">{t('pf.c.eng')}</th><th className="num">{t('pf.c.conv')}</th><th className="num">{t('pf.c.dis')}</th><th className="num">{t('pf.c.exp')}</th><th className="num">{t('pf.c.nr')}</th><th>{t('pf.c.st')}</th></>;
  const rows = P.views.map((v) => {
    const r = R.rules.find((x) => x.id === v.rule), show = v.enough;
    return <tr key={v.rule + '|' + v.ver} data-testid={'pf-row-' + v.rule + '-' + v.ver}>
      <td style={{ whiteSpace: 'normal', minWidth: 200 }}><a className="srlk" href={'#/rules/' + v.rule}>{r?.name ?? v.rule}</a><div className="mut">{v.rule}</div></td><td>v{v.ver}</td>
      <td className="num">{v.window.hit}</td><td className="num">{v.sample.hit}</td>
      <td className="num">{cell(v.sample.engaged, v.sample.hit, show)}</td><td className="num">{cell(v.sample.converted, v.sample.hit, show)}</td><td className="num">{cell(v.sample.dismissed, v.sample.hit, show)}</td>
      <td className="num">{cell(v.sample.expired, v.sample.hit, show)}</td><td className="num">{cell(v.sample.noResponse, v.sample.hit, show)}</td>
      <td style={{ whiteSpace: 'normal', minWidth: 160 }}><PerfBadge state={v.state} />{v.dismissal ? <div className="mut">{fill(t('pf.ig.by'), { d: dfmt(v.dismissal.at, lang) })}</div> : null}
        <div className="rw" style={{ marginTop: 4 }}>
          <LinkButton label={t('pf.a.review')} href={'#/rules/' + v.rule} type="transparent" intent="neutral" size="sm" />
          {v.state === 'review' && P.canIgnore && r ? <>{r.status === 'active' ? <Button label={t('pf.a.revise')} type="transparent" intent="neutral" size="sm" onClick={() => R.rowAct('srEdit', v.rule)} /> : null}{r.status === 'active' ? <Button label={t('pf.a.pause')} type="transparent" intent="neutral" size="sm" onClick={() => R.rowAct('srPause', v.rule)} /> : null}</> : null}
          <PerfIgnoreButton v={v} /></div></td></tr>;
  });
  const nReview = P.views.filter((v) => v.state === 'review').length, enough = P.views.filter((v) => v.enough).length;
  const body = P.unavailable
    ? <ErrorState size="md" icon="error_outline" title={t('pf.err.t')} desc={t('pf.err.d')} cta={<RetryButton onClick={() => R.retryScreen('rules-monitoring')} />} />
    : !P.any ? <EmptyState size="sm" icon="insights" title={t('pf.none.t')} desc={t('pf.none.d')} />
    : <>
      <div className="kpis k4">
        <KPI icon="rule" slot="kpiCard" label={t('pf.k.rules')} n={P.views.length} note={fill(t('pf.k.rulesN'), { n: enough })} intent="brand" />
        <KPI icon="rate_review" slot="kpiCard" label={t('pf.k.rev')} n={nReview} note={t('pf.k.revN')} intent={nReview ? 'warning' : 'neutral'} />
        <KPI icon="percent" slot="kpiCard" label={t('pf.k.p0')} n={pct(P.p0)} note={t('pf.k.p0N')} intent="neutral" />
        <KPI icon="science" slot="kpiCard" label={t('pf.k.demo')} n={P.demo} note={t('pf.k.demoN')} intent="neutral" />
      </div>
      {nReview ? <Alert intent="warning" text={fill(t('pf.al.rev'), { n: nReview })} /> : null}
      {P.views.length ? <Table minW={980} head={head} rows={<>{rows}</>} /> : <EmptyState size="sm" icon="insights" title={t('pf.none.w')} desc={t('pf.none.wd')} />}
    </>;
  return <Card title={t('pf.title')} body={<><p className="mut">{fill(t('pf.desc'), { w: P.cfg.windowDays, m: P.cfg.matureDays, n: P.cfg.minSample })}</p>{!P.canIgnore ? <p className="mut" data-testid="pf-th-note">{fill(t('pt.note'), { n: P.th.minSample, m: P.th.matureDays, w: P.th.windowDays, e: P.th.engagedPct, c: P.th.convertedPct, d: P.th.dismissedPct })}</p> : null}{body}</>}
    actions={P.canIgnore && !P.unavailable ? <div className="rw"><ThButton /><Button label={t('pf.a.sim')} icon="science" type="outlined" intent="neutral" size="md" testid="pf-sim" onClick={P.simulate} /></div> : undefined} />;
}

/** The heading of the simulated monitoring (PM-09): the panel itself is not changed. */
export function PerfSimHeading() {
  const { t } = usePrefs(), R = useRulesOptional(); if (!R) return null;
  return <h3 className="drl" data-testid="pf-sim-head">{t('pf.simT')}</h3>;
}

/** The summary of the Overview of the rule detail: one row for every version of the rule that has an opportunity in the window (PM-04). Nothing when there is none. */
export function PerfRuleCard({ rule }: { rule: string }) {
  const { t } = usePrefs(), R = useRulesOptional(); if (!R || R.perf.unavailable) return null;
  const vs = R.perf.views.filter((v) => v.rule === rule); if (!vs.length) return null;
  return <Card title={t('pf.rd.t')} body={<>
    <p className="mut">{fill(t('pf.rd.d'), { m: R.perf.cfg.matureDays, n: R.perf.cfg.minSample })}</p>
    {vs.map((v) => <div className="sec" key={v.ver} data-testid={'pf-rd-' + rule + '-' + v.ver}>
      <DetailRow label={fill(t('pf.rd.v'), { v: v.ver })}><PerfBadge state={v.state} /> <span className="mut"><DotText>{fill(t('pf.rd.n'), { h: v.window.hit, n: v.sample.hit })}</DotText></span></DetailRow>
      {v.enough ? <DetailRow label={t('pf.rd.m')}>{t('pf.c.eng')} {pct(v.ratio.engaged)} · {t('pf.c.conv')} {pct(v.ratio.converted)} · {t('pf.c.dis')} {pct(v.ratio.dismissed)}</DetailRow> : <DetailRow label={t('pf.rd.m')}><span className="mut">{t('pf.st.insufficient')}</span></DetailRow>}
      {v.state === 'review' ? <DetailRow label={t('pf.ig.why')}><ul className="cl">{crits(v, t).map((x) => <li key={x}>{x}</li>)}</ul></DetailRow> : null}
      <PerfIgnoreButton v={v} size="md" /></div>)}
  </>} />;
}

/** Rule XS-09: the performance of the external mappings, with the same funnel, sample and flag as a rule. Renders nothing until an opportunity with an external signal is in the window. "Pause" switches the mapping off in Kora only. */
export function ExtPerfCard() {
  const { t } = usePrefs(), R = useRulesOptional(), XS = useExternal();
  if (!R || R.perf.unavailable || !R.perf.ext.length) return null;
  const P = R.perf;
  const rows = P.ext.map((v) => {
    const m = XS.maps.find((z) => z.key === v.rule), show = v.enough, [, source = '', code = ''] = v.rule.split(':');
    return <tr key={v.rule + '|' + v.ver} data-testid={'xp-row-' + v.rule + '-' + v.ver}>
      <td style={{ whiteSpace: 'normal', minWidth: 160 }}><span className="fw6">{code}</span><div className="mut">{source}</div></td>
      <td style={{ whiteSpace: 'normal', minWidth: 160 }}><PerfBadge state={v.state} />
        <div className="rw" style={{ marginTop: 4 }}>
          {m ? <span className="mut">{t(m.active ? 'xs.map.on' : 'xs.map.off')}</span> : null}
          {m && P.canIgnore ? <Button label={t(m.active ? 'xs.map.pause' : 'xs.map.resume')} icon={m.active ? 'pause' : 'play_arrow'} type="transparent" intent="neutral" size="sm" testid={'xp-pause-' + v.rule} onClick={() => R.pauseMapping(m.key, !m.active)} /> : null}</div></td>
      <td>v{v.ver}</td><td className="num">{v.window.hit}</td><td className="num">{v.sample.hit}</td>
      <td className="num">{cell(v.sample.engaged, v.sample.hit, show)}</td><td className="num">{cell(v.sample.converted, v.sample.hit, show)}</td><td className="num">{cell(v.sample.dismissed, v.sample.hit, show)}</td>
      <td className="num">{cell(v.sample.expired, v.sample.hit, show)}</td><td className="num">{cell(v.sample.noResponse, v.sample.hit, show)}</td></tr>;
  });
  return <Card title={t('xs.pf.t')} body={<>
    <Alert intent="info" role="status" text={t('xs.pf.d')} />
    <Table minW={980} head={<><th>{t('xs.pf.map')}</th><th>{t('pf.c.st')}</th><th>{t('sr.th.ver')}</th><th className="num">{t('pf.c.hit')}</th><th className="num">{t('pf.c.n')}</th><th className="num">{t('pf.c.eng')}</th><th className="num">{t('pf.c.conv')}</th><th className="num">{t('pf.c.dis')}</th><th className="num">{t('pf.c.exp')}</th><th className="num">{t('pf.c.nr')}</th></>} rows={<>{rows}</>} />
  </>} />;
}

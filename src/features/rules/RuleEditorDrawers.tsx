// The four drawers of the rule editor (prototype srRdDrawer / srDsDrawer / srTipDrawer / srActDrawer): data readiness, data sources, rule tips, recent activity. Presentational.
import { DotText } from '../../design-system/components/DotText';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Drawer } from '../../design-system/components/Drawer';
import { Icon } from '../../design-system/components/Icon';
import { dAdd } from '../../domain/data/dates.ts';
import { SR_RI, SR_SRC, srTips, srTipsVis, type SrFindings, type SrReadyField, type SrReadySrc, type SrRule } from '../../domain/rules';
import type { SrEditorState } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { SrEventLog } from './RuleDetailView';
import { badgeProps } from '../../domain/badgeIcons';
import { Chip } from '../../design-system/components/Chip';

const SR_SIC: Record<string, string> = { core: 'account_balance', txn: 'receipt_long', crm: 'groups', wms: 'account_balance_wallet', cm: 'badge' };
const srStI = (st: string): [string, string] => (st === 'ok' ? ['success', 'sr.rd.s.ok'] : st === 'warn' ? ['warning', 'sr.rd.s.warn'] : ['danger', 'sr.rd.s.err']);

function FieldRow({ f }: { f: SrReadyField }) {
  const { t } = usePrefs(), ok = f.mapped, low = ok && !f.ev && f.cov < 80;
  const right = !ok ? <Badge label={t('sr.rd.unmapped')} {...badgeProps('fixed', 'sr.rd.unmapped')} />
    : f.ev ? <span title={t('sr.rd.evf')}><Badge label={t('sr.rd.evs')} {...badgeProps('fixed', 'sr.rd.evs')} /></span>
    : <><span className={`drbar${low ? ' low' : ''}`} role="img" aria-label={fill(t('sr.rd.cov'), { p: f.cov })}><span style={{ width: `${Math.max(0, Math.min(100, f.cov))}%` }} /></span><span className="drpc">{f.cov}%</span></>;
  return <li className={`drf${ok ? '' : ' bad'}`}><span className="drf-i"><Icon name={ok ? 'check_circle' : 'error_outline'} /></span><span className="drf-n"><span className="fw6">{t('sr.fld.' + f.f)}</span><span className="mut">{f.sf}</span></span><span className="drf-c">{right}</span></li>;
}
function SrcSection({ S, s }: { S: Pick<SrEditorState, 'stale'>; s: SrReadySrc }) {
  const { t, prefs } = usePrefs(), bi = srStI(s.st), lim = Number(S.stale) || 2, over = s.age > lim, kind = (SR_SRC[s.name] || {}).kind as string;
  return <section className="drs"><div className="drs-h"><span className="drs-ic"><Icon name={SR_SIC[kind] || 'database'} /></span>
    <div className="drs-t"><span className="fw6">{s.name}</span><div className="drm"><span><Icon name="sync" /><span>{s.down ? t('sr.rd.nosync') : fill(t('sr.rd.sync'), { d: dfmt(s.sync, prefs.lang) })}</span></span><span className={over ? 'bad' : ''}><Icon name="schedule" /><span><DotText>{fill(t('sr.rd.fresh'), { a: s.age, l: lim })}</DotText></span></span></div></div>
    <Badge label={t(bi[1])} {...badgeProps('dataSource', s.st)} /></div>
    <ul className="drfl">{s.fl.map((f) => <FieldRow key={f.f} f={f} />)}</ul></section>;
}

/** srRdDrawer. */
export function SrRdDrawer({ S, F, onOpenSources, onClose }: { S: Pick<SrEditorState, 'stale'>; F: SrFindings; onOpenSources(): void; onClose(): void }) {
  const { t } = usePrefs(), rd = F.rd, I = SR_RI[rd.st] as string;
  const nf = rd.srcs.reduce((n, s) => n + s.fl.length, 0), nm = rd.srcs.reduce((n, s) => n + s.fl.filter((f) => f.mapped).length, 0);
  return <Drawer title={t('sr.ctx.int')} size="md" onClose={onClose} footer={<><Button label={t('sr.rd.open')} icon="hub" type="outlined" intent="neutral" onClick={onOpenSources} /><Button label={t('take.close')} onClick={onClose} /></>}>
    <div className="drw">
      <div className={`drh i-${I}`}><span className="drh-ic"><Icon name={rd.st === 'ready' ? 'check_circle' : rd.st === 'warn' ? 'warning_amber' : 'error_outline'} /></span>
        <div className="drh-b"><span className="drh-t fw6">{t('sr.rd.' + rd.st)}</span><span className="mut"><DotText>{rd.srcs.length ? fill(t('sr.rd.sum'), { n: rd.srcs.length, m: nm, f: nf }) : t('sr.rd.nofields')}</DotText></span></div></div>
      {rd.msgs.length ? <><h3 className="drl">{t('sr.rd.attn')}</h3><ul className="dra">{rd.msgs.map((m, i) => <li key={i} className={m.lv === 'err' ? 'err' : 'warn'}><Icon name={m.lv === 'err' ? 'error_outline' : 'warning_amber'} /><span>{fill(t(m.k), m.v)}</span></li>)}</ul></> : null}
      {rd.srcs.length ? <><h3 className="drl">{t('sr.rd.srcs')}</h3><div className="drst">{rd.srcs.map((s) => <SrcSection key={s.name} S={S} s={s} />)}</div></> : null}
      </div></Drawer>;
}

/** srDsDrawer. */
export function SrDsDrawer({ S, F, onBack, onClose }: { S: Pick<SrEditorState, 'stale'>; F: SrFindings; onBack(): void; onClose(): void }) {
  const { t, prefs } = usePrefs(), used: Record<string, SrReadySrc> = {};
  F.rd.srcs.forEach((s) => { used[s.name] = s; });
  const names = Object.keys(SR_SRC), cnt = { ok: 0, warn: 0, err: 0 };
  const rows = names.map((n) => {
    const u = used[n], m = SR_SRC[n]!, st = u ? u.st : 'ok', bi = srStI(st); cnt[st]++;
    return <section className="drs" key={n}><div className="drs-h"><span className="drs-ic"><Icon name={SR_SIC[m.kind] || 'database'} /></span>
      <div className="drs-t"><span className="fw6">{n}</span><div className="drm"><span><Icon name="sync" /><span>{u && u.down ? t('sr.rd.nosync') : fill(t('sr.rd.sync'), { d: dfmt(dAdd(-1), prefs.lang) })}</span></span><span><Icon name="schedule" /><span><DotText>{fill(t('sr.rd.fresh'), { a: u ? u.age : m.age, l: S.stale || 2 })}</DotText></span></span></div></div>
      <Badge label={t(bi[1])} {...badgeProps('dataSource', st)} /></div>
      <div className="drus">{u ? <Chip label={fill(t('sr.ds.used'), { n: u.fl.length })} /> : <span className="mut">{t('sr.ds.unused')}</span>}</div></section>;
  });
  return <Drawer title={t('sr.ds.t')} size="md" back={t('sr.back')} onBack={onBack} onClose={onClose} footer={<><Button label={t('sr.back')} type="outlined" intent="neutral" icon="arrow_back" onClick={onBack} /><Button label={t('take.close')} onClick={onClose} /></>}>
    <div className="drw"><div className="drh"><span className="drh-ic"><Icon name="hub" /></span><div className="drh-b"><span className="drh-t fw6">{fill(t('sr.ds.sum'), { n: names.length })}</span><span className="mut"><DotText>{fill(t('sr.ds.cnt'), { a: cnt.ok, b: cnt.warn, c: cnt.err })}</DotText></span></div></div>
      <p className="mut">{t('sr.ds.note')}</p><div className="drst">{rows}</div></div></Drawer>;
}

/** srTipDrawer. */
export function SrTipDrawer({ S, F, hidden, onClose }: { S: SrEditorState; F: SrFindings; hidden: ReadonlySet<string>; onClose(): void }) {
  const { t, prefs } = usePrefs(), vis = srTipsVis(srTips(S, F, prefs.lang), hidden);
  const row = (x: (typeof vis)[number]) => <li key={x.id} className={`sbtip i-${x.lv}`}><span className="sbtp-i"><Icon name={x.ic || (x.lv === 'warn' ? 'warning_amber' : 'lightbulb')} /></span>
    <div className="sbtp-b">{x.h ? <span className="fw6">{x.h}</span> : null}<span className={x.h ? 'mut' : ''}>{x.x}</span>{x.m ? <span className="sbtp-m"><Chip label={x.m} /></span> : null}</div></li>;
  const grp = (k: string) => { const l = vis.filter((x) => x.g === k); return l.length ? <section key={k} className="sbtg2"><h3 className="sbtgh">{t('sr.tip.g.' + k)}</h3><ul className="sbtips">{l.map(row)}</ul></section> : null; };
  return <Drawer title={t('sr.ctx.tips')} size="sm" onClose={onClose} footer={<Button label={t('take.close')} onClick={onClose} />}>
    {vis.length ? <>{grp('cond')}{grp('check')}{grp('know')}</> : <div className="sbtnone"><Icon name="lightbulb" /><span className="mut">{t('sr.tip.none')}</span></div>}
    <p className="mut sbtn">{t('sr.tip.note')}</p></Drawer>;
}

/** srActDrawer. */
export function SrActDrawer({ ex, onClose }: { ex: SrRule | null; onClose(): void }) {
  const { t } = usePrefs(), has = !!ex && ((ex.ev || []).length + (ex.rev && ex.rev.ev ? ex.rev.ev.length : 0)) > 0;
  return <Drawer title={t('sr.ctx.act')} size="sm" onClose={onClose} footer={<>{ex ? <LinkButton label={t('sr.act.all')} href={'#/rules/' + ex.id} type="outlined" intent="neutral" iconRight="arrow_forward" /> : null}<Button label={t('take.close')} onClick={onClose} /></>}>
    {has ? <SrEventLog x={ex!} customers={[]} /> : <p className="mut">{t('sr.act.none')}</p>}</Drawer>;
}

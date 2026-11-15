// Admin Home (prototype admHome / admRail): hero with the setup checklist -> KPIs -> roles / configuration -> catalogue -> data quality / sources.
import type { MouseEventHandler } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { LinkButton } from '../../design-system/components/Button';
import { Badge } from '../../design-system/components/Badge';
import { Card, DetailRow } from '../../design-system/components/Card';
import { IconTile } from '../../design-system/components/Hints';
import { ErrorState, Meter, RetryButton } from '../../design-system/components/States';
import { KPI } from '../../design-system/components/Widgets';
import { aStatus } from '../../domain/data/derive.ts';
import type { SeedData } from '../../domain/data/types.ts';
import { admChecks, admDq, brandCustomAny, type AdmInputs } from '../../domain/home/admHome.ts';
import { pName } from '../../domain/rx';
import { ROLE_KEYS, ROLES } from '../../domain/roles/roles.ts';
import { RX_F } from '../../domain/rx/weights.ts';
import { fill } from '../../i18n/fill.ts';
import type { Lang } from '../../i18n';
import { HLink, HStale, HomeShell, MiniC, MiniLink, RailErr, RemA, RemD, RoleHeroRich, StateErr } from './HomeParts';
import { Table } from './HomeCards';
import { fillNodes } from './RmHome';
import type { ReactNode } from 'react';
import { badgeProps } from '../../domain/badgeIcons';
import { KORA_NAME, withDefaultLogos } from '../../design-system/tokens/koraLogo';

type Click = MouseEventHandler<HTMLElement>;
export interface AdmFlags { kpi?: boolean; cfgchk?: boolean; stale?: boolean; rail?: boolean }

export function AdmRail({ inputs, data, flags, onRetry }: { inputs: AdmInputs; data: SeedData; flags: AdmFlags; onRetry?: Click }) {
  const { t } = usePrefs(), C = admChecks(inputs), ok = C.filter((c) => c[1]).length, q = admDq(data);
  const ck = flags.cfgchk ? <ErrorState size="sm" icon="error_outline" title={t('hr.adm.ckErr')} desc={t('hr.adm.ckErrD')} cta={<RetryButton onClick={onRetry as never} />} /> : (
    <><span className="mut">{fill(t('hr.adm.ckN'), { a: ok, b: C.length })}</span><Meter v={Math.round(ok / C.length * 100)} />
      <div>{C.map((c) => <RemA key={c[0]} cls={c[1] ? 'i-success' : 'i-warning'} ic={c[1] ? 'check_circle' : 'radio_button_unchecked'} ti={t('hr.ck.' + c[0])} sub={c[0] === 'src' && inputs.src && !c[1] ? fill(t('hr.ck.src.part'), { c: inputs.src.conn, t: inputs.src.total }) : t(c[1] ? 'hr.ck.' + c[0] + '.ok' : 'hr.ck.' + c[0] + '.no')} href={c[2]} />)}</div></>
  );
  return (
    <section className="card rail" tabIndex={0} aria-label={t('hr.rail')}><div className="cb">
      <div className="rs"><div className="rs-h"><h2>{t('hr.adm.ckT')}</h2></div>{ck}</div>
      <div className="rs"><div className="rs-h"><h2>{t('hr.adm.dqT')}</h2><LinkButton label={t('nav.analytics')} href="#/analytics" type="link" size="sm" iconRight="arrow_forward" /></div><div>
        <RemD cls={q.fl ? 'i-danger' : 'i-success'} ic="sync_problem" ti={t('hr.adm.tx')} sub={fill(t('hr.adm.txN'), { f: q.fl, p: q.pd })} />
        <RemD cls={q.ov ? 'i-warning' : 'i-success'} ic="assignment_late" ti={t('hr.adm.ov')} sub={fill(t('hr.adm.ovN'), { n: q.ov })} />
        <RemD cls="i-info" ic="person_off" ti={t('hr.adm.ia')} sub={fill(t('hr.adm.iaN'), { n: q.ia, e: q.ex })} />
      </div></div>
    </div></section>
  );
}

export interface AdmHomeProps { name: string; hour: number; lang: Lang; inputs: AdmInputs; data: SeedData; flags: AdmFlags; rail: ReactNode; logCard?: ReactNode; /** the Signal rules & data card (rule HM-03), in place of the placeholder card of the sources */ rulesCard?: ReactNode; onRetry?: Click }
export function AdmHome({ name, hour, lang, inputs, data: S, flags, rail, logCard, rulesCard, onRetry }: AdmHomeProps) {
  const { t } = usePrefs(), { brand, users, catalog, weights } = inputs;
  const custom = brandCustomAny(brand), C = admChecks(inputs), ok = C.filter((c) => c[1]).length, next = C.find((c) => !c[1]), ina = users.filter((u) => u[3] === 'inactive').length, un = catalog.filter((p) => !p.avail);
  const sum = fillNodes(t('hr.adm.sum'), { u: <HLink label={fill(t('hr.adm.u'), { n: users.length })} href="#/users" />, r: ROLE_KEYS.length, i: ina, b: <HLink label={t(custom ? 'hr.adm.custom' : 'hr.adm.default')} href="#/branding" />, s: inputs.src ? inputs.src.conn : 0, t: inputs.src ? inputs.src.total : 6 });
  const m1 = <MiniC icon="checklist" title={t('hr.adm.m1')}>{flags.cfgchk ? <><span className="mut">{t('hr.adm.ckErr')}</span><RetryButton size="sm" onClick={onRetry as never} /></>
    : <><span className="mut">{fill(t('hr.adm.ckN'), { a: ok, b: C.length })}</span><Meter v={Math.round(ok / C.length * 100)} /><span className="mut">{next ? fill(t('hr.adm.next'), { x: t('hr.ck.' + next[0]) }) : t('hr.adm.allOk')}</span>{next ? <MiniLink label={t('hr.adm.cont')} href={next[2]} /> : null}</>}</MiniC>;
  const m2 = <MiniC icon="tune" title={t('hr.adm.m2')}><span className="mut">{RX_F.map((k) => t('hr.w.' + k) + ' ' + weights[k]).join(' · ')}</span><span className="mut">{un.length ? fill(t('hr.adm.unav'), { n: un.length, p: un.map((p) => p.code).join(', ') }) : t('hr.adm.allAv')}</span><MiniLink label={t('hr.adm.rules')} href="#/rules" /></MiniC>;
  const hero = <RoleHeroRich name={name} hour={hour} tag={t('role.adm.q')} sum={sum} cta={<LinkButton label={t('ah.open')} href="#/branding" icon="arrow_forward" size="md" />} side={<>{m1}{m2}</>} />;
  const kp = flags.kpi ? <Card title={t('hm.kpiT')} body={<StateErr code="error" size="sm" onAction={onRetry} />} /> : (
    <div className="kpis k4">
      <KPI label={t('ah.k1')} n={ROLE_KEYS.length} note={t('ah.k1n')} /><KPI label={t('ah.k2')} n={users.length} note={fill(t('hr.adm.k2n'), { a: users.length - ina, i: ina })} />
      <KPI label={t('ah.k3')} n={t(custom ? 'ah.custom' : 'ah.default')} note={brand.appName} /><KPI label={t('ah.k4')} n={inputs.src ? inputs.src.conn + ' / ' + inputs.src.total : '0 / 6'} note={t(inputs.src ? 'ah.k4n.live' : 'ah.k4n')} />
    </div>
  );
  const mxU = Math.max(1, ...ROLE_KEYS.map((k) => users.filter((u) => u[1] === k).length));
  const roles = <Card title={t('hr.adm.roles')} flush actions={<LinkButton label={t('ah.manage')} href="#/users" type="link" size="sm" iconRight="arrow_forward" />} body={<>{ROLE_KEYS.map((k) => {
    const us = users.filter((u) => u[1] === k), ac = us.filter((u) => u[3] !== 'inactive').length;
    return (
      <div className="li" key={k}><IconTile icon={ROLES[k].icon} /><div className="m"><span className="t">{t('role.' + k + '.label')}</span><span className="mut">{fill(t('hr.adm.roleLine'), { n: ROLES[k].nav.length, p: ROLES[k].perms.length, s: t('scope.' + ROLES[k].scope) })}</span><Meter v={Math.round(us.length / mxU * 100)} /></div>
        <div className="x"><span className="fw6">{us.length}</span><span className="mut">{fill(t('hr.adm.act'), { n: ac })}</span></div></div>
    );
  })}</>} />;
  const sw = (h: string) => <><span className="sw" style={{ background: h }} />{h}</>, dflt = withDefaultLogos(brand), st = (v: string, d: string) => (v ? t('adm.set') : d ? KORA_NAME : t('adm.none'));   // BR-09: the Kora default logo is named Kora
  const cfg = <Card title={t('ah.cfg')} actions={<LinkButton label={t('ah.open')} href="#/branding" type="link" size="sm" iconRight="arrow_forward" />} body={<>
    <DetailRow label={t('adm.name')}>{brand.appName}</DetailRow><DetailRow label={t('adm.color')}>{sw(brand.primary)}</DetailRow><DetailRow label={t('adm.secondary')}>{sw(brand.secondary)}</DetailRow><DetailRow label={t('adm.logoL')}>{st(brand.logoLight, dflt.logoLight)}</DetailRow><DetailRow label={t('adm.logoD')}>{st(brand.logoDark, dflt.logoDark)}</DetailRow>
    <DetailRow label={t('adm.fav')}>{st(brand.favicon, dflt.favicon)}</DetailRow><DetailRow label={t('adm.fontFam')}>{brand.font}</DetailRow><DetailRow label={t('adm.dmode')}>{t('prefs.' + brand.defaultMode)}</DetailRow><DetailRow label={t('adm.dlang')}>{brand.defaultLang === 'id' ? 'Bahasa Indonesia' : 'English'}</DetailRow></>} />;
  const catRows = catalog.map((p) => (
    <tr key={p.code}><td><div>{pName(p, lang)}</div><div className="mut">{p.code} · {p.pf}</div></td><td className="num">{p.risk ? p.risk : '—'}</td><td className="num">{'rate' in p && p.rate != null ? p.rate + '%' : '—'}</td><td><Badge label={t(p.avail ? 'hr.adm.av' : 'hr.adm.na')} {...badgeProps('fixed', p.avail ? 'hr.adm.av' : 'hr.adm.na')} /></td></tr>
  ));
  const cat = <Card title={t('hr.adm.cat')} actions={<LinkButton label={t('hr.adm.rules')} href="#/catalog" type="link" size="sm" iconRight="arrow_forward" />} body={<><p className="mut">{t('hr.adm.catQ')}</p>
    <Table minW={520} head={<><th>{t('hr.adm.prod')}</th><th className="num">{t('hr.adm.risk')}</th><th className="num">{t('hr.adm.rate')}</th><th>{t('tbl.status')}</th></>} rows={catRows} /></>} />;
  const q = admDq(S), tx = S.TXN;
  const dqRows: [string, number, string][] = [
    [t('nav.customers'), S.CUS.length, fill(t('ah.inactive'), { n: q.ia })], [t('nav.opportunities'), S.OPPS.length, fill(t('ah.expired'), { n: q.ex })], [t('nav.activities'), S.ACTS.length, fill(t('ah.overdue'), { n: S.ACTS.filter((a) => aStatus(a) === 'overdue').length })],
    [t('ah.outs'), S.OUTS.length, fill(t('ah.conv'), { n: S.OUTS.filter((o) => o.key === 'converted').length })], [t('ah.tx'), tx.length, fill(t('ah.failed'), { f: q.fl, p: q.pd })],
  ];
  const dq = <Card title={t('ah.dq')} body={<><Table minW={360} head={<><th>{t('ah.ent')}</th><th className="num">{t('ah.rec')}</th><th>{t('ah.ind')}</th></>}
    rows={dqRows.map((r, i) => <tr key={i}><td>{r[0]}</td><td className="num">{r[1]}</td><td>{r[2]}</td></tr>)} /></>} />;
  const srcs = ['WMS', 'CRM', 'Core Banking', 'Transaction System', 'Customer Master', 'Digital Channel'];
  const src = <Card title={t('ah.src')} flush actions={<Badge label={t('ph.badge')} {...badgeProps('fixed', 'ph.badge')} />} body={<>{srcs.map((x) => <div className="li" key={x}><IconTile icon="hub" /><div className="m"><span className="t">{x}</span><span className="mut">{t('int.planned')}</span></div><Badge label={t('int.nc')} {...badgeProps('fixed', 'int.nc')} /></div>)}
    <div className="li"><LinkButton label={t('ah.srcBtn')} href="#/integration" type="link" size="sm" iconRight="arrow_forward" /></div></>} />;
  const main = <>{hero}<HStale on={!!flags.stale} lang={lang} onRetry={onRetry} />{kp}<div className="grid2">{roles}{cfg}</div>{cat}<div className="grid2">{dq}{rulesCard ?? src}</div>{logCard}</>;
  return <HomeShell main={main} rail={rail} railError={flags.rail ? <RailErr onRetry={onRetry} /> : undefined} />;
}

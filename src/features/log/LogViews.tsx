// Activity-log screens (prototype auditView / mylogView / userLogTab / logDetailDrawer / lgNote / lgErr / lgSel). Presentational: lists, filters and handlers come from the pages.
import { dots, DotText } from '../../design-system/components/DotText';
import { useMemo, type ReactNode } from 'react';
import { Alert } from '../../design-system/components/Alert';
import { StatCards, type StatItem } from '../../design-system/components/Widgets';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { Card, DetailRow, Disclaimers, GroupTitle } from '../../design-system/components/Card';
import { SearchBar, Select, type SelOpts } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { IconTile } from '../../design-system/components/Hints';
import { EmptyState, ErrorState, RetryButton } from '../../design-system/components/States';
import { Pagination } from '../../design-system/components/Pagination';
import { Tabs } from '../../design-system/components/Tabs';
import type { PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { LGCAT, LG_CATS, lgMeta, lgObj, lgObjCust, lgRole, lgTitle, lgWho, type LogEntry, type LogLabelEnv } from '../../domain/log';
import { fill } from '../../i18n/fill.ts';
import { SCEN } from '../../scenarios/registry';
import { dfmt } from '../../lib/dateFormat';
import { LogList, LogResult } from './LogList';
import { useTableSort, type SortKeys } from '../shared/tableSort';
import { UserName } from '../shared/UserName';
import { CustomerName } from '../shared/UserName';
import { Fld } from '../shared/Fld';
import { useRowSummary } from '../shared/useRowSummary';
import { RowSummaryLayout, RowSummaryPanel } from '../../design-system/components/RowSummary';

/** The object of an entry: `ID · customer` with the customer as a name trigger (rule UN-02), or the plain label. */
const objNode = (e: LogEntry, env: LogLabelEnv): import('react').ReactNode => { const c = lgObjCust(e, env); return c && e.o ? <><DotText>{e.o.id} · <CustomerName name={c.name} id={c.id} /></DotText></> : dots(lgObj(e, env)); };

/** prototype 'alogretry': Retry clears every log-error scenario, on any screen. */
export const logErrIds = (): string[] => SCEN.filter((x) => x[2] === 'logerr').map((x) => x[0]);
export const LgNote = ({ text }: { text: string; /** kept for the callers; the Alert has its own icon */ icon?: string }) => <Alert intent="info" text={text} />;
export function LgErr({ onRetry, size = 'lg' }: { onRetry?: () => void; size?: string }) {
  const { t } = usePrefs();
  return <ErrorState size={size} icon="error_outline" title={t('lg.errT')} desc={t('lg.errD')} cta={<RetryButton size={size === 'sm' ? 'sm' : undefined} onClick={onRetry as never} />} />;
}
export function LgSel({ opts, val, aria, onChange }: { opts: SelOpts; val: string; aria: string; onChange(v: string): void }) {
  return <Select opts={opts} val={val} size="md" aria={aria} onChange={onChange} />;
}
export function useLgOpts() {
  const { t } = usePrefs();
  return {
    per: [['7', t('lg.p7')], ['30', t('lg.p30')], ['all', t('lg.pall')]] as SelOpts,
    cat: (cs: readonly string[]): SelOpts => [['', t('lg.allCat')] as const, ...cs.map((c) => [c, t('lg.c.' + c)] as const)],
  };
}

export interface AuditState { q: string; qf: string; u: string; cat: string; res: string; per: string; pg: number; rpp: number }
/** Number of active Advanced filters of the Audit log: user, category, result, and a period other than the default 7 days (the search is not a filter). */
export const auditFc = (G: AuditState): number => (G.u ? 1 : 0) + (G.cat ? 1 : 0) + (G.res ? 1 : 0) + (G.per && G.per !== '7' ? 1 : 0);
export interface AuditViewProps {
  state: AuditState; L: readonly LogEntry[]; users: readonly string[]; env: LogLabelEnv; canExport: boolean; failed: boolean;
  onField(k: 'qf', v: string): void; onQuery(v: string): void; onClearQuery(): void; onReset(): void; onPage(v: PgTarget): void; onRpp(n: number): void; onOpen(id: string): void; onExport(): void; onRetry(): void; onFilters(): void;
  /** visible columns of the log table and the opener of the Show / hide columns drawer (the button shows only when onCols is given) */ cols?: Record<string, boolean>; onCols?: () => void;
  /** summary stat cards above the log (rule TB-12); shown only when given */ stats?: readonly StatItem[]; /** a press on a stat card (TB-31) */ onStat?: (k: string) => void;
}
/** The Audit log in the List pattern (rule TB-17): stat cards, one card with the toolbar (search combo, Advanced filter, Export, Show / hide columns), the table with a frozen first and action column, the standard Pagination, and the read-only note as Disclaimers (DC-01). */
export function AuditView(p: AuditViewProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md', size = 'md';
  const sortKeys = useMemo<SortKeys<LogEntry>>(() => ({ time: (e) => e.ts, user: (e) => (e.u || lgWho(e, lang)), cat: (e) => t('lg.c.' + e.cat), act: (e) => lgTitle(e, lang), obj: (e) => lgObj(e, p.env) || '', res: (e) => (e.ok === null || e.ok === undefined ? '' : e.ok ? 'a' : 'b') }), [t, lang, p.env]);
  const { rows: L, head } = useTableSort(p.L, sortKeys, () => p.onPage(1));   // the rows sort before they page (rule TB-25)
  const R = useRowSummary(), { rs } = R, picked = R.pickOf(L);   // the Row summary (RSM-07): the Action column moves to the panel
  if (p.failed) return <><Card title={t('lg.audit.card')} body={<LgErr onRetry={p.onRetry} />} /><Disclaimers items={[t('lg.roNote')]} /></>;
  const G = p.state, pg = pageOf(L, G.pg, G.rpp), rows = pg.rows;
  const fields: SelOpts = [['all', t('tbl.all')], ['user', t('lg.th.user')], ['act', t('lg.th.act')], ['obj', t('lg.th.obj')]];
  const moreItems: readonly (readonly [string, string])[] = [['export', 'file_download'], ...(p.onCols ? [['colsT', 'view_column'] as const] : [])];   // RSM-03, DT-23
  const tb = (
    <div className="tb" {...R.tb}>
      <SearchBar fields={fields} size={size} fv={G.qf} q={G.q || ''} id="lgq" label={t('lg.q')} onField={(v) => p.onField('qf', v)} onQuery={p.onQuery} onClear={p.onClearQuery} />
      <Button label={R.cmp ? '' : t('tbl.adv')} aria={R.cmp ? t('tbl.adv') : undefined} count={auditFc(G)} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={p.onFilters} />
      <span className="sp"></span>
      {R.cmp ? <><Button icon="more_vert" type="outlined" intent="neutral" size={size} aria={t('tbl.more')} testid="tb-more" onClick={(e) => R.mo.open(e, moreItems.length)} />{R.mo.menu(moreItems, (a) => (a === 'export' ? p.onExport() : p.onCols?.()), (a) => a !== 'export' || (p.canExport && L.length > 0))}</> : <>
        <Button label={t('lg.export')} icon="file_download" type="outlined" intent="neutral" size={size} disabled={!p.canExport || !L.length} onClick={p.onExport} />
        {p.onCols ? <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={p.onCols} /> : null}</>}
    </div>);
  const vis = (k: string) => !p.cols || p.cols[k] !== false;
  const tr = (e: LogEntry) => {
    const [ic, it] = LGCAT[e.cat]!, meta = lgMeta(e, lang);
    return (
      <tr key={e.id} {...R.tr(e.id)}>
        <td className="fl f2" style={{ whiteSpace: 'nowrap' }}>{dfmt(e.ts.slice(0, 10), lang)}<div className="mut" style={{ fontWeight: 'calc(400 + var(--fw-shift,0))' }}>{e.ts.slice(11, 16)}</div></td>
        {vis('user') ? <td><div>{e.u ? <UserName name={e.u} role={e.r} /> : lgWho(e, lang)}</div><div className="mut">{lgRole(e, lang)}</div></td> : null}
        {vis('cat') ? <td><span className="rw" style={{ flexWrap: 'nowrap', gap: '8px' }}><IconTile icon={ic} intent={it} /><span>{t('lg.c.' + e.cat)}</span></span></td> : null}
        <td style={{ whiteSpace: 'normal', minWidth: '180px' }}><a href="#/audit" className="alog-lk" data-act="logd" data-id={e.id} onClick={(ev) => { ev.preventDefault(); p.onOpen(e.id); }}>{dots(lgTitle(e, lang))}</a>{meta ? <div className="mut">{meta}</div> : null}</td>
        {vis('obj') ? <td style={{ whiteSpace: 'normal', minWidth: '180px' }}>{objNode(e, p.env) || '—'}</td> : null}
        {vis('res') ? <td>{e.ok === null || e.ok === undefined ? <span className="mut">—</span> : <LogResult ok={e.ok} />}</td> : null}
        {rs ? null : <td className="fr"><div className="acts"><Button label={t('tbl.view')} type="transparent" size={tsz} onClick={() => p.onOpen(e.id)} /></div></td>}
      </tr>);
  };
  const body = L.length
    ? <>
        <div className={`tw t-${tsz}`}>
          <table id="ktbl-audit" className="dtbl nosel" style={{ minWidth: 960 }}>
            <thead><tr>
              {head('time', t('lg.th.time'), 'fl f2')}{vis('user') ? head('user', t('lg.th.user')) : null}{vis('cat') ? head('cat', t('lg.th.cat')) : null}{head('act', t('lg.th.act'))}{vis('obj') ? head('obj', t('lg.th.obj')) : null}{vis('res') ? head('res', t('lg.th.res')) : null}
              {rs ? null : <th className="fr"><span className="sr-only">{t('tbl.action')}</span></th>}
            </tr></thead>
            <tbody>{rows.map(tr)}</tbody>
          </table>
        </div>
        <Pagination total={L.length} start={pg.start} shown={rows.length} pages={pg.pages} page={pg.page} rpp={G.rpp} size={size} onPage={p.onPage} onRpp={p.onRpp} />
      </>
    : <><EmptyState size="lg" icon="search_off" title={t('lg.noneT')} desc={t('lg.noneD')} /><div style={{ textAlign: 'center' }}><Button label={t('tbl.reset')} type="outlined" intent="neutral" size={size} onClick={p.onReset} /></div></>;
  /** The Row summary of a log entry (RSM-07): the columns of the table and the action of the row. */
  const panel = picked ? (
    <RowSummaryPanel reveal title={t('rsm.title')} closeLabel={t('rsm.close')} onClose={R.close} name={dots(lgTitle(picked, lang))} sub={dfmt(picked.ts.slice(0, 10), lang) + ' ' + picked.ts.slice(11, 16)}
      badges={picked.ok === null || picked.ok === undefined ? undefined : <LogResult ok={picked.ok} />}
      items={[[t('lg.th.time'), dfmt(picked.ts.slice(0, 10), lang) + ' ' + picked.ts.slice(11, 16)], [t('lg.th.user'), picked.u ? <UserName key="u" name={picked.u} role={picked.r} /> : lgWho(picked, lang)], [t('lg.th.cat'), t('lg.c.' + picked.cat)],
        [t('lg.th.obj'), objNode(picked, p.env) || '—'], [t('lg.th.res'), picked.ok === null || picked.ok === undefined ? '—' : <LogResult key="r" ok={picked.ok} />]]}
      actions={<Button label={t('tbl.view')} full size={size} onClick={() => p.onOpen(picked.id)} testid="rs-view" />} />) : null;
  return <>{p.stats ? <StatCards items={p.stats} onStat={p.onStat} /> : null}<RowSummaryLayout on={rs} panel={panel}><Card body={<>{tb}{body}</>} /></RowSummaryLayout><Disclaimers items={[t('lg.roNote')]} /></>;
}

export interface AuditFilterDrawerProps {
  state: AuditState; users: readonly string[]; onField(k: 'u' | 'cat' | 'res' | 'per', v: string): void; onReset(): void; onClose(): void;
}
/** Advanced filter of the Audit log: user, category, result and period (they were a row of Selects above the table). */
export function AuditFilterDrawer({ state: G, users, onField, onReset, onClose }: AuditFilterDrawerProps) {
  const { t } = usePrefs(), o = useLgOpts();
  const userOpts: SelOpts = [['', t('lg.allUser')], ...users.map((u) => [u, u] as const), ['__sys', t('lg.system')]];
  const sec = (label: string, sel: ReactNode) => <Fld label={label} req={false}>{sel}</Fld>;
  return (
    <Drawer title={t('tbl.adv')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      {sec(t('lg.th.user'), <LgSel opts={userOpts} val={G.u || ''} aria={t('lg.th.user')} onChange={(v) => onField('u', v)} />)}
      {sec(t('lg.th.cat'), <LgSel opts={o.cat(LG_CATS)} val={G.cat || ''} aria={t('lg.th.cat')} onChange={(v) => onField('cat', v)} />)}
      {sec(t('lg.th.res'), <LgSel opts={[['', t('lg.allRes')], ['ok', t('lg.ok')], ['fail', t('lg.fail')]]} val={G.res || ''} aria={t('lg.th.res')} onChange={(v) => onField('res', v)} />)}
      {sec(t('lg.per'), <LgSel opts={o.per} val={G.per || ''} aria={t('lg.per')} onChange={(v) => onField('per', v)} />)}
    </Drawer>);
}

export interface MyLogViewProps {
  team: boolean; hasTeam: boolean; L: readonly LogEntry[]; lim: number; cats: readonly string[]; members: readonly string[]; mem: string; mcat: string; mper: string; env: LogLabelEnv; failed: boolean;
  onTab(v: 'me' | 'team'): void; onField(k: 'mem' | 'mcat' | 'mper', v: string): void; onMore(): void; onOpen(id: string): void; onRetry(): void;
  /** rule RL-09: the Branch Manager exports the log of the branch (the team tab); absent for every other viewer */ onExport?(): void;
}
export function MyLogView(p: MyLogViewProps) {
  const { t } = usePrefs(), o = useLgOpts(), team = p.team, L = p.L, lim = p.lim;
  if (p.failed) return <Card title={t('nav.mylog')} body={<LgErr onRetry={p.onRetry} />} />;
  const sel = <>
    {team ? <LgSel opts={[['', fill(t('lg.allMem'), { n: p.members.length })], ...p.members.map((m) => [m, m] as const)]} val={p.mem} aria={t('lg.mem')} onChange={(v) => p.onField('mem', v)} /> : null}
    <LgSel opts={o.cat(p.cats)} val={p.mcat} aria={t('lg.th.cat')} onChange={(v) => p.onField('mcat', v)} />
    <LgSel opts={o.per} val={p.mper} aria={t('lg.per')} onChange={(v) => p.onField('mper', v)} />
  </>;
  const tabs = p.hasTeam ? <div className="alog-sc"><Tabs items={[['me', t('lg.me')], ['team', t('lg.team')]]} active={team ? 'team' : 'me'} size="md" onChange={(v) => p.onTab(v as 'me' | 'team')} /></div> : null;
  const body = <>
    {team ? <div style={{ padding: '12px 16px 0' }}><LgNote text={t('lg.teamNote')} icon="info" /></div> : null}
    {L.length
      ? <><LogList entries={L.slice(0, lim)} who={team} env={p.env} onOpen={p.onOpen} />{L.length > lim ? <div style={{ padding: '0 16px 16px' }}><Button label={fill(t('lg.more'), { n: L.length - lim })} type="outlined" intent="neutral" size="sm" onClick={p.onMore} /></div> : null}</>
      : <EmptyState size="lg" icon="history" title={t('lg.noneT')} desc={t(team ? 'lg.noneTeam' : 'lg.noneMe')} />}
  </>;
  const exp = team && p.onExport ? <Button label={t('lg.export')} icon="file_download" type="outlined" intent="neutral" size="sm" onClick={p.onExport} /> : null;
  return <>{tabs}<Card title={t(team ? 'lg.teamT' : 'lg.myT')} flush actions={<div className="alog-fs">{sel}{exp}</div>} body={body} /></>;
}

export interface UserLogTabProps {
  L: readonly LogEntry[]; uper: string; ucat: string; uobj: string; env: LogLabelEnv; failed: boolean;
  onField(k: 'uper' | 'ucat' | 'uobj', v: string): void; onOpen(id: string): void; onRetry(): void;
}
export function UserLogTab(p: UserLogTabProps) {
  const { t } = usePrefs(), o = useLgOpts();
  if (p.failed) return <LgErr onRetry={p.onRetry} />;
  const objs: SelOpts = [['', t('lg.allObj')], ...(['opp', 'cus', 'act', 'file', 'cfg', 'user'] as const).map((k) => [k, t('lg.o.' + k)] as const)];
  return <>
    <div className="alog-f3"><LgSel opts={o.per} val={p.uper} aria={t('lg.per')} onChange={(v) => p.onField('uper', v)} /><LgSel opts={o.cat(LG_CATS)} val={p.ucat} aria={t('lg.th.cat')} onChange={(v) => p.onField('ucat', v)} /><LgSel opts={objs} val={p.uobj} aria={t('lg.th.obj')} onChange={(v) => p.onField('uobj', v)} /></div>
    <div className="card alog-card">{p.L.length ? <LogList entries={p.L} env={p.env} onOpen={p.onOpen} /> : <EmptyState size="md" icon="history" title={t('lg.noneT')} desc={t('lg.noneD')} />}</div>
    <LgNote text={t('lg.roNote')} />
  </>;
}

export interface LogDetailProps { e: LogEntry; priv: boolean; env: LogLabelEnv; layer: string; onClose(): void }
export function LogDetailDrawer({ e, priv, env, layer, onClose }: LogDetailProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, [ic, it] = LGCAT[e.cat]!, d = e.ts.slice(0, 10), meta = lgMeta(e, lang);
  return (
    <Drawer title={t('lg.det')} size="md" id="logdrawer" layer={layer} onClose={onClose} footer={<Button label={t('lg.close')} onClick={onClose} />}>
      <div className="alog-hd"><IconTile icon={ic} intent={it} /><div><span className="fw6">{dots(lgTitle(e, lang))}</span><div className="mut">{t('lg.c.' + e.cat)} <LogResult ok={e.ok} /></div></div></div>
      <div className="pv box">
        <DetailRow label={t('lg.th.time')}>{dfmt(d, lang) + ', ' + e.ts.slice(11, 19) + ' ' + t('lg.tz')}</DetailRow>
        <DetailRow label={t('lg.th.user')}>{e.u ? <UserName name={e.u} role={e.r} /> : lgWho(e, lang)} <span className="mut"><DotText>· {lgRole(e, lang)}</DotText></span></DetailRow>
        {e.o ? <DetailRow label={t('lg.th.obj')}>{objNode(e, env)}</DetailRow> : null}
        {meta ? <DetailRow label={t('lg.th.detail')}>{meta}</DetailRow> : null}
        {e.scr ? <DetailRow label={t('lg.scr')}>{t('scr.' + e.scr)}</DetailRow> : null}
        {priv && e.dev ? <DetailRow label={t('lg.dev')}>{e.dev}</DetailRow> : null}
        {priv && e.ip ? <DetailRow label={t('lg.ip')}>{e.ip} <span className="mut">({t('lg.demo')})</span></DetailRow> : null}
        <DetailRow label={t('lg.id')}>{e.id}</DetailRow>
      </div>
      {e.d && e.d.length ? <div className="sec"><GroupTitle text={t('lg.diff')} /><div className="tw t-sm alog-diff"><table><thead><tr><th>{t('lg.field')}</th><th>{t('lg.before')}</th><th>{t('lg.after')}</th></tr></thead><tbody>{e.d.map(([f, a, b], i) => <tr key={i}><td>{t(f)}</td><td className="o">{t(a)}</td><td className="n">{t(b)}</td></tr>)}</tbody></table></div></div> : null}
      <LgNote text={t('lg.lock')} />
    </Drawer>);
}

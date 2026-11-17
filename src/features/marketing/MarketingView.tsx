// Marketing Workspace (prototype marketingView + pageHead('marketing') / pageActions): tabs Segments / Briefs / Requests, stat cards, and the three tables. Presentational.
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { Tabs } from '../../design-system/components/Tabs';
import { AlertAction, EmptyState, ErrorState, RetryButton } from '../../design-system/components/States';
import { StatCards } from '../../design-system/components/Widgets';
import { audMatch, pctOf, type KitPre, type KitState, type MktStore } from '../../domain/marketing';
import type { SeedData } from '../../domain/data/types.ts';
import { can, roleHas } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles.ts';
import { KitTable, type KitActions } from './KitTable';

export type MwTab = 'segments' | 'briefs' | 'requests';
export interface MwHeadProps { role: RoleKey; onAud(): void; onBrief(): void }
/** pageHead('marketing'): standard head with Build audience (outlined) and New brief. */
export function MwHead({ role, onAud, onBrief }: MwHeadProps) {
  const { t } = usePrefs();
  const acts = <>
    {roleHas(role, 'segment.create') ? <Button label={t('aud.build')} icon="group_add" type="outlined" intent="neutral" disabled={!can(role, 'segment.create')} onClick={onAud} /> : null}
    {roleHas(role, 'engagementBrief.create') ? <Button label={t('brf.create')} icon="edit_note" disabled={!can(role, 'engagementBrief.create')} onClick={onBrief} /> : null}
  </>;
  const any = roleHas(role, 'segment.create') || roleHas(role, 'engagementBrief.create');
  return <PageHeader crumbs={[['#/home', t('nav.home')], ['#/marketing', t('nav.marketing')]]} title={t('nav.marketing')} sub={t('sub.marketing')} actions={any ? acts : undefined} />;
}

export interface MwViewProps {
  tab: MwTab; role: RoleKey; lang: 'en' | 'id'; seed: SeedData; mkt: MktStore; briefDown: boolean; statusDown: boolean;
  tables: Record<KitPre, { rows: readonly { id: string }[]; state: KitState; actions: KitActions }>;
  dtFail: boolean; rebuild: number; dtLib?: DtLib | null; onTab(v: MwTab): void; onRetry(): void;
}
export function MarketingView(p: MwViewProps) {
  const { t } = usePrefs(), { mkt, seed } = p, SEGS = mkt.segs, BRIEFS = mkt.briefs, REQS = mkt.reqs, c = <T,>(L: readonly T[], f: (x: T) => boolean) => L.filter(f).length;
  // TB-31: a stat card above the table is a filter: it keeps the rows of its status (a second press, or Total, shows every row again); the filter belongs to one tab
  const [sfs, setSfs] = useState({ tab: '', k: '' }), sk = sfs.tab === p.tab ? sfs.k : '', press = (k: string) => setSfs((s) => ({ tab: p.tab, k: k === 'all' || (s.tab === p.tab && s.k === k) ? '' : k }));
  const tabs = <div className="srtabs"><Tabs items={[['segments', t('mw.segs'), SEGS.length], ['briefs', t('mw.briefs'), BRIEFS.length], ['requests', t('mw.reqs'), REQS.length]]} active={p.tab} size="md" onChange={(v) => p.onTab(v as MwTab)} /></div>;
  const kit = (pre: KitPre, keep?: (id: string) => boolean) => <KitTable pre={pre} rows={keep ? p.tables[pre].rows.filter((r) => keep(r.id)) : p.tables[pre].rows} state={p.tables[pre].state} role={p.role} lang={p.lang} seed={seed} mkt={mkt} statusDown={p.statusDown} dtFail={p.dtFail} rebuild={p.rebuild} dtLib={p.dtLib} actions={p.tables[pre].actions} />;
  if (p.tab === 'briefs') {
    if (p.briefDown) return <Card body={<>{tabs}<ErrorState size="lg" icon="error_outline" title={t('brf.downT')} desc={t('brf.downD')} cta={<RetryButton onClick={p.onRetry as never} />} /></>} />;
    const n = BRIEFS.length, k = (x: string) => c(BRIEFS, (b) => b.status === x);
    const items = [{ k: 'all', on: false, intent: 'brand', n, label: t('stat.total'), pct: 100 }, ...([['draft', 'neutral'], ['submitted', 'info'], ['accepted', 'success'], ['rejected', 'danger']] as const).map((x) => ({ k: x[0], on: sk === x[0], intent: x[1], n: k(x[0]), label: t('bs.' + x[0]), pct: pctOf(k(x[0]), n) }))];
    return <><StatCards items={items} onStat={press} /><Card body={<>{tabs}{n ? kit('br', sk ? (id) => BRIEFS.find((b) => b.id === id)?.status === sk : undefined) : <EmptyState size="lg" icon="edit_note" title={t('mw.noBrfT')} desc={t('mw.noBrfD')} />}</>} /></>;
  }
  if (p.tab === 'requests') {
    const n = REQS.length, k = (x: string) => c(REQS, (r) => r.status === x), down = p.statusDown;
    const items = [{ k: 'all', on: false, intent: 'brand', n, label: t('stat.total'), pct: 100 }, ...([['submitted', 'info'], ['accepted', 'success'], ['rejected', 'danger'], ['completed', 'cyan']] as const).map((x) => ({ k: x[0], on: sk === x[0], intent: x[1], n: down ? '—' : k(x[0]), label: t('bs.' + x[0]), pct: down ? 0 : pctOf(k(x[0]), n) }))];
    return <><StatCards items={items} onStat={press} /><Card body={<>{tabs}{down ? <Alert intent="warning" text={t('mw.statusDown')} extra={<AlertAction k="state.retry" onClick={p.onRetry as never} />} /> : null}{n ? kit('rq', sk ? (id) => REQS.find((r) => r.id === id)?.status === sk : undefined) : <EmptyState size="lg" icon="outbox" title={t('mw.noReqT')} desc={t('mw.noReqD')} />}</>} /></>;
  }
  const n = SEGS.length, ac = c(SEGS, (x) => x.status === 'active'), reach = new Set<string>(), used = c(SEGS, (x) => BRIEFS.some((b) => b.seg === x.id));
  SEGS.filter((x) => x.status === 'active').forEach((x) => audMatch(x.crit, x.inc, seed, p.lang).forEach((m) => reach.add(m.c.id)));
  const items = [{ k: 'all', on: false, intent: 'brand', n, label: t('stat.total'), pct: 100 }, { k: 'active', on: sk === 'active', intent: 'success', n: ac, label: t('sgs.active'), pct: pctOf(ac, n) }, { k: 'archived', on: sk === 'archived', intent: 'neutral', n: n - ac, label: t('sgs.archived'), pct: pctOf(n - ac, n) },
    { intent: 'info', n: reach.size, label: t('mw.reach'), pct: pctOf(reach.size, seed.CUS.length) }, { k: 'used', on: sk === 'used', intent: 'purple', n: used, label: t('mw.used'), pct: pctOf(used, n) }];   // the reach is a count of customers, not of segments: it is not a filter
  return <><StatCards items={items} onStat={press} /><Card body={<>{tabs}{n ? kit('sg', sk ? (id) => { const s = SEGS.find((x) => x.id === id); return !!s && (sk === 'used' ? BRIEFS.some((b) => b.seg === s.id) : sk === 'active' ? s.status === 'active' : s.status !== 'active'); } : undefined) : <EmptyState size="lg" icon="group_add" title={t('mw.noSegT')} desc={t('mw.noSegD')} />}</>} /></>;
}

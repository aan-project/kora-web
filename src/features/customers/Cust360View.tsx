// Customer 360 page body (prototype custPage): customer panel · tabs and the tab body · side panel. Presentational: the page passes state, the tab body and the actions.
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Tabs, type TabItem } from '../../design-system/components/Tabs';
import { AlertAction } from '../../design-system/components/States';
import { c3Top, CTABS, tabCount, type C360Flags } from '../../domain/cust360.ts';
import type { Customer, SeedData } from '../../domain/data/types.ts';
import { CustPanel } from './CustPanel';
import { C3Right } from './Cust360Parts';
import type { PortfolioCtx } from '../../domain/products/portfolio.ts';

export interface C360Perms { quick: boolean; canTake: boolean; source: boolean; actView: boolean }
export interface C360Actions { onTab(v: string): void; onLt(v: string): void; onQuick(ch: string, id?: string): void; onRetry(): void; onSideRetry(): void }
export interface Cust360ViewProps { c: Customer; data: SeedData; /** the execution requests (a confirmed one has moved money, DA-02) */ reqs?: PortfolioCtx['reqs']; flags: C360Flags; perms: C360Perms; tab: string; lt: string; histN: number; body: ReactNode; actions: C360Actions }

export function Cust360View({ c, data, reqs = [], flags, perms, tab, lt, histN, body, actions: A }: Cust360ViewProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const o = c3Top(c, data.OPPS, flags), why = !o ? t('c3.noOppT') : !perms.canTake ? t('perm.action') : '';
  const items: TabItem[] = [...CTABS.map((k): TabItem => { const n = tabCount(c, k, data, flags, lang, reqs); return n === undefined ? [k, t('ct.' + k)] : [k, t('ct.' + k), n]; }), ['history', t('lg.hist'), histN]];
  return (
    <div className="c3">
      <CustPanel c={c} data={data} lt={lt} onLt={A.onLt} quick={perms.quick} source={perms.source} qId={o?.id} qDis={!o || !perms.canTake} qWhy={why} onQuick={A.onQuick} partial={flags.partial} stale={flags.stale} />
      <section className="c3m">
        {flags.stale ? <Alert intent="warning" text={t('c360.stale')} extra={<AlertAction k="det.refresh" onClick={A.onRetry as never} />} /> : null}
        <div className="c3tabs"><Tabs items={items} active={tab} size="md" variant="seg" onChange={A.onTab} /></div>
        {body}
      </section>
      <C3Right c={c} data={data} reqs={reqs} flags={flags} actView={perms.actView} onTab={A.onTab} onSideRetry={A.onSideRetry} />
    </div>);
}

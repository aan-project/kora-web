// Opportunity Kanban (docs/design-system/kanban-spec.md section 4): maps the filtered rows onto KanbanBoard / KanbanCard. Presentational.
import { useMemo, type MouseEvent } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { PriBadge } from '../../design-system/components/DomainBadges';
import { KanbanBoard } from '../../design-system/components/KanbanBoard';
import { KanbanCard } from '../../design-system/components/KanbanCard';
import { dfmt, dueLabel, oTitle } from '../../domain/data/format.ts';
import type { Customer } from '../../domain/data/types.ts';
import { kbMenu, kbOrder, KB_CLOSED, KB_STATUSES, type OppListEnv, type OppRow } from '../../domain/opportunities';
import type { OppListActions, OppListPerms } from './OppListView';
import { UserName } from '../shared/UserName';
import { badgeFor, badgeProps } from '../../domain/badgeIcons';

export function OppKanbanView({ rows, env, perms, actions }: { rows: readonly OppRow[]; env: OppListEnv; perms: OppListPerms; actions: Pick<OppListActions, 'onTake' | 'onMenu'> }) {
  const { t } = usePrefs(), lang = env.lang;
  const cus = (id: string) => env.customers.find((c) => c.id === id) as Customer;
  const columns = useMemo(() => KB_STATUSES.map((k) => ({ key: k, label: t('os.' + k), ...badgeFor('oppStatus', k) })), [t]);
  /** Rule OS-03: an opportunity that has an open activity shows it as the next step (Next step: 8 Dec · Meeting) where the card shows when it is due. */
  const nextStep = (o: OppRow): string | null => { const oi = env.opps.findIndex((x) => x.id === o.id), a = oi < 0 ? undefined : env.acts.find((x) => x.oi === oi && x.state !== 'done'); return a ? t('nxt.step') + ': ' + dfmt(a.due, lang) + ' · ' + t('ch.' + a.ch) : null; };
  const items = useMemo(() => [...rows].sort(kbOrder), [rows]);
  return (
    <KanbanBoard
      columns={columns} items={items} columnOf={(o) => o.status} keyOf={(o) => o.id} emptyText={t('kb.empty')} aria={t('kb.board')} fit
      renderCard={(o) => {
        const closed = KB_CLOSED.has(o.status), menu = kbMenu(o.status, perms);
        return (
          <KanbanCard
            id={o.id} title={cus(o.cid).name} desc={oTitle(o, lang)} priority={<PriBadge pri={o.pri} />} due={nextStep(o) ?? dueLabel(o.due, lang)} onOpen={() => { window.location.hash = '#/opportunities/' + o.id; }} openLabel={t('tbl.view')}
            owner={o.noowner ? <Badge label={t('own.missing')} {...badgeProps('fixed', 'own.missing')} /> : o.partial ? '—' : <UserName name={o.rm} />}
            actions={<>
              {perms.take && !closed ? <Button label={t('tbl.take')} type="link" disabled={!!o.noowner || !perms.canTake} onClick={() => actions.onTake(o.id)} /> : null}
            </>}
            menu={menu.length ? <Button icon="more_vert" type="transparent" intent="neutral" size="sm" aria={t('tbl.more')} onClick={(e: MouseEvent<HTMLButtonElement>) => actions.onMenu(o.id, e.currentTarget)} /> : null} />);
      }} />);
}

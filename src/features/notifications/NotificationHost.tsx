// The bell of the sidebar footer, its dropdown (the five newest unread, with the category tabs) and the drawer with every notification (rules NT-01 to NT-12).
// Opening a notification marks it read and goes to what it is about.
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { NotificationBell, NotificationPanel, NotificationPopover } from '../../design-system/components/Notification';
import { NT_CATS, NT_POP_MAX } from '../../domain/notifications/notify.ts';
import { fill } from '../../i18n/fill.ts';
import { useNotifications } from './useNotifications';

export function NotificationHost() {
  const { t } = usePrefs(), nt = useNotifications(), [view, setView] = useState<null | 'pop' | 'all'>(null), [tab, setTab] = useState('all'), [left, setLeft] = useState(0), [top, setTop] = useState(false);
  const label = nt.unread ? fill(t('nt.bell.n'), { n: nt.unread }) : t('nt.bell');
  const tabs = [['all', t('nt.cat.all')], ...NT_CATS.map((c) => [c, t('nt.cat.' + c)] as const)] as [string, string][];
  const inTab = nt.rows.filter((r) => tab === 'all' || r.cat === tab);
  const unread = inTab.filter((r) => r.unread), popRows = (unread.length ? unread : inTab).slice(0, NT_POP_MAX);   // the five newest unread; when everything is read, the five newest (the list stays)
  const open = () => {
    if (view) { setView(null); return; }
    const sb = document.querySelector('[data-testid="notif-open"]')?.closest('.sb') as HTMLElement | null;
    setTop(!sb);   // the bell is in the toolbar (no sidebar around it): the popover opens at the top right (PP-03)
    setLeft((sb ? sb.getBoundingClientRect().right : 0) + 8);   // like the user menu: right of the sidebar, whatever its width is right now
    setTab('all'); setView('pop');
  };
  const common = { title: t('nt.t'), markAllLabel: t('nt.markAll'), unreadLabel: t('nt.unread'), emptyTitle: t('nt.empty.t'), emptyDesc: t('nt.empty.d'), state: nt.state, tabs, tab, onTab: setTab, canMarkAll: nt.unread > 0,
    onClose: () => setView(null), onMarkAll: nt.markAll, onRetry: nt.retry, onOpenRow: (id: string) => { const to = nt.open(id); setView(null); if (to) window.location.hash = to; } };
  return (
    <>
      <NotificationBell badge={nt.badge} label={label} live={nt.unread ? fill(t('nt.live'), { n: nt.unread }) : t('nt.live0')} onOpen={open} />
      {view === 'pop' ? <NotificationPopover {...common} rows={popRows} left={left} top={top} viewAllLabel={t('nt.viewAll')} onViewAll={() => { setTab('all'); setView('all'); }} /> : null}
      {view === 'all' ? <NotificationPanel {...common} rows={inTab} closeLabel={t('lg.close')} windowLabel={t('nt.window')} /> : null}
    </>);
}

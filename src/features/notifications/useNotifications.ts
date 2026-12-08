// The notifications of the signed-in account (rules NT-01 to NT-10): derived on every render from the records the providers already hold, with the read state kept in the browser per account.
// The system clock is not read: the age of a notification is counted from the demo clock (TODAY, rule RN-12).
import { useCallback, useMemo, useState } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { loadUsers } from '../../domain/admin/usersState.ts';
import { ftPackOn } from '../../domain/features/index.ts';
import { loadAlog } from '../../domain/log';
import { NT_CAT, NT_ICON, ntAge, ntBadge, ntBuild, type Notif } from '../../domain/notifications/notify.ts';
import { ntLoadRead, ntSaveRead, ntUser } from '../../domain/notifications/readStore.ts';
import { srActor } from '../../domain/rules';
import { TODAY } from '../../domain/time.ts';
import { fill } from '../../i18n/fill.ts';
import { useIntegration } from '../integration/useIntegration';
import { useRulesOptional } from '../rules/RulesProvider';
import type { NotificationRow } from '../../design-system/components/Notification';

export interface NtApi { rows: NotificationRow[]; dest: (id: string) => string; unread: number; badge: string; state: 'ready' | 'error'; open(id: string): string | null; markAll(): void; retry(): void }

export function useNotifications(): NtApi {
  const { t } = usePrefs(), { role, sess } = useSession(), app = useAppDataOptional(), R = useRulesOptional(), int = useIntegration();
  const user = ntUser(role, sess?.email ?? '', sess?.name ?? ''), [read, setRead] = useState<{ user: string; ids: string[] }>(() => ({ user, ids: ntLoadRead(user) })), [tick, setTick] = useState(0);
  const ids = read.user === user ? read.ids : ntLoadRead(user);
  const built = useMemo((): { list: Notif[]; err: boolean } => {
    if (!app) return { list: [], err: false };
    try {
      const d = app.data, name = sess?.name ?? '';
      return { list: ntBuild({ role, name, actor: srActor(loadUsers(), role, name), today: TODAY, rules: d.rules, run: d.run, int, opps: d.seed.OPPS, acts: d.seed.ACTS, log: loadAlog(), pack: ftPackOn(), exec: d.exec.reqs, leave: d.leave }), err: false };
    } catch { return { list: [], err: true }; }
  }, [app, app?.rev, R?.rev, role, sess?.name, int, tick, TODAY]);   // eslint-disable-line react-hooks/exhaustive-deps
  const seen = useMemo(() => new Set(ids), [ids]), list = built.list;
  const unread = list.filter((n) => !seen.has(n.id)).length;
  const save = useCallback((next: string[]) => { setRead({ user, ids: next }); ntSaveRead(user, next, list.map((n) => n.id)); }, [user, list]);
  const desc = (n: Notif): string => {
    const a = n.a, k = n.kind;
    if (k === 'source') return fill(t('nt.source.d'), { name: String(a.name), c: t('di.c.' + a.conn), d: t('di.d.' + a.data).toLowerCase() });
    if (k === 'rejected') return a.why ? fill(t('nt.rejected.d'), { name: String(a.name), why: String(a.why) }) : String(a.name);
    if (k === 'expiring') return fill(t(Number(a.d) === 0 ? 'nt.expiring.d0' : 'nt.expiring.d'), a as Record<string, string | number>);
    return fill(t('nt.' + k + (k === 'handoverDecided' && a.why ? '.why' : '.d')), a as Record<string, string | number>);
  };
  const ago = (n: Notif): string => { const d = ntAge(n.at, TODAY); return d === 0 ? t('nt.ago.0') : d === 1 ? t('nt.ago.1') : fill(t('nt.ago.n'), { n: d }); };
  const rows = list.map((n): NotificationRow => ({ id: n.id, icon: NT_ICON[n.kind][0], intent: NT_ICON[n.kind][1], title: t('nt.' + n.kind + '.t'), desc: desc(n), time: ago(n), cat: NT_CAT[n.kind], catLabel: t('nt.cat.' + NT_CAT[n.kind]), unread: !seen.has(n.id) }));
  return {
    rows, dest: (id) => list.find((n) => n.id === id)?.dest ?? '', unread, badge: ntBadge(unread), state: built.err ? 'error' : 'ready',
    open: (id) => { const n = list.find((x) => x.id === id); if (!n) return null; if (!seen.has(id)) save([...ids, id]); return n.dest; },
    markAll: () => save(list.map((n) => n.id)), retry: () => setTick((x) => x + 1),
  };
}

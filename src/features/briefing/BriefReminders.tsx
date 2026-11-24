// The reminder emails of the contact day (rule SH-01): once per planned contact, on the day of the contact, the RM and the Branch Manager get the briefing again (a simulation: nothing leaves the device).
// It runs when the app is open on that day; in production the same call is made by the scheduler of the server.
import { useEffect } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { addBriefMail, briefFileNames, briefRecipients, buildBriefMail, dueBriefings, loadBriefMail, newPassword } from '../../domain/briefing';
import { TODAY } from '../../domain/data/dates.ts';
import { fill } from '../../i18n/fill.ts';
import { useLogOptional } from '../log/LogProvider';
import { useBriefCtx } from './useBriefEnv';

export function BriefReminders() { return useAppDataOptional() ? <Reminders /> : null; }
function Reminders() {
  const app = useAppDataOptional(), { t } = usePrefs(), { toast } = useToast(), log = useLogOptional();
  const ctx = useBriefCtx(app!.data, app?.rev ?? 0);
  const rev = app?.rev ?? 0;
  useEffect(() => {
    if (!app) return;
    const due = dueBriefings(app.data.seed.ACTS, loadBriefMail(), TODAY); let n = 0;
    for (const a of due) {
      const o = app.data.seed.OPPS[a.oi]; if (!o) continue;
      const rc = briefRecipients(a.rm); if (!rc.to.length) continue;
      const m = buildBriefMail('reminder', ctx, { cid: o.cid, oid: o.id, what: 'all', password: newPassword(), files: briefFileNames('all', ctx, o.cid, o.id), to: rc.to, cc: rc.cc, planned: { id: a.id, ch: a.ch, due: a.due, at: a.at, rm: a.rm, title: a.title, notes: a.notes } });
      addBriefMail(m); log?.write({ cat: 'biz', a: 'briefremind', o: { t: 'opp', id: o.id }, m: { n: m.files.length } }); n++;
    }
    if (n) toast(fill(t('bf.r.sent'), { n }));
  }, [rev]);   // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

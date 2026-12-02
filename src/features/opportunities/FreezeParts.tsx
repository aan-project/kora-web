// "Freeze after outcome" on the opportunity detail (rules FZ-03, FZ-06): one fact with a link, and a drawer with the days of each outcome. Button, Drawer, DetailRow and Textarea only.
// An Administrator saves the days; an RM or a Branch Manager sends a request with a reason that an Administrator decides on the Opportunity detection page.
import { useState } from 'react';
import { useFreezeOptional, type FreezeApi } from '../../app/providers/FreezeProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { Button } from '../../design-system/components/Button';
import { DetailRow } from '../../design-system/components/Card';
import { DetailItem } from '../../design-system/components/DetailList';
import { Drawer } from '../../design-system/components/Drawer';
import { Textarea } from '../../design-system/components/Field';
import type { Opportunity } from '../../domain/data/types.ts';
import { FREEZE_ASK, FREEZE_DECIDE, FREEZE_KEYS, FREEZE_MAX, freezeCustom, freezeDaysOf, freezeDefault, type FreezeDays } from '../../domain/freeze/freeze.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';

const okN = (s: string): boolean => /^\d+$/.test(s) && Number(s) <= FREEZE_MAX;

/** The item of the opportunity card and its drawer; it shows nothing when the page has no freeze state (static markup). */
export function FreezeFact({ o }: { o: Opportunity }) {
  const frz = useFreezeOptional();
  return frz ? <FreezeFactBody o={o} frz={frz} /> : null;
}
function FreezeFactBody({ o, frz }: { o: Opportunity; frz: FreezeApi }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { role } = useSession(), { toast } = useToast();
  const [open, setOpen] = useState(false), [draft, setDraft] = useState<Record<string, string>>({}), [reason, setReason] = useState(''), [touched, setTouched] = useState(false);
  const S = frz.state, admin = roleHas(role, FREEZE_DECIDE), ask = roleHas(role, FREEZE_ASK) && !admin, pend = S.reqs.filter((q) => q.opp === o.id && q.status === 'pending');
  const val = (k: (typeof FREEZE_KEYS)[number]) => draft[k] ?? String(freezeDaysOf(S, o.id, k));
  const days: FreezeDays = {}; let valid = true;
  for (const k of FREEZE_KEYS) { const v = val(k); if (!okN(v)) valid = false; else days[k] = Number(v); }
  const changed = FREEZE_KEYS.some((k) => days[k] !== freezeDaysOf(S, o.id, k)), needReason = ask && !reason.trim();
  const show = () => { setDraft({}); setReason(''); setTouched(false); setOpen(true); };
  const save = () => {
    setTouched(true); if (!valid || !changed || needReason) return;
    const c = admin ? frz.setOpp(o.id, days) : frz.request(o.id, days, reason);
    if (c.ok) { toast(t(admin ? 'fz.saved' : 'fz.sent')); setOpen(false); } else toast(t('perm.action'));
  };
  return (
    <>
      <DetailItem label={t('fz.item')}>
        {freezeCustom(S, o.id) ? t('fz.custom') : t('fz.default')}
        {pend.length ? <div className="mut">{t('fz.pending')}</div> : null}
        {admin || ask ? <div><Button label={t(admin ? 'fz.change' : 'fz.request')} type="transparent" size="sm" onClick={show} /></div> : null}
      </DetailItem>
      {open ? (
        <Drawer title={t('fz.title')} size="md" onClose={() => setOpen(false)} footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={() => setOpen(false)} /><Button label={t(admin ? 'fz.save' : 'fz.send')} disabled={touched && (!valid || !changed || needReason)} onClick={save} /></>}>
          <p className="mut">{t('fz.note')}</p>
          {FREEZE_KEYS.map((k) => (
            <DetailRow key={k} label={t('out.' + k)}>
              <div className={`inp s-sm${touched && !okN(val(k)) ? ' err' : ''}`}><input type="number" min={0} max={FREEZE_MAX} step={1} data-fz={k} value={val(k)} aria-label={t('out.' + k)} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} /></div>
              <div className="mut">{fill(t('fz.defN'), { n: freezeDefault(S, k) })}</div>
            </DetailRow>))}
          {touched && !valid ? <p className="mut" role="alert">{fill(t('fz.range'), { max: FREEZE_MAX })}</p> : null}
          {ask ? <Textarea id="fz-reason" label={t('fz.reason')} req val={reason} err={touched && needReason ? 'v.req' : ''} max={300} onChange={setReason} /> : null}
          {pend.map((q) => <p key={q.id} className="mut">{q.id} · {dfmt(q.at, lang)} · {q.by}</p>)}
        </Drawer>) : null}
    </>);
}

// The Opportunity detection page, part 2 (rules FZ-02, FZ-06): the master default of the freeze after each outcome, and the change requests an Administrator decides. Card, Button and Table only.
import { useState } from 'react';
import { useAppData } from '../../app/providers/AppDataProvider';
import { useFreezeOptional } from '../../app/providers/FreezeProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { oTitle } from '../../domain/data/format.ts';
import { FREEZE_DECIDE, FREEZE_KEYS, FREEZE_MAX, freezeDaysOf, freezeDefault, type FreezeDays } from '../../domain/freeze/freeze.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { Table } from '../home/HomeCards';
import { badgeProps } from '../../domain/badgeIcons';

const okN = (s: string): boolean => /^\d+$/.test(s) && Number(s) <= FREEZE_MAX;

export function FreezeAdmin() {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { role } = useSession(), { toast } = useToast(), { data } = useAppData(), frz = useFreezeOptional();
  const [draft, setDraft] = useState<Record<string, string>>({}), [touched, setTouched] = useState(false);
  if (!frz || !roleHas(role, FREEZE_DECIDE)) return null;
  const S = frz.state, val = (k: (typeof FREEZE_KEYS)[number]) => draft[k] ?? String(freezeDefault(S, k)), valid = FREEZE_KEYS.every((k) => okN(val(k)));
  const save = () => {
    setTouched(true); if (!valid) return;
    const days: FreezeDays = {}; FREEZE_KEYS.forEach((k) => { days[k] = Number(val(k)); });
    const c = frz.setDefaults(days);
    if (c.kind === 'nothing') { toast(t('fz.noChange')); return; }
    if (c.ok) { toast(t('fz.defSaved')); setDraft({}); setTouched(false); } else toast(t('perm.action'));
  };
  const reqs = [...S.reqs].reverse(), oppOf = (id: string) => data.seed.OPPS.find((o) => o.id === id);
  const decide = (id: string, ok: boolean) => { const c = frz.decide(id, ok); toast(t(c.ok ? (ok ? 'fz.approved' : 'fz.rejected') : 'perm.action')); };
  return (
    <>
      <Card title={t('fz.defT')} actions={<Button label={t('fz.defSave')} size="sm" disabled={touched && !valid} onClick={save} />}
        body={<>
          <p className="mut">{t('fz.defNote')}</p>
          <Table minW={520} head={<><th>{t('out.outcome')}</th><th className="num">{t('fz.days')}</th><th className="num">{t('fz.factory')}</th></>}
            rows={<>{FREEZE_KEYS.map((k) => (
              <tr key={k}><td><span className="fw6">{t('out.' + k)}</span></td>
                <td className="num" style={{ width: 120 }}><div className={`inp s-sm${touched && !okN(val(k)) ? ' err' : ''}`}><input type="number" min={0} max={FREEZE_MAX} step={1} data-fzdef={k} value={val(k)} aria-label={t('out.' + k)} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} /></div></td>
                <td className="num">{freezeDefault({ ...S, def: {} }, k)}</td></tr>))}</>} />
          {touched && !valid ? <p className="mut" role="alert">{fill(t('fz.range'), { max: FREEZE_MAX })}</p> : null}
        </>} />
      <Card title={t('fz.reqT')}
        body={reqs.length ? (
          <Table minW={720} head={<><th>{t('fz.req.opp')}</th><th>{t('fz.req.by')}</th><th>{t('fz.req.change')}</th><th>{t('fz.reason')}</th><th>{t('tbl.status')}</th><th><span className="sr-only">{t('tbl.action')}</span></th></>}
            rows={<>{reqs.map((q) => {
              const o = oppOf(q.opp);
              return (
                <tr key={q.id}>
                  <td><span className="fw6">{o ? oTitle(o, lang) : q.opp}</span><div className="mut">{q.opp} · {q.id}</div></td>
                  <td>{q.by}<div className="mut">{dfmt(q.at, lang)}</div></td>
                  <td style={{ whiteSpace: 'normal' }}>{(Object.keys(q.days) as (keyof FreezeDays)[]).map((k) => <div key={k}>{t('out.' + k)}: <span className="mut">{freezeDaysOf(S, q.opp, k)} →</span> <span className="fw6">{q.days[k]}</span></div>)}</td>
                  <td style={{ whiteSpace: 'normal' }}>{q.reason}</td>
                  <td><Badge label={t('fz.st.' + q.status)} {...badgeProps('fixed', 'fz.st.' + q.status)} /></td>
                  <td>{q.status === 'pending' ? <div className="acts"><Button label={t('fz.approve')} type="transparent" size="sm" onClick={() => decide(q.id, true)} /><Button label={t('fz.reject')} type="transparent" intent="neutral" size="sm" onClick={() => decide(q.id, false)} /></div> : <span className="mut">{q.decidedBy}</span>}</td>
                </tr>);
            })}</>} />) : <p className="mut">{t('fz.reqNone')}</p>} />
    </>);
}

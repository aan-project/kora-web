// The page Quiet period (rules FZ-02, FZ-09): the master default of the days after each outcome. A Signal rule can have its own days (step Guardrails of the rule); a rule that has none follows this page. Card, Button and Table only.
import { useState } from 'react';
import { useFreezeOptional } from '../../app/providers/FreezeProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { FREEZE_DECIDE, FREEZE_DEFAULT, FREEZE_KEYS, FREEZE_MAX, freezeDefault, okDays, type FreezeDays } from '../../domain/freeze/freeze.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { fill } from '../../i18n/fill.ts';
import { Table } from '../home/HomeCards';

const okN = (s: string): boolean => /^\d+$/.test(s) && okDays(Number(s));

export function QuietView() {
  const { t } = usePrefs(), { role } = useSession(), { toast } = useToast(), frz = useFreezeOptional();
  const [draft, setDraft] = useState<Record<string, string>>({}), [touched, setTouched] = useState(false);
  if (!frz) return null;
  const S = frz.state, ed = roleHas(role, FREEZE_DECIDE), val = (k: (typeof FREEZE_KEYS)[number]) => draft[k] ?? String(freezeDefault(S, k)), valid = FREEZE_KEYS.every((k) => okN(val(k)));
  const save = () => {
    setTouched(true); if (!valid) return;
    const days: FreezeDays = {}; FREEZE_KEYS.forEach((k) => { days[k] = Number(val(k)); });
    const c = frz.setDefaults(days);
    if (c.kind === 'nothing') { toast(t('fz.noChange')); return; }
    if (c.ok) { toast(t('fz.defSaved')); setDraft({}); setTouched(false); } else toast(t('perm.action'));
  };
  return (
    <Card title={t('fz.defT')} actions={ed ? <Button label={t('fz.defSave')} size="sm" disabled={touched && !valid} onClick={save} /> : undefined}
      body={<>
        <p className="mut">{t('fz.defNote')}</p>
        <Table minW={520} head={<><th>{t('out.outcome')}</th><th className="num">{t('fz.days')}</th><th className="num">{t('fz.factory')}</th></>}
          rows={<>{FREEZE_KEYS.map((k) => (
            <tr key={k}><td><span className="fw6">{t('out.' + k)}</span></td>
              <td className="num" style={{ width: 120 }}>{ed ? <div className={`inp s-sm${touched && !okN(val(k)) ? ' err' : ''}`}><input type="number" min={0} max={FREEZE_MAX} step={1} data-fzdef={k} value={val(k)} aria-label={t('out.' + k)} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} /></div> : freezeDefault(S, k)}</td>
              <td className="num">{FREEZE_DEFAULT[k]}</td></tr>))}</>} />
        {touched && !valid ? <p className="mut" role="alert">{fill(t('fz.range'), { max: FREEZE_MAX })}</p> : null}
      </>} />);
}

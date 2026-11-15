// Demo role switcher (prototype roleSwitcher(), switchRole(), 'rmenu' / 'role' / 'rretry' actions) including the role-config and role-switch
// negative scenarios. Since DS 1.58 it lives in the user menu of the sidebar footer (UserMenu.tsx): `RoleMenu` is the view, `useRoleSwitch` the logic.
// Markup parity of the menu content: baseline/golden/role-switcher.json. Prototype demonstration only: NOT production access control.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction } from '../../design-system/components/States';
import { pageAllowed } from '../../domain/roles/access';
import { ROLES, ROLE_KEYS, type RoleKey } from '../../domain/roles/roles';
import { fill } from '../../i18n/fill';
import { scAny } from '../../scenarios/model';
import { SCEN } from '../../scenarios/registry';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { usePrefs } from '../providers/PrefsProvider';
import { useSession } from '../providers/SessionProvider';
import { useToast } from '../providers/ToastProvider';
import type { PageInfo } from '../routing/RouteGate';

export interface RoleMenuProps {
  role: RoleKey; cfg: boolean; busy: string; errTo: string;
  onPick?: (k: RoleKey) => void; onRetry?: (v?: string) => void;
}

/** The demo role block of the user menu: heading + prototype note, the two error alerts, one option per role. */
export function RoleMenu({ role, cfg, busy, errTo, onPick, onRetry }: RoleMenuProps) {
  const { t } = usePrefs();
  const roleName = (k: string) => t('role.' + k + '.name');
  return (
    <>
      <div className="rh"><span className="fw6">{t('role.menu')}</span></div>
      {cfg ? <Alert intent="danger" text={t('role.cfgErr')} extra={<AlertAction k="state.retry" onClick={() => onRetry?.()} />} />
        : errTo ? <Alert intent="danger" text={fill(t('role.switchErr'), { r: roleName(errTo), c: roleName(role) })} extra={<Button label={t('state.retry')} type="transparent" intent="neutral" size="sm" onClick={() => onRetry?.(errTo)} />} /> : null}
      {ROLE_KEYS.map((k) => (
        <button key={k} type="button" className="ropt" role="menuitemradio" aria-checked={k === role} data-testid={'role-' + k} disabled={cfg || !!busy} onClick={() => onPick?.(k)}>
          <Icon name={ROLES[k].icon} /><span className="rt"><span className="fw6">{t('role.' + k + '.label')}</span><span>{t('role.' + k + '.q')}</span></span>
          {busy === k ? <span className="mut">{t('role.switching')}</span> : <span className="chk2"><Icon name="check" /></span>}
        </button>
      ))}
    </>
  );
}

/** Prototype focusRole(): the current role's option, else the first enabled one. */
function focusRole() {
  const b = (document.querySelector('.ropt[aria-checked=true]:not(:disabled)') || document.querySelector('.ropt:not(:disabled)')) as HTMLElement | null;
  if (b) b.focus();
}

const ROLE_FX = SCEN.filter((x) => x[2] === 'rolecfg' || x[2] === 'roleswitch').map((x) => x[0]);

/** The role switching logic (prototype switchRole / 'rretry'), unchanged; the menu it belongs to (the user menu) owns `open`. */
export function useRoleSwitch({ page, onSwitched, setOpen }: { page: PageInfo; onSwitched: () => void; setOpen: (v: boolean) => void }) {
  const { t } = usePrefs();
  const { role, setRole } = useSession();
  const { toast } = useToast();
  const navigate = useNavigate();
  const sc = useScenarioOptional();
  const [busy, setBusy] = useState('');
  const [errTo, setErrTo] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const clearErr = () => setErrTo('');                                // prototype: closing the menu clears the switch error
  const cfg = !!sc && scAny(sc.active, 'rolecfg');
  const live = (fx: string) => !!sc && sc.isAny(fx);
  const pick = (k: RoleKey) => {
    if (live('rolecfg')) { setOpen(true); return; }                 // switchRole(): config unavailable, the menu stays open
    if (k === role) { setOpen(false); setErrTo(''); return; }
    if (live('roleswitch')) {                                        // 600 ms later the switch fails and the menu shows the error
      setBusy(k); setOpen(true);
      timer.current = setTimeout(() => { setBusy(''); setErrTo(k); setOpen(true); setTimeout(focusRole, 0); }, 600);
      return;
    }
    setRole(k); setOpen(false); setErrTo(''); onSwitched();         // prototype applyRole(): open drawers are closed on a role change
    toast(fill(t('role.switched'), { r: t('role.' + k + '.name') }));
    if (!pageAllowed(k, page.route)) navigate('/home');
  };
  const retry = (v?: string) => {                                    // 'rretry': heal both scenarios, then retry the switch or reopen the menu
    sc?.drop(...ROLE_FX); setErrTo('');
    if (v) pick(v as RoleKey); else { setOpen(true); setTimeout(focusRole, 0); }
  };
  return { role, cfg, busy, errTo, pick, retry, clearErr };
}

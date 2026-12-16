// The user button of the sidebar footer and the dropdown it opens (DS 1.58, docs/design-system/sidebar-mockup.html): header (opens the profile drawer) with the three role stats (same as the drawer), My preferences / Activity history,
// the demo role switcher, Sign out. Replaces the topbar's user button and role switcher. Prototype demonstration only: the role switcher is NOT production access control.
import { Avatar } from '../../design-system/components/Avatar';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../design-system/components/Icon';
import { Chip } from '../../design-system/components/Chip';
import { certItems } from '../../domain/certs/certs.ts';
import { useViewer } from '../../features/shared/UserName';
import { dfmt } from '../../domain/data/format.ts';
import { roleHas } from '../../domain/roles/access';
import { profileNav } from '../../domain/roles/nav';
import { usePrefs } from '../providers/PrefsProvider';
import { useSession } from '../providers/SessionProvider';
import type { PageInfo } from '../routing/RouteGate';
import { ProfStatsBlock } from '../../features/profile/ProfStatsView';
import { RoleMenu, useRoleSwitch } from './RoleSwitcher';

export interface UserMenuProps {
  page: PageInfo; onSwitched: () => void; onProfile: () => void; onPrefs: () => void; onMyLog: () => void; onLogout: () => void; noteam?: boolean;
  /** `top`: the avatar of the topbar of a tablet or a phone (rule SB-33); the menu opens under it. Default: the button of the sidebar footer. */
  variant?: 'side' | 'top';
}

export function UserMenu({ page, onSwitched, onProfile, onPrefs, onMyLog, onLogout, noteam, variant = 'side' }: UserMenuProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const { sess, role } = useSession();
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(0);
  const btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null);
  const rs = useRoleSwitch({ page, onSwitched, setOpen });
  const top = variant === 'top', name = sess?.name ?? '';
  const viewer = useViewer();
  const certs = role === 'rm' ? certItems(viewer.name, lang).filter((c) => c.valid) : [];   // the active certifications of an RM (owner decision 2026-11-24); the other roles hold none
  const close = () => { setOpen(false); rs.clearErr(); };
  const toggle = () => {
    if (open) { close(); return; }
    const sb = btn.current?.closest('.sb') as HTMLElement | null;
    setLeft((sb ? sb.getBoundingClientRect().right : 0) + 8);       // the menu sits to the right of the sidebar, whatever its width is right now
    setOpen(true);
  };
  const act = (fn: () => void) => () => { close(); fn(); };
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); btn.current?.focus(); } };
    document.addEventListener('keydown', onKey);
    setTimeout(() => pop.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus(), 0);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const item = 'btn b-transparent i-neutral s-md';
  return (
    <div className="rel">
      <button ref={btn} className={`user${top ? ' user-top' : ''}${open ? ' open' : ''}${rs.cfg ? ' warn' : ''}`} type="button" data-testid={top ? 'topbar-user' : 'user'} aria-haspopup="menu" aria-expanded={open} aria-label={t('hdr.user')} title={name} onClick={toggle}>
        <Avatar name={name} variant="picture" cls="av" />
        <span className="uname"><span className="fw6">{name}</span><span className="sub">{t('role.' + role + '.name')}</span></span>
        <Icon name="chevron_right" />
      </button>
      {open && (
        <>
          <div className="upop-scrim" aria-hidden="true" onClick={close} />
          <div ref={pop} className={`pop upop${top ? ' upop-top' : ''}`} role="menu" aria-label={t('hdr.user')} style={top ? undefined : { left }}>
            <div className="uhb" data-testid="user-head">
              <span className="uh"><Avatar name={name} variant="picture" cls="av" /><span className="uname"><span className="fw6">{name}</span><span className="sub">{sess?.email ?? ''}</span></span></span>
              {certs.length ? <div className="chips" data-testid="user-certs" aria-label={t('pc.cert')}>{certs.map((c) => <Chip key={c.id} label={c.title} title={`${c.title} · ${c.sub} · ${t('pc.certU')} ${dfmt(c.until, lang)}`} />)}</div> : null}
              <ProfStatsBlock noteam={noteam} inline />
            </div>
            <button type="button" className={item} role="menuitem" data-testid="profile-open" onClick={act(onProfile)}><Icon name="badge" />{t('hdr.profile')}</button>
            <button type="button" className={item} role="menuitem" data-testid="prefs-open" onClick={act(onPrefs)}><Icon name="tune" />{t('hdr.prefs')}</button>
            {roleHas(role, 'log.view.own') && <button type="button" className={item} role="menuitem" data-testid="mylog" onClick={act(onMyLog)}><Icon name="history" />{t('nav.mylog')}</button>}
            {profileNav(role).length ? <hr /> : null}
            {profileNav(role).map(([k, icon, label, href]) => <a key={k} className={item} role="menuitem" href={href} data-testid={'user-' + k} onClick={close}><Icon name={icon} />{t(label)}</a>)}
            <hr />
            <button type="button" className={`${item} danger`} role="menuitem" data-testid="logout" onClick={act(onLogout)}><Icon name="logout" />{t('hdr.logout')}</button>
            <hr />
            <RoleMenu role={rs.role} cfg={rs.cfg} busy={rs.busy} errTo={rs.errTo} onPick={rs.pick} onRetry={rs.retry} />
          </div>
        </>
      )}
    </div>
  );
}

// Signed-in shell (prototype shellView/SideNav/mobileNav/restrictedView/roleNoteView/tipCard). Since DS 1.58 there is no topbar: the sidebar footer holds quick access, language, theme
// and the user menu (profile, preferences, activity history, demo role switcher, sign out); brand logos come from Branding (Logo components).
// Prototype demonstration only: NOT production access control.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { PrefsDrawer } from '../../features/profile/ProfileDrawers';
import { MyProfileDrawer } from '../../features/profile/MyProfileDrawer';
import { QaButton } from '../../scenarios/QaPanel';
import { Topbar, useMediaQuery } from './Topbar';
import { UserMenu } from './UserMenu';
import { SidebarSearch } from './SidebarSearch';
import { UtilMore } from './UtilMore';
import { WorkspaceTabs } from '../../design-system/components/WorkspaceTabs';
import { useWorkspaceTabs } from './useWorkspaceTabs';
import { Dialog } from '../../design-system/components/Modal';
import { midText } from '../../features/shared/midText';
import type { PanelItem } from '../providers/prefsModel';
import { Logo, LogoMark, useLogo } from '../../design-system/components/Logo';
import { SidebarToggle } from '../../design-system/components/SidebarToggle';
import { scOn } from '../../scenarios/model';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { screenIdOf } from '../../scenarios/screenId';
import { useVeil } from '../providers/VeilProvider';
import { useLogOptional } from '../../features/log/LogProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { Icon } from '../../design-system/components/Icon';
import { mobileSplit, navCount, navCur, navGroups, navHas, navKey, type NavItem } from '../../domain/roles/nav';
import { pageAllowed } from '../../domain/roles/access';
import type { RoleKey } from '../../domain/roles/roles';
import { useAppDataOptional } from '../providers/AppDataProvider';
import { usePrefs } from '../providers/PrefsProvider';
import { useSession } from '../providers/SessionProvider';
import type { PageInfo } from '../routing/RouteGate';
import { isDetailPage, pageRouteId } from '../routeKey';
import { Chip } from '../../design-system/components/Chip';
import { NotificationHost } from '../../features/notifications/NotificationHost';
import { BriefReminders } from '../../features/briefing/BriefReminders';

function useNavCount(role: RoleKey) {
  const app = useAppDataOptional(), { sess } = useSession();
  const seed = app?.data.seed;
  const rules = app?.data.rules;
  return (k: string) => (seed ? navCount(k, role, sess?.name ?? null, seed.OPPS, seed.ACTS, rules) : 0);
}
const CNT_TIP: Record<string, string> = { opportunities: 'nav.cntOpp', activities: 'nav.cntAct', rules: 'nav.cntRules' };
function NavCnt({ n, k }: { n: number; k: string }) {
  const { t } = usePrefs();
  if (!n) return null;
  const tip = CNT_TIP[k] ? fill(t(CNT_TIP[k]!), { n: String(n) }) : String(n);
  return <><Chip label={n > 99 ? '99+' : String(n)} selected hidden title={tip} /><span className="sr-only">{tip}</span></>;
}

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');

function SideNav({ role, cur }: { role: RoleKey; cur: string }) {
  const { t } = usePrefs();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const cnt = useNavCount(role);
  const item = (it: NavItem, L: number): ReactNode => {
    const on = it.k === cur, has = !on && navHas(it, cur);
    const body = (<>{L === 1 && <Icon name={it.icon || 'circle'} />}<span className="lbl">{midText(t(it.labelKey))}</span><NavCnt n={cnt(it.k)} k={it.k} /></>);
    if (it.kids && it.kids.length && L < 3) {
      const id = 'app:' + it.k, ex = id in open ? open[id]! : has;
      return (
        <div className={`nvp l${L}`} key={it.k}>
          <button type="button" className={`nvi nvt l${L}${has ? ' has-on' : ''}`} aria-expanded={ex} title={t(it.labelKey)} onClick={() => setOpen((o) => ({ ...o, [id]: !ex }))}>
            {body}<span className="nvc"><Icon name="expand_more" /></span>
          </button>
          <div className="nvk" role="group" aria-label={t(it.labelKey)} hidden={!ex}>{it.kids.map((c) => item(c, L + 1))}</div>
        </div>
      );
    }
    return <a key={it.k} href={it.href || '#'} className={`nvi l${L}${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} title={t(it.labelKey)}>{body}</a>;
  };
  return (
    <nav className="nav" aria-label="Main">
      {navGroups(role).map((g, i) => (
        <div key={g.key + i} className={`ng${g.labelKey ? '' : ' ng0'}`} role={g.labelKey ? 'group' : undefined} aria-label={g.labelKey ? t(g.labelKey) : undefined}>
          {g.labelKey && <div className="ngt" aria-hidden="true">{t(g.labelKey)}</div>}
          {g.items.map((it) => item(it, 1))}
        </div>
      ))}
    </nav>
  );
}

function MobileNav({ role, cur, open, setOpen }: { role: RoleKey; cur: string; open: boolean; setOpen: (v: boolean) => void }) {
  const { t } = usePrefs();
  const { top, more } = mobileSplit(role);
  const cnt = useNavCount(role);
  const link = ([k, ic]: [string, string]) => <a key={k} href={'#/' + k} className={k === cur ? 'on' : ''} aria-current={k === cur ? 'page' : undefined}><Icon name={ic} /><span>{t('nav.' + k)}</span><NavCnt n={cnt(k)} k={k} /></a>;
  return (
    <>
      {open && <div className="scrim mscrim" aria-hidden="true" onClick={() => setOpen(false)} />}
      <nav className="bn" aria-label={t('nav.mobile')}>
        {top.map(link)}
        {/* always shown: on a phone the off-canvas sidebar is the only place for the footer (language, theme, user menu, role switcher, sign out), also for roles with 2 menu entries */}
        <button type="button" aria-expanded={open} className={more.some(([k]) => k === cur) ? 'on' : ''} onClick={() => setOpen(!open)}>
          <Icon name={open ? 'close' : 'menu'} /><span>{t('nav.more')}</span>
        </button>
      </nav>
    </>
  );
}

function Restricted({ route }: { route: string }) {
  const log = useLogOptional();
  useEffect(() => { log?.pageDeny(route); }, [log, route]);
  const { t } = usePrefs();
  const { role } = useSession();
  return (
    <>
      <div className="ph"><div>
        <nav className="crumb" aria-label="Breadcrumb"><a href="#/home">{t('nav.home')}</a><Icon name="chevron_right" /><span aria-current="page">{t('nav.' + route)}</span></nav>
        <h1>{t('nav.' + route)}</h1><p className="mut">{t('sub.restricted')}</p>
      </div></div>
      <Card body={<div className="state s-lg" role="alert" data-testid="restricted">
        <Icon name="lock" /><h3>{t('rs.t')}</h3><p className="mut">{fill(t('rs.d'), { r: t('role.' + role + '.name') })}</p>
        <LinkButton label={t('rs.home')} href="#/home" icon="arrow_back" type="outlined" intent="neutral" />
      </div>} />
    </>
  );
}

export function AppShell({ page, children }: { page: PageInfo; children: ReactNode }) {
  const { t, prefs, setPref } = usePrefs();
  const { role, roleNote, clearRoleNote } = useSession();
  const [mnav, setMnav] = useState(false);
  const [drawer, setDrawer] = useState<null | 'prefs' | 'profile'>(null);
  const { signOut } = useSession(), log = useLogOptional();
  const veil = useVeil();
  const navigate = useNavigate();
  const sc = useScenarioOptional();
  // prototype pageAllowed(): a 'restricted' scenario of the current screen turns every page except Home into the restricted view
  const scenarioDeny = !!sc && page.route !== 'home' && scOn(sc.active, screenIdOf({ signedIn: true, route: page.route, arg: page.arg, sub: page.sub, drawerId: sc.drawerId }) ?? '', 'restricted');
  const noteam = !!sc && scOn(sc.active, screenIdOf({ signedIn: true, route: page.route, arg: page.arg, sub: page.sub, drawerId: sc.drawerId }) ?? '', 'noteam');
  useEffect(() => { setDrawer(null); }, [page.route, page.arg, page.sub]);
  const isDark = prefs.mode === 'dark';
  // Sidebar (rules SB-04..SB-07, SB-28, SB-30; docs/design-system/principles.md). A detail-layout page (PAGE_LAYOUT in routeKey.ts) always starts collapsed, whatever the preference (owner decision
  // 2026-10-24). On the other pages My Preferences decides: Auto = expanded (collapsed in a window narrower than 1100px), Expanded, Collapsed. The edge button writes the preference on those pages;
  // on a detail page it only overrides that page. The override is keyed by the route, so it is gone the moment the route changes (no expand-then-collapse flicker between two detail pages).
  const [still, setStill] = useState<'ptr' | 'kbd' | false>(false);   // right after the edge button collapsed it, the hover / focus-within rule must not expand it again: until the pointer (mouse) or the focus (keyboard) leaves it
  const { sidebarMode } = usePrefs();
  const detail = isDetailPage(page), here0 = pageRouteId(page), narrow = typeof innerWidth === 'number' && innerWidth < 1100;
  // NV-04 (owner decision 2026-11-24): every page, reached by a link or by Back, opens at the top. Scroll restoration is manual (navHistory.ts), the route change does the scroll.
  useLayoutEffect(() => { window.scrollTo?.(0, 0); }, [here0]);
  const [ov, setOv] = useState<{ at: string; coll: boolean } | null>(null);
  const coll = detail ? (ov?.at === here0 ? ov.coll : true) : sidebarMode === 'collapsed' ? true : sidebarMode === 'expanded' ? false : narrow;
  useEffect(() => { setStill(false); setOv(null); }, [here0]);   // the override ends with the route (the key check above already hides a stale one in the first render)
  const toggleSb = (pointer: boolean) => {
    const next = !coll;
    if (detail) setOv({ at: here0, coll: next }); else setPref('sidebar', next ? 'collapsed' : 'expanded');
    setStill(next ? (pointer ? 'ptr' : 'kbd') : false);
  };
  const brandName = usePrefs().brand.appName, logo = useLogo();
  const below = useMediaQuery('(max-width: 1099px)'), phone = useMediaQuery('(max-width: 640px)');   // the topbar of a tablet or a phone (rule SB-33)
  const navK = navKey(page.route, role), pageTitle = t(navK) !== navK ? t(navK) : brandName;
  // The items of the panel (rule PP-01): each one is in the sidebar or, on a desktop, in the toolbar at the top of the page (My Preferences); on a tablet or a phone they stay where they are (SB-33).
  const inTb = (k: PanelItem) => !below && prefs.items[k] === 'toolbar';
  // PP-09: the toolbar goes away with the page when the person scrolls down and comes back at once when they scroll up a little (headroom), wherever they are on the page. `data-pin` is `hide` or `show`; at the top of the page it is empty.
  const toolRef = useRef<HTMLElement>(null), hasTool = (['search', 'lang', 'theme', 'notif', 'qa', 'profile'] as const).some(inTb);
  useEffect(() => {
    const el = toolRef.current; if (!el) return undefined;
    let last = window.scrollY, acc = 0;
    const on = () => {
      const y = window.scrollY, dy = y - last; last = y;
      if (y <= el.offsetHeight) { acc = 0; delete el.dataset.pin; return; }   // at the top, the toolbar is where it always is
      acc = Math.sign(dy) === Math.sign(acc) ? acc + dy : dy;   // the distance scrolled in the current direction
      if (acc > 8 && el.dataset.pin !== 'hide') el.dataset.pin = 'hide'; else if (acc < -12 && el.dataset.pin !== 'show') el.dataset.pin = 'show';
    };
    window.addEventListener('scroll', on, { passive: true }); on();
    return () => { window.removeEventListener('scroll', on); delete el.dataset.pin; };
  }, [hasTool, page.route]);
  const langNode = <>
    <div className="lgt" role="group" aria-label={t('hdr.lang')}>
      {([['en', 'EN', 'English'], ['id', 'ID', 'Bahasa Indonesia']] as const).map(([v, a, l]) => <button key={v} type="button" aria-pressed={prefs.lang === v} title={l} lang={v} onClick={() => setPref('lang', v)}>{a}</button>)}
    </div>
    <button type="button" className="btn b-transparent i-neutral s-md io lgt1" data-testid="lang-flip" aria-label={t('hdr.lang') + ': ' + (prefs.lang === 'en' ? 'English' : 'Bahasa Indonesia')} title={t('hdr.lang')} onClick={() => setPref('lang', prefs.lang === 'en' ? 'id' : 'en')}><span className="lgt1t">{prefs.lang.toUpperCase()}</span></button></>;
  const themeNode = <Button icon={isDark ? 'light_mode' : 'dark_mode'} type="transparent" intent="neutral" size="md" aria={t('hdr.theme')} title={t('hdr.theme')} testid="theme" onClick={() => setPref('mode', isDark ? 'light' : 'dark')} />;
  const notifNode = <NotificationHost />, qaNode = sc ? <QaButton where="hd" /> : null;
  // in the more menu an item is a row with its icon and its name, like the other actions of a menu (PP-02)
  const qaItem = sc ? <button type="button" role="menuitem" className="btn b-transparent i-neutral s-md" data-testid="qa-open-hd" aria-label={t('qa.btn') + (sc.active.size ? ' (' + sc.active.size + ')' : '')} onClick={sc.openPanel}><Icon name="bug_report" />{t('qa.btn')}{sc.active.size ? <Chip label={sc.active.size > 9 ? '9+' : String(sc.active.size)} selected hidden /> : null}</button> : null;
  const utilAll: [PanelItem, ReactNode][] = [['lang', langNode], ['theme', themeNode], ['notif', notifNode], ['qa', qaNode]];
  const sbUtil = utilAll.filter(([k, n]) => !inTb(k) && n), vis = sbUtil.slice(0, 3), more = sbUtil.slice(3);   // more than three items: the first three stay, the rest are in the more menu (rule PP-02)
  const tabsOn = prefs.pageTabs === 'on' && !phone;   // PT-01, PT-02: not on a phone
  const ws = useWorkspaceTabs(page, role, tabsOn);
  const userMenu = (v: 'side' | 'top') => <UserMenu variant={v} page={page} noteam={noteam} onSwitched={() => setDrawer(null)} onProfile={() => setDrawer('profile')} onPrefs={() => setDrawer('prefs')} onMyLog={() => navigate('/mylog')}
    onLogout={() => { veil.run('veil.out', () => { log?.write({ cat: 'auth', a: 'logout' }); signOut(); }); }} />;
  return (
    <div className={`shell${coll ? ' coll' : ''}${still && coll ? ' nohov' : ''}${mnav ? ' mnav' : ''}`}>
      <aside className="sb" onMouseLeave={() => setStill((v) => (v === 'ptr' ? false : v))} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setStill((v) => (v === 'kbd' ? false : v)); }}>
        <SidebarToggle collapsed={coll} label={t('hdr.sidebar')} onToggle={toggleSb} />
        <div className={`brandrow${logo.full ? ' full' : ''}`}><span className="bm"><LogoMark h={32} /></span><span className="bl"><Logo h={32} /></span>{logo.full ? null : <span className="nm">{brandName}</span>}</div>
        {inTb('search') ? null : <SidebarSearch />}
        <SideNav role={role} cur={navCur(page.route, page.arg)} />
        <div className="foot">
          <div className={`util${inTb('profile') ? ' nobd' : ''}`}>
            {vis.filter(([k]) => k !== 'qa').map(([k, n]) => <Fragment key={k}>{n}</Fragment>)}
            <span className="grow" />
            {more.length ? <UtilMore>{more.map(([k, n]) => <Fragment key={k}>{k === 'qa' ? qaItem : n}</Fragment>)}</UtilMore> : vis.some(([k]) => k === 'qa') ? qaNode : null}   {/* the last item of the row, at its far right (rule SB-01); with more than three items the rest are in the "more" menu (PP-02) */}
          </div>
          {inTb('profile') ? null : userMenu('side')}
        </div>
      </aside>
      {drawer === 'prefs' && <PrefsDrawer onClose={() => setDrawer(null)} />}
      {drawer === 'profile' && <MyProfileDrawer onClose={() => setDrawer(null)} />}
      <MobileNav role={role} cur={page.route} open={mnav} setOpen={setMnav} />
      <div className="mn">
        {below ? (
          <Topbar title={pageTitle} menuLabel={t('hdr.sidebar')} expanded={phone ? mnav : !coll} onMenu={() => (phone ? setMnav(!mnav) : toggleSb(false))}
            user={userMenu('top')} />
        ) : null}
        {(['search', 'lang', 'theme', 'notif', 'qa', 'profile'] as const).some(inTb) ? (
          <header ref={toolRef} className="topbar tool" data-testid="toolbar" aria-label={t('tb.label')}>
            {inTb('search') ? <div className="tool-s"><SidebarSearch placement="below" /></div> : null}
            <span className="grow" />
            {inTb('lang') ? langNode : null}{inTb('theme') ? themeNode : null}{inTb('notif') ? notifNode : null}{inTb('qa') ? qaNode : null}{inTb('profile') ? userMenu('top') : null}
          </header>) : null}
        {tabsOn ? <WorkspaceTabs {...ws.props} /> : null}
        {ws.ask ? <Dialog kind="warning" title={t('mf.leave.t')} text={t('mf.leave.d')} ok={{ label: t('mf.leave.b'), onClick: ws.ask.ok }} cancel={{ label: t('mf.stay'), onClick: ws.ask.cancel }} onClose={ws.ask.cancel} /> : null}
        <main className="ct">
          {roleNote !== null && (
            <Alert intent="warning" text={fill(t('role.invalid'), { v: roleNote })} onClose={clearRoleNote} />
          )}
          {pageAllowed(role, page.route) && !scenarioDeny ? children : <Restricted route={page.route} />}
          <BriefReminders />
        </main>
      </div>
      <QaButton where="fl" />
    </div>
  );
}

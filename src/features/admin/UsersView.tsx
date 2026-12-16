// Users & roles (prototype pageHead('users') + usersView + permMatrix + usrDrawer). Presentational: the directory, scenario flags and handlers come from the page.
import { DotText } from '../../design-system/components/DotText';
import { StatCards, type StatItem } from '../../design-system/components/Widgets';
import { useMemo, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { DetailRow, Disclaimers, Card } from '../../design-system/components/Card';
import { SearchBar, Select, type SelOpts } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { Icon } from '../../design-system/components/Icon';
import { Pagination } from '../../design-system/components/Pagination';
import { AlertAction, EmptyState, ErrorState, RetryButton } from '../../design-system/components/States';
import { DrawerTabs, Tabs } from '../../design-system/components/Tabs';
import type { PgTarget } from '../../domain/nav';
import type { UserRow } from '../../domain/org/model.ts';
import { pageOf } from '../../domain/opportunities';
import { fill } from '../../i18n/fill.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { ACTION_PERMS, ROLES, ROLE_KEYS, type RoleKey } from '../../domain/roles/roles.ts';
import { dfmt } from '../../lib/dateFormat';
import { UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';
import { Chip } from '../../design-system/components/Chip';
import { useTableSort, type SortKeys } from '../shared/tableSort';
import { ListTable, type LtCol } from '../shared/ListTable';
import { Fld } from '../shared/Fld';
import { useRowSummary } from '../shared/useRowSummary';
import { RowSummaryLayout, RowSummaryPanel } from '../../design-system/components/RowSummary';

export function UsersHead() {
  const { t } = usePrefs();
  return <PageHeader crumbs={[['#/home', t('nav.home')], ['#/users', t('nav.users')]]} title={t('nav.users')} sub={t('sub.users')} />;
}

const tableSize = (v: string) => (['sm', 'md', 'lg'].includes(v) ? v : 'md');

/** The permission matrix (read-only): every permission against every role, in the table of the List pattern (search, Show / hide columns, sort, Pagination; DS 2.82). Its explanation is in the Disclaimers of the page. */
export function PermMatrix() {
  const { t } = usePrefs();
  const P: string[] = [];
  ROLE_KEYS.forEach((k) => ROLES[k].perms.forEach((p) => { if (!P.includes(p)) P.push(p); }));
  const first: LtCol<string> = { k: 'perm', h: t('users.perms'), cell: (p) => <><div>{t('pl.' + p)}</div><div className="mut">{p}</div></>, text: (p) => t('pl.' + p) + ' ' + p, sort: (p) => t('pl.' + p) };
  const cols: LtCol<string>[] = [
    { k: 'kind', h: t('um.kind'), cell: (p) => { const act = ACTION_PERMS.includes(p); return <Badge label={t(act ? 'um.kAct' : 'um.kView')} {...badgeProps('fixed', act ? 'um.kAct' : 'um.kView')} />; }, text: (p) => t(ACTION_PERMS.includes(p) ? 'um.kAct' : 'um.kView') },
    ...ROLE_KEYS.map((k): LtCol<string> => ({
      k: 'r-' + k, h: t('role.' + k + '.name'), cls: 'pmc', text: (p) => (ROLES[k].perms.includes(p) ? t('um.yes') : t('um.no')), sort: (p) => (ROLES[k].perms.includes(p) ? 0 : 1),
      cell: (p) => (ROLES[k].perms.includes(p)
        ? <><span className="pmy" aria-hidden="true"><Icon name="check_circle" /></span><span className="sr-only">{t('um.yes')}</span></>
        : <><span className="mut" aria-hidden="true">—</span><span className="sr-only">{t('um.no')}</span></>),
    })),
  ];
  return <ListTable id="um-perm" rows={P} rowKey={(p) => p} first={first} cols={cols} minW={720} rpp={10} />;
}

export type UsersTab = 'users' | 'map' | 'roles' | 'perm';
/** Search, Advanced filters and page of the Users tab (rule TB-17). */
export interface UsersListState { q: string; qf: string; f: { role: string; manager: string; status: string }; page: number; rpp: number }
export const USERS_LIST0: UsersListState = { q: '', qf: 'name', f: { role: '', manager: '', status: '' }, page: 1, rpp: 10 };
/** Number of active Advanced filters of the Users tab. */
export const usersFc = (s: UsersListState): number => (s.f.role ? 1 : 0) + (s.f.manager ? 1 : 0) + (s.f.status ? 1 : 0);
/** The people that match the search and the filters. */
export function filterUsers(rows: readonly UserRow[], s: UsersListState, t: (k: string) => string): UserRow[] {
  const q = s.q.trim().toLowerCase();
  const hay = (u: UserRow) => (s.qf === 'role' ? (u.role ? t('role.' + u.role + '.name') : t('um.noRole')) : s.qf === 'manager' ? u.manager : u.name).toLowerCase();
  return rows.filter((u) => (!q || hay(u).includes(q)) && (!s.f.role || (u.role ?? 'none') === s.f.role) && (!s.f.manager || u.manager === s.f.manager) && (!s.f.status || u.status === s.f.status));
}

export interface UsersViewProps {
  role: RoleKey; rows: readonly UserRow[]; /** people without a Kora role or with a manager the identity source did not give correctly (rule OG-04) */ issues: number; cfg: boolean; noTeam: boolean; tsz: string;
  tab: UsersTab; ls: UsersListState; map: Readonly<Record<string, RoleKey>>; sources: readonly { src: string; n: number }[]; canMap: boolean;
  onTab(v: UsersTab): void; onField(v: string): void; onQuery(v: string): void; onClearQuery(): void; onFilters(): void; onPage(v: PgTarget): void; onRpp(n: number): void; onClear(): void;
  onView(id: string): void; onMap(src: string, role: string): void; onRetry(): void; onRefresh(): void;
  /** visible columns of the users table and the opener of the Show / hide columns drawer (the button shows only when onCols is given) */ cols?: Record<string, boolean>; onCols?: () => void;
  /** summary stat cards above the lists (rule TB-12); shown only when given */ stats?: readonly StatItem[]; /** a press on a stat card (TB-31) */ onStat?: (k: string) => void;
}
/** Users & Roles (rules TB-17, ID-01, ID-02, OG-06): Kora manages no account. The Users tab is a read-only list of what the identity source sends; the Role mapping tab is where the Administrator says which Kora role each source role stands for. */
export function UsersView(p: UsersViewProps) {
  const { t, prefs } = usePrefs(), ts = tableSize(p.tsz), size = 'md', R = useRowSummary(), rs = R.rs && p.tab === 'users';
  const roleFirst: LtCol<RoleKey> = { k: 'role', h: t('users.role'), cell: (k) => <span className="rw" style={{ flexWrap: 'nowrap' }}><Icon name={ROLES[k].icon} /><span>{t('role.' + k + '.label')}</span>{k === p.role ? <Badge label={t('users.current')} {...badgeProps('fixed', 'users.current')} /> : null}</span>, text: (k) => t('role.' + k + '.label') };
  const roleCols: LtCol<RoleKey>[] = [
    { k: 'q', h: t('users.q'), min: 220, cell: (k) => <div style={{ whiteSpace: 'normal' }}>{t('role.' + k + '.q')}</div>, text: (k) => t('role.' + k + '.q') },
    { k: 'nav', h: t('users.nav'), min: 200, cell: (k) => <div style={{ whiteSpace: 'normal' }}>{ROLES[k].nav.map((n) => t('nav.' + n)).join(', ')}</div>, text: (k) => ROLES[k].nav.map((n) => t('nav.' + n)).join(', ') },
    { k: 'scope', h: t('users.scope'), cell: (k) => t('scope.' + ROLES[k].scope), text: (k) => t('scope.' + ROLES[k].scope) },
    { k: 'perms', h: t('users.perms'), min: 260, sort: false, cell: (k) => <div className="rw" style={{ gap: 4, whiteSpace: 'normal' }}>{ROLES[k].perms.map((x) => <Chip key={x} label={t('pl.' + x)} selected={ACTION_PERMS.includes(x)} />)}</div>, text: (k) => ROLES[k].perms.map((x) => t('pl.' + x)).join(' ') },
  ];
  const roleName = (src: string) => { const r = p.map[src]; return r ? t('role.' + r + '.name') : t('um.map.none'); };
  const mapFirst: LtCol<{ src: string; n: number }> = { k: 'src', h: t('um.map.src'), cell: (x) => <span className="fw6">{x.src}</span>, text: (x) => x.src };
  const mapCols: LtCol<{ src: string; n: number }>[] = [
    { k: 'n', h: t('um.map.n'), num: true, cell: (x) => String(x.n), text: (x) => String(x.n), sort: (x) => x.n },
    { k: 'to', h: t('um.map.to'), min: 240, cell: (x) => <Select opts={roleOpts} val={p.map[x.src] ?? ''} size="md" aria={t('um.map.to') + ': ' + x.src} onChange={p.canMap ? (v) => p.onMap(x.src, v) : undefined} />, text: (x) => roleName(x.src) },
  ];
  const cfgErr = (sz: 'lg' | 'md') => <ErrorState size={sz} icon="error_outline" title={t('role.cfgT')} desc={t('role.cfgErr')} cta={<RetryButton onClick={p.onRetry as never} />} />;
  const rolesBody = p.cfg ? cfgErr('lg') : <ListTable id="um-roles" rows={ROLE_KEYS} rowKey={(k) => k} first={roleFirst} cols={roleCols} minW={1000} rpp={10} />;
  const permBody = p.cfg ? cfgErr('md') : <PermMatrix />;
  const roleOpts: SelOpts = [['', t('um.map.none')], ...ROLE_KEYS.map((k) => [k, t('role.' + k + '.name')] as const)];
  const mapBody = <ListTable id="um-map" rows={p.sources} rowKey={(x) => x.src} first={mapFirst} cols={mapCols} minW={640} rpp={10} />;

  const noTeam = (u: UserRow) => p.noTeam && (u.name === 'Maya Putri' || u.name === 'Dewi Lestari');
  const vis = (k: string) => !p.cols || p.cols[k] !== false;
  const sortKeys = useMemo<SortKeys<UserRow>>(() => ({ user: (u) => u.name, role: (u) => (u.role ? t('role.' + u.role + '.name') : t('um.noRole')), position: (u) => u.position || '', manager: (u) => u.manager || '', status: (u) => u.status, login: (u) => u.lastLogin || '' }), [t]);
  const { rows: list, head } = useTableSort(filterUsers(p.rows, p.ls, t), sortKeys, () => p.onPage(1)), pg = pageOf(list, p.ls.page, p.ls.rpp);   // the rows sort before they page (rule TB-25)
  const pickedU = rs ? R.pickOf(list) : undefined;
  const fields: SelOpts = [['name', t('users.user')], ['role', t('users.role')], ['manager', t('um.col.mgr')]];
  const tb = (
    <div className="tb" {...R.tb}>
      <SearchBar fields={fields} size={size} fv={p.ls.qf} q={p.ls.q} id="uq" onField={p.onField} onQuery={p.onQuery} onClear={p.onClearQuery} />
      <Button label={R.cmp ? '' : t('tbl.adv')} aria={R.cmp ? t('tbl.adv') : undefined} count={usersFc(p.ls)} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={p.onFilters} />
      <span className="sp"></span>
      {p.onCols ? (R.cmp ? <><Button icon="more_vert" type="outlined" intent="neutral" size={size} aria={t('tbl.more')} testid="tb-more" onClick={(e) => R.mo.open(e, 1)} />{R.mo.menu([['colsT', 'view_column']], () => p.onCols?.())}</>
        : <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={p.onCols} />) : null}
    </div>);
  const userRows = pg.rows.map((u) => (
    <tr key={u.id} {...(rs ? R.tr(u.id) : {})}>
      <td className="fl f2"><UserName name={u.name} role={u.role ?? undefined} /></td>
      {vis('role') ? <td>{u.role ? <Badge label={t('role.' + u.role + '.name')} {...badgeProps('role', u.role)} /> : <Badge label={t('um.noRole')} {...badgeProps('fixed', 'um.noRole')} />}</td> : null}
      {vis('position') ? <td>{u.position || '—'}</td> : null}
      {vis('manager') ? <td>{noTeam(u) ? <Badge label={t('team.none')} {...badgeProps('fixed', 'team.none')} /> : u.manager ? <UserName name={u.manager} /> : '—'}</td> : null}
      {vis('status') ? <td><Badge label={t(u.status === 'inactive' ? 'users.inactive' : 'users.active')} {...badgeProps('personStatus', u.status === 'inactive' ? 'inactive' : 'active')} /></td> : null}
      {vis('login') ? <td>{u.lastLogin ? dfmt(u.lastLogin.slice(0, 10), prefs.lang) + ', ' + u.lastLogin.slice(11, 16) : '—'}</td> : null}
      {rs ? null : <td className="fr"><div className="acts"><Button label={t('tbl.view')} type="transparent" size={ts} onClick={() => p.onView(u.id)} /></div></td>}
    </tr>));
  const usersBody = (
    <>
      {tb}
      {list.length
        ? <>
            <div className={`tw t-${ts}`}>
              <table id="ktbl-users" className="dtbl nosel" style={{ minWidth: 960 }}>
                <thead><tr>
                  {head('user', t('users.user'), 'fl f2')}{vis('role') ? head('role', t('users.role')) : null}{vis('position') ? head('position', t('um.col.pos')) : null}{vis('manager') ? head('manager', t('um.col.mgr')) : null}{vis('status') ? head('status', t('users.status')) : null}{vis('login') ? head('login', t('um.col.login')) : null}
                  {rs ? null : <th className="fr"><span className="sr-only">{t('tbl.action')}</span></th>}
                </tr></thead>
                <tbody>{userRows}</tbody>
              </table>
            </div>
            <Pagination total={list.length} start={pg.start} shown={pg.rows.length} pages={pg.pages} page={pg.page} rpp={p.ls.rpp} size={size} onPage={p.onPage} onRpp={p.onRpp} />
          </>
        : <><EmptyState size="lg" icon="search_off" title={p.ls.q.trim() ? fill(t('ost.noResT'), { q: p.ls.q.trim() }) : t('ost.noFilT')} desc={p.ls.q.trim() ? t('ost.noResD') : t('ost.noFilD')} /><div style={{ textAlign: 'center' }}><Button label={t('tbl.clearF')} type="outlined" intent="neutral" size={size} onClick={p.onClear} /></div></>}
    </>);
  const tabs = <Tabs items={[['users', t('um.g.users'), p.rows.length], ['map', t('um.g.map')], ['roles', t('um.g.roles')], ['perm', t('um.g.perm')]]} active={p.tab} size="md" onChange={(v) => p.onTab(v as UsersTab)} />;
  return <>
    {p.stats ? <StatCards items={p.stats} onStat={p.onStat} /> : null}
    {p.issues ? <Alert intent="warning" text={fill(t('um.issue'), { n: p.issues })} extra={<Button label={t('um.g.map')} type="transparent" intent="neutral" size="sm" onClick={() => p.onTab('map')} />} /> : null}
    {p.noTeam ? <Alert intent="warning" text={t('team.alert')} extra={<AlertAction k="det.refresh" onClick={p.onRefresh as never} />} /> : null}
    <RowSummaryLayout on={rs} panel={rs && pickedU ? (
      <RowSummaryPanel reveal title={t('rsm.title')} closeLabel={t('rsm.close')} onClose={R.close} name={<UserName name={pickedU.name} role={pickedU.role ?? undefined} />} sub={pickedU.position || undefined}
        badges={<Badge label={t(pickedU.status === 'inactive' ? 'users.inactive' : 'users.active')} {...badgeProps('personStatus', pickedU.status === 'inactive' ? 'inactive' : 'active')} />}
        items={[[t('users.role'), pickedU.role ? t('role.' + pickedU.role + '.name') : t('um.noRole')], [t('um.col.pos'), pickedU.position || '—'], [t('um.col.mgr'), pickedU.manager ? <UserName key="m" name={pickedU.manager} /> : '—'],
          [t('um.col.unit'), pickedU.unit || '—'], [t('users.status'), t(pickedU.status === 'inactive' ? 'users.inactive' : 'users.active')],
          [t('um.col.login'), pickedU.lastLogin ? dfmt(pickedU.lastLogin.slice(0, 10), prefs.lang) + ', ' + pickedU.lastLogin.slice(11, 16) : '—']]}
        actions={<Button label={t('tbl.view')} full size={size} onClick={() => p.onView(pickedU.id)} testid="rs-view" />} />) : null}>
      <Card body={<><div className="srtabs">{tabs}</div>{p.tab === 'map' ? mapBody : p.tab === 'roles' ? rolesBody : p.tab === 'perm' ? permBody : usersBody}</>} />
    </RowSummaryLayout>
    <Disclaimers items={[...(p.tab === 'map' ? [t('um.map.hint')] : p.tab === 'roles' && !p.cfg ? [t('um.g.rolesD')] : p.tab === 'perm' && !p.cfg ? [t('um.g.permD'), t('um.pm.hint')] : []), t('users.note')]} />   {/* rule DC-01: the Disclaimers hold the notes and the explanations of the tab (DS 2.82) */}
  </>;
}

export interface UserDrawerProps {
  row: UserRow; role: RoleKey; tab: 'prof' | 'log' | 'away'; logBody: ReactNode; canExport: boolean; /** the tab Absence of an RM (rule HO-06); absent for the others */ awayBody?: ReactNode;
  onTab(v: 'prof' | 'log' | 'away'): void; onExport(): void; onClose(): void;
}
/** One person of the identity source, read only (rule OG-06); the Administrator also gets the Log tab. */
export function UserDrawer(p: UserDrawerProps) {
  const { t, prefs } = usePrefs(), lg = roleHas(p.role, 'log.view.all'), tb = !lg || (p.tab === 'away' && !p.awayBody) ? 'prof' : p.tab, u = p.row;
  const tabs = lg ? <DrawerTabs items={[['prof', t('usr.tProf')], ...(p.awayBody ? [['away', t('usr.tAway')] as [string, string]] : []), ['log', t('usr.tLog')]]} active={tb} onChange={(v) => p.onTab(v as 'prof' | 'log' | 'away')} /> : null;
  if (tb === 'away') return <Drawer title={u.name} size="md" onClose={p.onClose} footer={<Button label={t('lg.close')} onClick={p.onClose} />}>{tabs}{p.awayBody}</Drawer>;
  if (tb === 'log') {
    return (
      <Drawer title={u.name} size="md" onClose={p.onClose}
        footer={<><Button label={t('lg.export')} icon="file_download" type="outlined" intent="neutral" disabled={!p.canExport} onClick={p.onExport} /><Button label={t('lg.close')} onClick={p.onClose} /></>}>
        {tabs}{p.logBody}
      </Drawer>);
  }
  return (
    <Drawer title={u.name} size={lg ? 'md' : 'sm'} onClose={p.onClose} footer={<Button label={t('lg.close')} onClick={p.onClose} />}>
      {tabs}
      <p className="mut">{t('usr.ro')}</p>
      <div className="pv box">
        <DetailRow label={t('users.user')}><span className="fw6"><UserName name={u.name} role={u.role ?? undefined} /></span></DetailRow>
        <DetailRow label={t('users.role')}>{u.role ? t('role.' + u.role + '.name') : t('um.noRole')} <span className="mut"><DotText>· {u.sourceRole}</DotText></span></DetailRow>
        <DetailRow label={t('um.col.pos')}>{u.position || '—'}</DetailRow>
        <DetailRow label={t('um.col.mgr')}>{u.manager ? <UserName name={u.manager} /> : '—'}</DetailRow>
        <DetailRow label={t('um.col.unit')}>{u.unit || '—'}</DetailRow>
        <DetailRow label={t('users.status')}>{t(u.status === 'inactive' ? 'users.inactive' : 'users.active')}</DetailRow>
        <DetailRow label={t('um.col.login')}>{u.lastLogin ? dfmt(u.lastLogin.slice(0, 10), prefs.lang) + ', ' + u.lastLogin.slice(11, 16) : '—'}</DetailRow>
      </div>
    </Drawer>);
}

export interface UsersFilterDrawerProps { state: UsersListState; rows: readonly UserRow[]; onFilter(k: 'role' | 'manager' | 'status', v: string): void; onReset(): void; onClose(): void }
/** Advanced filter of the Users tab: role, manager and status. */
export function UsersFilterDrawer({ state: s, rows, onFilter, onReset, onClose }: UsersFilterDrawerProps) {
  const { t } = usePrefs();
  const managers = [...new Set(rows.map((u) => u.manager).filter(Boolean))];
  const sec = (label: string, sel: ReactNode) => <Fld label={label} req={false}>{sel}</Fld>;
  return (
    <Drawer title={t('tbl.adv')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      {sec(t('users.role'), <Select opts={[['', t('tbl.all')], ...ROLE_KEYS.map((k) => [k, t('role.' + k + '.name')] as const), ['none', t('um.noRole')]]} val={s.f.role} size="md" aria={t('users.role')} onChange={(v) => onFilter('role', v)} />)}
      {sec(t('um.col.mgr'), <Select opts={[['', t('tbl.all')], ...managers.map((x) => [x, x] as const)]} val={s.f.manager} size="md" aria={t('um.col.mgr')} onChange={(v) => onFilter('manager', v)} />)}
      {sec(t('users.status'), <Select opts={[['', t('tbl.all')], ['active', t('users.active')], ['inactive', t('users.inactive')]]} val={s.f.status} size="md" aria={t('users.status')} onChange={(v) => onFilter('status', v)} />)}
    </Drawer>);
}

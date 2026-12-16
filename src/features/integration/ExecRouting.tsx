// Data & Integration › Execution routing (rules XR-05, XR-06, XR-09): for each product category the group address of the team that executes and the working days it has to confirm, the counts of its
// requests (no customer name: the Administrator sees only status and numbers), the emails Kora sent, and the controls of the demo (the gateway that refuses, the load of the source systems).
import { DotText } from '../../design-system/components/DotText';
import { CopyButton } from '../../design-system/components/CopyButton';
import { useRememberedValue } from '../../lib/listMemory';
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card, Disclaimers } from '../../design-system/components/Card';
import { Switch } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { goBack } from '../../app/routing/navHistory';
import type { IntForm } from '../../domain/integration/pages.ts';
import { FormShell, ftTips } from '../shared/FormShell';
import { intHref, intParents, LeaveForm } from './intForms';
import { Input } from '../../design-system/components/Field';
import { Tabs } from '../../design-system/components/Tabs';
import { EmptyState } from '../../design-system/components/States';
import { badgeProps } from '../../domain/badgeIcons';
import { emptyExec, loadRoutes, matchRequests, routeErr, saveRoutes, simFeed, xShown, xrSettle, xrTest, type ExecState, type XMail, type XRoute, type XRoutes } from '../../domain/execution';
import { TODAY } from '../../domain/data/dates.ts';
import { srActor } from '../../domain/rules';
import { loadUsers } from '../../domain/admin/usersState.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { INT_PERM } from '../../domain/integration/status.ts';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { useLogOptional } from '../log/LogProvider';
import { EXEC_CATS, type ProductCat } from '../../domain/products/taxonomy.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { Table } from '../home/HomeCards';

export type ExecTab = 'routing' | 'emails';
export interface ExecCount { waiting: number; overdue: number; failed: number }
export const execCounts = (st: ExecState, cat: ProductCat, today: string): ExecCount => {
  const c: ExecCount = { waiting: 0, overdue: 0, failed: 0 };
  st.reqs.filter((r) => r.cat === cat).forEach((r) => { const s = xShown(r, today); if (s === 'waiting' || s === 'overdue' || s === 'failed') c[s]++; });
  return c;
};
export interface ExecRoutingViewProps {
  routes: XRoutes; st: ExecState; today: string; canAct: boolean; tab: ExecTab;
  A: { onTab(v: ExecTab): void; onEdit(cat: ProductCat): void; onTest(cat: ProductCat): void; onSim(): void; onFail(on: boolean): void; onPreview(id: string): void };
}
const days = (t: (k: string) => string, n: number): string => (n === 1 ? t('xr.rt.wd1') : fill(t('xr.rt.wdn'), { n }));
export function ExecRoutingView({ routes, st, today, canAct, tab, A }: ExecRoutingViewProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const last = (cat: ProductCat): string | null => st.mail.filter((m) => m.cat === cat && m.ok && m.kind === 'request').map((m) => m.at).sort().slice(-1)[0] ?? null;
  const rows = EXEC_CATS.map((c) => {
    const r = routes[c], n = execCounts(st, c, today), l = last(c);
    return (
      <tr key={c} data-xr-route={c}>
        <td className="fl"><span className="fw6">{t('pd.cat.' + c)}</span></td>
        <td>{r.team}</td>
        <td>{r.email.trim() ? <span className="rw" style={{ gap: '4px', alignItems: 'center' }}>{r.email.trim()}<CopyButton value={r.email.trim()} label={t('cp.email')} /></span> : <span className="mut">{t('xr.rt.noaddr')}</span>}</td>
        <td className="num">{days(t, r.within)}</td>
        <td>{l ? dfmt(l, lang) : '—'}</td>
        <td className="num">{n.waiting}</td><td className="num">{n.overdue}</td><td className="num">{n.failed}</td>
        {canAct ? <td className="fr"><span className="rw" style={{ flexWrap: 'nowrap' }}>
          <Button label={t('xr.rt.edit')} type="transparent" size="sm" testid={'xr-edit-' + c} onClick={() => A.onEdit(c)} />
          <Button label={t('xr.rt.test')} type="transparent" intent="neutral" size="sm" icon="forward_to_inbox" testid={'xr-test-' + c} onClick={() => A.onTest(c)} /></span></td> : null}
      </tr>);
  });
  const head = <><th className="fl">{t('xr.rt.th.cat')}</th><th>{t('xr.rt.th.team')}</th><th>{t('xr.rt.th.email')}</th><th className="num">{t('xr.rt.th.within')}</th><th>{t('xr.rt.th.last')}</th><th className="num">{t('xr.rt.th.wait')}</th><th className="num">{t('xr.rt.th.over')}</th><th className="num">{t('xr.rt.th.fail')}</th>{canAct ? <th className="fr"><span className="sr-only">{t('tbl.action')}</span></th> : null}</>;
  const mail = st.mail.slice().reverse().map((m) => (
    <tr key={m.id} data-xr-mail={m.id}>
      <td className="fl">{dfmt(m.at, lang)}</td>
      <td>{t(m.kind === 'test' ? 'xr.em.test' : 'xr.em.request')}</td>
      <td>{t('pd.cat.' + m.cat)}</td>
      <td>{m.to || <span className="mut">—</span>}</td>
      <td style={{ whiteSpace: 'normal', minWidth: '240px' }}>{m.subject}{m.req ? <div className="mut">{m.req}</div> : null}</td>
      <td><Badge label={t(m.ok ? 'xs.out.sent' : 'xs.out.failed')} {...badgeProps('outbound', m.ok ? 'sent' : 'failed')} /></td>
      <td className="fr"><Button label={t('xr.em.prev')} type="transparent" intent="neutral" size="sm" onClick={() => A.onPreview(m.id)} /></td>
    </tr>));
  const mhead = <><th className="fl">{t('xr.em.th.time')}</th><th>{t('xr.em.th.type')}</th><th>{t('xr.rt.th.cat')}</th><th>{t('xr.em.th.to')}</th><th>{t('xr.em.th.sub')}</th><th>{t('xr.em.th.st')}</th><th className="fr"><span className="sr-only">{t('tbl.action')}</span></th></>;
  const tabs = <div className="srtabs"><Tabs items={[['routing', t('xr.rt.tab.routing')], ['emails', t('xr.rt.tab.emails'), st.mail.length]]} active={tab} size="md" onChange={(v) => A.onTab(v as ExecTab)} /></div>;
  return (
    <>
      {canAct ? <Card title={t('xr.sim.t')} body={<>
        <Switch id="xr-fail" label={t('xr.sim.fail')} checked={st.mailFail} onChange={(v) => A.onFail(v)} />
        <p className="mut">{t('xr.sim.failD')}</p>
        <div><Button label={t('xr.sim.load')} icon="sync" type="outlined" intent="neutral" testid="xr-sim" onClick={A.onSim} /></div>
        <p className="mut">{t('xr.sim.loadD')}</p></>} /> : null}
      <Card body={<>{tabs}{tab === 'emails'
        ? (mail.length ? <Table minW={960} head={mhead} rows={<>{mail}</>} /> : <EmptyState size="lg" icon="forward_to_inbox" title={t('xr.em.noneT')} desc={t('xr.em.noneD')} />)
        : <Table minW={canAct ? 1120 : 880} head={head} rows={<>{rows}</>} />}</>} />
      <Disclaimers items={[t('xr.rt.note')]} />
    </>);
}

export function RoutePage({ cat, route, onSave, onClose }: { cat: ProductCat; route: XRoute; onSave(r: XRoute): void; onClose(): void }) {
  const { t } = usePrefs(), [team, setTeam] = useState(route.team), [email, setEmail] = useState(route.email), [within, setWithin] = useState(String(route.within)), [touched, setTouched] = useState(false);
  const r: XRoute = { team: team.trim(), email: email.trim(), within: /^\d+$/.test(within.trim()) ? Number(within) : NaN }, e = routeErr(r), bad = (k: string) => (touched && e === k ? t(k) : '');
  const go = () => { setTouched(true); if (!e) onSave(r); };
  const dirty = team !== route.team || email !== route.email || within !== String(route.within);
  const groups = [
        { title: t('fs.g.rtTeam'), err: !!(bad('xr.rt.team') || bad('xr.rt.email')), body: <>
          <Input id="xr-rt-team" req label={t('xr.rt.l.team')} val={team} err={bad('xr.rt.team')} onChange={setTeam} />
          <Input id="xr-rt-email" opt label={t('xr.rt.l.email')} hint={t('xr.rt.emailH')} val={email} err={bad('xr.rt.email')} onChange={setEmail} /></> },
        { title: t('fs.g.rtWithin'), err: !!bad('xr.rt.within'), body: <Input id="xr-rt-within" req label={t('xr.rt.l.within')} val={within} err={bad('xr.rt.within')} onChange={setWithin} inputProps={{ inputMode: 'numeric' }} /> }
  ];
  return (
    <FormShell title={fill(t('xr.rt.ed.t'), { c: t('pd.cat.' + cat) })} sub={t('xr.rt.note')} parents={intParents(t, 'routing')} crumb={t('pd.cat.' + cat)} dirty={dirty} onLeave={onClose} layoutKey="routing" tips={ftTips(t, 'rt', 3)} activity={['xrroute', 'xrtest']} groups={groups}
      footer={() => <><Button label={t('xr.rt.save')} testid="xr-route-save" onClick={go} /></>} />);
}

/** A sent email as the Administrator may see it: the labels and the group, never the values of a request (the values of a test email are made up and shown). */
export function MailDrawer({ m, onClose }: { m: XMail; onClose: () => void }) {
  const { t } = usePrefs(), show = m.kind === 'test', v = (x: string) => (show ? x : '••••••');
  return (
    <Drawer title={m.subject} size="md" id="xrmail" layer="l2" onClose={onClose} footer={<Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} />}>
      <div className="pv box"><div><span className="fw6">{t('xr.em.th.to')}:</span> {m.to || '—'}</div><div className="mut"><DotText>Cc: {m.cc.join(' · ')}</DotText></div></div>
      {!show ? <p className="mut">{t('xr.em.hidden')}</p> : null}
      <div><Table minW={0} head={<><th>{t('xr.em.label')}</th><th>{t('xr.em.value')}</th></>} rows={<>{m.common.map(([a, b]) => <tr key={a}><td>{a}</td><td>{v(b)}</td></tr>)}<tr><td colSpan={2}><span className="mut">{m.group}</span></td></tr>{m.rows.map(([a, b]) => <tr key={a}><td>{a}</td><td>{v(b)}</td></tr>)}</>} /></div>
      <p className="mut">{m.foot}</p>
    </Drawer>);
}

/** The page: routing and emails of the execution requests. The commands go through the app data, the changes to the routing are kept in the browser and written to the activity log (rule XR-06). */
export function ExecRoutingBody({ form }: { form?: IntForm | null }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { role, sess } = useSession(), { toast } = useToast(), log = useLogOptional(), app = useAppDataOptional();
  const [routes, setRoutes] = useState<XRoutes>(loadRoutes), [tab, setTab] = useRememberedValue<ExecTab>('exec-tab', 'routing'), [prev, setPrev] = useState<string | null>(null);
  const edit = form?.kind === 'route' && (EXEC_CATS as readonly string[]).includes(form.param) ? (form.param as ProductCat) : null;   // the route form is a page at #/integration/route/<category> (rule DK-01)
  const st = app?.data.exec ?? emptyExec(), canAct = !!app && roleHas(role, INT_PERM);
  const audit = (a: string, cat: ProductCat, ok: boolean, d: [string, string, string][] | null) => log?.write({ cat: 'cfg', a, o: { t: 'sr', id: '' }, m: { c: cat }, d, ok, who: srActor(loadUsers(), role, sess?.name ?? '') });
  const guard = (): boolean => { if (canAct) return true; log?.denied(INT_PERM); toast(t('perm.action')); return false; };
  const A: ExecRoutingViewProps['A'] = {
    onTab: setTab,
    onEdit: (c) => { if (guard()) window.location.hash = '#/integration/route/' + c; },
    onPreview: setPrev,
    onFail: (on) => { if (guard()) app!.mutate((d) => { d.exec = { ...d.exec, mailFail: on }; }); },
    onTest: (c) => {
      if (!guard()) return;
      let res: { ok: boolean; reason?: string } | null = null;
      app!.mutate((d) => { const dl = xrTest(d.exec, c, routes[c], lang, TODAY); d.exec = dl.st; res = dl; });
      const r = res as { ok: boolean; reason?: string } | null; if (!r) return;
      audit('xrtest', c, r.ok, [[t('xr.rt.l.email'), '', routes[c].email || '—']]);
      toast(r.ok ? fill(t('xr.t.test'), { to: routes[c].email }) : fill(t('xr.t.testFail'), { why: t('xr.why.' + (r.reason ?? 'gateway')) }), r.ok ? undefined : 'danger');
    },
    onSim: () => {
      if (!guard()) return;
      let sum = { n: 0, ids: [] as string[] };
      app!.mutate((d) => { const s = simFeed(d.exec, TODAY), m = matchRequests(s.st, TODAY); d.exec = m.st; xrSettle(d, m.confirmed, TODAY); sum = { n: s.added, ids: m.confirmed }; });
      sum.ids.forEach((id) => { const q = app!.data.exec.reqs.find((x) => x.id === id); if (q) log?.write({ cat: 'sys', a: 'xrconfirmed', o: { t: 'opp', id: q.oppId }, m: { id, ref: q.confirmRef ?? '' } }); });
      toast(fill(t('xr.t.sim'), { n: sum.n, c: sum.ids.length }));
    },
  };
  const save = (r: XRoute) => {
    const c = edit!, old = routes[c], next = { ...routes, [c]: r };
    if (!saveRoutes(next)) { toast(t('di.t.save'), 'danger'); return; }
    setRoutes(next); goBack(intHref('routing'));
    const d: [string, string, string][] = [];
    if (old.team !== r.team) d.push([t('xr.rt.l.team'), old.team, r.team]);
    if (old.email !== r.email) d.push([t('xr.rt.l.email'), old.email || '—', r.email || '—']);
    if (old.within !== r.within) d.push([t('xr.rt.l.within'), String(old.within), String(r.within)]);
    audit('xrroute', c, true, d.length ? d : null); toast(fill(t('xr.t.saved'), { c: t('pd.cat.' + c) }));
  };
  const mail = prev ? st.mail.find((m) => m.id === prev) : undefined;
  if (form?.kind === 'route') return edit ? <RoutePage cat={edit} route={routes[edit]} onSave={save} onClose={() => goBack(intHref('routing'))} /> : <LeaveForm page="routing" />;
  return (
    <>
      <ExecRoutingView routes={routes} st={st} today={TODAY} canAct={canAct} tab={tab} A={A} />
      {mail ? <MailDrawer m={mail} onClose={() => setPrev(null)} /> : null}
    </>);
}

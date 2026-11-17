// Data & Integration, external signals (rules XS-01 to XS-15, owner decision 2026-10-28, P5): reads the state, runs the commands of an Administrator (Receive demo events, Process now, mapping, Pause, source priority,
// freshness, Retry), stores the result first, writes the audit log and tells the user. Other roles see the same sections without the controls.
import { useEffect, useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { Button } from '../../design-system/components/Button';
import { Select } from '../../design-system/components/Controls';
import { Input } from '../../design-system/components/Field';
import { TODAY } from '../../domain/data/dates.ts';
import { XS_PERM, XS_SEVS, XS_STALE_MAX, XS_STALE_MIN, XS_TYPES, xsMap, xsMapErr, xsPast, xsPause, xsQueue, xsReceiveDemo, xsRetry, xsSetPrio, xsSetStale, type ExtEvent, type ExtMapping, type XsCmd, type XsMapErr } from '../../domain/integration/external.ts';
import { setXs, xsRecovered } from '../../domain/integration/externalStore.ts';
import { INT_SOURCES, intRows } from '../../domain/integration/status.ts';
import { loadUsers } from '../../domain/admin/usersState.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { srActor } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useLogOptional } from '../log/LogProvider';
import { useRulesOptional } from '../rules/RulesProvider';
import { Fld } from '../shared/Fld';
import { ExternalView } from './ExternalView';
import { useExternal } from './useExternal';
import { useIntegration } from './useIntegration';
import { goBack } from '../../app/routing/navHistory';
import type { IntForm } from '../../domain/integration/pages.ts';
import { FormShell, ftTips } from '../shared/FormShell';
import { intHref, intParents, LeaveForm } from './intForms';

interface MapDraft { source: string; code: string; sigType: string; oppType: string; sev: string; active: boolean; expect: number; edit: boolean }
/** What a queue row suggests when the Administrator maps it: the type that fits the words of the code (the Administrator can change it). */
const suggest = (code: string): string => (/MATUR/.test(code) ? 'maturity' : /AUM|DROP|CHURN|ATTRIT/.test(code) ? 'retention' : /IDLE|CASH/.test(code) ? 'investment' : /CAMPAIGN|RESP/.test(code) ? 'inactivity' : 'campaign');
const SEED_DRAFT: MapDraft = { source: INT_SOURCES[0], code: '', sigType: 'campaign', oppType: 'campaign', sev: 'medium', active: true, expect: 0, edit: false };

function MapPage({ d0, onSave, onClose }: { d0: MapDraft; onSave(d: MapDraft): XsMapErr | ''; onClose(): void }) {
  const { t } = usePrefs(), [d, setD] = useState(d0), [err, setErr] = useState<XsMapErr | ''>(''), [seen, setSeen] = useState(false);
  const up = (p: Partial<MapDraft>) => { setD((x) => ({ ...x, ...p })); setErr(''); };
  const local = xsMapErr(d), e = (k: XsMapErr) => ((seen && local === k) || err === k ? t('xs.err.' + k) : '');
  const go = () => { setSeen(true); if (local) return; const r = onSave(d); if (r) setErr(r); };
  const typeOpts = XS_TYPES.map((x) => [x, t('type.' + x)] as [string, string]);
  const dirty = JSON.stringify({ ...d, edit: 0 }) !== JSON.stringify({ ...d0, edit: 0 });
  const groups = [
        { title: t('fs.g.mapSrc'), err: !!(e('source') || e('code')), body: <>
      <Fld label={t('xs.md.src')} req err={e('source')}><Select opts={INT_SOURCES.map((s) => [s, s] as [string, string])} val={d.source} size="md" aria={t('xs.md.src')} dis={d.edit} onChange={(v) => up({ source: v })} /></Fld>
      <Input id="xs-code" label={t('xs.md.code')} req val={d.code} err={e('code')} hint={t('xs.md.codeH')} inputProps={{ disabled: d.edit }} onChange={(v) => up({ code: v.toUpperCase() })} /></> },
        { title: t('fs.g.mapSig'), err: !!(e('sigType') || e('oppType') || e('sev')), body: <>
      <Fld label={t('xs.md.sig')} req err={e('sigType')}><Select opts={typeOpts} val={d.sigType} size="md" aria={t('xs.md.sig')} onChange={(v) => up({ sigType: v })} /></Fld>
      <Fld label={t('xs.md.opp')} req err={e('oppType')}><Select opts={typeOpts} val={d.oppType} size="md" aria={t('xs.md.opp')} onChange={(v) => up({ oppType: v })} /></Fld>
      <Fld label={t('xs.md.sev')} req err={e('sev')}><Select opts={XS_SEVS.map((s) => [s, t('pri.' + s)] as [string, string])} val={d.sev} size="md" aria={t('xs.md.sev')} onChange={(v) => up({ sev: v })} /></Fld>
      <Fld label={t('xs.md.st')} req={false}><Select opts={[['1', t('xs.map.on')], ['0', t('xs.map.off')]]} val={d.active ? '1' : '0'} size="md" aria={t('xs.md.st')} onChange={(v) => up({ active: v === '1' })} /></Fld></> }
  ];
  return (
    <FormShell title={d.edit ? fill(t('xs.md.te'), { k: d.source + ' · ' + d.code }) : t('xs.md.t')} sub={t('xs.md.d')} parents={intParents(t, 'signals')} crumb={d.edit ? d.source + ' · ' + d.code : t('xs.md.t')} dirty={dirty} onLeave={onClose} layoutKey="signalmap" tips={ftTips(t, 'xm', 3)} activity={d.edit ? ['xsmap', 'xspause', 'xsprio', 'xsrecv', 'xsretry'] : undefined} groups={groups}
      footer={(leave) => <><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={leave} /><Button label={t('xs.md.save')} testid="xs-map-save" onClick={go} /></>} />);
}
function StalePage({ cur, onSave, onClose }: { cur: number; onSave(v: string): string; onClose(): void }) {
  const { t } = usePrefs(), [raw, setRaw] = useState(String(cur)), [err, setErr] = useState('');
  const go = () => { const e = onSave(raw); if (e) setErr(e); else onClose(); };
  return (
    <FormShell title={t('xs.f.t')} sub={t('xs.f.d')} parents={intParents(t, 'signals')} crumb={t('xs.f.t')} dirty={raw.trim() !== String(cur)} onLeave={onClose} cardTitle={t('fs.c.stale')} tips={ftTips(t, 'st', 2)} activity={['xsstale']}
      footer={(leave) => <><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={leave} /><Button label={t('xs.f.save')} testid="xs-stale-save" onClick={go} /></>}>
      <Input id="xs-stale-in" label={t('xs.f.l')} req val={raw} err={err ? t(err) : ''} hint={fill(t('xs.f.h'), { a: XS_STALE_MIN, b: XS_STALE_MAX })} onChange={(v) => { setRaw(v); setErr(''); }} inputProps={{ inputMode: 'numeric' }} />
    </FormShell>);
}

export function ExternalBody({ part, form }: { part: 'signals' | 'outbox'; form?: IntForm | null }) {
  const { t } = usePrefs(), { role, sess } = useSession(), { toast } = useToast(), log = useLogOptional(), sc = useScenarioOptional(), R = useRulesOptional();
  const xs = useExternal(), INT = useIntegration();   // the mapping and the freshness forms are pages at #/integration/mapping/<source>::<code> (or `new`) and #/integration/stale (rule DK-01)
  const fx = (k: string) => !!sc?.isOn('integration', k);
  const show = roleHas(role, XS_PERM), canAct = show && !fx('xsnoperm');   // the scenario withdraws the permission while the page is open: the controls stay, the commands are refused
  useEffect(() => { if (xsRecovered()) { setXs(xs); toast(t('xs.t.recovered'), 'warning'); } }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const runs = R?.run.state.runs ?? [];
  const past = useMemo(() => xsPast(xs.events, runs), [xs.events, runs]);
  const done = useMemo(() => new Set(past.done), [past]);
  const down = useMemo(() => new Set(intRows(INT, TODAY).filter((r) => r.conn !== 'connected').map((r) => r.name)), [INT]);
  const queue = useMemo(() => xsQueue(xs.events, xs.maps, past.done, down), [xs.events, xs.maps, past, down]);
  const waitIds = new Set(queue.map((q) => q.ev.id)), ready = xs.events.filter((e) => !done.has(e.id) && !waitIds.has(e.id)).length;
  const canProcess = canAct && !!R && R.run.last?.date === R.run.today && ready > 0;
  const actor = () => srActor(loadUsers(), role, sess?.name ?? '');
  const audit = (a: string, m: Record<string, string>, d: [string, string, string][] | null) => log?.write({ cat: 'cfg', a, o: { t: 'sr', id: '' }, m, d, ok: true, who: actor() });
  /** Stores what a command gives (the browser first: a save that fails changes nothing). True when the state changed. */
  const apply = (c: XsCmd): boolean => {
    if (c.kind === 'denied') { log?.denied(XS_PERM); toast(t('perm.action')); return false; }
    if (!c.ok) return false;
    if (!setXs(c.state)) { toast(t('xs.t.save'), 'danger'); return false; }
    return true;
  };
  const A = {
    onDemo: () => {
      const c = xsReceiveDemo(xs, TODAY, canAct);
      if (c.kind === 'nothing') { toast(t('xs.t.demoNone')); return; }
      if (apply(c)) { audit('xsrecv', { n: String(c.n ?? 0) }, null); toast(fill(t('xs.t.demo'), { n: c.n ?? 0 })); }
    },
    onProcess: () => { if (!canAct) { log?.denied(XS_PERM); toast(t('perm.action')); return; } R?.run.exec('external'); },
    onAdd: () => { if (!canAct) { log?.denied(XS_PERM); toast(t('perm.action')); return; } window.location.hash = '#/integration/mapping/new'; },
    onEdit: (m: ExtMapping) => { if (!canAct) { log?.denied(XS_PERM); toast(t('perm.action')); return; } window.location.hash = '#/integration/mapping/' + encodeURIComponent(m.source + '::' + m.code); },
    onMapQueue: (ev: ExtEvent) => { if (!canAct) { log?.denied(XS_PERM); toast(t('perm.action')); return; } window.location.hash = '#/integration/mapping/' + encodeURIComponent(ev.source + '::' + ev.code); },
    onPause: (m: ExtMapping) => {
      const c = xsPause(xs, m.key, !m.active, canAct);
      if (apply(c)) { audit('xspause', { k: m.source + ' · ' + m.code }, [[t('xs.map.st'), t(m.active ? 'xs.map.on' : 'xs.map.off'), t(m.active ? 'xs.map.off' : 'xs.map.on')]]); toast(fill(t(m.active ? 'xs.t.paused' : 'xs.t.resumed'), { k: m.source + ' · ' + m.code }), m.active ? 'warning' : undefined); }
    },
    onPrio: (i: number, dir: -1 | 1) => {
      const o = xs.prio.slice(), j = i + dir; if (j < 0 || j >= o.length) return;
      [o[i], o[j]] = [o[j] as typeof o[number], o[i] as typeof o[number]];
      const name = (x: string) => t(x === 'rule' ? 'xs.p.rule' : 'xs.p.ext'), c = xsSetPrio(xs, o, canAct);
      if (apply(c)) { audit('xsprio', {}, [[t('xs.p.ord'), xs.prio.map(name).join(' > '), o.map(name).join(' > ')]]); toast(fill(t('xs.t.prio'), { a: name(o[0] as string) })); }
    },
    onStale: () => { if (!canAct) { log?.denied(XS_PERM); toast(t('perm.action')); return; } window.location.hash = '#/integration/stale'; },
    onRetry: (id: string) => {
      const c = xsRetry(xs, id, canAct, fx('xsoutfail'));
      if (c.kind === 'conflict') { setXs(c.state); toast(fill(t('xs.t.retryfail'), { m: id }), 'danger'); return; }   // it failed again: the attempt is counted, nothing else changes
      if (apply(c)) { audit('xsretry', { m: id }, null); toast(fill(t('xs.t.retry'), { m: id })); }
    },
  };
  const leave = () => goBack(intHref('signals'));
  /** The draft of a mapping form: the mapping when it exists, else what a queue row suggests (the person can change it). */
  const draftOf = (p: string): MapDraft | null => {
    if (p === 'new') return { ...SEED_DRAFT };
    const k = p.indexOf('::'); if (k < 0) return null;
    const source = p.slice(0, k), code = p.slice(k + 2), cur = xs.maps.find((z) => z.source === source && z.code === code), ty = suggest(code);
    if (!(INT_SOURCES as readonly string[]).includes(source) || !code) return null;
    return { source, code, sigType: cur?.sigType ?? ty, oppType: cur?.oppType ?? ty, sev: cur?.sev ?? 'medium', active: cur ? cur.active : true, expect: cur?.ver ?? 0, edit: !!cur };
  };
  const saveMap = (d: MapDraft): XsMapErr | '' => {
    const c = xsMap(xs, { source: d.source, code: d.code.trim(), sigType: fx('xsinvalid') ? 'bogus' : d.sigType, oppType: d.oppType, sev: d.sev, active: d.active, expect: d.expect }, canAct, fx('xsconflict'));
    if (c.kind === 'invalid') return c.err as XsMapErr;
    if (c.kind === 'conflict') { toast(t('xs.t.mapconf'), 'warning'); leave(); return ''; }
    if (c.kind === 'denied') { apply(c); leave(); return ''; }
    const old = xs.maps.find((z) => z.source === d.source && z.code === d.code.trim());
    if (c.kind === 'ok' && apply(c)) {
      audit('xsmap', { k: d.source + ' · ' + d.code.trim() }, old ? [[t('xs.md.sig'), t('type.' + old.sigType), t('type.' + d.sigType)], [t('xs.md.opp'), t('type.' + old.oppType), t('type.' + d.oppType)], [t('xs.md.sev'), t('pri.' + old.sev), t('pri.' + d.sev)], [t('xs.md.st'), t(old.active ? 'xs.map.on' : 'xs.map.off'), t(d.active ? 'xs.map.on' : 'xs.map.off')]] : [[t('xs.md.t'), '—', d.source + ' · ' + d.code.trim()]]);
      toast(fill(t('xs.t.mapok'), { k: d.source + ' · ' + d.code.trim() }));
    }
    leave(); return '';
  };
  const saveStale = (raw: string): string => {
    const c = xsSetStale(xs, raw, canAct);
    if (c.kind === 'invalid') return 'xs.f.err';
    if (apply(c)) { audit('xsstale', {}, [[t('xs.p.stale'), String(xs.stale), raw.trim()]]); toast(fill(t('xs.t.stale'), { n: raw.trim() })); }
    return '';
  };
  if (form?.kind === 'mapping') { const d0 = draftOf(form.param); return d0 ? <MapPage key={form.param} d0={d0} onSave={saveMap} onClose={leave} /> : <LeaveForm page="signals" />; }
  if (form?.kind === 'stale') return <StalePage cur={xs.stale} onSave={saveStale} onClose={leave} />;
  return <ExternalView part={part} st={xs} queue={queue} done={done} canAct={show} canProcess={canProcess} A={A} />;
}

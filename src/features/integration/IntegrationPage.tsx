// The Data & Integration route (rules DI-06 to DI-09): reads the state of the five sources, runs the commands of an Administrator (Load now, Simulate failure, Restore, freshness threshold),
// stores the result, writes the audit log and tells the user. Other roles see the same page without the controls.
import { useEffect, useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { Button } from '../../design-system/components/Button';
import { Input } from '../../design-system/components/Field';
import { TODAY } from '../../domain/data/dates.ts';
import { intMapping } from '../../domain/integration/mapping.ts';
import { ftPackOn } from '../../domain/features/index.ts';
import { srPackRules } from '../../domain/rules';
import { useRulesOptional } from '../rules/RulesProvider';
import { EntityPackCard } from './EntityPackCard';
import { Card } from '../../design-system/components/Card';
import { DetailLayout } from '../../design-system/components/DetailLayout';
import { DepokPackCard } from './DepokPackCard';
import { DEPOK_RMS, getDepokPack, setDepokPack, syncDepokIdentities } from '../../domain/areas/depok.ts';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { INT_PERM, INT_THR_MAX, INT_THR_MIN, intFail, intLoad, intOptDefault, intOptRows, intRestore, intRows, intSetThr, type IntCmd } from '../../domain/integration/status.ts';
import { intRecovered, setInt } from '../../domain/integration/store.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { loadUsers } from '../../domain/admin/usersState.ts';
import { srActor } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useLogOptional } from '../log/LogProvider';
import type { IntForm, IntPage } from '../../domain/integration/pages.ts';
import { goBack } from '../../app/routing/navHistory';
import { FormShell, ftTips } from '../shared/FormShell';
import { intHref, intParents, LeaveForm } from './intForms';
import { ExternalBody } from './ExternalBody';
import { ExecRoutingBody } from './ExecRouting';
import { IntegrationView } from './IntegrationView';
import { clearRiskMap, loadRiskMap, saveRiskMap, setLevel, type RiskMapRow } from '../../domain/risk/mapping.ts';
import { riskKeyOf } from '../../domain/risk/scale.ts';
import { useIntegration } from './useIntegration';

function ThrPage({ name, cur, onSave, onClose }: { name: string; cur: number; onSave(v: string): string; onClose(): void }) {
  const { t } = usePrefs(), [raw, setRaw] = useState(String(cur)), [err, setErr] = useState('');
  const go = () => { const e = onSave(raw); if (e) setErr(e); else onClose(); };
  return (
    <FormShell title={fill(t('di.thr.t'), { s: name })} sub={t('di.thr.d')} parents={intParents(t, 'sources')} crumb={name} dirty={raw.trim() !== String(cur)} onLeave={onClose} cardTitle={t('fs.c.thr')} tips={ftTips(t, 'th', 2)} activity={['srintthr']}
      footer={() => <><Button label={t('di.thr.save')} testid="di-thr-save" onClick={go} /></>}>
      <Input id="di-thr" label={t('di.thr.l')} req val={raw} err={err ? t(err) : ''} hint={fill(t('di.thr.h'), { a: INT_THR_MIN, b: INT_THR_MAX })} onChange={(v) => { setRaw(v); setErr(''); }} inputProps={{ inputMode: 'numeric' }} />
    </FormShell>);
}

export function IntegrationBody({ sub, form }: { sub: IntPage; form?: IntForm | null }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { role, sess } = useSession(), { toast } = useToast(), log = useLogOptional(), sc = useScenarioOptional();
  const st = useIntegration(), R = useRulesOptional(), thr = form?.kind === 'threshold' ? form.param : null;   // the threshold form is a page at #/integration/threshold/<source> (rule DK-01)
  const fx = (k: string) => !!sc?.isOn('integration', k);
  const show = roleHas(role, INT_PERM), canAct = show && !fx('intnoperm');   // the scenario withdraws the permission while the page is open: the controls stay, the commands are refused
  useEffect(() => { if (intRecovered()) { setInt(st); toast(t('di.t.recovered'), 'warning'); } }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const packOn = ftPackOn(), src = (n: string) => st.src[n] ?? intOptDefault(), dn = (n: string) => (n === 'Insurance System' ? t('di.src.ins') : n);   // rule UI-09: the sixth row (the insurance system) only while the entity pack is active
  const rows = useMemo(() => [...intRows(st, TODAY), ...(packOn ? intOptRows(st, TODAY) : [])], [st, packOn]);
  const map = useMemo(() => intMapping(st, TODAY, fx('intnomap') ? new Set(['kyc_valid_until']) : new Set()), [st, sc?.active]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [riskMap, setRiskMap] = useState<RiskMapRow[]>(loadRiskMap);
  const app = useAppDataOptional(), depokOn = getDepokPack();
  const actor = () => srActor(loadUsers(), role, sess?.name ?? '');
  const audit = (a: string, name: string, ok: boolean, d: [string, string, string][] | null) => log?.write({ cat: 'cfg', a, o: { t: 'sr', id: '' }, m: { s: name }, d, ok, who: actor() });
  /** Runs a command, stores what it gives, and tells the user. Returns the message key of an error to show in a form, or ''. */
  const apply = (name: string, cmd: IntCmd, kind: string, d: [string, string, string][]): string => {
    if (cmd.kind === 'denied') { log?.denied(INT_PERM); toast(t('perm.action')); return ''; }
    if (cmd.kind === 'invalid') return 'di.thr.err';
    if (cmd.kind === 'down') { toast(fill(t('di.t.down'), { s: dn(name) }), 'warning'); return ''; }
    if (cmd.kind === 'nothing' || cmd.kind === 'unknown') return '';
    if (!setInt(cmd.state)) { toast(t('di.t.save'), 'danger'); return ''; }   // the browser first: a save that fails changes nothing
    audit('srint' + kind, name, true, d);
    return '';
  };
  const A = {
    onLoad: (name: string) => {
      const c = intLoad(st, name, TODAY, canAct, fx('intpartial'));
      if (c.kind === 'partial') { setInt(c.state); audit('srintload', name, false, null); toast(fill(t('di.t.partial'), { s: dn(name) }), 'danger'); return; }
      apply(name, c, 'load', [[t('di.last'), src(name).last ?? '—', TODAY]]); if (c.ok) toast(fill(t('di.t.load'), { s: dn(name), d: dfmt(TODAY, lang) }));
    },
    onFail: (name: string) => { const c = intFail(st, name, canAct); apply(name, c, 'fail', [[t('di.conn'), t('di.c.' + src(name).conn), t('di.c.disconnected')]]); if (c.ok) toast(fill(t('di.t.fail'), { s: dn(name) }), 'warning'); },
    onRestore: (name: string) => { const c = intRestore(st, name, canAct); apply(name, c, 'restore', [[t('di.conn'), t('di.c.disconnected'), t('di.c.connected')]]); if (c.ok) toast(fill(t('di.t.restore'), { s: dn(name) })); },
    onThr: (name: string) => { if (!canAct) { log?.denied(INT_PERM); toast(t('perm.action')); return; } window.location.hash = '#/integration/threshold/' + encodeURIComponent(name); },
  };
  const saveThr = (raw: string): string => {
    const name = thr as string, c = intSetThr(st, name, raw, canAct), old = src(name).thr;
    const e = apply(name, c, 'thr', [[t('di.thr'), String(old), raw.trim()]]); if (c.ok) toast(fill(t('di.t.thr'), { s: dn(name), n: raw.trim() })); return e;
  };
  if (form?.kind === 'threshold') return rows.some((r) => r.name === thr) ? <ThrPage name={dn(thr as string)} cur={src(thr as string).thr} onSave={saveThr} onClose={() => goBack(intHref('sources'))} /> : <LeaveForm page="sources" />;
  return (
    <>
      {sub === 'sources' ? <IntegrationView rows={rows} map={map} canAct={show} A={A} risk={{
        rows: riskMap, canAct: canAct,
        onChange: (code, level) => {   // rule RK-02: the level of a code of the source; kept in the browser and written to the activity log
          const old = riskMap.find((r) => r.code === code); if (!old || old.level === level) return;
          const next = setLevel(riskMap, code, level);
          if (!saveRiskMap(next)) { toast(t('di.t.save'), 'danger'); return; }
          setRiskMap(next); audit('srriskmap', code, true, [[t('di.rk.level'), t('risk.' + riskKeyOf(old.level)), t('risk.' + riskKeyOf(level))]]); toast(fill(t('di.rk.saved'), { c: code }));
        },
        onReset: () => { if (!clearRiskMap()) { toast(t('di.t.save'), 'danger'); return; } setRiskMap(loadRiskMap()); audit('srriskmap', '*', true, null); toast(t('di.rk.resetDone')); },
      }} /> : null}
      {sub === 'entities' && roleHas(role, 'adm.signals') ? (
      <DetailLayout side="right" sideLast panel={
        <div className="odside">   {/* rule DK-34: the notes of the cards, helper text (CD-31 exception) */}
          {R ? <Card title={t('ent.about')} body={<p className="mut">{t('ent.d')}</p>} /> : null}
          <Card title={t('dpk.about')} body={<p className="mut">{t('dpk.d')}</p>} />
        </div>}>
          {R ? <EntityPackCard on={packOn} n={srPackRules(R.rules).length} A={{ onSwitch: R.entSet, onLoad: R.packLoad, onDelete: R.packDelete }} /> : null}   {/* rule RP-09: the Administrator only */}
        <DepokPackCard on={depokOn} n={{ cus: app?.data.seed.CUS.filter((c) => DEPOK_RMS.includes(c.rm)).length ?? 0, opps: app?.data.seed.OPPS.filter((o) => DEPOK_RMS.includes(o.rm)).length ?? 0 }} A={{ onSwitch: (want) => {   // rules AR-07, AR-08: the Administrator only; the records of Depok are made or taken away with the organisation
          if (!roleHas(role, 'adm.signals')) { log?.denied('adm.signals'); toast(t('perm.action')); return; }
          if (!setDepokPack(want)) { toast(t('di.t.save'), 'danger'); return; }
          syncDepokIdentities(want); app?.reset(); audit('srdepokpack', 'Depok', true, [[t('dpk.t'), want ? 'off' : 'on', want ? 'on' : 'off']]); toast(t(want ? 'dpk.t.on' : 'dpk.t.off'));
        } }} />
      </DetailLayout>) : null}
      {sub === 'signals' ? <ExternalBody part={sub} form={form} /> : null}
      {sub === 'routing' ? <ExecRoutingBody form={form} /> : null}
    </>);
}

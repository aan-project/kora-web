// Rules area, configuration routes: scoring, detection, logpolicy, integration (prototype rlCards + rxwSave / rxwreset). The product catalogue is its own feature since 2.39 (`features/products`, rules PD-01 to PD-10).
// Saved weights and catalogue changes go to localStorage (`rxw`, `pcat`) and to the shared app data, so the recommendation engine uses them at once.
import { useCallback, useEffect, useState } from 'react';
import { useAppData } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { Alert } from '../../design-system/components/Alert';
import { INT_PAGES, intFormOf, isIntPage } from '../../domain/integration/pages.ts';
import { can } from '../../domain/roles/access.ts';
import { RXW_DEF, rxwOk } from '../../domain/rx/weights.ts';
import { saveWeights, weightsDiff, weightsOf } from '../../domain/rx/config.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useLogOptional } from '../log/LogProvider';
import { QuietView } from './QuietView';
import { IntegrationBody } from '../integration/IntegrationPage';
import { DetectionView, LogPolicyView, RulesCfgHead, ScoringView, type RulesCfgRoute, type WeightsDraft } from './RulesCfgView';

/** `sub`: the page of Data & Integration (rule DI-10); a missing or unknown one opens the first page. */
export function RulesCfgPage({ route, sub }: { route: RulesCfgRoute; sub?: string }) {
  const { t } = usePrefs(), { role } = useSession(), { toast } = useToast(), log = useLogOptional(), sc = useScenarioOptional(), { data, mutate } = useAppData();
  const actdeny = !!sc?.isOn(route, 'actdeny'), canAct = can(role, 'adm.rules', { actdeny });
  const [draft, setDraft] = useState<WeightsDraft>(() => ({ v: { ...data.weights }, touched: false }));
  const guard = useCallback(() => { if (!can(role, 'adm.rules', { actdeny })) { log?.denied('adm.rules'); toast(t('perm.action')); return false; } return true; }, [role, actdeny, log, toast, t]);

  const onField = (k: string, v: string) => setDraft((d) => ({ v: { ...d.v, [k]: v }, touched: true }));
  const onReset = () => { if (!guard()) return; setDraft({ v: { ...RXW_DEF }, touched: true }); };
  const onDiscard = () => setDraft({ v: { ...data.weights }, touched: false });   // rule DK-35
  const onSave = () => {
    if (!guard()) return;
    const v = weightsOf(draft.v);
    if (!rxwOk(v)) { setDraft((d) => ({ ...d, touched: true })); return; }
    const df = weightsDiff(data.weights, v);
    if (df.length) log?.write({ cat: 'cfg', a: 'weights', o: { t: 'cfg', id: 'rules' }, d: df });
    mutate((d) => { d.weights = v; });
    saveWeights(v); setDraft((d) => ({ ...d, touched: false })); toast(t('rl.w.saved'));
  };
  const form = route === 'integration' ? intFormOf(sub) : null;   // an add / edit form page of Data & Integration (rule DK-01): it has its own head
  const intSub = route === 'integration' ? (form ? form.page : isIntPage(sub) ? sub : null) : null;
  useEffect(() => { if (route === 'integration' && !intSub) window.location.replace('#/integration/' + INT_PAGES[0]); }, [route, intSub]);   // the old address `#/integration` opens the first submenu
  if (route === 'integration' && !intSub) return null;
  return (
    <>
      {form ? null : <RulesCfgHead route={route} role={role} sub={intSub ?? undefined} />}
      {actdeny && !form ? <Alert intent="warning" text={t('perm.denied')} /> : null}
      {route === 'scoring' ? <ScoringView role={role} canAct={canAct} saved={data.weights} draft={draft} onField={onField} onReset={onReset} onDiscard={onDiscard} onSave={onSave} /> : null}
      {route === 'detection' ? <DetectionView opps={data.seed.OPPS} /> : null}
      {route === 'quiet' ? <QuietView /> : null}
      {route === 'logpolicy' ? <LogPolicyView /> : null}
      {intSub ? <IntegrationBody sub={intSub} form={form} /> : null}
    </>);
}
export const ScoringRoute = () => <RulesCfgPage route="scoring" />;
export const DetectionRoute = () => <RulesCfgPage route="detection" />;
export const QuietRoute = () => <RulesCfgPage route="quiet" />;
export const LogPolicyRoute = () => <RulesCfgPage route="logpolicy" />;
export const IntegrationRoute = ({ id }: { id?: string }) => <RulesCfgPage route="integration" sub={id} />;

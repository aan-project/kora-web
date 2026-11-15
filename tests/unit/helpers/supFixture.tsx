// Shared by the Supervisor Home test and the sandbox check: renders the Supervisor Home the way the golden was captured (fixed clock 10:15, Yohanes Setiawan).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider, usePrefs } from '../../../src/app/providers/PrefsProvider';
import { chartBase } from '../../../src/design-system/adapters/chartBase';
import { Card } from '../../../src/design-system/components/Card';
import { createHomeData, type HomeData } from '../../../src/domain/home/data';
import { minutesOf } from '../../../src/domain/home';
import { initialCal } from '../../../src/domain/home/schedule';
import { statusOptions, supSets, teamOf, type SupFlags } from '../../../src/domain/home/supHome';
import { TEAM } from '../../../src/domain/roles/roles';
import { RailCard, RoleHero, StateErr, SupRem } from '../../../src/features/home/HomeParts';
import { SupHome } from '../../../src/features/home/SupHome';

const NOW = minutesOf(new Date(2026, 9, 3, 10, 15)), HOUR = 10, ME = 'Yohanes Setiawan';
export const supFlagsOf = (fx: string[]): SupFlags => Object.fromEntries(fx.map((f) => [f, true]));
export const supData = (rxdec = false): HomeData => {
  const d = createHomeData();
  if (rxdec) { d.rxdec['OPP-0005'] = { reason: 'declined', note: 'Nasabah menolak', fu: '', by: 'Andi Wijaya', at: '2026-10-03' }; d.rxdec['OPP-0002'] = { reason: 'later', note: '', fu: '2026-10-20', by: 'Maya Putri', at: '2026-10-03' }; }
  return d;
};
function RoleData() { const { t } = usePrefs(); return <><RoleHero name={ME} hour={HOUR} roleKey="sup" /><Card title={t('rd.t')} body={<StateErr code="error" size="lg" />} /></>; }
export function renderSup(lang: 'en' | 'id', fx: string[], rxdec = false): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
  const flags = supFlagsOf(fx), data = supData(rxdec), S = data.seed, mem = teamOf(TEAM.members, flags), acts = flags.noact ? [] : S.ACTS.filter((a) => mem.includes(a.rm));
  const X = supSets(TEAM.members, TEAM.id, S.OPPS, S.ACTS, S.OUTS, data.mkt, flags);
  const rail = <RailCard cal={initialCal()} acts={acts} opps={S.OPPS} customers={S.CUS} now={NOW} lang={lang} sup supRem={<SupRem reminders={{ overN: X.over.length, overRms: new Set(X.over.map((a) => a.rm)).size, pend: X.pend, hpNo: X.hpNo.length }} />} />;
  const perms = { roleTake: true, canTake: true, roleAssign: true, canAssign: true, roleReview: true, canReview: true, rxView: true };
  const el = flags.roledata ? <RoleData /> : <SupHome name={ME} hour={HOUR} lang={lang} data={data} flags={flags} perms={perms} role="sup" rail={rail} />;
  return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>);
}
const SER = (o: unknown) => JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === 'function' ? 'fn:' + JSON.stringify([0, 0.4, 1.5, 2.5].map((x) => { try { return (v as (n: number) => unknown)(x); } catch { return 'E'; } })) : v)));
export function statusChart(lang: 'en' | 'id', dark: boolean, cvMap: Record<string, string>) {
  const cv = (n: string) => cvMap[n] ?? '', S = createHomeData().seed;
  return SER(statusOptions(chartBase(dark, cv), cv, TEAM.members, S.OPPS, lang));
}

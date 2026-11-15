// Shared by the RM Home test and the sandbox check: renders the RM Home the way the golden was captured (fixed clock 10:15, Andi Wijaya).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Card } from '../../../src/design-system/components/Card';
import { createSeed } from '../../../src/domain/data';
import { minutesOf, reminders } from '../../../src/domain/home';
import { initialCal } from '../../../src/domain/home/schedule';
import type { RmHomeFlags } from '../../../src/domain/home/rmHome';
import { distOptions, trendOptions } from '../../../src/domain/home/rmHome';
import { chartBase } from '../../../src/design-system/adapters/chartBase';
import { RailCard, RoleHero, StateErr } from '../../../src/features/home/HomeParts';
import { RmHome } from '../../../src/features/home/RmHome';
import { myActsOf } from './schedFixture';
import { usePrefs } from '../../../src/app/providers/PrefsProvider';

const S = createSeed(), NOW = minutesOf(new Date(2026, 9, 3, 10, 15)), HOUR = 10;
export const flagsOf = (fx: string[]): RmHomeFlags => Object.fromEntries(fx.map((f) => [f, true]));
function RoleData() { const { t } = usePrefs(); return <><RoleHero name="Andi Wijaya" hour={HOUR} roleKey="rm" /><Card title={t('rd.t')} body={<StateErr code="error" size="lg" />} /></>; }
export function renderRm(lang: 'en' | 'id', fx: string[]): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
  const flags = flagsOf(fx), railActs = flags.noact ? [] : myActsOf('rm');
  const rail = <RailCard cal={initialCal()} acts={railActs} opps={S.OPPS} customers={S.CUS} now={NOW} lang={lang} rem={reminders(railActs, S.OPPS, S.CUS, NOW, lang)} />;
  const el = flags.roledata ? <RoleData /> : <RmHome me="Andi Wijaya" hour={HOUR} lang={lang} opps={S.OPPS} acts={S.ACTS} customers={S.CUS} flags={flags} roleTake canTake rail={rail} />;
  return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>);
}
const SER = (o: unknown) => JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === 'function' ? 'fn:' + JSON.stringify([0, 0.4, 1.5, 2.5].map((x) => { try { return (v as (n: number) => unknown)(x); } catch { return 'E'; } })) : v)));
export function chartOptions(id: 'dist' | 'trend', lang: 'en' | 'id', dark: boolean, cvMap: Record<string, string>) {
  const cv = (n: string) => cvMap[n] ?? '', base = chartBase(dark, cv);
  return SER((id === 'dist' ? distOptions : trendOptions)(base, cv, S.OPPS, lang));
}

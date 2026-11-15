// Shared by the Marketing Home test and the sandbox check: renders the Marketing Home the way the golden was captured (fixed clock 10:15, Ratih Anggraeni).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider, usePrefs } from '../../../src/app/providers/PrefsProvider';
import { chartBase } from '../../../src/design-system/adapters/chartBase';
import { Card } from '../../../src/design-system/components/Card';
import { createHomeData, type HomeData } from '../../../src/domain/home/data';
import { engOptions, segOptions, segPerfOptions } from '../../../src/domain/home/mktHome';
import { distOptions } from '../../../src/domain/home/rmHome';
import { initialCal, type CalState } from '../../../src/domain/home/schedule';
import { RoleHero, StateErr } from '../../../src/features/home/HomeParts';
import { MktHome, MktRail, type MktPerms } from '../../../src/features/home/MktHome';

const HOUR = 10, ME = 'Ratih Anggraeni';
const CAL: Record<string, string> = { 'cal-05': '2026-10-05', 'cal-10': '2026-10-10', 'cal-23': '2026-10-23', 'cal-none': '2026-12-20' };
export const mktPerms: MktPerms = { segCreate: true, canSegCreate: true, briefCreate: true, canBriefCreate: true, briefUpdate: true, canBriefUpdate: true, rxView: true };
export const mktFlagsOf = (fx: string[]) => Object.fromEntries(fx.map((f) => [f, true])) as Record<string, boolean>;
/** Data of a golden case: the oracle mutated its marketing store before capturing; the same change is made here. */
export function mktData(name: string): HomeData {
  const d = createHomeData();
  if (name === 'nobrf') d.mkt.briefs = [];
  if (name === 'noreq') d.mkt.reqs = [];
  if (name === 'nosegs') d.mkt.segs = [];
  if (name === 'cancelled') d.mkt.briefs.forEach((b) => { b.status = 'cancelled'; });
  if (name === 'rxdec') { d.rxdec['OPP-0005'] = { reason: 'declined', note: 'Nasabah menolak', fu: '', by: 'Andi Wijaya', at: '2026-10-03' }; d.rxdec['OPP-0002'] = { reason: 'later', note: '', fu: '2026-10-20', by: 'Maya Putri', at: '2026-10-03' }; }
  return d;
}
const calOf = (name: string): CalState => (CAL[name] ? { ...initialCal(), sel: CAL[name] } : initialCal());
function RoleData() { const { t } = usePrefs(); return <><RoleHero name={ME} hour={HOUR} roleKey="mkt" /><Card title={t('rd.t')} body={<StateErr code="error" size="lg" />} /></>; }
export function renderMkt(name: string, lang: 'en' | 'id', fx: string[]): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
  const flags = mktFlagsOf(fx), data = mktData(name);
  const rail = <MktRail cal={calOf(name)} data={data} lang={lang} perms={mktPerms} />;
  const el = flags.roledata ? <RoleData /> : <MktHome name={ME} hour={HOUR} lang={lang} data={data} flags={flags} perms={mktPerms} rail={rail} />;
  return renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>);
}
const SER = (o: unknown) => JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === 'function' ? 'fn:' + JSON.stringify([0, 0.4, 1.5, 2.5].map((x) => { try { return (v as (n: number) => unknown)(x); } catch { return 'E'; } })) : v)));
export function mktChart(id: string, lang: 'en' | 'id', dark: boolean, cvMap: Record<string, string>) {
  const cv = (n: string) => cvMap[n] ?? '', S = createHomeData().seed, base = chartBase(dark, cv);
  return SER(id === 'h-segperf' ? segPerfOptions(base, cv, S, lang) : id === 'h-eng' ? engOptions(base, cv, S, lang) : id === 'h-seg' ? segOptions(base, cv, S, lang) : distOptions(base, cv, S.OPPS, lang));
}

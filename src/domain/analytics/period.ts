// Analytics period model (prototype PERF_CFG / periodOf / perApply). Pure: the reference day is TODAY.
import { TODAY } from '../time.ts';

export const PERF_CFG = { stablePct: 5, stablePp: 2, minKpis: 3, lead: 2, minN: 3, minDen: 5 } as const;
export const PRESETS = ['last30', 'week', 'month', 'prevmonth', 'quarter', 'all', 'custom'] as const;

export const pAddD = (d: string, n: number): string => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const pAddM = (d: string, n: number): string => { const x = new Date(d + 'T00:00:00Z'); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10); };
export const pSpan = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;

export interface Period { preset: string; from: string; to: string; cfrom: string; cto: string; days: number; cdays: number; inc: boolean; none?: boolean; err: string }

export function periodOf(preset: string, from?: string, to?: string): Period {
  let f = '', tt = '', cf = '', ct = '', inc = false, err = '';
  if (preset === 'all') return { preset, from: '', to: '', cfrom: '', cto: '', days: 0, cdays: 0, inc: false, none: true, err: '' };
  if (preset === 'last30') { tt = TODAY; f = pAddD(TODAY, -29); }
  else if (preset === 'week') { tt = TODAY; f = pAddD(TODAY, -6); }
  else if (preset === 'month') { f = TODAY.slice(0, 8) + '01'; tt = TODAY; inc = true; cf = pAddM(f, -1); ct = pAddD(cf, pSpan(f, tt) - 1); }
  else if (preset === 'prevmonth') { f = pAddM(TODAY.slice(0, 8) + '01', -1); tt = pAddD(TODAY.slice(0, 8) + '01', -1); cf = pAddM(f, -1); ct = pAddD(f, -1); }
  else if (preset === 'quarter') { const m = +TODAY.slice(5, 7), q = Math.floor((m - 1) / 3) * 3 + 1; f = TODAY.slice(0, 5) + String(q).padStart(2, '0') + '-01'; tt = TODAY; inc = true; cf = pAddM(f, -3); ct = pAddD(cf, pSpan(f, tt) - 1); }
  else {
    f = from || ''; tt = to || '';
    if (!f || !tt || isNaN(Date.parse(f)) || isNaN(Date.parse(tt))) err = 'need'; else if (f > tt) err = 'order'; else if (tt > TODAY) err = 'future'; else if (pSpan(f, tt) > 366) err = 'long';
    if (err) return { preset, from: f, to: tt, cfrom: '', cto: '', days: 0, cdays: 0, inc: false, err };
  }
  if (!cf) { const n = pSpan(f, tt); ct = pAddD(f, -1); cf = pAddD(f, -n); }
  return { preset, from: f, to: tt, cfrom: cf, cto: ct, days: pSpan(f, tt), cdays: pSpan(cf, ct), inc, err };
}

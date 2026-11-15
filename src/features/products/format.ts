// Formatting of the values of the product catalogue (read-only numbers from the source). The language decides the separators; the demo values are in rupiah (USD for a dollar product).
import type { Lang } from '../../i18n';
import { localeOf } from '../../lib/dateFormat';
import { dfmt } from '../../lib/dateFormat';
import { fill } from '../../i18n/fill.ts';
import type { ValKind } from '../../domain/products/columns.ts';
import type { ProductInfo } from '../../domain/products/directory.ts';

const nf = (lang: Lang, d: number) => new Intl.NumberFormat(localeOf(lang), { minimumFractionDigits: d, maximumFractionDigits: d });
export const num = (v: number, d: number, lang: Lang): string => nf(lang, d).format(v);
export const moneyCompact = (v: number, lang: Lang, cur = 'Rp'): string => {
  const a = Math.abs(v), id = lang === 'id', u = (n: number, en: string, idl: string) => cur + ' ' + num(v / n, 2, lang) + ' ' + (id ? idl : en);
  return a >= 1e12 ? u(1e12, 'T', 'T') : a >= 1e9 ? u(1e9, 'B', 'M') : a >= 1e6 ? u(1e6, 'M', 'jt') : cur + ' ' + num(v, 0, lang);
};
export const money = (v: number, lang: Lang, cur = 'Rp'): string => cur + ' ' + num(v, 0, lang);

/** One value of a product as text; an empty value is a dash. */
export function fmtVal(p: ProductInfo, k: string, kind: ValKind, lang: Lang, t: (k: string) => string): string {
  const cur = p.currency === 'USD' ? 'USD' : 'Rp';
  const raw = k === 'launch' ? p.launch : k === 'currency' ? p.currency : k === 'ratetxt' ? null : p.m[k];
  if (kind === 'ratetxt') return p.m.rateMonth != null ? num(Number(p.m.rateMonth), 2, lang) + '% ' + t('pd.perMonth') : p.m.rateYear != null ? num(Number(p.m.rateYear), 2, lang) + '% ' + t('pd.perYear') : '—';
  if (raw == null || raw === '') return '—';
  if (kind === 'text') return typeof raw === 'string' && /^[a-z]+$/.test(raw) && (k === 'rating' || k === 'freq' || k === 'cover') ? t('pd.v.' + k + '.' + raw) : String(raw);
  if (kind === 'date') return dfmt(String(raw), lang);
  const n = Number(raw);
  switch (kind) {
    case 'nav': return num(n, 2, lang);
    case 'pct': return num(n, 2, lang) + '%';
    case 'pcts': return (n > 0 ? '+' : '') + num(n, 2, lang) + '%';
    case 'money': return money(n, lang, cur);
    case 'moneyc': return moneyCompact(n, lang, cur);
    case 'int': return num(n, 0, lang);
    case 'num': return num(n, 2, lang);
    case 'yrs': return n + ' ' + t('pd.yrs');
    case 'days': return n ? n + ' ' + t('pd.days') : '—';
    case 'months': return n + ' ' + t('pd.months');
    case 'early': return fill(t('pd.v.early'), { p: num(n, 2, lang), d: String(p.m.earlyDays ?? '') });
    default: return String(raw);
  }
}

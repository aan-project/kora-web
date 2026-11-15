// Demo product catalog of the recommendation engine (prototype PCAT_DEF). Product names, codes, rates and fees are DEMO values, not real bank products.
// risk 1 low … 3 high; amounts in Rp billions; rate % p.a.; fee % selling fee. `'rate' in p` is meaningful (the product has a configurable rate).
import type { Lang } from '../../i18n';

export interface Product {
  code: string; cat: string; pf: string; en: string; in: string; risk?: number; min?: number; max?: number; tenor?: number; liq?: string;
  rate?: number | null; tax?: number; fee?: number; window?: number; rp?: boolean; credit?: boolean; income?: boolean; segs?: string[]; avail: boolean;
}

type Def = Omit<Product, 'avail'>;
export const PCAT_DEF: readonly Def[] = [
  { code: 'TD-01M', cat: 'dep', pf: 'Time Deposit', en: 'Time Deposit, 1 month', in: 'Deposito 1 bulan', risk: 1, min: 0.01, tenor: 30, liq: 'lock', rate: 4.25, tax: 20, rp: false },
  { code: 'TD-03M', cat: 'dep', pf: 'Time Deposit', en: 'Time Deposit, 3 months', in: 'Deposito 3 bulan', risk: 1, min: 0.01, tenor: 91, liq: 'lock', rate: 4.5, tax: 20, rp: false },
  { code: 'RDPU-D01', cat: 'mm', pf: 'Mutual Fund', en: 'Money Market Fund D01', in: 'Reksa Dana Pasar Uang D01', risk: 1, min: 0.0001, liq: 't1', fee: 0, rp: true },
  { code: 'RDPT-D02', cat: 'fif', pf: 'Mutual Fund', en: 'Fixed Income Fund D02', in: 'Reksa Dana Pendapatan Tetap D02', risk: 2, min: 0.0001, liq: 't3', fee: 0.5, rp: true },
  { code: 'RDC-D03', cat: 'bal', pf: 'Mutual Fund', en: 'Balanced Fund D03', in: 'Reksa Dana Campuran D03', risk: 2, min: 0.0001, liq: 't3', fee: 1, rp: true },
  { code: 'RDS-D04', cat: 'eq', pf: 'Equity Fund', en: 'Equity Fund D04', in: 'Reksa Dana Saham D04', risk: 4, min: 0.0001, liq: 't3', fee: 1, rp: true },
  { code: 'SBR-D25', cat: 'bond', pf: 'Fixed Income', en: 'Retail Government Bond, demo series SBR-D25', in: 'SBN Ritel seri demo SBR-D25', risk: 1, min: 0.001, max: 5, tenor: 730, liq: 'early', rate: 6.3, tax: 10, window: 9, rp: true },
  { code: 'INS-D01', cat: 'ins', pf: 'Insurance', en: 'Protection Plan D01', in: 'Asuransi Proteksi D01', risk: 1, rp: false },
  { code: 'CC-D01', cat: 'cc', pf: 'Credit Card', en: 'Platinum Credit Card D01', in: 'Kartu Kredit Platinum D01', credit: true, segs: ['Priority', 'Affluent'] },
  { code: 'PL-D01', cat: 'loan', pf: 'Personal Loan', en: 'Personal Loan D01', in: 'Kredit Tanpa Agunan D01', credit: true, income: true },
];

/** A fresh catalog (every product available). The Rules page milestone persists changes under kora.react.*. */
export const createCatalog = (): Product[] => PCAT_DEF.map((p) => ({ avail: true, ...p, ...(p.segs ? { segs: [...p.segs] } : {}) }));
export const pName = (p: Product | null | undefined, lang: Lang): string => (p ? (lang === 'id' ? p.in : p.en) : '');
export const prodOf = (cat: readonly Product[], code: string): Product | null => cat.find((p) => p.code === code) ?? null;

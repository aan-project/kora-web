// Product catalogue: the columns of the list per category (the value comes from `ProductInfo.m`, formatted by `kind`) and the Key information of the detail (rule PD-04, PD-05). Labels are i18n keys `pd.col.<k>`.
import type { ProductCat } from './taxonomy.ts';

export type ValKind = 'nav' | 'pct' | 'pcts' | 'money' | 'moneyc' | 'int' | 'text' | 'yrs' | 'days' | 'date' | 'num' | 'months' | 'ratetxt' | 'early';
export interface Col { k: string; kind: ValKind }
export const LIST_COLS: Readonly<Record<ProductCat, readonly Col[]>> = {
  mf: [{ k: 'nav', kind: 'nav' }, { k: 'r1m', kind: 'pcts' }, { k: 'r1y', kind: 'pcts' }, { k: 'r3y', kind: 'pcts' }, { k: 'aum', kind: 'moneyc' }, { k: 'minSub', kind: 'money' }],
  bond: [{ k: 'coupon', kind: 'pct' }, { k: 'tenorY', kind: 'yrs' }, { k: 'yieldP', kind: 'pct' }, { k: 'maturity', kind: 'date' }, { k: 'minBuy', kind: 'money' }],
  casa: [{ k: 'rate', kind: 'pct' }, { k: 'minOpen', kind: 'money' }, { k: 'minBal', kind: 'money' }, { k: 'monthlyFee', kind: 'money' }],
  td: [{ k: 'rate', kind: 'pct' }, { k: 'tenorD', kind: 'days' }, { k: 'minOpen', kind: 'money' }, { k: 'tax', kind: 'pct' }],
  fx: [{ k: 'bid', kind: 'int' }, { k: 'spread', kind: 'int' }, { k: 'r1d', kind: 'pcts' }, { k: 'r1m', kind: 'pcts' }, { k: 'minTrade', kind: 'money' }],
  stock: [{ k: 'price', kind: 'int' }, { k: 'r1d', kind: 'pcts' }, { k: 'r1y', kind: 'pcts' }, { k: 'mcap', kind: 'moneyc' }, { k: 'lot', kind: 'int' }],
  gold: [{ k: 'price', kind: 'int' }, { k: 'r1d', kind: 'pcts' }, { k: 'r1y', kind: 'pcts' }, { k: 'aum', kind: 'moneyc' }, { k: 'lot', kind: 'int' }],
  bancas: [{ k: 'premiumFrom', kind: 'money' }, { k: 'benefitMax', kind: 'moneyc' }, { k: 'termY', kind: 'yrs' }, { k: 'waitD', kind: 'days' }],
  credit: [{ k: 'limit', kind: 'moneyc' }, { k: 'feeAnnual', kind: 'money' }, { k: 'ratetxt', kind: 'ratetxt' }, { k: 'minIncome', kind: 'money' }],
};
/** The fixed columns of every list; `a` is the action column. */
export const COMMON_COLS = ['sub', 'issuer', 'risk', 'customers', 'avail'] as const;

export interface KiRow { k: string; kind: ValKind }
export interface KiGroup { g: string; rows: readonly KiRow[] }
/** Key information of the detail: the groups and rows per category (a row with no value is left out). */
export const KEY_INFO: Readonly<Record<ProductCat, readonly KiGroup[]>> = {
  mf: [{ g: 'product', rows: [{ k: 'launch', kind: 'date' }, { k: 'currency', kind: 'text' }, { k: 'custodian', kind: 'text' }, { k: 'benchmark', kind: 'text' }] }, { g: 'size', rows: [{ k: 'aum', kind: 'moneyc' }, { k: 'units', kind: 'int' }] },
    { g: 'transaction', rows: [{ k: 'minSub', kind: 'money' }, { k: 'minRed', kind: 'money' }, { k: 'settle', kind: 'text' }, { k: 'cutoff', kind: 'text' }] },
    { g: 'fees', rows: [{ k: 'feeSub', kind: 'pct' }, { k: 'feeRed', kind: 'pct' }, { k: 'earlyRed', kind: 'early' }, { k: 'feeSwi', kind: 'pct' }, { k: 'feeMgmt', kind: 'pct' }, { k: 'feeCust', kind: 'pct' }] }],
  bond: [{ g: 'product', rows: [{ k: 'launch', kind: 'date' }, { k: 'currency', kind: 'text' }, { k: 'rating', kind: 'text' }, { k: 'freq', kind: 'text' }] }, { g: 'terms', rows: [{ k: 'coupon', kind: 'pct' }, { k: 'yieldP', kind: 'pct' }, { k: 'tenorY', kind: 'yrs' }, { k: 'maturity', kind: 'date' }, { k: 'price', kind: 'num' }] },
    { g: 'transaction', rows: [{ k: 'minBuy', kind: 'money' }, { k: 'maxBuy', kind: 'money' }] }, { g: 'fees', rows: [{ k: 'tax', kind: 'pct' }, { k: 'earlySell', kind: 'early' }] }],
  casa: [{ g: 'product', rows: [{ k: 'launch', kind: 'date' }, { k: 'currency', kind: 'text' }, { k: 'cardIncl', kind: 'text' }] }, { g: 'terms', rows: [{ k: 'rate', kind: 'pct' }, { k: 'minOpen', kind: 'money' }, { k: 'minBal', kind: 'money' }] }, { g: 'fees', rows: [{ k: 'monthlyFee', kind: 'money' }] }],
  td: [{ g: 'product', rows: [{ k: 'launch', kind: 'date' }, { k: 'currency', kind: 'text' }] }, { g: 'terms', rows: [{ k: 'rate', kind: 'pct' }, { k: 'tenorD', kind: 'days' }, { k: 'minOpen', kind: 'money' }, { k: 'penalty', kind: 'text' }] }, { g: 'fees', rows: [{ k: 'tax', kind: 'pct' }] }],
  fx: [{ g: 'product', rows: [{ k: 'launch', kind: 'date' }, { k: 'tenorD', kind: 'days' }] }, { g: 'terms', rows: [{ k: 'bid', kind: 'int' }, { k: 'spread', kind: 'int' }, { k: 'r1d', kind: 'pcts' }, { k: 'r1m', kind: 'pcts' }, { k: 'minTrade', kind: 'money' }] }],
  stock: [{ g: 'product', rows: [{ k: 'launch', kind: 'date' }, { k: 'board', kind: 'text' }, { k: 'currency', kind: 'text' }] }, { g: 'size', rows: [{ k: 'mcap', kind: 'moneyc' }, { k: 'lot', kind: 'int' }] }, { g: 'terms', rows: [{ k: 'price', kind: 'int' }, { k: 'pe', kind: 'num' }, { k: 'div', kind: 'pct' }] }],
  gold: [{ g: 'product', rows: [{ k: 'launch', kind: 'date' }, { k: 'board', kind: 'text' }, { k: 'currency', kind: 'text' }] }, { g: 'size', rows: [{ k: 'aum', kind: 'moneyc' }, { k: 'lot', kind: 'int' }] }, { g: 'terms', rows: [{ k: 'price', kind: 'int' }, { k: 'feeMgmt', kind: 'pct' }] }],
  bancas: [{ g: 'product', rows: [{ k: 'launch', kind: 'date' }, { k: 'cover', kind: 'text' }] }, { g: 'terms', rows: [{ k: 'premiumFrom', kind: 'money' }, { k: 'benefitMax', kind: 'moneyc' }, { k: 'termY', kind: 'yrs' }, { k: 'payFreq', kind: 'text' }, { k: 'minAge', kind: 'int' }, { k: 'maxAge', kind: 'int' }, { k: 'waitD', kind: 'days' }] }],
  credit: [{ g: 'product', rows: [{ k: 'launch', kind: 'date' }] }, { g: 'terms', rows: [{ k: 'limit', kind: 'moneyc' }, { k: 'minIncome', kind: 'money' }, { k: 'tenorM', kind: 'months' }] }, { g: 'fees', rows: [{ k: 'feeAnnual', kind: 'money' }, { k: 'ratetxt', kind: 'ratetxt' }, { k: 'fee', kind: 'pct' }] }],
};

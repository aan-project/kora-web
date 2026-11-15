// Product catalogue, the full directory (rules PD-03, PD-05, PD-08, PD-09): 54 demo products in eight categories with an issuer, a source system, the values the source sends (read-only, rule PD-02),
// the documents, and deterministic series for the charts. The ten products of the recommendation engine (`createCatalog`) are in it too, by the same code, with the same values; everything else is NOT known to the engine.
// Every number is a DEMO value made from the code of the product (the same code always gives the same numbers). Rates and fees are never changed in Kora.
import { dAdd, TODAY } from '../data/dates.ts';
import { PCAT_DEF } from '../rx/catalog.ts';
import { between, hash, rng } from './rng.ts';
import { LEGACY_MAP, type ProductCat, type CustomSub, isMapped } from './taxonomy.ts';

export type Mv = string | number | null;
export interface ProductInfo {
  code: string; category: ProductCat; sub: string; issuer: string; en: string; id: string; /** 0 = no risk profile (a credit product) */ risk: 0 | 1 | 2 | 3 | 4; launch: string; currency: 'IDR' | 'USD';
  /** the engine's own product with this code (one of the ten of `createCatalog`) */ engine: boolean; /** the values the source system sends, by key */ m: Record<string, Mv>;
}

/** Issuer slug -> name (the slug is the name of its logo file, `src/assets/issuers/<slug>.jpg`). */
export const ISSUERS: Readonly<Record<string, string>> = {
  'manulife-aset-manajemen-indonesia': 'Manulife AM', 'bni-asset-management': 'BNI AM', 'batavia-prosperindo-aset-manajemen': 'Batavia', 'schroder-investment-management-indonesia': 'Schroder',
  'mandiri-manajemen-investasi': 'Mandiri MI', 'eastspring-investments-indonesia': 'Eastspring', 'sucorinvest-asset-management': 'Sucorinvest', 'principal-asset-management': 'Principal AM',
  'trimegah-asset-management': 'Trimegah AM', 'sinarmas-asset-management': 'Sinarmas AM', 'indo-premier-investment-management': 'Indo Premier IM', 'panin-asset-management': 'Panin AM',
  'kemenkeu-ri': 'Ministry of Finance', 'bank-mandiri': 'Bank Mandiri', 'bsi': 'BSI', 'citibank': 'Citibank', 'mega-bank': 'Mega Bank', 'bri-bank': 'BRI', 'danamon': 'Danamon', 'btpn': 'BTPN',
  'hsbc': 'HSBC', 'dbs-bank': 'DBS', 'standard-chartered': 'Standard Chartered', 'bank-cimb-niaga': 'CIMB Niaga', 'nikko-securities-indonesia': 'Nikko Securities', 'paramitra-alfa-sekuritas': 'Paramitra Alfa',
  'equity-sekuritas-indonesia': 'Equity Sekuritas', 'valbury-capital-management': 'Valbury', 'allianz': 'Allianz', 'prudential': 'Prudential', 'axa-mandiri': 'AXA Mandiri', 'bni-life': 'BNI Life',
  'sinarmas-insurance': 'Sinarmas Insurance', 'sunlife': 'Sun Life', 'aia': 'AIA',
};
export const SOURCE_OF: Readonly<Record<ProductCat, string>> = { mf: 'fund', bond: 'bond', casa: 'core', td: 'core', fx: 'treasury', stock: 'securities', gold: 'securities', bancas: 'bancas', credit: 'credit' };

type Row = [code: string, sub: string, issuer: string, risk: 0 | 1 | 2 | 3 | 4, n: string];
const ROWS: Readonly<Record<ProductCat, readonly Row[]>> = {
  mf: [['RDPU-D01', 'moneymarket', 'bni-asset-management', 1, 'D01'], ['RDPT-D02', 'fixedincome', 'manulife-aset-manajemen-indonesia', 2, 'D02'], ['RDC-D03', 'balanced', 'batavia-prosperindo-aset-manajemen', 2, 'D03'],
    ['RDS-D04', 'equity', 'schroder-investment-management-indonesia', 4, 'D04'], ['RDPT-D05', 'fixedincome', 'mandiri-manajemen-investasi', 2, 'D05'], ['RDPU-D06', 'moneymarket', 'eastspring-investments-indonesia', 1, 'D06'],
    ['RDS-D07', 'equity', 'sucorinvest-asset-management', 4, 'D07'], ['RDC-D08', 'balanced', 'principal-asset-management', 2, 'D08'], ['RDPU-D09', 'moneymarket', 'trimegah-asset-management', 1, 'D09'],
    ['RDPT-D10', 'fixedincome', 'sinarmas-asset-management', 2, 'D10'], ['RDS-D11', 'equity', 'indo-premier-investment-management', 4, 'D11'], ['RDS-D12', 'sharia', 'panin-asset-management', 3, 'D12']],
  bond: [['SBR-D25', 'sbnretail', 'kemenkeu-ri', 1, 'SBR-D25'], ['ORI-D01', 'sbnretail', 'kemenkeu-ri', 1, 'ORI-D01'], ['FR-D01', 'sbntradable', 'kemenkeu-ri', 1, 'FR-D01'], ['SR-D01', 'sukuk', 'kemenkeu-ri', 1, 'SR-D01'],
    ['CORP-D01', 'corporate', 'bank-mandiri', 2, 'CORP-D01'], ['SUK-D02', 'sukuk', 'bsi', 2, 'SUK-D02'], ['USD-D01', 'forex', 'citibank', 2, 'USD-D01'], ['GRN-D01', 'green', 'mega-bank', 2, 'GRN-D01']],
  casa: [['SAV-D01', 'savings', 'bri-bank', 1, 'D01'], ['SAV-D02', 'savings', 'bank-mandiri', 1, 'D02'], ['GIR-D01', 'current', 'danamon', 1, 'D01'], ['USD-D02', 'forex', 'btpn', 1, 'D02']],
  td: [['TD-01M', 'idr', 'bri-bank', 1, '1M'], ['TD-03M', 'idr', 'bri-bank', 1, '3M'], ['TD-06M', 'idr', 'bank-mandiri', 1, '6M'], ['TD-12M', 'idr', 'bank-mandiri', 1, '12M'], ['TD-USD1', 'forex', 'hsbc', 1, 'USD'], ['TD-OC01', 'oncall', 'dbs-bank', 1, 'On call']],
  fx: [['FX-USD', 'spot', 'hsbc', 2, 'USD/IDR'], ['FX-EUR', 'spot', 'standard-chartered', 2, 'EUR/IDR'], ['FX-FWD1', 'forward', 'dbs-bank', 2, 'Forward 3M'], ['FX-SWP1', 'swap', 'bank-cimb-niaga', 2, 'Swap 1M'], ['FX-STR1', 'structured', 'citibank', 3, 'Dual currency']],
  stock: [['STK-D01', 'domestic', 'nikko-securities-indonesia', 4, 'D01'], ['STK-D02', 'domestic', 'paramitra-alfa-sekuritas', 4, 'D02'], ['STK-D03', 'domestic', 'equity-sekuritas-indonesia', 4, 'D03'], ['STK-D04', 'domestic', 'valbury-capital-management', 4, 'D04'],
    ['STK-D05', 'domestic', 'nikko-securities-indonesia', 4, 'D05'], ['STK-F01', 'foreign', 'paramitra-alfa-sekuritas', 4, 'F01'], ['ETF-D01', 'etf', 'equity-sekuritas-indonesia', 2, 'ETF D01'], ['ETF-D02', 'etf', 'valbury-capital-management', 2, 'ETF D02']],
  gold: [['GLD-D01', 'domestic', 'nikko-securities-indonesia', 3, 'D01'], ['GLD-D02', 'domestic', 'valbury-capital-management', 3, 'D02'], ['GLD-D03', 'domestic', 'equity-sekuritas-indonesia', 3, 'D03'], ['GLD-G01', 'global', 'paramitra-alfa-sekuritas', 3, 'G01']],
  bancas: [['INS-D01', 'protection', 'allianz', 1, 'D01'], ['UL-D01', 'unitlink', 'prudential', 2, 'D01'], ['HLT-D01', 'health', 'axa-mandiri', 1, 'D01'], ['SAV-D03', 'savings', 'bni-life', 1, 'D03'], ['GEN-D01', 'general', 'sinarmas-insurance', 1, 'D01'], ['PRO-D02', 'protection', 'sunlife', 1, 'D02']],
  credit: [['CC-D01', 'card', 'bri-bank', 0, 'D01'], ['CC-D02', 'card', 'bank-mandiri', 0, 'D02'], ['PL-D01', 'kta', 'danamon', 0, 'D01'], ['KPR-D01', 'mortgage', 'bank-cimb-niaga', 0, 'D01'], ['VEH-D01', 'vehicle', 'btpn', 0, 'D01']],
};
const NAME: Readonly<Record<string, readonly [string, string]>> = {
  moneymarket: ['Money Market Fund', 'Reksa Dana Pasar Uang'], fixedincome: ['Fixed Income Fund', 'Reksa Dana Pendapatan Tetap'], balanced: ['Balanced Fund', 'Reksa Dana Campuran'], equity: ['Equity Fund', 'Reksa Dana Saham'], sharia: ['Sharia Equity Fund', 'Reksa Dana Saham Syariah'],
};
const FIXED: Readonly<Record<string, readonly [string, string]>> = {
  'SBR-D25': ['Retail Government Bond, demo series SBR-D25', 'SBN Ritel seri demo SBR-D25'], 'ORI-D01': ['Retail Government Bond ORI D01', 'Obligasi Negara Ritel ORI D01'], 'FR-D01': ['Government Bond FR D01 (tradable)', 'Obligasi Negara FR D01 (tradable)'],
  'SR-D01': ['Retail Sukuk SR D01', 'Sukuk Ritel SR D01'], 'CORP-D01': ['Corporate Bond D01', 'Obligasi Korporasi D01'], 'SUK-D02': ['Corporate Sukuk D02', 'Sukuk Korporasi D02'], 'USD-D01': ['USD Bond D01', 'Obligasi USD D01'], 'GRN-D01': ['Green Bond D01', 'Obligasi Hijau D01'],
  'SAV-D01': ['Savings Account D01', 'Tabungan D01'], 'SAV-D02': ['Savings Account D02', 'Tabungan D02'], 'GIR-D01': ['Current Account D01', 'Giro D01'], 'USD-D02': ['USD Savings D02', 'Tabungan USD D02'],
  'TD-01M': ['Time Deposit, 1 month', 'Deposito 1 bulan'], 'TD-03M': ['Time Deposit, 3 months', 'Deposito 3 bulan'], 'TD-06M': ['Time Deposit, 6 months', 'Deposito 6 bulan'], 'TD-12M': ['Time Deposit, 12 months', 'Deposito 12 bulan'], 'TD-USD1': ['USD Time Deposit', 'Deposito USD'], 'TD-OC01': ['On-call Deposit', 'Deposito On Call'],
  'FX-USD': ['USD/IDR Spot', 'USD/IDR Spot'], 'FX-EUR': ['EUR/IDR Spot', 'EUR/IDR Spot'], 'FX-FWD1': ['USD/IDR Forward 3M', 'USD/IDR Forward 3 bulan'], 'FX-SWP1': ['USD/IDR Swap 1M', 'USD/IDR Swap 1 bulan'], 'FX-STR1': ['Dual Currency Structured Product', 'Produk Terstruktur Dual Currency'],
  'STK-D01': ['Stock D01 (domestic)', 'Saham D01 (domestik)'], 'STK-D02': ['Stock D02 (domestic)', 'Saham D02 (domestik)'], 'STK-D03': ['Stock D03 (domestic)', 'Saham D03 (domestik)'], 'STK-D04': ['Stock D04 (domestic)', 'Saham D04 (domestik)'], 'STK-D05': ['Stock D05 (domestic)', 'Saham D05 (domestik)'],
  'STK-F01': ['Stock F01 (foreign)', 'Saham F01 (asing)'], 'ETF-D01': ['ETF D01 (index)', 'ETF D01 (indeks)'], 'ETF-D02': ['ETF D02 (sector)', 'ETF D02 (sektor)'],
  'GLD-D01': ['ETF Gold D01 (domestic)', 'ETF Emas D01 (domestik)'], 'GLD-D02': ['ETF Gold D02 (domestic)', 'ETF Emas D02 (domestik)'], 'GLD-D03': ['ETF Gold D03 (domestic)', 'ETF Emas D03 (domestik)'], 'GLD-G01': ['ETF Gold G01 (global)', 'ETF Emas G01 (global)'],
  'INS-D01': ['Protection Plan D01', 'Asuransi Proteksi D01'], 'UL-D01': ['Unit-link D01', 'Unit-link D01'], 'HLT-D01': ['Health Plan D01', 'Asuransi Kesehatan D01'], 'SAV-D03': ['Endowment Savings D03', 'Asuransi Dwiguna D03'], 'GEN-D01': ['Property Protection D01', 'Proteksi Properti D01'], 'PRO-D02': ['Protection Plan D02', 'Asuransi Proteksi D02'],
  'CC-D01': ['Platinum Credit Card D01', 'Kartu Kredit Platinum D01'], 'CC-D02': ['Gold Credit Card D02', 'Kartu Kredit Gold D02'], 'PL-D01': ['Personal Loan D01', 'Kredit Tanpa Agunan D01'], 'KPR-D01': ['Home Loan D01', 'KPR D01'], 'VEH-D01': ['Vehicle Loan D01', 'Kredit Kendaraan D01'],
};
const legacy = (code: string) => PCAT_DEF.find((p) => p.code === code);

function metricsOf(category: ProductCat, sub: string, code: string, risk: number): { m: Record<string, Mv>; launch: string; currency: 'IDR' | 'USD' } {
  const r = rng('m:' + code), lg = legacy(code), idr = (b: number) => Math.round(b * 1e9);
  const launch = dAdd(-Math.round(between(r, 400, 3100, 0)));
  let currency: 'IDR' | 'USD' = 'IDR', m: Record<string, Mv> = {};
  if (category === 'mf') {
    const k = { moneymarket: [1100, 1500, .3, 4, 12], fixedincome: [1500, 2000, .55, 6.5, 17], balanced: [1900, 2500, 1, 8, 20], equity: [2800, 3800, 1.4, 10, 24], sharia: [1200, 1800, 1.4, 9, 22] }[sub] ?? [1000, 2000, 1, 6, 15];
    const nav = between(r, k[0]!, k[1]!), g = (x: number, a = .5) => between(r, x - a, x + a);
    m = { nav, r1m: g(k[2]!, .3), r1y: g(k[3]!, 1.5), r3y: g(k[4]!, 2.5), aum: between(r, 0.3, 3.4) * 1e12, units: Math.round(between(r, 120, 900, 0) * 1e6), minSub: lg ? idr(lg.min ?? 0.0001) : 100000, minRed: 50000, settle: 'T+' + (sub === 'moneymarket' ? 1 : 3), cutoff: '13:00 WIB',
      feeSub: lg?.fee ?? between(r, 0, 1.5, 2), feeRed: between(r, 0, 0.5, 2), feeSwi: between(r, 0, .5, 2), feeMgmt: between(r, 0.5, 2.25, 2), feeCust: between(r, .1, .2, 2), custodian: 'Bank Custodian ' + 'ABC'[hash(code) % 3], benchmark: sub === 'equity' || sub === 'sharia' ? 'IHSG' : sub === 'moneymarket' ? 'Deposit 1M' : 'INDOBeX Gov' };
  } else if (category === 'bond') {
    const lgr = lg?.rate, tenor = lg?.tenor ? Math.round(lg.tenor / 365) : Math.round(between(r, 2, 10, 0));
    currency = sub === 'forex' ? 'USD' : 'IDR';
    m = { coupon: lgr ?? between(r, 5.2, 7.4), tenorY: tenor, yieldP: between(r, 5.8, 7.6), price: between(r, 98, 102), minBuy: lg ? idr(lg.min ?? 0.001) : 1000000, maxBuy: lg?.max ? idr(lg.max) : null, freq: 'monthly', maturity: dAdd(Math.round(tenor * 365 * between(r, .5, .95, 2))), tax: lg?.tax ?? 10, rating: sub === 'corporate' || sub === 'sukuk' ? 'idAA' : 'sovereign' };
  } else if (category === 'casa') {
    currency = sub === 'forex' ? 'USD' : 'IDR';
    m = { rate: between(r, sub === 'current' ? .2 : .5, sub === 'current' ? 1 : 2.4), minOpen: sub === 'forex' ? 100 : 100000, minBal: sub === 'current' ? 5000000 : 50000, monthlyFee: sub === 'current' ? 20000 : sub === 'forex' ? 5 : 0, cardIncl: sub === 'current' ? 'Debit' : '—' };
  } else if (category === 'td') {
    currency = sub === 'forex' ? 'USD' : 'IDR';
    const base = lg?.rate ?? between(r, 3.2, 5.4);
    m = { rate: base, r1: between(r, base - .3, base - .1), r3: base, r6: between(r, base + .1, base + .35), r12: between(r, base + .3, base + .7), tax: lg?.tax ?? 20, minOpen: lg ? idr(lg.min ?? 0.01) : (sub === 'forex' ? 1000 : 8000000), tenorD: lg?.tenor ?? (sub === 'oncall' ? 7 : Math.round(between(r, 180, 365, 0))), penalty: 'Interest forfeited' };
  } else if (category === 'fx') {
    const px = { 'FX-USD': 16150, 'FX-EUR': 17600, 'FX-FWD1': 16260, 'FX-SWP1': 16190, 'FX-STR1': 16150 }[code] ?? 16000;
    m = { bid: Math.round(px * between(r, .998, 1.002, 4)), spread: between(r, 8, 40, 0), r1d: between(r, -.5, .5), r1m: between(r, -1.5, 1.5), tenorD: sub === 'forward' ? 91 : sub === 'swap' ? 30 : sub === 'structured' ? 90 : 0, minTrade: 10000, price: px };
  } else if (category === 'stock') {
    m = { price: Math.round(between(r, 800, 9800, 0) / 25) * 25, r1d: between(r, -2.5, 2.5), r1y: between(r, -15, 38, 1), mcap: between(r, 8, 480, 0) * 1e12, lot: sub === 'foreign' ? 1 : 100, pe: between(r, 6, 24, 1), div: between(r, 0, 5, 1), board: sub === 'etf' ? 'ETF' : 'Main' };
    currency = sub === 'foreign' ? 'USD' : 'IDR';
  } else if (category === 'gold') {
    m = { price: Math.round(between(r, 1100, 2900, 0) / 5) * 5, r1d: between(r, -1.2, 1.2), r1y: between(r, 4, 32, 1), aum: between(r, 0.4, 4.2) * 1e12, lot: sub === 'global' ? 1 : 100, feeMgmt: between(r, 0.3, 0.8, 2), board: 'ETF' };
    currency = sub === 'global' ? 'USD' : 'IDR';
  } else if (category === 'bancas') {
    m = { premiumFrom: Math.round(between(r, sub === 'unitlink' ? 6 : 1.2, sub === 'unitlink' ? 24 : 12, 1) * 1e6), benefitMax: Math.round(between(r, 150, 2500, 0) * 1e6), termY: sub === 'savings' ? 10 : sub === 'unitlink' ? 20 : Math.round(between(r, 5, 25, 0)), payFreq: 'Yearly', minAge: 18, maxAge: 65, waitD: sub === 'health' ? 30 : 0, cover: sub };
  } else {
    m = { limit: Math.round(between(r, 20, 500, 0) * 1e6), feeAnnual: sub === 'card' ? Math.round(between(r, 0, 1200000, 0) / 1000) * 1000 : 0, rateMonth: sub === 'card' ? between(r, 1.75, 2.25) : null, rateYear: sub === 'card' ? null : between(r, 8, 14), minIncome: Math.round(between(r, 3, 15, 0) * 1e6), tenorM: sub === 'kta' ? 60 : sub === 'mortgage' ? 240 : sub === 'vehicle' ? 60 : null, fee: between(r, 0, 1.5, 2) };
  }
  /* An early exit fee exists only for some funds and bonds (owner 2026-11-11: "sometimes"): a percentage if the holder redeems or sells within a number of days. Seeded from the code, so the demo data is stable. */
  const eh = hash('early:' + code);
  if ((category === 'mf' && sub !== 'moneymarket' && eh % 3 === 0) || (category === 'bond' && eh % 4 === 0)) { m[category === 'mf' ? 'earlyRed' : 'earlySell'] = [0.5, 1, 2][(eh >>> 4) % 3]!; m.earlyDays = [30, 90, 180][(eh >>> 8) % 3]!; }
  void risk;
  return { m, launch, currency };
}

export function buildDirectory(): ProductInfo[] {
  const out: ProductInfo[] = [];
  (Object.keys(ROWS) as ProductCat[]).forEach((category) => ROWS[category].forEach(([code, sub, issuer, risk, n]) => {
    const lg = legacy(code), mp = LEGACY_MAP[code];
    const nm = FIXED[code] ?? (NAME[sub] ? [NAME[sub]![0] + ' ' + n, NAME[sub]![1] + ' ' + n] : [code, code]);
    const g = metricsOf(category, sub, code, risk);
    out.push({ code, category: mp?.category ?? category, sub: mp?.sub ?? sub, issuer, en: lg?.en ?? nm[0]!, id: lg?.in ?? nm[1]!, risk, launch: g.launch, currency: g.currency, engine: !!lg, m: g.m });
  }));
  return out;
}
export const DIRECTORY: readonly ProductInfo[] = buildDirectory();
export const infoOf = (code: string): ProductInfo | undefined => DIRECTORY.find((p) => p.code === code);
export const isUnmapped = (p: ProductInfo, custom: readonly CustomSub[]): boolean => !isMapped(p.category, p.sub, custom);
/** Rule PD-09: the engine uses a product only when it is the engine's own and its sub class is mapped. */
export const engineUsable = (p: ProductInfo, custom: readonly CustomSub[]): boolean => p.engine && !isUnmapped(p, custom);

/* ---- documents (rule PD-05): a kind has a rhythm (monthly, quarterly, yearly, or versions); the options are made from today ---- */
export interface DocKind { k: string; rhythm: 'monthly' | 'quarterly' | 'yearly' | 'versions' | 'once'; kb: number }
export const DOCS_OF: Readonly<Record<ProductCat, readonly DocKind[]>> = {
  mf: [{ k: 'fact', rhythm: 'monthly', kb: 412 }, { k: 'prospectus', rhythm: 'versions', kb: 3200 }, { k: 'highlights', rhythm: 'quarterly', kb: 180 }, { k: 'annual', rhythm: 'yearly', kb: 5800 }],
  bond: [{ k: 'memo', rhythm: 'versions', kb: 2400 }, { k: 'term', rhythm: 'once', kb: 160 }], casa: [{ k: 'brochure', rhythm: 'once', kb: 900 }, { k: 'terms', rhythm: 'versions', kb: 320 }],
  td: [{ k: 'ratesheet', rhythm: 'monthly', kb: 120 }, { k: 'terms', rhythm: 'versions', kb: 300 }], fx: [{ k: 'term', rhythm: 'once', kb: 210 }, { k: 'risk', rhythm: 'once', kb: 140 }],
  stock: [{ k: 'fact', rhythm: 'monthly', kb: 260 }, { k: 'annual', rhythm: 'yearly', kb: 4900 }], gold: [{ k: 'fact', rhythm: 'monthly', kb: 240 }, { k: 'annual', rhythm: 'yearly', kb: 3100 }], bancas: [{ k: 'illustration', rhythm: 'versions', kb: 760 }, { k: 'wording', rhythm: 'versions', kb: 1500 }, { k: 'brochure', rhythm: 'once', kb: 940 }],
  credit: [{ k: 'terms', rhythm: 'versions', kb: 380 }, { k: 'fees', rhythm: 'once', kb: 150 }],
};
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export interface DocOption { v: string; label: string }
/** The choices of a document: the last 12 months, the last 4 quarters, the last 3 years, or the versions (the newest first). */
export function docOptions(kind: DocKind): DocOption[] {
  const y = +TODAY.slice(0, 4), mo = +TODAY.slice(5, 7) - 1;
  if (kind.rhythm === 'monthly') return Array.from({ length: 12 }, (_, i) => { const t = mo - i, yy = y + Math.floor(t / 12), mm = ((t % 12) + 12) % 12; return { v: yy + '-' + String(mm + 1).padStart(2, '0'), label: MON[mm] + ' ' + yy }; });
  if (kind.rhythm === 'quarterly') return Array.from({ length: 4 }, (_, i) => { const q = Math.floor(mo / 3) - i, yy = y + Math.floor(q / 4), qq = ((q % 4) + 4) % 4; return { v: yy + '-Q' + (qq + 1), label: 'Q' + (qq + 1) + ' ' + yy }; });
  if (kind.rhythm === 'yearly') return Array.from({ length: 3 }, (_, i) => ({ v: String(y - 1 - i), label: String(y - 1 - i) }));
  if (kind.rhythm === 'versions') return [4, 3, 2, 1].map((n, i) => ({ v: 'v' + n, label: 'v' + n + ' · ' + MON[((mo - i * 3) % 12 + 12) % 12] + ' ' + (y - (mo - i * 3 < 0 ? 1 : 0)) }));
  return [{ v: 'latest', label: '—' }];
}

/* ---- series for the charts ---- */
export interface SeriesPoint { d: string; v: number }
/** A weekly price series from the launch to today that ends at `last`; the shape is a seeded random walk. */
export function priceSeries(p: ProductInfo, last: number): SeriesPoint[] {
  const r = rng('s:' + p.code), weeks = Math.min(Math.floor((Date.parse(TODAY) - Date.parse(p.launch)) / (7 * 864e5)), 520);
  const sd = { moneymarket: .02, fixedincome: .15, balanced: .6, equity: 1.5, sharia: 1.5 }[p.sub] ?? (p.category === 'stock' ? 2.4 : p.category === 'fx' ? .5 : .3);
  const drift = { moneymarket: .07, fixedincome: .12, balanced: .1, equity: .12, sharia: .12 }[p.sub] ?? (p.category === 'stock' ? .1 : 0);
  const raw: number[] = [100]; for (let i = 1; i <= weeks; i++) raw.push(raw[i - 1]! * (1 + (drift + (r() - .5) * 2 * sd) / 100));
  const k = last / raw[raw.length - 1]!;
  return raw.map((v, i) => ({ d: dAdd(-(weeks - i) * 7), v: Math.round(v * k * 100) / 100 }));
}
export const PERIODS = ['1M', '3M', '6M', '1Y', '3Y', '5Y', 'ALL'] as const;
export type Period = (typeof PERIODS)[number];
export const periodDays: Readonly<Record<Exclude<Period, 'ALL'>, number>> = { '1M': 30, '3M': 91, '6M': 182, '1Y': 365, '3Y': 1095, '5Y': 1825 };
export const slicePeriod = (s: readonly SeriesPoint[], per: Period): SeriesPoint[] => { if (per === 'ALL') return [...s]; const from = dAdd(-periodDays[per]); const l = s.filter((x) => x.d >= from); return l.length >= 2 ? l : s.slice(-2); };
/** The points of a chosen date range (rule PD-13): the ones from `from` to `to`; fewer than two points cannot make a line, so the two points that end at the last one up to `to` are taken. */
export const sliceRange = (s: readonly SeriesPoint[], from: string, to: string): SeriesPoint[] => {
  const l = s.filter((x) => x.d >= from && x.d <= to); if (l.length >= 2) return l;
  let end = -1; s.forEach((x, i) => { if (x.d <= to) end = i; });
  return end < 1 ? s.slice(0, 2) : s.slice(end - 1, end + 1);
};
export const retOf = (s: readonly SeriesPoint[], days: number): number | null => { const from = dAdd(-days), a = s.find((x) => x.d >= from), b = s[s.length - 1]; return a && b && a !== b ? Math.round(((b.v / a.v - 1) * 100) * 10) / 10 : null; };
/** One candle of the price chart: open, high, low, close and the volume of the week. */
export interface Candle { d: string; o: number; h: number; l: number; c: number; vol: number }
/** The weekly candles of a price series: the open is the previous close, the wicks and the volume are seeded from the code and the date, so a period shows the same candles every time (demo data; production reads the exchange feed). */
export function candles(p: ProductInfo, s: readonly SeriesPoint[]): Candle[] {
  return s.map((x, i) => {
    const o = i ? s[i - 1]!.v : x.v, c = x.v, k = hash(p.code + x.d), up = ((k % 97) / 97) * .012 + .002, dn = (((k >>> 8) % 97) / 97) * .012 + .002;
    return { d: x.d, o, c, h: Math.round(Math.max(o, c) * (1 + up) * 100) / 100, l: Math.round(Math.min(o, c) * (1 - dn) * 100) / 100, vol: Math.round((.5 + ((k >>> 4) % 100) / 100) * (1 + Math.abs(c - o) / o * 20) * 1e6) };
  });
}
export interface ReturnRow { p: string; fund: number | null; bench: number | null }
/** Return by period for the bar chart: the fund and its benchmark (the benchmark is the fund moved by a seeded amount). */
export function returnRows(p: ProductInfo, s: readonly SeriesPoint[]): ReturnRow[] {
  const r = rng('b:' + p.code), ytdDays = Math.round((Date.parse(TODAY) - Date.parse(TODAY.slice(0, 4) + '-01-01')) / 864e5);
  return ([['1M', 30], ['3M', 91], ['6M', 182], ['YTD', ytdDays], ['1Y', 365], ['3Y', 1095], ['5Y', 1825]] as const).map(([k, d]) => { const f = retOf(s, d); return { p: k, fund: f, bench: f == null ? null : Math.round((f * between(r, .82, .97) - between(r, 0, .4)) * 10) / 10 }; });
}
export interface Part { k: string; pct: number }
/** The composition of a fund or portfolio: two groupings (by asset, by maturity or sector), each adding up to 100. */
export function composition(p: ProductInfo): { a: Part[]; b: Part[]; top: { name: string; type: string; w: number }[] } {
  const r = rng('c:' + p.code), split = (keys: string[], big: number[]): Part[] => { const w = keys.map((_, i) => big[i]! * (0.8 + r() * .4)), t = w.reduce((x, y) => x + y, 0); const l = w.map((x) => Math.round(x / t * 1000) / 10); l[0] = Math.round((l[0]! + 100 - l.reduce((x, y) => x + y, 0)) * 10) / 10; return keys.map((k, i) => ({ k, pct: l[i]! })); };
  const eq = p.sub === 'equity' || p.sub === 'sharia', mm = p.sub === 'moneymarket', bal = p.sub === 'balanced';
  const a = eq ? split(['equity', 'moneymarket', 'cash'], [90, 8, 2]) : mm ? split(['moneymarket', 'govbond', 'cash'], [70, 22, 8]) : bal ? split(['govbond', 'equity', 'corpbond', 'cash'], [38, 35, 20, 7]) : split(['govbond', 'corpbond', 'moneymarket', 'cash'], [68, 21, 8, 3]);
  const b = eq ? split(['fin', 'cons', 'energy', 'other'], [34, 26, 18, 22]) : split(['m1', 'm15', 'm510', 'm10'], [12, 39, 31, 18]);
  const top = (eq ? [['Stock D01', 'equity'], ['Stock D02', 'equity'], ['Stock D03', 'equity'], ['Stock D04', 'equity']] : [['FR0098 Government Bond 2038', 'govbond'], ['FR0091 Government Bond 2030', 'govbond'], ['PLN Bond VI 2027 Series B', 'corpbond'], ['Time deposit, state bank', 'moneymarket']]).map(([name, type], i) => ({ name: name!, type: type!, w: Math.round((15 - i * 3 + r() * 2) * 10) / 10 }));
  return { a, b, top };
}
/** Time deposit rate by tenor and the bond yield curve (the points of the tenor charts). */
export const tenorRates = (p: ProductInfo): { k: string; rate: number }[] => (p.category === 'td' ? [['1M', 'r1'], ['3M', 'r3'], ['6M', 'r6'], ['12M', 'r12']].map(([k, f]) => ({ k: k!, rate: Number(p.m[f!]) })) : []);
export const yieldCurve = (p: ProductInfo): { k: string; rate: number }[] => { const r = rng('y:' + p.code), y = Number(p.m.yieldP); return ['1Y', '2Y', '3Y', '5Y', '7Y', '10Y'].map((k, i) => ({ k, rate: Math.round((y - 0.5 + i * 0.18 + (r() - .5) * .08) * 100) / 100 })); };

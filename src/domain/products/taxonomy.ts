// Product catalogue, the taxonomy (rule PD-03): nine categories (ETF Gold added in DS 2.69), each with a fixed "home" of sub classes. The source systems send the sub class; a sub class the home does not know is "Not mapped"
// and the product is not used by the recommendation engine until an Administrator adds the sub class. The engine's own classes (`Product.cat`: dep, mm, fif, ...) are NOT these categories and are never renamed.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import type { Lang } from '../../i18n';

export const PRODUCT_CATS = ['mf', 'bond', 'casa', 'td', 'fx', 'stock', 'gold', 'bancas', 'credit'] as const;
export type ProductCat = (typeof PRODUCT_CATS)[number];
/** The categories an execution request is offered for (rule XR-03): the eight of the first catalogue. ETF Gold (DS 2.69) is in the catalogue only; its data in the execution tables is the same as Stocks so the types hold, but it is not offered in the form or on the routing page until the owner decides an order of it. */
export const EXEC_CATS: readonly ProductCat[] = PRODUCT_CATS.filter((c) => c !== 'gold');
export const isProductCat = (v: unknown): v is ProductCat => typeof v === 'string' && (PRODUCT_CATS as readonly string[]).includes(v);

/** The built-in sub classes of each category (the label is the i18n key `pd.sub.<category>.<code>`). */
export const BUILTIN_SUBS: Readonly<Record<ProductCat, readonly string[]>> = {
  mf: ['moneymarket', 'fixedincome', 'balanced', 'equity'],
  bond: ['sbnretail', 'sbntradable', 'corporate', 'sukuk', 'forex'],
  casa: ['savings', 'current', 'forex'],
  td: ['idr', 'forex', 'oncall'],
  fx: ['spot', 'forward', 'swap', 'structured'],
  stock: ['domestic', 'foreign', 'etf'],
  gold: ['domestic', 'global'],
  bancas: ['protection', 'unitlink', 'health', 'savings', 'general'],
  credit: ['card', 'kta', 'mortgage', 'vehicle'],
};

/** A sub class added by an Administrator (it has its own two labels). */
export interface CustomSub { cat: ProductCat; code: string; en: string; id: string }
export const SUBS_KEY = 'pdsub';
export const loadCustomSubs = (): CustomSub[] => {
  const v = readJSON<unknown>(SUBS_KEY, []);
  return Array.isArray(v) ? v.filter((x): x is CustomSub => !!x && isProductCat((x as CustomSub).cat) && typeof (x as CustomSub).code === 'string' && typeof (x as CustomSub).en === 'string' && typeof (x as CustomSub).id === 'string') : [];
};
export const saveCustomSubs = (l: readonly CustomSub[]): void => { writeJSON(SUBS_KEY, l); };
export const subCode = (raw: string): string => raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Every sub class code the home knows for a category (built-in and added). */
export const knownSubs = (cat: ProductCat, custom: readonly CustomSub[] = []): string[] => [...BUILTIN_SUBS[cat], ...custom.filter((s) => s.cat === cat).map((s) => s.code)];
export const isMapped = (cat: ProductCat, sub: string, custom: readonly CustomSub[] = []): boolean => knownSubs(cat, custom).includes(sub);
/** The label of a sub class: the built-in one is an i18n key (resolved by `t`), an added one has its own text. */
export function subLabel(cat: ProductCat, sub: string, custom: readonly CustomSub[], lang: Lang, t: (k: string) => string): string {
  const c = custom.find((s) => s.cat === cat && s.code === sub);
  if (c) return lang === 'id' ? c.id : c.en;
  return BUILTIN_SUBS[cat].includes(sub) ? t('pd.sub.' + cat + '.' + sub) : sub;
}
/** What an Administrator may add: a new code, not in the home yet. */
export function addSubError(cat: ProductCat, en: string, id: string, custom: readonly CustomSub[]): '' | 'empty' | 'dup' {
  const code = subCode(en);
  if (!code || !en.trim() || !id.trim()) return 'empty';
  return isMapped(cat, code, custom) ? 'dup' : '';
}

/** The old nine engine classes -> category and sub class (rule PD-09: the ten products of the engine keep their codes and values). */
export const LEGACY_MAP: Readonly<Record<string, { category: ProductCat; sub: string }>> = {
  'TD-01M': { category: 'td', sub: 'idr' }, 'TD-03M': { category: 'td', sub: 'idr' },
  'RDPU-D01': { category: 'mf', sub: 'moneymarket' }, 'RDPT-D02': { category: 'mf', sub: 'fixedincome' }, 'RDC-D03': { category: 'mf', sub: 'balanced' }, 'RDS-D04': { category: 'mf', sub: 'equity' },
  'SBR-D25': { category: 'bond', sub: 'sbnretail' }, 'INS-D01': { category: 'bancas', sub: 'protection' }, 'CC-D01': { category: 'credit', sub: 'card' }, 'PL-D01': { category: 'credit', sub: 'kta' },
};

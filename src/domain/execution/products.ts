// The products the form of "Customer agreed" offers (rule XR-11): the products of the category in the catalogue of Products & rates that are available. The engine's own ten keep their availability in
// the app data, the others in the browser (`pdavail`), as in `useProductState`.
import type { Lang } from '../../i18n';
import { DIRECTORY, infoOf } from '../products/directory.ts';
import { loadAvail } from '../products/state.ts';
import type { ProductCat } from '../products/taxonomy.ts';
import type { Product } from '../rx';
import { prodOf } from '../rx/catalog.ts';

export const isAvailable = (code: string, catalog: readonly Product[], extra: Readonly<Record<string, boolean>> = loadAvail()): boolean => (infoOf(code)?.engine ? !!prodOf(catalog as Product[], code)?.avail : extra[code] !== false);
/** [code, name] of each available product of a category, by name. */
export function availableProducts(cat: ProductCat, catalog: readonly Product[], lang: Lang): [string, string][] {
  const extra = loadAvail();
  return DIRECTORY.filter((p) => p.category === cat && isAvailable(p.code, catalog, extra)).map((p) => [p.code, lang === 'id' ? p.id : p.en] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]));
}

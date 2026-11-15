// Product catalogue: a demo document (rule PD-05). The source system would send the real file; here a short PDF is made from the product so that every download is a real file. The file says it is a demo.
import { pdfBytes, type PdfBlock } from '../export/pdf.ts';
import { DOCS_OF, type DocKind, type ProductInfo } from './directory.ts';
import type { ProductCat } from './taxonomy.ts';

export const docFile = (p: ProductInfo, kind: DocKind, option: string): string => `${p.code}-${kind.k}-${option.replace(/[^A-Za-z0-9-]+/g, '')}.pdf`.toLowerCase();
export function docBytes(p: ProductInfo, _kind: DocKind, optionLabel: string, o: { lang: 'en' | 'id'; now: Date; title: string; demo: string; rows: readonly (readonly [string, string])[] }): Uint8Array {
  const blocks: PdfBlock[] = [{ t: 'p', text: o.demo, gray: true }, { t: 'gap' }, { t: 'kv', rows: o.rows }];
  return pdfBytes({ title: o.title, sub: `${p.code} · ${optionLabel}`, foot: o.demo, blocks }, { lang: o.lang, now: o.now });
}
export const docKinds = (cat: ProductCat): readonly DocKind[] => DOCS_OF[cat];

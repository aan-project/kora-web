// Rule guards: the recommendation switches and the candidates of a rule (RC-14, RC-15) and the fields of a small drawer (DR-13), owner decisions of 2026-11-19.
// A failing test here means a rule is broken: do not weaken it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SR_CAND, SR_CAND_CLASS, rcClean, rcClassOf, rcErrors, rcProducts, type RcBlock, type RcItem } from '../../../src/domain/rules';
import { PRODUCT_CATS } from '../../../src/domain/products/taxonomy';
import { createCatalog } from '../../../src/domain/rx/catalog';
import { translate } from '../../../src/i18n';
import { RcSection } from '../../../src/features/rules/RcSection';

beforeEach(() => { localStorage.clear(); cleanup(); });
const cat = createCatalog();
const item = (ref: RcItem['ref'], amt: RcItem['amt'] = null): RcItem => ({ id: 'RC1', ref, ch: ['phone'], amt, tp: '' });

describe('The switches list every asset class (RC-14)', () => {
  it('[RC-14] every class of the catalogue has an entry, and every key of the engine belongs to a class or to Other', () => {
    for (const k of PRODUCT_CATS) expect(SR_CAND_CLASS[k], k).toBeDefined();
    const inClass = new Set(Object.values(SR_CAND_CLASS).flat()), other = Object.values(SR_CAND).flat().filter((k) => !inClass.has(k));
    expect(other, 'a key of the engine in no class would be under Other: only the verify key may be').toEqual(expect.arrayContaining([]));
    expect(new Set(other)).toEqual(new Set(['VFY']));
    for (const keys of Object.values(SR_CAND_CLASS)) for (const k of keys) expect(Object.values(SR_CAND).some((l) => l.includes(k)), k).toBe(true);
  });
  it('[RC-14] the editor draws a block for each class of the catalogue, and a class with no recommendation points to the candidates', () => {
    const s = readFileSync('src/features/rules/RuleEditorView.tsx', 'utf8');
    expect(s).toContain("[...PRODUCT_CATS, 'other' as const]"); expect(s).toContain("t('sr.rec.noauto')"); expect(s).toContain('data-rec-class');
    expect(translate('en', 'sr.rec.noauto')).toMatch(/candidate/i); expect(translate('id', 'sr.rec.noauto')).toMatch(/kandidat/i);
  });
});

describe('A candidate has an asset class and a product (RC-15)', () => {
  it('[RC-15] a class expands to the products of the catalogue in it, an unknown class is an error, and a block with a class is kept', () => {
    const mf = rcProducts(item({ kind: 'class', cls: 'mf' }), cat); expect(mf.length).toBeGreaterThan(1); expect(mf.every((p) => ['mm', 'fif', 'bal', 'eq'].includes(p.cat))).toBe(true);
    expect(rcClassOf({ kind: 'product', code: 'TD-01M' }, cat)).toBe('td'); expect(rcClassOf({ kind: 'class', cls: 'stock' }, cat)).toBe('stock'); expect(rcClassOf({ kind: 'cat', cat: 'eq' }, cat)).toBe('mf');
    const bad: RcBlock = { items: [item({ kind: 'class', cls: 'stock' })] }; expect(rcErrors(bad, cat).map((e) => e.code)).toContain('catmissing');
    expect(rcErrors({ items: [item({ kind: 'class', cls: 'td' })] }, cat)).toEqual([]);
    expect(rcClean({ items: [item({ kind: 'class', cls: 'td' })] })).not.toBeNull(); expect(rcErrors({ items: [item({ kind: 'class', cls: 'mf' }), item({ kind: 'class', cls: 'mf' })] }, cat).map((e) => e.code)).toContain('dup');
  });
  it('[RC-15] the table has one column for each field of the drawer and the amounts are the money field of the design system', () => {
    const R = { cat, onItemSave: () => undefined, onDrop: () => undefined, onItemRemove: () => undefined };
    const block: RcBlock = { items: [item({ kind: 'class', cls: 'td' }, { basis: 'fixed', fixed: 0.5, min: 0.1, max: 1 }), item({ kind: 'product', code: 'RDPU-D01' }, { basis: 'idle', pct: 20 })] };
    const d = render(<PrefsProvider><RcSection rc={block} E={undefined} sh={false} R={R} /></PrefsProvider>).baseElement;
    const heads = [...d.querySelectorAll('thead th')].map((h) => h.textContent), t = (k: string) => translate('en', k);
    expect(heads.slice(0, 10)).toEqual(['#', t('rc.cls'), t('rc.prod'), t('rc.sum.ch'), t('rc.amt'), t('rc.pct'), t('rc.colFixed'), t('rc.min'), t('rc.max'), t('rc.tp')]);
    const rows = [...d.querySelectorAll('tbody tr')].map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent));
    expect(rows[0]![1]).toBe(t('pd.cat.td')); expect(rows[0]![2]).toBe(t('rc.allProducts')); expect(rows[1]![1]).toBe(t('pd.cat.mf')); expect(rows[1]![2]).toContain('Money Market Fund D01');
    expect(rows[0]![5]).toBe('—'); expect(rows[0]![6]).toContain('500'); expect(rows[1]![5]).toBe('20%');
    const s = readFileSync('src/features/rules/RcSection.tsx', 'utf8');
    for (const id of ['rc-fixed', 'rc-min', 'rc-max']) expect(s).toMatch(new RegExp('<Input format="money" id="' + id + '"')); expect(s).not.toContain('suf={t(\'rc.bn\')}');
    expect(s).toContain("t('rc.cls')"); expect(s).toContain("t('rc.prod')");
  });
});

describe('A small drawer has at most two fields in a row (DR-13)', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
  const FIELD = /<(Input|Textarea|Select|DateField|MultiSelect|PhoneInput|RichSelect|SegmentedControl|GroupedNumberInput|PasswordInput|TagInput)\b/;
  it('[DR-13] no drawer of size md or smaller has a g3 row that holds fields', () => {
    const bad: string[] = [];
    for (const f of walk('src/features').filter((x) => x.endsWith('.tsx') && !x.includes('/design/'))) {
      const s = readFileSync(f, 'utf8');
      for (const m of s.matchAll(/<Drawer\b[^>]*>/g)) {
        const size = /size="(\w+)"/.exec(m[0])?.[1] ?? 'md'; if (size === 'lg' || size === 'xl') continue;
        let d = 0, end = m.index!; const re = /<Drawer[\s>]|<\/Drawer>/g; re.lastIndex = m.index!;
        for (let x: RegExpExecArray | null; (x = re.exec(s));) { d += x[0][1] === '/' ? -1 : 1; if (!d) { end = x.index; break; } }
        const body = s.slice(m.index!, end);
        for (const g of body.matchAll(/<div className="g3">([\s\S]*?)<\/div>/g)) if (FIELD.test(g[1]!)) bad.push(f);
      }
    }
    expect(bad).toEqual([]);
  });
});

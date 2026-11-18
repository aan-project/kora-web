// Rule guard UN-03 (owner 2026-11-18): the name or label of a product shows a quick view on hover, like the name of a user (UN-01) and of a customer (UN-02), and only the most important facts.
// The card is the ProfileCard with a logo (no new card component); `ProductName` is its trigger (features/shared/UserName.tsx).
import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { ProductName } from '../../../src/features/shared/UserName';
import { DIRECTORY } from '../../../src/domain/products/directory';

const src = (p: string) => readFileSync(p, 'utf8');
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe('Product name quick view (UN-03)', () => {
  it('[UN-03] a product name is the trigger of the product card: the card is the ProfileCard with the logo of the issuer, name, category, code, issuer, risk level and the link to the product detail', () => {
    const u = src('src/features/shared/UserName.tsx'), c = src('src/design-system/components/ProfileCard.tsx');
    expect(u).toContain('export function ProductName('); expect(u).toContain('export function useProductCard(');
    expect(u).toMatch(/rows: Row\[\] = \[\[t\('pc\.pcode'\), x\.code\], \[t\('pc\.issuer'\)/); expect(u).toContain("action: { label: t('pc.pview'), href: '#/catalog/' + x.code }"); expect(u).toContain('logo: {');
    expect(c).toContain('logo?: { name: string; src?: string }'); expect(c).toContain("data.logo ? 'pc.popen' : 'pc.open'"); expect(c).toContain('data-product={data.logo ? data.name : undefined}');
    expect(DIRECTORY.length).toBeGreaterThan(50);
  });
  it('[UN-03] the products list and the execution request card show the product name as a ProductName', () => {
    expect(src('src/features/products/ProductsView.tsx')).toContain('<ProductName code={x.code} label={midText(lang === \'id\' ? x.id : x.en)} />'); expect(src('src/features/opportunities/XrRequestCard.tsx')).toContain('<ProductName code={prod.code} name={prod.name} />');
  });
  it('[UN-03] hover on a product name opens the product card with only the most important facts and the link to the product; a name that is not in the catalogue stays plain text', () => {
    const r = render(<PrefsProvider><ProductName code="RDPT-D02" /></PrefsProvider>);
    const trig = r.container.querySelector('.pcx-t') as HTMLElement; expect(trig.getAttribute('data-product')).toBeTruthy(); expect(trig.getAttribute('aria-label')).toBe('Show product Fixed Income Fund D02');
    fireEvent.click(trig); act(() => { vi.advanceTimersByTime(300); });   // the hover opens it after a short delay (PC-02, tested for the profile card); jsdom has no PointerEvent, so the click opens it here
    const card = document.querySelector('.pcx') as HTMLElement; expect(card.getAttribute('aria-label')).toBe('Product Fixed Income Fund D02');
    expect(Array.from(card.querySelectorAll('dt')).map((x) => x.textContent)).toEqual(['Product code', 'Issuer', 'Risk level']); expect(card.querySelector('a')?.getAttribute('href')).toBe('#/catalog/RDPT-D02'); expect(card.querySelector('.plg')).toBeTruthy();
    cleanup(); const q = render(<PrefsProvider><ProductName name="Mutual Fund" /></PrefsProvider>); expect(q.container.querySelector('.pcx-t')).toBeNull(); expect(q.container.textContent).toBe('Mutual Fund');
  });
});

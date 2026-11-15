// Rule guard FM-17 (owner decision 2026-11-15, DS 2.109.0): a form field that picks one value from a list is a Select by default, not a SegmentedControl. Do not weaken a test to make it pass.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DS_LEADS } from '../../../src/features/design/dsPages';

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : /\.tsx$/.test(e.name) ? [d + '/' + e.name] : []));
describe('A field that picks one value is a Select (FM-17)', () => {
  it('[FM-17] the pages of Select and SegmentedControl on the Design page say it, in English and Indonesian', () => {
    expect(DS_LEADS.select![0]).toContain('default control of a form field'); expect(DS_LEADS.select![1]).toContain('kontrol bawaan untuk field formulir');
    expect(DS_LEADS.segmented![0]).toContain('not the default control of a form field'); expect(DS_LEADS.segmented![1]).toContain('bukan kontrol bawaan field formulir');
  });
  it('[FM-17] no page of the product uses a required SegmentedControl as a field of a form (the Design page shows it only as a variant on request)', () => {
    const files = walk('src/features').filter((f) => !f.includes('/features/design/'));
    for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/<SegmentedControl\b[^>]*>/g)) expect(m[0], f).not.toMatch(/\sreq(\s|=|\/|>)/);
  });
  it('[FM-17] the Design page marks the labelled SegmentedControl examples as only when the design asks for it', () => {
    const src = readFileSync('src/features/design/FormSections.tsx', 'utf8');
    expect(src).toContain('Segmented choice as a field, only when the design asks for it (FM-17)'); expect(src).toContain('A field that picks one value is a Select by default (FM-17)');
  });
});

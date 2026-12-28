// Rule guards of the owner revision of 2026-12-18: the info icon of a DetailItem (DL-05) and the size of the Reschedule drawer (DR-16).
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { DetailItem, DetailList } from '../../../src/design-system/components/DetailList';
import en from '../../../src/i18n/en.json';
import id from '../../../src/i18n/id.json';

afterEach(cleanup);
const src = (f: string) => readFileSync('src/features/' + f, 'utf8');
const EXPLAINED: Record<string, string[]> = {
  'customers/CustPanel.tsx': ['dl.h.riskScore', 'dl.h.liq', 'dl.h.aum'],
  'opportunities/OppDetailParts.tsx': ['dl.h.score', 'dl.h.expiry'],
  'opportunities/FreezeParts.tsx': ['dl.h.rest'],
  'analytics/RmDetailPage.tsx': ['dl.h.eng', 'dl.h.conv', 'dl.h.rate', 'dl.h.est', 'dl.h.bank'],
  'rx/RxPanel.tsx': ['dl.h.rxEst', 'dl.h.rxHz'],
  'products/ProductDetailView.tsx': ['dl.h.nav', 'dl.h.fundAum', 'dl.h.benchmark', 'dl.h.custodian', 'dl.h.settle', 'dl.h.cutoff', 'dl.h.yield', 'dl.h.spread', 'dl.h.mcap', 'dl.h.lot', 'dl.h.pe', 'dl.h.div', 'dl.h.wait'],
};

describe('owner revision 2026-12-18', () => {
  it('[DL-05] a DetailItem with a hint has the info icon on its label, in both layouts; without a hint it has none', () => {
    for (const layout of ['grid', 'rows'] as const) {
      const c = render(<DetailList layout={layout}><DetailItem label="Score" hint="What it means">9</DetailItem><DetailItem label="Plain">1</DetailItem></DetailList>).container;
      const items = c.querySelectorAll(layout === 'grid' ? '.dl-item' : '.dl-row');
      expect(items[0]!.querySelector(':scope > span button.tt-trigger')).toBeTruthy();
      expect(items[0]!.textContent).toContain('What it means');
      expect(items[1]!.querySelector('button')).toBeNull();
      cleanup();
    }
  });
  it('[DL-05] the less familiar data of the detail lists are explained, in both languages', () => {
    for (const [file, keys] of Object.entries(EXPLAINED)) for (const k of keys) {
      expect(src(file), file + ' ' + k).toContain(k);
      expect((en as Record<string, string>)[k], 'en ' + k).toBeTruthy();
      expect((id as Record<string, string>)[k], 'id ' + k).toBeTruthy();
    }
  });
  it('[DR-16] the Reschedule task drawer is size md', () => {
    expect(src('activities/ActFlowDrawers.tsx')).toContain("<Drawer title={t('rsc.title')} size=\"md\"");
  });
});

// M8 slice 8.2: the Customer 360 shell equals the prototype for 65 role / language / customer / scenario / state cases (baseline/golden/cust360.json, captured from the frozen oracle):
// head, customer panel, side panel, tab bar and stale alert, and the whole page for the loading / error / restricted branches and the History tab. The tab bodies are 8.3.
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/cust360.json';
import { canon } from './helpers/canon';
import { renderHead, renderPage, renderView, type C360Case } from './helpers/c360Fixture';

beforeEach(() => { localStorage.clear(); });
const cases = golden.cases as unknown as C360Case[];
const label = (c: C360Case) => `${c.name} [${c.role} ${c.lang} ${c.id} ${c.fx.join('+')}${c.lt === 'kyc' ? ' kyc' : ''}]`;

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(cases).toHaveLength(65); }); });

/** DS 2.148 (SH-01): the button Summary sheet is new, the prototype has none. */
const SHEET_BTN = /<button(?:(?!<\/button>)[\s\S])*?(?:Summary sheet|Lembar ringkasan)(?:(?!<\/button>)[\s\S])*?<\/button>/g;
describe('page head equals custHead()', () => { for (const c of cases) it(label(c), () => { expect(canon(renderHead(c).replace(SHEET_BTN, ''))).toBe(canon(c.head)); }); });

describe('loaded shell equals the pieces of custPage()', () => {
  for (const c of cases.filter((x) => x.ok)) {
    it(label(c) + ' · ' + c.tab, () => {
      const want = `<div class="c3">${c.left}<section class="c3m">${c.stale}<div class="c3tabs">${c.tabs}</div></section>${c.right}</div>`;
      // the tab body sits between the tab bar and the end of the main section: the shell alone has none
      expect(canon(renderView(c, null))).toBe(canon(want));
    });
  }
});

describe('page equals custPage() for loading, error, restricted branches and the History tab', () => {
  for (const c of cases.filter((x) => !x.ok || x.tab === 'history')) it(label(c) + ' · ' + c.status + '/' + c.tab, () => { expect(canon(renderPage(c))).toBe(canon(c.page)); });
});

- Visual baselines updated (2026-11-20): 2.149.0: --card-gap 12px to 16px (owner revision 2026-11-20), plain Area labels, Alert for the new draft version note (484 snapshots in tests/e2e/__screenshots__). Do not accept a broken screen as a baseline.
- 2.150.0: AUM and revenue columns of the Analytics team table (RV-01); `tests/unit/helpers/canon.ts` removes the five new columns before the comparison with the oracle (the prototype has none); the formulas wait for the owner.
- 2.151.0: RM certifications (VC-01); `tests/unit/rules/activitylog.rules.test.tsx` [PC-01] expects `certs` on the card fields of an RM; `canon.ts` removes the certification warning of Take Action from the comparison with the oracle (the prototype has none); the demo data waits for the owner.

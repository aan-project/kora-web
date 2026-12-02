// Rule guards: the card of an execution request and its email show the same rows (XR-14), and the Activities columns (TB-22; owner decisions 2026-11-10). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACOLS } from '../../../src/domain/activities';
import { EXEC_SCHEMA, ROUTE_DEFAULT, buildEmail, emptyExec, summaryParts, summaryProduct, summaryRows, testEmail, xErr, xInit, xrCreate, xrFromRec } from '../../../src/domain/execution';
import { PRODUCT_CATS } from '../../../src/domain/products/taxonomy';
import { translate } from '../../../src/i18n';

const mk = (cat: 'mf' | 'td', fields: Record<string, string | boolean>) => xrCreate(emptyExec(), { oppId: 'OPP-0001', actId: 'ACT-1', cid: 'CUS-0001', rm: 'Andi Wijaya', cat, fields, today: '2026-10-03', within: 2 }).req;

describe('the card and the email show the same rows [XR-14]', () => {
  const r = mk('mf', { product: 'RDPU-D01', order: 'purchase', ptype: 'onetime', amount: '10000000', srcacct: '4417', prospectus: true });
  it('[XR-14] the rows start with Asset class and Sub class, then the fields of the category; the email has them all, the card keeps the product, the order type and the amount for its header', () => {
    const rows = summaryRows(r, 'en'); expect(rows[0]).toEqual(['Asset class', 'Mutual fund']); expect(rows[1]).toEqual(['Sub class', 'Money market']);
    expect(rows.map((x) => x[0])).toEqual(['Asset class', 'Sub class', 'Fund', 'Order type', 'Purchase type', 'Amount', 'Source account', 'Prospectus and fund fact sheet given', 'Risk profile match']);
    const m = buildEmail(r, ROUTE_DEFAULT.mf, 'en', 'Sup'); expect(m.rows).toEqual(rows);
    const parts = summaryParts(r, 'en'); expect(parts.order).toEqual(['Order type', 'Purchase']); expect(parts.rows.map((x) => x[0])).toEqual(['Asset class', 'Sub class', 'Purchase type', 'Source account', 'Prospectus and fund fact sheet given', 'Risk profile match']);
  });
  it('[XR-14] the names are in the language of the person; the rows carry no customer name, CIF, RM or unmasked account', () => {
    expect(summaryRows(r, 'id')[0]![0]).toBe('Kelas aset'); expect(summaryRows(r, 'id')[1]![0]).toBe('Sub kelas');
    const all = JSON.stringify(summaryRows(r, 'en')); expect(all).not.toContain('Andi'); expect(all).not.toContain(r.cif); expect(all).not.toContain('"4417"'); expect(all).toContain('••••4417');
    expect(summaryProduct(r, 'en')).toEqual({ name: 'Money Market Fund D01', code: 'RDPU-D01', issuer: 'bni-asset-management' });
  });
  it('[XR-14] the card is built from summaryParts: steps across the top (Wizard status), the product with order type and amount, the rows in two columns, the note and the actions in one row', () => {
    const src = readFileSync('src/features/opportunities/XrRequestCard.tsx', 'utf8');
    for (const x of ['summaryParts(r, lang)', '<ProductLogo', '<Card flush', 'variant="status" detail', 'className="xrh"', 'className="xrd"', 'className="xrf"', "t('xr.sentToTeam')"]) expect(src, x).toContain(x);
    const css = readFileSync('src/design-system/styles/66-execution-request.css', 'utf8'); expect(css).toContain('.xrd{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:column;');
  });
});

describe('the order type [XR-15]', () => {
  it('[XR-15] every category has an Order type field first after the product, with the options of the category; fx and stock have buy and sell there (no separate side)', () => {
    const opts = (c: 'mf' | 'bond' | 'casa' | 'td' | 'fx' | 'stock' | 'bancas' | 'credit') => EXEC_SCHEMA[c][1]!.opts;
    expect(EXEC_SCHEMA.mf[1]!.k).toBe('order'); expect(opts('mf')).toEqual(['purchase', 'redemption', 'switch']); expect(opts('bond')).toEqual(['purchase', 'sale']); expect(opts('td')).toEqual(['placement', 'withdrawal']);
    expect(opts('fx')).toEqual(['buy', 'sell']); expect(opts('stock')).toEqual(['buy', 'sell']); expect(opts('casa')).toEqual(['opening']); expect(opts('bancas')).toEqual(['purchase', 'surrender']); expect(opts('credit')).toEqual(['application']);
    for (const c of PRODUCT_CATS) expect(EXEC_SCHEMA[c].some((f) => f.k === 'side')).toBe(false);
    expect(xInit('mf').order).toBe('purchase'); expect(xInit('fx').order).toBe('buy');
  });
  it('[XR-15] a field that belongs to one order type only exists for it: a redemption has no prospectus, purchase type or source account, and is valid without them', () => {
    const f = { ...xInit('mf'), product: 'RDPU-D01', order: 'redemption', amount: '1000000' };
    expect(Object.keys(xErr('mf', f))).toEqual([]); const p = { ...f, order: 'purchase' }; expect(Object.keys(xErr('mf', p)).sort()).toEqual(['prospectus', 'srcacct']);
    const rows = summaryRows(mk('mf', f), 'en').map((x) => x[0]); expect(rows).toContain('Order type'); expect(rows).not.toContain('Prospectus and fund fact sheet given'); expect(rows).not.toContain('Purchase type'); expect(rows).not.toContain('Source account');
    expect(summaryRows(mk('mf', f), 'en').find((x) => x[0] === 'Order type')![1]).toBe('Redemption');
  });
  it('[XR-15] the order type is in the email and in the test email of Execution routing, and the wording says order, not purchase', () => {
    const m = testEmail('mf', ROUTE_DEFAULT.mf, 'en'); expect(m.rows.map((x) => x[0])).toContain('Order type'); expect(m.subject).toContain('Mutual fund order request');
    expect(translate('id', 'xr.sub.mf')).toContain('order'); expect(translate('en', 'xr.det')).toBe('Order details'); expect(translate('en', 'xr.f.subClass')).toBe('Sub class');
  });
  it('[XR-15] a switch recommendation fills the order type with switch where the category has it', () => {
    const a = xrFromRec([{ code: 'RDC-D03', amt: 0.1, act: 'switch' }])!; expect(a.xf.order).toBe('switch'); expect(xrFromRec([{ code: 'RDC-D03', amt: 0.1, act: 'offer' }])!.xf.order).toBe('purchase'); expect(xrFromRec([{ code: 'TD-03M', amt: 0.1, act: 'switch' }])!.xf.order).toBe('placement');
  });
});

describe('the Activities columns [TB-22]', () => {
  it('[TB-22] Status sits next to Opportunity, Outcome after Status (owner decision 2026-12-02): Customer, Opportunity, Status, Outcome, Channel, Due', () => { expect([...ACOLS]).toEqual(['cust', 'opp', 'status', 'out', 'ch', 'due']); });
});

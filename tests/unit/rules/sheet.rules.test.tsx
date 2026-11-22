// Rule guards: the customer summary sheet (SH-01; owner decision 2026-11-19). A failing test here means a rule is broken: do not weaken it.
import { describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import { sheetModel, sheetMoney } from '../../../src/domain/sheet/sheet';
import { sheetPdf, SHEET_PAGE } from '../../../src/domain/sheet/pdf';
import { logoPng } from '../../../src/domain/sheet/logo';
import { PCAT_DEF } from '../../../src/domain/rx/catalog';
import { translate } from '../../../src/i18n';

const S0 = createSeed(), c = S0.CUS[0]!, P = PCAT_DEF.slice(0, 3).map((p) => ({ ...p, avail: true }));
describe('the sheet [SH-01]', () => {
  it('[SH-01] the sheet has this customer and the products, in the language, and nothing internal', () => {
    const m = sheetModel(c, P, 'en', 'Andi Wijaya', '2026-11-20');
    expect(m.customer).toBe(c.name); expect(m.rows.length).toBe(3); expect(m.rows[0]!.name).toBe(P[0]!.en); expect(m.rows[0]!.ret).toBe('4.25% p.a.'); expect(m.tx.dear).toBe('Dear ' + c.name + ',');
    expect(sheetModel(c, P, 'id', 'Andi Wijaya', '2026-11-20').rows[0]!.name).toBe(P[0]!.in);
    const all = JSON.stringify(m).toLowerCase(); for (const w of ['score', 'rule', 'note', 'signal']) expect(all).not.toContain(w);   // the page is the customer's, not the RM's
    expect(sheetMoney(0.0001, 'en')).toBe('Rp100,000'); expect(sheetMoney(0.0001, 'id')).toMatch(/^Rp 100\.000$/);
    for (const k of ['cs.btn', 'cs.t', 'cs.hint', 'cs.print', 'cs.dl', 'cs.mail', 'cs.sent', 'cs.s.title', 'cs.s.foot', 'lg.a.sheet']) { expect(translate('en', k), k).toBeTruthy(); expect(translate('id', k), k).toBeTruthy(); }
  });
  it('[SH-01] the PDF is one A4 page made of text, with a file name of the customer', async () => {
    const m = sheetModel(c, P, 'en', 'Andi Wijaya', '2026-11-20'), b = await sheetPdf(m), bytes = new Uint8Array(await new Promise<ArrayBuffer>((res) => { const r = new FileReader(); r.onload = () => res(r.result as ArrayBuffer); r.readAsArrayBuffer(b); })), head = new TextDecoder().decode(bytes.slice(0, 5));
    expect(head).toBe('%PDF-'); expect(bytes.length).toBeGreaterThan(1500); expect(m.file).toBe('summary-' + c.id + '.pdf'); expect(SHEET_PAGE).toMatchObject({ w: 210, h: 297 });
    const txt = new TextDecoder('latin1').decode(bytes); expect((txt.match(/\/Type\s*\/Page\b/g) ?? []).length).toBe(1); expect(txt).toContain(m.tx.title.split(' ')[0]!);
  });
  it('[SH-01] the logo of the brand is drawn on the sheet as an image when there is one; without a canvas or a logo the name of the app is written', async () => {
    const m = sheetModel(c, P, 'en', 'Andi Wijaya', '2026-11-20'), read = (b: Blob) => new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(new TextDecoder('latin1').decode(r.result as ArrayBuffer)); r.readAsArrayBuffer(b); });
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const withLogo = await read(await sheetPdf(m, { data: png, ratio: 3 })), without = await read(await sheetPdf(m, null, 'Acme Bank'));
    expect(withLogo).toMatch(/\/Subtype\s*\/Image/); expect(without).not.toMatch(/\/Subtype\s*\/Image/); expect(without).toContain('Acme Bank');
    expect(await logoPng('')).toBeNull(); expect(await logoPng('data:image/png;base64,xx')).toBeNull();   // no canvas, no logo: the name is written
  });
});
